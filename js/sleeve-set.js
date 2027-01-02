/* The 1.98 sleeves and what they cost (Zack, 2026-12-22: "common, rare, epic, legendary, and mythic. And then legendary and mythic you can't buy").
   Shared by the game (js/owned.js, js/cards.js) and the accounts Worker (server/cards.js), so a price can't be changed from the browser.
   One line per set, in the order the Sleeves page shows them: [set, rarity (c r e l m), { id: name }]. The id is also the file in assets/sleeves/. */
export const SLEEVE_SETS = [
  ["Plain colors", 'c', { "plain-black": "Black", "plain-white": "White", "plain-red": "Red", "plain-blue": "Blue", "plain-green": "Green", "plain-purple": "Purple", "plain-orange": "Orange", "plain-pink": "Pink" }],
  ["Swirl backs", 'c', { "attr-dark": "Dark Swirl", "attr-light": "Light Swirl", "attr-earth": "Earth Swirl", "attr-water": "Water Swirl", "attr-fire": "Fire Swirl", "attr-wind": "Wind Swirl", "attr-chaos": "Chaos Swirl", "attr-rewind": "Rewind Swirl" }],
  ["Fan favorites", 'r', { "fav-kuriboh": "Kuriboh Swarm", "fav-goats": "Scapegoats", "fav-greed": "Pot of Greed", "fav-marshmallon": "Marshmallon", "fav-sangan": "Sangan", "fav-reborn": "Monster Reborn", "fav-swords": "Swords of Revealing Light", "fav-ring": "Ring of Destruction", "wide-penguin": "Penguin Soldier", "wide-mokey": "Mokey Mokey", "wide-ojama": "Ojama Yellow", "wide-dandy": "Dandylion", "wide-toonbe": "Toon Blue-Eyes", "wide-toondmg": "Toon Dark Magician Girl", "wide-moth": "Great Moth", "wide-lava": "Lava Golem", "wide-tyranno": "Black Tyranno", "wide-harpie": "Harpie Lady Sisters", "wide-reaper": "Spirit Reaper", "wide-geargolem": "Ancient Gear Golem" }],
  ["Throwback", 'r', { "tape": "Rental Tape", "shell": "Clear Shell", "lunch": "Lunch Table", "cd": "Burned CD", "played": "Played Since '02" }],
  ["Boss monsters", 'e', { "boss-bls": "Black Luster Soldier", "boss-stardust": "Stardust Dragon", "boss-blackrose": "Black Rose Dragon", "boss-dad": "Dark Armed Dragon", "boss-cyber": "Cyber Dragon", "boss-dmg": "Dark Magician Girl", "boss-jinzo": "Jinzo", "boss-rda": "Red Dragon Archfiend", "wide-judgment": "Judgment Dragon", "wide-blackwing": "Blackwing Armor Master", "wide-brionac": "Brionac", "wide-dmoc": "Dark Magician of Chaos", "wide-ced": "Chaos Emperor Dragon", "wide-gorz": "Gorz", "wide-neos": "Neos", "wide-herak": "Gladiator Beast Heraklinos", "wide-cyberend": "Cyber End Dragon", "wide-rainbow": "Rainbow Dragon", "wide-fhd": "Five-Headed Dragon", "wide-shien": "Great Shogun Shien" }],
  ["Monarchs", 'e', { "monarch-thestalos": "Thestalos", "monarch-mobius": "Mobius", "monarch-zaborg": "Zaborg", "monarch-granmarg": "Granmarg", "monarch-raiza": "Raiza", "monarch-caius": "Caius" }],
  ["Chibis", 'e', { "chibi-dm": "Dark Magician", "chibi-dmg": "Dark Magician Girl", "chibi-bewd": "Blue-Eyes", "chibi-red-eyes": "Red-Eyes", "chibi-exodia": "Exodia", "chibi-kuriboh": "Kuriboh", "chibi-winged-kuriboh": "Winged Kuriboh", "chibi-skull": "Summoned Skull", "chibi-gaia": "Gaia", "chibi-blader": "Buster Blader", "chibi-paladin": "Dark Paladin", "chibi-gearfried": "Gearfried", "chibi-pumpking": "Pumpking", "chibi-servant": "Skull Servant", "chibi-koala": "Des Koala", "chibi-tw": "Time Wizard", "chibi-vampire": "Vampire Lord", "chibi-lv10": "Armed Dragon LV10", "chibi-neos": "Neos", "chibi-honest": "Honest", "chibi-gorz": "Gorz", "chibi-stardust": "Stardust Dragon", "chibi-brd": "Black Rose Dragon", "chibi-debris": "Debris Dragon", "chibi-galaxy": "Galaxy-Eyes" }],
  ["Manga ink", 'l', { "manga-dm": "Dark Magician", "manga-bewd": "Blue-Eyes", "manga-bls": "Black Luster Soldier", "manga-jinzo": "Jinzo", "manga-dm-red": "Dark Magician, red", "manga-dm-portrait": "Dark Magician, portrait", "manga-dmg": "Dark Magician Girl", "manga-dmg-dive": "Dark Magician Girl, dive", "manga-bewd-moon": "Blue-Eyes, moon", "manga-redeyes": "Red-Eyes", "manga-exodia": "Exodia", "manga-slifer": "Slifer", "manga-skull": "Summoned Skull", "manga-blader": "Buster Blader", "manga-dpaladin": "Dark Paladin", "manga-kuriboh": "Kuriboh", "manga-stardust": "Stardust Dragon", "manga-vampire": "Vampire Lord" }],
  ["Stone tablets", 'l', { "tablet-dm": "Dark Magician", "tablet-bewd": "Blue-Eyes", "tablet-exodia": "Exodia", "tablet-skull": "Summoned Skull", "tablet-slifer": "Slifer", "tablet-obelisk": "Obelisk", "tablet-ra": "Ra", "tablet-relinquished": "Relinquished", "tablet-kuriboh": "Kuriboh", "tablet-bls": "Black Luster Soldier", "tablet-ter": "Thousand-Eyes Restrict", "tablet-cyber": "Cyber Dragon" }],
  ["Rare materials", 'm', { "tablet-lapis": "Obelisk, lapis and gold", "tablet-obsidian": "Dark Magician, obsidian", "tablet-jade": "Blue-Eyes, jade", "tablet-awake": "Slifer, awakened" }],
  ["Rare ink", 'm', { "manga-dm-violet": "Dark Magician, violet", "manga-bewd-blue": "Blue-Eyes, blueprint", "manga-skull-blood": "Summoned Skull, blood", "manga-exodia-gold": "Exodia, gold" }],
  ["Relics", 'm', { "tomb": "Sealed Tomb", "glass": "Stained Glass Dragon", "moonlit-sea": "Moonlit Sea" }],
  ["Special", 'l', { "gift-snowman": "Snowman Eater" }]];   // Zack, 2026-12-25: a Special tab with subgroups inside ("seasonal and then some for like events"); given to everyone, never dropped or sold (GIFT_SLEEVES)
// id: [its subgroup on the Special tab, its holiday and year, shown under its name]. A subgroup shows once it has a sleeve
export const GIFT_SLEEVES = { "gift-snowman": ["Seasonal", "Christmas 2026"] };
export const SLEEVE_PRICE = { c: 100, r: 250, e: 500 };   // tickets; Legendary and Mythic are never sold
// id -> [name, set, rarity]
export const SET_SLEEVES = Object.fromEntries(SLEEVE_SETS.flatMap(([set, r, L]) => Object.entries(L).map(([id, name]) => [id, [name, set, r]])));
// the Gauntlet's five (names and files in js/owned.js), won there and tradable since 1.98.1
export const GX_SLEEVE_R = { gx_sl_tetsu: 'r', gx_sl_mirai: 'e', gx_sl_yoru: 'l', gx_sl_city: 'r', gx_sl_gold: 'l' };
export const sleevePrice = id => Object.hasOwn(SET_SLEEVES, id) ? SLEEVE_PRICE[SET_SLEEVES[id][2]] || 0 : 0;
/* buy one with tickets: s is the Cards state (tickets, sleeves). False when it isn't sold, is already owned, or costs more than the player has */
export function buySleeve(s, id) {
  const cost = typeof id === 'string' ? sleevePrice(id) : 0;
  if (!cost || !(s.tickets >= cost) || s.sleeves?.includes(id)) return false;
  s.tickets -= cost; s.sleeves = [...(s.sleeves || []), id];
  return true;
}
/* Legendary and Mythic sleeves only come from drops (Zack, 2026-12-22: "players should be able to get them in random drops, low odds", and
   they "should feel super special and exclusive"); Rare and Epic ones drop too since 1.98.1, Common never. The odds are in js/card-rewards.js.
   Adds one sleeve of that rarity the player doesn't own and returns its id, or null when they have them all. */
const pick = (s, kind, left, random) => { if (!left.length) return null; const id = left[Math.floor(random() * left.length)]; s[kind] = [...(s[kind] || []), id]; return id; };
export const sleevesLeft = (s, r) => Object.keys(SET_SLEEVES).filter(id => SET_SLEEVES[id][2] === r && !Object.hasOwn(GIFT_SLEEVES, id) && !s.sleeves?.includes(id));
export const dropSleeve = (s, r, random) => pick(s, 'sleeves', sleevesLeft(s, r), random);
/* The five 1.98 boards cost tickets; every older board stays free or earned (Zack, 2026-12-22: "we can actually make the new boards cost tickets, old
   ones still available for everyone"). Same rules as a sleeve: the server checks the price. */
export const SHOP_BOARDS = { temple: 500, storm: 500, rift: 500, hoard: 500, ritual: 500 };
export const boardPrice = id => typeof id === 'string' && Object.hasOwn(SHOP_BOARDS, id) ? SHOP_BOARDS[id] : 0;
export function buyBoard(s, id) {
  const cost = boardPrice(id);
  if (!cost || !(s.tickets >= cost) || s.boards?.includes(id)) return false;
  s.tickets -= cost; s.boards = [...(s.boards || []), id];
  return true;
}
/* and since 1.98.1 they drop too (Zack, 2026-12-22: "lets get boards into the random drop rotation"), never one the player owns */
export const boardsLeft = s => Object.keys(SHOP_BOARDS).filter(id => !s.boards?.includes(id));
export const dropBoard = (s, random) => pick(s, 'boards', boardsLeft(s), random);
