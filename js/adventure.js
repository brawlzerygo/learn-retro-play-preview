/* The Shadow Realm's run (Zack, 2026-12-25; first called Gauntlet Adventure): you start with a weak 8-card core, draft up to 20, and connected realms make the
   deck grow to 30 and 40. Four opponents in each realm, the last one its boss. The road you take decides the cards you win, and perks change how you duel.
   This file is the rules only: no screens, nothing rolls while a screen draws. Every random result is rolled once and saved (gauntlet-run.js), and
   run.adventure.ph says exactly where the player stands, so a reload always comes back to the same moment. The first three realms are your choice, each time
   one of two gates picked at random; the fourth is one of the final realms (final: 1), always the hardest, and there you get no choice (Zack, 2026-12-26). Beating its boss wins the run. */
import { gxNote } from './coin-box.js?v=1277&b=1798868486';
import { shuffle, batch, save, profileKey, rollOnce } from './gauntlet-run.js?v=1277&b=1798868486';

/* ---------- realms ---------- */
const race = (...r) => c => r.includes(c.r);
/* Toon World: its Toons, and for its opponents' decks also the monsters they are Toons of (there are only 8 Toons in the older card pools) */
const TOONS = /^(?:Toon (?!World$|Table of Contents$)|Manga Ryu-Ran$|Blue-Eyes Toon Dragon$)/, CAST = /^(?:Masked Sorcerer|Cannon Soldier|Gemini Elf|Goblin Attack Force|Enchanting Mermaid|Krokodilus|Ryu-Ran|Blue-Eyes White Dragon)$/;
/* rule: what every duel in the realm plays by, for both players. t the whole rule; hand is the opening hands [you, them], light, ward, tomb, rise, cast, toon, gust, hide and grass are rules of the duel engine. cards and words: the monsters, Spells and Traps its prizes come from. */
/* every realm has two duel boards of its own: mat for its opponents, bossMat for its boss.
   road: its six stops, bottom to top: two houses to choose from, or one place. kit: whose labels its screens wear. map: the name of its town picture. they: how the last stop's line calls the boss */
export const realms = {
  vampire: { name: 'Vampire Kingdom', two: ['Vampire', 'Kingdom'], win: 'Zombie', cards: race('Zombie'), words: /Zombie/, rule: { t: 'Both players open with 6 cards', hand: [6, 6] }, boss: 'lord', from: 'From the kingdom', kit: 'coffin', map: 'town', road: [['parlor', 'watch'], 'shop', ['graves', 'gate'], ['chapel', 'cata'], 'fire', 'castle'], mat: 'pxvampirecourt', bossMat: 'pxvampirehall', boards: { gx_b_vcourt: 'Vampire Kingdom: Courtyard', gx_b_vhall: 'Vampire Kingdom: Castle Hall' }, built: 1 },
  ocean: { name: 'Legendary Ocean', two: ['Legendary', 'Ocean'], win: 'Water', cards: c => c.a === 'WATER', words: /WATER|Umi|Aqua|Fish/, rule: { t: 'Monsters in your hand are 1 Level lower', light: 1 }, boss: 'levia', from: 'From the ocean', kit: 'ocean', map: 'reef', road: [['shell', 'wreck'], 'ice', ['cove', 'cave'], ['fort', 'shrine'], 'ruins', 'palace'], mat: 'pxoceancourt', bossMat: 'pxoceanhall', boards: { gx_b_ocourt: 'Legendary Ocean: Sunken Court', gx_b_ohall: 'Legendary Ocean: Palace Hall' }, built: 1 },
  sky: { name: 'Sanctuary in the Sky', two: ['Sanctuary', 'in the Sky'], win: 'Fairy', cards: race('Fairy'), words: /Fairy|Sanctuary in the Sky/, rule: { t: 'The first battle damage each player takes is 0', ward: 1 }, boss: 'parshath', from: 'From the sky', kit: 'sky', map: 'isles', road: [['pavilion', 'forge'], 'market', ['library', 'arena'], ['observatory', 'whitechapel'], 'oldtemple', 'sanctuary'], mat: 'pxskycourt', bossMat: 'pxskyhall', boards: { gx_b_scourt: 'Sanctuary in the Sky: Terrace', gx_b_shall: 'Sanctuary in the Sky: Sun Hall' }, built: 1 },
  necro: { name: 'Necrovalley', two: ['Necrovalley'], win: 'Gravekeeper and Earth', cards: c => c.a === 'EARTH' || /^Gravekeeper's /.test(c.n), words: /Gravekeeper|Necrovalley|EARTH/, rule: { t: 'Each player\'s first monster destroyed by battle returns to the hand', tomb: 1 }, boss: 'chief', from: 'From the valley', kit: 'tomb', map: 'valley-map', road: [['lookout', 'garrison'], 'tombshop', ['pyramid', 'sphinx'], ['jackal', 'pharaoh'], 'oasis', 'necrotemple'], mat: 'pxnecrocourt', bossMat: 'pxnecrohall', boards: { gx_b_ncourt: 'Necrovalley: Temple Yard', gx_b_nhall: 'Necrovalley: Inner Hall' }, built: 1 },
  pande: { name: 'Pandemonium', two: ['Pandemonium'], win: 'Fiend', cards: race('Fiend'), words: /Fiend|Archfiend|Pandemonium/, rule: { t: 'Once per turn, when your monster is destroyed by a card effect, add a lower Level monster from your Deck to your hand', rise: 1 }, boss: 'skull', from: 'From Pandemonium', kit: 'pand', map: 'keep-map', road: [['post', 'rook'], 'bazaar', ['mitre', 'stable'], ['thorns', 'king'], 'ribs', 'keep'], mat: 'pxpandcourt', bossMat: 'pxpandhall', boards: { gx_b_pcourt: 'Pandemonium: Outer Yard', gx_b_phall: 'Pandemonium: Horned Hall' }, final: 1, built: 1 },
  toon: { name: 'Toon World', two: ['Toon', 'World'], win: 'Toon', cards: c => TOONS.test(c.n), fill: c => TOONS.test(c.n) || CAST.test(c.n), words: /Toon/, rule: { t: 'Toon World is always on the field for both players', toon: 1 }, boss: 'tdragon', from: 'From Toon World', kit: 'toon', map: 'toon-map', road: [['swamphut', 'papersea'], 'eggshop', ['daisytower', 'cannonfort'], ['twinspires', 'helmethut'], 'readingnook', 'tooncastle'], mat: 'pxtooncourt', bossMat: 'pxtoonhall', boards: { gx_b_tcourt: 'Toon World: Storybook Court', gx_b_thall: 'Toon World: Castle Hall' }, built: 1 },
  harpie: { name: 'Harpies’ Hunting Ground', two: ['Harpies’', 'Hunting Ground'], win: 'Winged Beast and WIND', cards: c => c.a === 'WIND' || c.r === 'Winged Beast', words: /WIND|Winged Beast|Harpie/, fill: race('Winged Beast'), rule: { t: 'WIND monsters gain 300 ATK', gust: 1 }, boss: 'petdragon', from: 'From the Harpies', kit: 'harp', map: 'harpie-map', road: [['pinknest', 'goldcrest'], 'hollowtree', ['greenwing', 'feathermill'], ['steelcage', 'threeroosts'], 'quietnest', 'dragonpeak'], mat: 'pxharpiecourt', bossMat: 'pxharpiehall', boards: { gx_b_hcourt: 'Harpies’ Hunting Ground: Windy Clearing', gx_b_hhall: 'Harpies’ Hunting Ground: Dragon Peak' }, built: 1 },
  citadel: { name: 'Magical Citadel', two: ['Magical', 'Citadel'], win: 'Spellcaster', cards: race('Spellcaster'), words: /Spellcaster|Spell Counter|Dark Magician|Silent Magician/, rule: { t: 'Every third Spell Card you activate, draw 1 card', cast: 1 }, boss: 'dmagician', from: 'From the Citadel', kit: 'rune', map: 'citadel-map', road: [['whitehall', 'darkkeep'], 'moonshop', ['hathouse', 'armory'], ['silenthall', 'blackspire'], 'oldlibrary', 'greattower'], mat: 'pxcitadelcourt', bossMat: 'pxcitadelhall', boards: { gx_b_ccourt: 'Magical Citadel: Moon Court', gx_b_chall: 'Magical Citadel: Tower Hall' }, final: 1, built: 1 },
  dragon: { name: 'Dragon Ravine', two: ['Dragon', 'Ravine'], win: 'Dragon', cards: race('Dragon'), words: /Dragon/, rule: { t: 'Level 7 or higher monsters can\'t be destroyed by Spells or Traps', hide: 1 }, boss: 'blueeyes', from: 'From the ravine', kit: 'drac', map: 'ravine-map', road: [['spearpoint', 'sapphirecave'], 'dragonflute', ['redeyedkeep', 'spikedfort'], ['tyranthall', 'silverspire'], 'hotspring', 'whitekeep'], mat: 'pxravinecourt', bossMat: 'pxravinehall', boards: { gx_b_dcourt: 'Dragon Ravine: Scale Road', gx_b_dhall: 'Dragon Ravine: White Summit' }, final: 1, built: 1 },
  sogen: { name: 'Sogen', two: ['Sogen'], win: 'Warrior', cards: race('Warrior'), words: /Warrior/, rule: { t: 'Warrior monsters gain 200 ATK and DEF', grass: 1 }, boss: 'blsoldier', from: 'From the field', kit: 'sogen', map: 'sogen-map', road: [['captaintent', 'elvenlodge'], 'sevenweapons', ['ironforge', 'flamehall'], ['lancestable', 'slayershall'], 'barracks', 'blacklustergate'], mat: 'pxsogencourt', bossMat: 'pxsogenhall', boards: { gx_b_gcourt: 'Sogen: Green Road', gx_b_ghall: 'Sogen: Snow Summit' }, final: 1, built: 1 }
};

/* ---------- monsters: who you meet, what they say, and the cards their deck is built around, best first ---------- */
export const monsters = {
  lady: { id: 26495087, name: 'Vampire Lady', two: ['Vampire', 'Lady'], they: ['she', 'her'], say: 'Stay for dinner. I insist.', win: 'Leaving so soon? Come back hungry.', lose: 'You may go. Take a gift with you.',
    deck: ['Vampire Lady', 'Pyramid Turtle', 'Vampire Lord', 'Ryu Kokki', 'Spirit Reaper', 'Goblin Zombie', 'Zombie Master', 'Regenerating Mummy', 'Book of Life', 'Call of the Mummy', 'Creature Swap', 'Vampire\'s Curse', 'Soul Taker'] },
  patrician: { id: 19153634, name: 'Patrician of Darkness', short: 'the Patrician', two: ['Patrician', 'of Darkness'], they: ['he', 'his'], say: 'You attack where I tell you to.', win: 'The wall held. It always does.', lose: 'The road is open. Be gone by sunrise.',
    deck: ['Patrician of Darkness', 'Pyramid Turtle', 'Ryu Kokki', 'Vampire Lord', 'Zombie Master', 'Opticlops', 'Axe of Despair', 'Mage Power', 'United We Stand', 'Ekibyo Drakmord', 'Book of Life', 'Sakuretsu Armor', 'Mirror Force'] },
  seller: { id: 65830223, name: 'Coffin Seller', two: ['Coffin', 'Shop'], they: ['he', 'his'], say: 'Every coffin here fits somebody.', lose: 'Good pick. Nobody returns them.' },
  master: { id: 17259470, name: 'Zombie Master', two: ['Zombie', 'Master'], they: ['he', 'his'], say: 'Get up, all of you. We have company.', win: 'Stay down there. I can use you.', lose: 'My own dead walked out on me.',
    deck: ['Zombie Master', 'Mezuki', 'Goblin Zombie', 'Plaguespreader Zombie', 'Pyramid Turtle', 'Regenerating Mummy', 'Master Kyonshee', 'Spirit Reaper', 'Ryu Kokki', 'Book of Life', 'Call of the Mummy', 'Card Destruction', 'Foolish Burial', 'Zombie World'] },
  reaper: { id: 23205979, name: 'Spirit Reaper', two: ['Spirit', 'Reaper'], they: ['it', 'its'], say: 'You can hit me. It will not help.', win: 'Toll paid. Same price tomorrow.', lose: 'Nobody gets past me. Except you.',
    deck: ['Spirit Reaper', 'Night Assailant', 'Don Zaloog', 'Pyramid Turtle', 'Vampire Lord', 'Ryu Kokki', 'Goblin Zombie', 'Mezuki', 'Nobleman of Crossout', 'Book of Moon', 'Creature Swap', 'Dust Tornado', 'Sakuretsu Armor'] },
  curse: { id: 34294855, name: 'Vampire’s Curse', two: ['Vampire’s', 'Curse'], they: ['he', 'his'], say: 'Bury me again. I never stay down.', win: 'The bell rang for you this time.', lose: 'Enjoy the win. I will be back tonight.',
    deck: ['Vampire\'s Curse', 'Vampire Lord', 'Vampire Lady', 'Pyramid Turtle', 'Ryu Kokki', 'Regenerating Mummy', 'Spirit Reaper', 'Double Coston', 'Book of Life', 'Call of the Mummy', 'Soul Taker', 'Tribute to the Doomed', 'Sakuretsu Armor'] },
  kokki: { id: 57281778, name: 'Ryu Kokki', two: ['Ryu', 'Kokki'], they: ['it', 'its'], say: 'Your skull will look good here.', win: 'Up you go. Right at the top.', lose: 'Careful. Those are my ribs.',
    deck: ['Ryu Kokki', 'Pyramid Turtle', 'Vampire Lord', 'Double Coston', 'Soul-Absorbing Bone Tower', 'Regenerating Mummy', 'Spirit Reaper', 'Goblin Zombie', 'Zombie Master', 'Book of Life', 'Creature Swap', 'Call of the Mummy', 'Card Destruction', 'Sakuretsu Armor'] },
  lord: { id: 53839837, name: 'Vampire Lord', two: ['Vampire', 'Lord'], they: ['he', 'his'], say: 'My guards failed. I will not.', win: 'Kneel. You will get used to it.', lose: 'Take my kingdom. I will want it back.',
    deck: ['Vampire Lord', 'Vampire Genesis', 'Vampire Lady', 'Vampire\'s Curse', 'Pyramid Turtle', 'Ryu Kokki', 'Zombie Master', 'Goblin Zombie', 'Mezuki', 'Il Blud', 'Spirit Reaper', 'Book of Life', 'Call of the Mummy', 'Soul Taker', 'Mirror Force', 'Torrential Tribute'] },
  /* Legendary Ocean */
  knight: { id: 24435369, name: 'Mermaid Knight', two: ['Mermaid', 'Knight'], they: ['she', 'her'], say: 'You swim well for a human.', win: 'I strike twice. You missed the second.', lose: 'Well fought. The tide is yours.',
    deck: ['Mermaid Knight', 'A Legendary Ocean', 'Mother Grizzly', 'Abyss Soldier', 'Star Boy', 'Warrior of Atlantis', 'Codarus', 'Amphibious Bugroth MK-3', 'Salvage', 'Terraforming', 'Big Wave Small Wave', 'Sakuretsu Armor'] },
  fisher: { id: 3643300, name: 'The Legendary Fisherman', short: 'the Fisherman', two: ['Legendary', 'Fisherman'], they: ['he', 'his'], say: 'Keep your hands out of the water.', win: 'Too small. Back in the sea you go.', lose: 'So you are the one that got away.',
    deck: ['The Legendary Fisherman', 'Umi', 'A Legendary Ocean', 'Mother Grizzly', 'Abyss Soldier', 'Mermaid Knight', 'Unshaven Angler', 'Tornado Wall', 'Terraforming', 'Smashing Ground', 'Creature Swap', 'Sakuretsu Armor', 'Mirror Force'] },
  penguin: { id: 93920745, name: 'Penguin Soldier', two: ['Penguin’s', 'Ice Shop'], they: ['he', 'his'], say: 'Fresh cards, straight off the ice.', lose: 'Stay cool. And no refunds.' },
  cure: { id: 85802526, name: 'Cure Mermaid', two: ['Cure', 'Mermaid'], they: ['she', 'her'], say: 'Rest first. You will need it.', win: 'Sit down. I will patch you up.', lose: 'Look at that. Not even a scratch.',
    deck: ['Cure Mermaid', 'A Legendary Ocean', 'Mother Grizzly', 'Star Boy', 'Mermaid Knight', 'Abyss Soldier', 'Aqua Spirit', 'Hydrogeddon', 'Tornado Wall', 'Salvage', 'Waboku', 'Draining Shield'] },
  beast: { id: 67371383, name: 'Amphibian Beast', two: ['Amphibian', 'Beast'], they: ['it', 'its'], say: 'This cave is taken. So are you.', win: 'Drag what is left into the deep.', lose: 'Go. Before I change my mind.',
    deck: ['Amphibian Beast', 'Mother Grizzly', 'A Legendary Ocean', 'Abyss Soldier', 'Giga Gagagigo', 'Gagagigo', 'Hydrogeddon', 'Creature Swap', 'Smashing Ground', 'Salvage', 'Bottomless Trap Hole', 'Sakuretsu Armor'] },
  orca: { id: 63120904, name: 'Orca Mega-Fortress of Darkness', short: 'Orca Fortress', two: ['Orca Mega-', 'Fortress'], they: ['it', 'its'], say: 'Intruder on deck. Load every gun.', win: 'Direct hit. Resume course.', lose: 'Hull breach. We are going down.',
    deck: ['Orca Mega-Fortress of Darkness', 'Torpedo Fish', 'Cannonball Spear Shellfish', 'A Legendary Ocean', 'Umi', 'Mother Grizzly', 'Abyss Soldier', 'Star Boy', 'Mermaid Knight', 'Terraforming', 'Smashing Ground', 'Tornado Wall', 'Mirror Force'] },
  suijin: { id: 98434877, name: 'Suijin', two: ['Suijin', ''], they: ['it', 'its'], say: 'Swing at me. The water swings back.', win: 'You hit the water. It hit back.', lose: 'First ripple in a hundred years.',
    deck: ['Suijin', 'Mother Grizzly', 'A Legendary Ocean', 'Abyss Soldier', 'Star Boy', 'Giga Gagagigo', 'Mobius the Frost Monarch', 'Soul Exchange', 'Book of Moon', 'Salvage', 'Dust Tornado', 'Mirror Force'] },
  levia: { id: 37721209, name: 'Levia-Dragon - Daedalus', short: 'Levia-Dragon', two: ['Levia-Dragon', 'Daedalus'], they: ['he', 'his'], say: 'One wave and this whole field is gone.', win: 'The sea takes back everything.', lose: 'The tide has turned. Go with it.',
    deck: ['Levia-Dragon - Daedalus', 'Umi', 'A Legendary Ocean', 'Ocean Dragon Lord - Neo-Daedalus', 'Mother Grizzly', 'Abyss Soldier', 'Mermaid Knight', 'Star Boy', 'Mobius the Frost Monarch', 'Terraforming', 'Salvage', 'Pot of Avarice', 'Tornado Wall', 'Mirror Force', 'Torrential Tribute'] },
  /* Sanctuary in the Sky */
  harp: { id: 80770678, name: 'Spirit of the Harp', short: 'the Harp', two: ['Spirit of', 'the Harp'], they: ['she', 'her'], say: 'Hush. The first song is about you.', win: 'You fell asleep before the chorus.', lose: 'Beautiful. I will write it down.',
    deck: ['Spirit of the Harp', 'Shining Angel', 'The Sanctuary in the Sky', 'Marshmallon', 'Dancing Fairy', 'Nova Summoner', 'Hysteric Fairy', 'Spirit of the Breeze', 'Mudora', 'Smashing Ground', 'Waboku', 'Draining Shield', 'Sakuretsu Armor'] },
  mars: { id: 91123920, name: 'The Agent of Force - Mars', short: 'Mars', two: ['Agent of Force', 'Mars'], they: ['he', 'his'], say: 'Stand back. The steel is still hot.', win: 'You bent. Good steel does not.', lose: 'Now that was a clean strike.',
    deck: ['The Agent of Force - Mars', 'The Sanctuary in the Sky', 'Shining Angel', 'Zeradias, Herald of Heaven', 'The Agent of Judgment - Saturn', 'Hysteric Fairy', 'Asura Priest', 'Terraforming', 'Mage Power', 'United We Stand', 'Axe of Despair', 'Draining Shield', 'Mirror Force'] },
  venus: { id: 64734921, name: 'The Agent of Creation - Venus', short: 'Venus', two: ['Venus’s', 'Orb Market'], they: ['she', 'her'], say: 'Look closely. Every orb holds a card.', lose: 'Carry it gently. They do crack.' },
  hysteric: { id: 21297224, name: 'Hysteric Fairy', two: ['Hysteric', 'Fairy'], they: ['she', 'her'], say: 'Lower your voice. I SAID LOWER IT.', win: 'Overdue. You know there is a fine.', lose: 'Fine, borrow it. Two weeks, no more.',
    deck: ['Hysteric Fairy', 'Shining Angel', 'Nova Summoner', 'Harvest Angel of Wisdom', 'Zolga', 'Gellenduo', 'Dancing Fairy', 'The Sanctuary in the Sky', 'Creature Swap', 'Book of Moon', 'Smashing Ground', 'Dust Tornado', 'Sakuretsu Armor'] },
  dunames: { id: 12493482, name: 'Dunames Dark Witch', two: ['Dunames', 'Dark Witch'], they: ['she', 'her'], say: 'The crowd paid to see a real fight.', win: 'Get up. The crowd wants more.', lose: 'Take a bow. They came for you now.',
    deck: ['Dunames Dark Witch', 'Shining Angel', 'Zolga', 'Harvest Angel of Wisdom', 'Asura Priest', 'Gellenduo', 'Guardian Angel Joan', 'Wingweaver', 'Cestus of Dagla', 'Smashing Ground', 'Creature Swap', 'Sakuretsu Armor', 'Mirror Force'] },
  saturn: { id: 91345518, name: 'The Agent of Judgment - Saturn', short: 'Saturn', two: ['Agent of Judgment', 'Saturn'], they: ['he', 'his'], say: 'The stars gave me your name tonight.', win: 'It was written. I did warn you.', lose: 'Strange. The stars said I would win.',
    deck: ['The Agent of Judgment - Saturn', 'The Sanctuary in the Sky', 'The Agent of Creation - Venus', 'Mystical Shine Ball', 'The Agent of Wisdom - Mercury', 'Zeradias, Herald of Heaven', 'Shining Angel', 'Hysteric Fairy', 'Soul Exchange', 'Terraforming', 'Book of Moon', 'Draining Shield', 'Bottomless Trap Hole'] },
  joan: { id: 68007326, name: 'Guardian Angel Joan', short: 'Joan', two: ['Guardian', 'Angel Joan'], they: ['she', 'her'], say: 'Let me bless you before you fall.', win: 'Rest now. You fought with heart.', lose: 'Go in peace. You have earned it.',
    deck: ['Guardian Angel Joan', 'Athena', 'Gellenduo', 'Shining Angel', 'Nova Summoner', 'Marshmallon', 'Hysteric Fairy', 'Wingweaver', 'Soul Exchange', 'Book of Moon', 'Smashing Ground', 'Miraculous Descent', 'Waboku', 'Mirror Force'] },
  parshath: { id: 18036057, name: 'Airknight Parshath', short: 'Parshath', two: ['Airknight', 'Parshath'], they: ['he', 'his'], say: 'Raise your guard. I cut through it.', win: 'It is a long way down from here.', lose: 'The sky is open. Fly well.',
    deck: ['Airknight Parshath', 'Neo-Parshath, the Sky Paladin', 'The Sanctuary in the Sky', 'Zeradias, Herald of Heaven', 'Shining Angel', 'Honest', 'Nova Summoner', 'Archlord Zerato', 'Hysteric Fairy', 'Majestic Mech - Ohka', 'Meltiel, Sage of the Sky', 'Bountiful Artemis', 'Creature Swap', 'Solemn Judgment', 'Mirror Force', 'Torrential Tribute'] },
  /* Necrovalley */
  gkspy: { id: 24317029, name: 'Gravekeeper\'s Spy', short: 'the Spy', two: ['Gravekeeper’s', 'Spy'], they: ['she', 'her'], say: 'I saw you coming from a mile away.', win: 'I know every step you took.', lose: 'Go on. The others are watching you.',
    deck: ['Gravekeeper\'s Spy', 'Gravekeeper\'s Guard', 'Gravekeeper\'s Assailant', 'Necrovalley', 'Gravekeeper\'s Spear Soldier', 'Gravekeeper\'s Curse', 'Gravekeeper\'s Cannonholder', 'Gravekeeper\'s Vassal', 'Rite of Spirit', 'Terraforming', 'Book of Moon', 'Smashing Ground', 'Sakuretsu Armor', 'Trap Hole'] },
  gkspear: { id: 63695531, name: 'Gravekeeper\'s Spear Soldier', short: 'the Spear Soldier', two: ['Gravekeeper’s', 'Spear Soldier'], they: ['he', 'his'], say: 'Hiding behind a shield? Try it.', win: 'Turn around. The gate stays shut.', lose: 'The gate is open. Walk quickly.',
    deck: ['Gravekeeper\'s Spear Soldier', 'Necrovalley', 'Gravekeeper\'s Assailant', 'Gravekeeper\'s Spy', 'Gravekeeper\'s Cannonholder', 'Gravekeeper\'s Curse', 'Gravekeeper\'s Vassal', 'Gravekeeper\'s Guard', 'Rush Recklessly', 'Terraforming', 'Mage Power', 'Smashing Ground', 'Dust Tornado', 'Bottomless Trap Hole', 'Mirror Force'] },
  wdjatman: { id: 51351302, name: 'A Man with Wdjat', short: 'Wdjat', two: ['A Man', 'with Wdjat'], they: ['he', 'his'], say: 'I know which card you want.', lose: 'I saw you picking that one.' },
  pturtle: { id: 77044671, name: 'Pyramid Turtle', two: ['Pyramid', 'Turtle'], they: ['it', 'its'], say: 'Climb up. The dead are riding along.', win: 'Slow and steady. You should try it.', lose: 'You broke my back. Mind the dust.',
    deck: ['Pyramid Turtle', 'Ryu Kokki', 'Vampire Lord', 'Regenerating Mummy', 'Royal Keeper', 'Des Lacooda', 'Poison Mummy', 'Spirit Reaper', 'Giant Axe Mummy', 'Book of Life', 'Call of the Mummy', 'Creature Swap', 'Smashing Ground', 'Sakuretsu Armor', 'Torrential Tribute'] },
  gsphinx: { id: 40659562, name: 'Guardian Sphinx', two: ['Guardian', 'Sphinx'], they: ['it', 'its'], say: 'Answer my riddle or go home.', win: 'Wrong answer. Think it over.', lose: 'Nobody has ever solved that one.',
    deck: ['Guardian Sphinx', 'Hieracosphinx', 'Medusa Worm', 'Golem Sentry', 'Guardian Statue', 'Moai Interceptor Cannons', 'Giant Rat', 'Criosphinx', 'Giant Soldier of Stone', 'Lost Guardian', 'Book of Moon', 'Shifting Shadows', 'Smashing Ground', 'Mirror Force', 'Torrential Tribute'] },
  mkjackal: { id: 98745000, name: 'Mystical Knight of Jackal', short: 'the Jackal Knight', two: ['Mystical Knight', 'of Jackal'], they: ['he', 'his'], say: 'Your heart goes on the scale first.', win: 'Too heavy. You are full of doubt.', lose: 'Light as a feather. You may pass.',
    deck: ['Mystical Knight of Jackal', 'Mother Grizzly', 'Vorse Raider', 'Enraged Battle Ox', 'Ghost Knight of Jackal', 'Horus\' Servant', 'Pitch-Black Warwolf', 'Nin-Ken Dog', 'Big Shield Gardna', 'Mage Power', 'Axe of Despair', 'Enemy Controller', 'Smashing Ground', 'Dust Tornado', 'Mirror Force'] },
  spharaoh: { id: 25343280, name: 'Spirit of the Pharaoh', short: 'the Pharaoh', two: ['Spirit of', 'the Pharaoh'], they: ['he', 'his'], say: 'I slept for ages. Then you knocked.', win: 'Good. Now let me sleep.', lose: 'Rule well. I am going to bed.',
    deck: ['The First Sarcophagus', 'Spirit of the Pharaoh', 'The Second Sarcophagus', 'The Third Sarcophagus', 'Pharaoh\'s Servant', 'Pharaonic Protector', 'Royal Keeper', 'Spirit Reaper', 'Pyramid Turtle', 'Skull Servant', 'Regenerating Mummy', 'Sakuretsu Armor', 'Smashing Ground', 'Book of Life', 'Call of the Haunted', 'Mirror Force'] },
  chief: { id: 62473983, name: 'Gravekeeper\'s Chief', two: ['Gravekeeper’s', 'Chief'], they: ['he', 'his'], say: 'No one robs a tomb in my valley.', win: 'The tombs stay shut. Go home.', lose: 'The valley respects you. So do I.',
    deck: ['Gravekeeper\'s Chief', 'Necrovalley', 'Gravekeeper\'s Spy', 'Gravekeeper\'s Assailant', 'Gravekeeper\'s Spear Soldier', 'Gravekeeper\'s Guard', 'Gravekeeper\'s Commandant', 'Gravekeeper\'s Curse', 'Gravekeeper\'s Cannonholder', 'Royal Tribute', 'Rite of Spirit', 'Terraforming', 'Book of Moon', 'Smashing Ground', 'Bottomless Trap Hole', 'Mirror Force', 'Torrential Tribute'] },
  /* Pandemonium */
  pawn: { id: 73219648, name: 'Vilepawn Archfiend', short: 'Vilepawn', two: ['Vilepawn', 'Archfiend'], they: ['he', 'his'], say: 'Small steps. I still reach the end.', win: 'The front row held. Tell the king.', lose: 'Fine. Pawns are made to be lost.',
    deck: ['Vilepawn Archfiend', 'Pandemonium', 'Shadowknight Archfiend', 'Archfiend Soldier', 'Giant Germ', 'Terrorking Archfiend', 'Giant Orc', 'Newdoria', 'Sangan', 'Terraforming', 'Creature Swap', 'Smashing Ground', 'Sakuretsu Armor', 'Mirror Force'] },
  desrook: { id: 72192100, name: 'Desrook Archfiend', short: 'Desrook', two: ['Desrook', 'Archfiend'], they: ['it', 'its'], say: 'I can see every road from up here.', win: 'Down you go. Mind the stairs.', lose: 'My tower. Do you know what it cost?',
    deck: ['Desrook Archfiend', 'Terrorking Archfiend', 'Pandemonium', 'Archfiend Soldier', 'Shadowknight Archfiend', 'Giant Orc', 'Goblin Attack Force', 'Skull Archfiend of Lightning', 'Summoned Skull', 'Newdoria', 'Mage Power', 'United We Stand', 'Terraforming', 'Bottomless Trap Hole', 'Mirror Force'] },
  lajinn: { id: 97590747, name: 'La Jinn the Mystical Genie of the Lamp', short: 'La Jinn', two: ['La Jinn’s', 'Lamps'], they: ['he', 'his'], say: 'No wishes today. Only cards.', lose: 'Granted. That was your only wish.' },
  bishop: { id: 35798491, name: 'Darkbishop Archfiend', short: 'Darkbishop', two: ['Darkbishop', 'Archfiend'], they: ['he', 'his'], say: 'I already know your next move.', win: 'Check. Set the pieces up again.', lose: 'I did not see that diagonal.',
    deck: ['Darkbishop Archfiend', 'Terrorking Archfiend', 'Pandemonium', 'Archfiend Soldier', 'Wall of Illusion', 'Shadowknight Archfiend', 'Newdoria', 'Night Assailant', 'Sangan', 'Book of Moon', 'Creature Swap', 'Sakuretsu Armor', 'Trap Hole', 'Torrential Tribute'] },
  shknight: { id: 9603356, name: 'Shadowknight Archfiend', short: 'Shadowknight', two: ['Shadowknight', 'Archfiend'], they: ['he', 'his'], say: 'I ride for the king. Out of my way.', win: 'Cut down in a single pass.', lose: 'The king will hear about you.',
    deck: ['Shadowknight Archfiend', 'Giant Orc', 'Goblin Attack Force', 'Archfiend Soldier', 'Pandemonium', 'Terrorking Archfiend', 'Slate Warrior', 'Opticlops', 'Beast of Talwar', 'Axe of Despair', 'Mage Power', 'Enemy Controller', 'Smashing Ground', 'Dust Tornado', 'Mirror Force'] },
  queen: { id: 8581705, name: 'Infernalqueen Archfiend', short: 'Infernalqueen', two: ['Infernalqueen', 'Archfiend'], they: ['she', 'her'], say: 'Careful. My roses have teeth.', win: 'Such a pretty little defeat.', lose: 'Go on up. He hates to be kept waiting.',
    deck: ['Infernalqueen Archfiend', 'Terrorking Archfiend', 'Archfiend Soldier', 'Pandemonium', 'Shadowknight Archfiend', 'Desrook Archfiend', 'Dark Ruler Ha Des', 'Giant Orc', 'Newdoria', 'Mystic Tomato', 'Soul Exchange', 'Book of Moon', 'Terraforming', 'Sakuretsu Armor', 'Mirror Force'] },
  terror: { id: 35975813, name: 'Terrorking Archfiend', short: 'Terrorking', two: ['Terrorking', 'Archfiend'], they: ['he', 'his'], say: 'Kneel. You are on my board now.', win: 'The king still stands. You do not.', lose: 'Checkmate. You played it well.',
    deck: ['Terrorking Archfiend', 'Archfiend Soldier', 'Infernalqueen Archfiend', 'Dark Ruler Ha Des', 'Pandemonium', 'Shadowknight Archfiend', 'Desrook Archfiend', 'Archfiend of Gilfer', 'Mystic Tomato', 'Sangan', 'Enemy Controller', 'Smashing Ground', 'Terraforming', 'Bottomless Trap Hole', 'Mirror Force', 'Torrential Tribute'] },
  skull: { id: 70781052, name: 'Summoned Skull', two: ['Summoned', 'Skull'], they: ['he', 'his'], say: 'You should have stayed downstairs.', win: 'Lightning always finds someone.', lose: 'Listen. The storm has stopped.',
    deck: ['Summoned Skull', 'Skull Archfiend of Lightning', 'Terrorking Archfiend', 'Archfiend Soldier', 'Archfiend of Gilfer', 'Dark Ruler Ha Des', 'Beast of Talwar', 'Giant Germ', 'Mystic Tomato', 'Sangan', 'Newdoria', 'Soul Exchange', 'Creature Swap', 'Smashing Ground', 'Bottomless Trap Hole', 'Mirror Force', 'Torrential Tribute'] },
  /* Magical Citadel */
  swhite: { id: 46363422, name: 'Skilled White Magician', short: 'the White Magician', two: ['Skilled', 'White Magician'], they: ['he', 'his'], say: 'Welcome. Do not touch the orbs.', win: 'A fair duel. Come back when ready.', lose: 'Well cast. They are waiting upstairs.',
    deck: ['Skilled White Magician', 'Silent Magician LV4', 'Rogue Doll', 'Chaos Command Magician', 'Maha Vailo', 'Royal Magical Library', 'Magician of Faith', 'Maiden of the Moonlight', 'Mage Power', 'Smashing Ground', 'Book of Moon', 'Nobleman of Crossout', 'Sakuretsu Armor'] },
  sdark: { id: 73752131, name: 'Skilled Dark Magician', short: 'the Skilled Magician', two: ['Skilled', 'Dark Magician'], they: ['he', 'his'], say: 'Three Spells. That is all I need.', win: 'One, two, three. You lose.', lose: 'You counted faster than I did.',
    deck: ['Skilled Dark Magician', 'Dark Magician', 'Dark Elf', 'Kycoo the Ghost Destroyer', 'Magical Marionette', 'Apprentice Magician', 'Old Vindictive Magician', 'Thousand Knives', 'Dark Magic Attack', 'Dark Magic Curtain', 'Book of Moon', 'Smashing Ground', 'Magic Cylinder', 'Mirror Force'] },
  faith: { id: 31560081, name: 'Magician of Faith', short: 'the Magician', two: ['Moon', 'Shop'], they: ['she', 'her'], say: 'Lost a Spell? I know where it went.', lose: 'Use it well. I can always find it.' },
  dmgirl: { id: 38033121, name: 'Dark Magician Girl', two: ['Dark Magician', 'Girl'], they: ['she', 'her'], say: 'Beat me first. Then my teacher.', win: 'Did you see that? Master, I won.', lose: 'Aw. Tell my teacher I tried.',
    deck: ['Dark Magician Girl', 'Dark Magician', 'Skilled Dark Magician', 'Gemini Elf', 'Apprentice Magician', 'Magician of Faith', 'Injection Fairy Lily', 'Rogue Doll', 'Sage\'s Stone', 'Mage Power', 'Shrink', 'Enemy Controller', 'Smashing Ground', 'Sakuretsu Armor'] },
  breaker: { id: 71413901, name: 'Breaker the Magical Warrior', short: 'Breaker', two: ['Breaker the', 'Magical Warrior'], they: ['he', 'his'], say: 'I break Spells, Traps and doors.', win: 'Broken. Who is next?', lose: 'That was my good shield.',
    deck: ['Breaker the Magical Warrior', 'Gemini Elf', 'Skilled Dark Magician', 'Blast Magician', 'Neo the Magic Swordsman', 'Magical Marionette', 'Apprentice Magician', 'Royal Magical Library', 'Mage Power', 'United We Stand', 'Rush Recklessly', 'Smashing Ground', 'Dust Tornado', 'Bottomless Trap Hole', 'Mirror Force'] },
  smagician: { id: 72443568, name: 'Silent Magician LV8', short: 'Silent Magician', two: ['Silent', 'Magician LV8'], they: ['she', 'her'], say: '. . . Your move.', win: '. . . Too loud.', lose: '. . . Well played.',
    deck: ['Silent Magician LV4', 'Silent Magician LV8', 'Level Up!', 'Skilled White Magician', 'Rogue Doll', 'Old Vindictive Magician', 'Maha Vailo', 'Magician of Faith', 'Chaos Command Magician', 'Swords of Revealing Light', 'Book of Moon', 'Smashing Ground', 'Magic Drain', 'Sakuretsu Armor'] },
  blackchaos: { id: 30208479, name: 'Magician of Black Chaos', short: 'Black Chaos', two: ['Magician of', 'Black Chaos'], they: ['he', 'his'], say: 'The ritual is one duelist short.', win: 'Thank you. The ritual is complete.', lose: 'You broke the circle. Step back.',
    deck: ['Magician of Black Chaos', 'Black Magic Ritual', 'Manju of the Ten Thousand Hands', 'Senju of the Thousand Hands', 'Sonic Bird', 'Dark Magician', 'Skilled Dark Magician', 'Dark Elf', 'Kycoo the Ghost Destroyer', 'Chaos Sorcerer', 'Apprentice Magician', 'Soul Exchange', 'Smashing Ground', 'Book of Moon', 'Mirror Force', 'Torrential Tribute'] },
  dmagician: { id: 46986414, name: 'Dark Magician', two: ['Dark', 'Magician'], they: ['he', 'his'], say: 'Show me what you have learned.', win: 'Study more. The door stays open.', lose: 'The Citadel has a new master.',
    deck: ['Dark Magician', 'Dark Magician of Chaos', 'Dark Magician Girl', 'Skilled Dark Magician', 'Breaker the Magical Warrior', 'Apprentice Magician', 'Magical Marionette', 'Old Vindictive Magician', 'Chaos Sorcerer', 'Royal Magical Library', 'Sage\'s Stone', 'Thousand Knives', 'Dark Magic Attack', 'Dark Magic Curtain', 'Book of Moon', 'Smashing Ground', 'Magic Cylinder', 'Mirror Force', 'Torrential Tribute'] },
  /* Toon World */
  tgator: { id: 59383041, name: 'Toon Alligator', two: ['Toon', 'Alligator'], they: ['he', 'his'], say: 'Nice axe, right? Come closer.', win: 'Chop chop. Turn the page.', lose: 'Hey. You bent my page.',
    deck: ['Toon Alligator', 'Toon Masked Sorcerer', 'Toon Cannon Soldier', 'Masked Sorcerer', 'Gemini Elf', 'Enchanting Mermaid', 'Toon Table of Contents', 'Rush Recklessly', 'Smashing Ground', 'Waboku', 'Sakuretsu Armor'] },
  tmermaid: { id: 65458948, name: 'Toon Mermaid', two: ['Toon', 'Mermaid'], they: ['she', 'her'], say: 'Paper waves. Very real arrows.', win: 'Down you go. Mind the glue.', lose: 'You tore my sea. I need some tape.',
    deck: ['Toon Mermaid', 'Toon Gemini Elf', 'Toon Masked Sorcerer', 'Toon Cannon Soldier', 'Enchanting Mermaid', 'Toon Table of Contents', 'Shrink', 'Book of Moon', 'Smashing Ground', 'Dust Tornado', 'Sakuretsu Armor'] },
  ryuran: { id: 38369349, name: 'Manga Ryu-Ran', two: ['Manga', 'Ryu-Ran'], they: ['he', 'his'], say: 'Fresh eggs. No peeking inside.', lose: 'Careful. That one might hatch.' },
  tsorcerer: { id: 16392422, name: 'Toon Masked Sorcerer', short: 'Masked Sorcerer', two: ['Toon Masked', 'Sorcerer'], they: ['he', 'his'], say: 'Guess which face is the real one.', win: 'You kept looking at the mask.', lose: 'Fine. I have a mask for losing too.',
    deck: ['Toon Masked Sorcerer', 'Masked Sorcerer', 'Toon Gemini Elf', 'White Magical Hat', 'Toon Mermaid', 'Toon Table of Contents', 'Rush Recklessly', 'Book of Moon', 'Smashing Ground', 'Magic Cylinder', 'Waboku'] },
  tcannon: { id: 79875176, name: 'Toon Cannon Soldier', short: 'Cannon Soldier', two: ['Toon Cannon', 'Soldier'], they: ['he', 'his'], say: 'I always aim for the reader.', win: 'Right through the page.', lose: 'Out of ammo. Draw me some more.',
    deck: ['Toon Cannon Soldier', 'Cannon Soldier', 'Toon Goblin Attack Force', 'Toon Gemini Elf', 'Toon Masked Sorcerer', 'Toon Table of Contents', 'Limiter Removal', 'Smashing Ground', 'Enemy Controller', 'Ring of Destruction', 'Mirror Force', 'Sakuretsu Armor'] },
  tgemini: { id: 42386471, name: 'Toon Gemini Elf', two: ['Toon', 'Gemini Elf'], they: ['they', 'their'], say: 'Two of us and only one of you.', win: 'I won. No, I won.', lose: 'She started it. No, she did.',
    deck: ['Toon Gemini Elf', 'Gemini Elf', 'Toon Masked Sorcerer', 'Toon Mermaid', 'White Magical Hat', 'Toon Table of Contents', 'Mage Power', 'Shrink', 'Book of Moon', 'Smashing Ground', 'Sakuretsu Armor', 'Bottomless Trap Hole'] },
  tgoblin: { id: 15270885, name: 'Toon Goblin Attack Force', short: 'Toon Goblins', two: ['Toon Goblin', 'Attack Force'], they: ['they', 'their'], say: 'Charge first. Think about it later.', win: 'Wait, that worked?', lose: 'Everybody lie down. Nap time.',
    deck: ['Toon Goblin Attack Force', 'Goblin Attack Force', 'Toon Cannon Soldier', 'Toon Gemini Elf', 'Giant Orc', 'Toon Table of Contents', 'United We Stand', 'Mage Power', 'Rush Recklessly', 'Enemy Controller', 'Dust Tornado', 'Mirror Force'] },
  tdragon: { id: 53183600, name: 'Blue-Eyes Toon Dragon', two: ['Blue-Eyes', 'Toon Dragon'], they: ['he', 'his'], say: 'You made it to the last page.', win: 'The end. Read it again some time.', lose: 'Then you write the next one.',
    deck: ['Blue-Eyes Toon Dragon', 'Toon Gemini Elf', 'Toon Masked Sorcerer', 'Toon Goblin Attack Force', 'Toon Mermaid', 'Toon Cannon Soldier', 'Manga Ryu-Ran', 'Blue-Eyes White Dragon', 'Toon Table of Contents', 'Shrink', 'Book of Moon', 'Smashing Ground', 'Mirror Force', 'Torrential Tribute', 'Bottomless Trap Hole'] },
  /* Harpies’ Hunting Ground */
  hgirl: { id: 34100324, name: 'Harpie Girl', two: ['Harpie', 'Girl'], they: ['she', 'her'], say: 'I can fly. Well, almost.', win: 'Wait, I won? I won.', lose: 'My big sisters will hear about this.',
    deck: ['Harpie Girl', 'Harpie Lady 1', 'Birdface', 'Harpie Lady 3', 'Sonic Duck', 'Sky Scout', 'Faith Bird', 'Silpheed', 'Harpies\' Hunting Ground', 'Elegant Egotist', 'Rush Recklessly', 'Triangle Ecstasy Spark', 'Waboku', 'Sakuretsu Armor'] },
  birdface: { id: 45547649, name: 'Birdface', two: ['Birdface'], they: ['he', 'his'], say: 'I saw you way back at the gate.', win: 'Too slow. Fly on home.', lose: 'My feathers. Look at my feathers.',
    deck: ['Birdface', 'Harpie Lady 1', 'Cyber Harpie Lady', 'Harpie Lady Sisters', 'Sonic Bird', 'Slate Warrior', 'Sky Scout', 'Elegant Egotist', 'Harpies\' Hunting Ground', 'Follow Wind', 'Smashing Ground', 'Dust Tornado', 'Sakuretsu Armor'] },
  luckowl: { id: 23927567, name: 'An Owl of Luck', short: 'the Owl', two: ['An Owl', 'of Luck'], they: ['it', 'its'], say: 'Feeling lucky? Pick a card.', lose: 'Good luck. You will need it.' },
  hlady1: { id: 91932350, name: 'Harpie Lady 1', two: ['Harpie', 'Lady 1'], they: ['she', 'her'], say: 'Feel that? The wind is on my side.', win: 'Down you go. It is a long drop.', lose: 'Huh. The wind just turned.',
    deck: ['Harpie Lady 1', 'Cyber Harpie Lady', 'Birdface', 'Harpie Lady 3', 'Harpie Lady Sisters', 'Garuda the Wind Spirit', 'Elegant Egotist', 'Harpies\' Hunting Ground', 'Triangle Ecstasy Spark', 'Nobleman of Crossout', 'Gryphon Wing', 'Sakuretsu Armor', 'Hysteric Party'] },
  hlady3: { id: 54415063, name: 'Harpie Lady 3', two: ['Harpie', 'Lady 3'], they: ['she', 'her'], say: 'Attack me once. Then sit down.', win: 'Cannot feel your claws? Good.', lose: 'You kept your distance. Clever.',
    deck: ['Harpie Lady 3', 'Harpie Lady 1', 'Birdface', 'Slate Warrior', 'Spear Dragon', 'Winged Sage Falcos', 'Roc from the Valley of Haze', 'Harpies\' Hunting Ground', 'Elegant Egotist', 'Book of Moon', 'Enemy Controller', 'Mirror Force', 'Dust Tornado', 'Icarus Attack'] },
  cyberharpie: { id: 80316585, name: 'Cyber Harpie Lady', two: ['Cyber', 'Harpie Lady'], they: ['she', 'her'], say: 'New armor. Do not scratch it.', win: 'Not one scratch on me.', lose: 'You scratched it. I just bought it.',
    deck: ['Cyber Harpie Lady', 'Harpie Lady 1', 'Harpie Lady 3', 'Birdface', 'Harpie Lady Sisters', 'Harpie\'s Pet Dragon', 'Elegant Egotist', 'Harpies\' Hunting Ground', 'Harpie\'s Feather Duster', 'Smashing Ground', 'Shrink', 'Sakuretsu Armor', 'Bottomless Trap Hole'] },
  hsisters: { id: 12206212, name: 'Harpie Lady Sisters', two: ['Harpie Lady', 'Sisters'], they: ['they', 'their'], say: 'One of you. Three of us. Sounds fair.', win: 'We flipped a coin for who beat you.', lose: 'Which one of us lost that?',
    deck: ['Harpie Lady Sisters', 'Cyber Harpie Lady', 'Harpie Lady 1', 'Harpie Lady 3', 'Harpie\'s Pet Dragon', 'Slate Warrior', 'Elegant Egotist', 'Triangle Ecstasy Spark', 'Harpies\' Hunting Ground', 'Harpie\'s Feather Duster', 'United We Stand', 'Mirror Force', 'Hysteric Party'] },
  petdragon: { id: 52040216, name: 'Harpie’s Pet Dragon', two: ['Harpie’s', 'Pet Dragon'], they: ['it', 'its'], say: 'They let me off the chain for you.', win: 'Back to the nest. I am done here.', lose: 'You freed me. I owe you one.',
    deck: ['Harpie\'s Pet Dragon', 'Cyber Harpie Lady', 'Harpie Lady Sisters', 'Harpie Lady 1', 'Birdface', 'Slate Warrior', 'Harpie Lady 3', 'Harpie\'s Pet Baby Dragon', 'Luster Dragon', 'Spear Dragon', 'Elegant Egotist', 'Harpies\' Hunting Ground', 'Harpie\'s Feather Duster', 'Shrink', 'Mirror Force', 'Torrential Tribute', 'Bottomless Trap Hole', 'Icarus Attack'] },
  /* Dragon Ravine */
  speard: { id: 31553716, name: 'Spear Dragon', two: ['Spear', 'Dragon'], they: ['he', 'his'], say: 'I go right through your defense.', win: 'Told you. Straight through.', lose: 'I charged too far. Again.',
    deck: ['Spear Dragon', 'Luster Dragon', 'Cave Dragon', 'Masked Dragon', 'Twin-Headed Behemoth', 'Armed Dragon LV3', 'Kaiser Glider', 'Lizard Soldier', 'Stamping Destruction', 'Rush Recklessly', 'Mountain', 'Smashing Ground', 'Sakuretsu Armor', 'Dust Tornado'] },
  lusterd: { id: 11091375, name: 'Luster Dragon', two: ['Luster', 'Dragon'], they: ['he', 'his'], say: 'If it shines, it is mine.', win: 'Another pretty thing for my pile.', lose: 'Fine. Take one. Only one.',
    deck: ['Luster Dragon', 'Spear Dragon', 'Masked Dragon', 'Twin-Headed Behemoth', 'Kaiser Glider', 'Element Dragon', 'Red-Eyes Black Dragon', 'Troop Dragon', 'Stamping Destruction', 'Book of Moon', 'Shrink', 'Mountain', 'Bottomless Trap Hole', 'Sakuretsu Armor'] },
  lordd: { id: 17985575, name: 'Lord of D.', two: ['Lord', 'of D.'], they: ['he', 'his'], say: 'The dragons only bite if I ask.', lose: 'Good pick. They like you now.' },
  redeyes: { id: 74677422, name: 'Red-Eyes Black Dragon', short: 'Red-Eyes', two: ['Red-Eyes', 'Black Dragon'], they: ['he', 'his'], say: 'Red eyes see well in the dark.', win: 'You never saw me coming.', lose: 'The dark did not help me today.',
    deck: ['Red-Eyes Black Dragon', 'Black Dragon\'s Chick', 'Red-Eyes Darkness Dragon', 'Luster Dragon', 'Masked Dragon', 'Spear Dragon', 'Lord of D.', 'The Flute of Summoning Dragon', 'Inferno Fire Blast', 'Stamping Destruction', 'Foolish Burial', 'Monster Reborn', 'Call of the Haunted', 'Mirror Force'] },
  armedd: { id: 73879377, name: 'Armed Dragon LV7', short: 'Armed Dragon', two: ['Armed', 'Dragon LV7'], they: ['he', 'his'], say: 'Every drill in here still works.', win: 'Flat. All of it.', lose: 'You dented my good armor.',
    deck: ['Armed Dragon LV7', 'Armed Dragon LV5', 'Armed Dragon LV3', 'Masked Dragon', 'Luster Dragon', 'Spear Dragon', 'Twin-Headed Behemoth', 'Level Up!', 'Stamping Destruction', 'Lightning Vortex', 'Shrink', 'Sakuretsu Armor', 'Mirror Force', 'Call of the Haunted'] },
  tyrantd: { id: 94568601, name: 'Tyrant Dragon', two: ['Tyrant', 'Dragon'], they: ['he', 'his'], say: 'I attack twice. Count them.', win: 'That was only the first attack.', lose: 'Keep your gold. And some of mine.',
    deck: ['Tyrant Dragon', 'Luster Dragon', 'Masked Dragon', 'Spear Dragon', 'Kaiser Glider', 'Lord of D.', 'Twin-Headed Behemoth', 'The Flute of Summoning Dragon', 'Stamping Destruction', 'Super Rejuvenation', 'Enemy Controller', 'Burst Breath', 'Mirror Force', 'Bottomless Trap Hole'] },
  horusd: { id: 48229808, name: 'Horus the Black Flame Dragon LV8', short: 'Horus', two: ['Horus the Black', 'Flame Dragon LV8'], they: ['he', 'his'], say: 'Your Spells stop at my door.', win: 'The black flame is still burning.', lose: 'You put out my flame. How?',
    deck: ['Horus the Black Flame Dragon LV8', 'Horus the Black Flame Dragon LV6', 'Horus the Black Flame Dragon LV4', 'Masked Dragon', 'Luster Dragon', 'Spear Dragon', 'Mirage Dragon', 'Level Up!', 'Stamping Destruction', 'Mystical Space Typhoon', 'Royal Decree', 'Sakuretsu Armor', 'Mirror Force', 'Call of the Haunted'] },
  blueeyes: { id: 89631139, name: 'Blue-Eyes White Dragon', short: 'Blue-Eyes', two: ['Blue-Eyes', 'White Dragon'], they: ['he', 'his'], say: 'Few ever climb this high.', win: 'The ravine is still mine.', lose: 'Then the ravine is yours.',
    deck: ['Blue-Eyes White Dragon', 'Kaibaman', 'Lord of D.', 'Luster Dragon', 'Masked Dragon', 'Spear Dragon', 'Kaiser Glider', 'Tyrant Dragon', 'Twin-Headed Behemoth', 'Blue-Eyes Shining Dragon', 'The Flute of Summoning Dragon', 'Burst Stream of Destruction', 'Stamping Destruction', 'Monster Reborn', 'Shrink', 'Enemy Controller', 'Mirror Force', 'Call of the Haunted', 'Bottomless Trap Hole', 'Torrential Tribute'] },
  /* Sogen */
  mcaptain: { id: 2460565, name: 'Marauding Captain', short: 'the Captain', two: ['Marauding', 'Captain'], they: ['he', 'his'], say: 'Nobody in my army fights alone.', win: 'That is what an army is for.', lose: 'Good fight. My army will remember.',
    deck: ['Marauding Captain', 'Command Knight', 'D.D. Assailant', 'Freed the Brave Wanderer', 'Warrior Dai Grepher', 'D.D. Warrior Lady', 'Exiled Force', 'Blade Knight', 'Reinforcement of the Army', 'The A. Forces', 'The Warrior Returning Alive', 'Fissure', 'Sakuretsu Armor', 'Dust Tornado'] },
  celticg: { id: 91152256, name: 'Celtic Guardian', two: ['Celtic', 'Guardian'], they: ['he', 'his'], say: 'Big monsters do not worry me.', win: 'See? Size is not everything.', lose: 'All right. That one worried me.',
    deck: ['Celtic Guardian', 'Obnoxious Celtic Guard', 'Axe Raider', 'Warrior Dai Grepher', 'Amazoness Paladin', 'Big Shield Gardna', 'Mystic Swordsman LV4', 'Wodan the Resident of the Forest', 'Lightning Blade', 'Rush Recklessly', 'Sogen', 'Smashing Ground', 'Sakuretsu Armor', 'Trap Hole'] },
  hunter7: { id: 1525329, name: 'The Hunter with 7 Weapons', short: 'the Hunter', two: ['The Hunter', 'with 7 Weapons'], they: ['he', 'his'], say: 'Seven weapons. All for sale.', lose: 'Good pick. Six left.' },
  gearfried: { id: 423705, name: 'Gearfried the Iron Knight', short: 'Gearfried', two: ['Gearfried', 'the Iron Knight'], they: ['he', 'his'], say: 'I break every sword they hand me.', win: 'Nothing gets through this iron.', lose: 'You put a dent in me. Nice work.',
    deck: ['Gearfried the Iron Knight', 'Gearfried the Swordmaster', 'Release Restraint', 'Dark Blade', 'Goblin Attack Force', 'Command Knight', 'D.D. Assailant', 'Axe Raider', 'Reinforcement of the Army', 'Smashing Ground', 'Shrink', 'Mystical Space Typhoon', 'Mirror Force', 'Bottomless Trap Hole'] },
  flamesm: { id: 45231177, name: 'Flame Swordsman', two: ['Flame', 'Swordsman'], they: ['he', 'his'], say: 'Careful. This sword is still hot.', win: 'I told you it was hot.', lose: 'You put out my fire.',
    deck: ['Flame Swordsman', 'Polymerization', 'Flame Manipulator', 'Masaki the Legendary Swordsman', 'Command Knight', 'Goblin Attack Force', 'Blade Knight', 'D.D. Assailant', 'Fusion Sage', 'Reinforcement of the Army', 'Salamandra', 'Smashing Ground', 'Mirror Force', 'Sakuretsu Armor'] },
  gaiak: { id: 6368038, name: 'Gaia The Fierce Knight', short: 'Gaia', two: ['Gaia The', 'Fierce Knight'], they: ['he', 'his'], say: 'We only know one speed.', win: 'You blinked. We were already there.', lose: 'For once, we were too slow.',
    deck: ['Gaia The Fierce Knight', 'Swift Gaia the Fierce Knight', 'Marauding Captain', 'Blade Knight', 'Goblin Attack Force', 'Chaosrider Gustaph', 'Freed the Matchless General', 'D.D. Assailant', 'Spiral Spear Strike', 'Enemy Controller', 'Monster Reborn', 'Book of Moon', 'Mirror Force', 'Call of the Haunted'] },
  bblader: { id: 78193831, name: 'Buster Blader', two: ['Buster', 'Blader'], they: ['he', 'his'], say: 'Got any dragons in that deck?', win: 'No dragons. I still had fun.', lose: 'No dragon ever hit me that hard.',
    deck: ['Buster Blader', 'Freed the Matchless General', 'Blade Knight', 'D.D. Survivor', 'Command Knight', 'Mataza the Zapper', 'Goblin Attack Force', 'D.D. Warrior Lady', 'Fusion Sword Murasame Blade', 'Reinforcement of the Army', 'Nobleman of Crossout', 'Smashing Ground', 'Bottomless Trap Hole', 'Mirror Force'] },
  blsoldier: { id: 5405694, name: 'Black Luster Soldier', two: ['Black Luster', 'Soldier'], they: ['he', 'his'], say: 'Many warriors came. I am still here.', win: 'Climb back up when you are ready.', lose: 'Then the mountain is yours.',
    deck: ['Black Luster Soldier', 'Black Luster Ritual', 'Manju of the Ten Thousand Hands', 'Senju of the Thousand Hands', 'Gaia The Fierce Knight', 'Sonic Bird', 'Buster Blader', 'D.D. Assailant', 'Blade Knight', 'Command Knight', 'Swift Gaia the Fierce Knight', 'Reinforcement of the Army', 'Monster Reborn', 'Enemy Controller', 'Smashing Ground', 'Nobleman of Crossout', 'Mirror Force', 'Call of the Haunted', 'Bottomless Trap Hole', 'Torrential Tribute'] }
};
export const duelists = () => Object.keys(monsters).filter(k => monsters[k].deck);
export const isMonster = d => typeof d === 'string' && !!monsters[d];
/* the shape the Gauntlet's duel code expects of an opponent */
export const face = d => { const m = monsters[d]; return m && { name: m.name, title: '', portrait: `assets/adventure/face-${m.id}.webp`, deck: {} }; };

/* ---------- places. hot: the object you can use. kind card, equip, rare and realm win a card (realm: a monster of the realm's own), perk a perk, hand an extra card in the next duel.
   cost: them1 (they open with one extra card), life (you lose a life), lp (you start 1,000 Life Points lower) ---------- */
export const places = {
  parlor: { name: 'The Parlor', sign: 'The Parlor', who: 'lady', hot: { t: 'Search her shelf', do: 'SEARCH THE SHELF', get: 'a free card', risk: 'she starts with 1 extra', kind: 'card', cost: 'them1' } },
  watch: { name: 'Night Watch', sign: 'Night Watch', who: 'patrician', hard: 1, hot: { t: 'Raid the rack', do: 'RAID THE RACK', get: 'an Equip Spell', risk: 'he starts with 1 extra', kind: 'equip', cost: 'them1' } },
  shop: { name: 'Coffin Shop', sign: 'Coffin Shop', who: 'seller', hot: { t: 'Break the chains', do: 'BREAK THE CHAINS', get: 'a rare card', risk: 'losing 1 life', kind: 'rare', cost: 'life' } },
  graves: { name: 'Old Graveyard', sign: 'Old Graveyard', who: 'master', hot: { t: 'Open the tomb', do: 'OPEN THE TOMB', get: 'a Zombie card', risk: 'he starts with 1 extra', kind: 'realm', cost: 'them1' } },
  gate: { name: 'Iron Gate', sign: 'Iron Gate', who: 'reaper', hard: 1, hot: { t: 'Force the chest', do: 'FORCE THE CHEST', get: '1 extra perk', risk: 'losing 1 life', kind: 'perk', cost: 'life' } },
  chapel: { name: 'The Chapel', sign: 'The Chapel', who: 'curse', hot: { t: 'Light the candles', do: 'LIGHT THEM', get: '1000 more LP next duel', risk: 'he starts with 1 extra', kind: 'lp', cost: 'them1' } },
  cata: { name: 'Catacombs', sign: 'Catacombs', who: 'kokki', hard: 1, hot: { t: 'Take the crown', do: 'TAKE THE CROWN', get: 'a rare card', risk: 'start 1000 LP lower', kind: 'rare', cost: 'lp' } },
  fire: { name: 'The campfire', sign: 'The campfire', rest: 1, two: ['The', 'campfire'], line: 'The castle is just ahead' },
  castle: { name: 'The castle', sign: 'The castle', who: 'lord', boss: 1, hot: { t: 'Drink the goblet', do: 'DRINK IT', get: '1 extra card in hand', risk: 'start 1000 LP lower', kind: 'hand', cost: 'lp' } },
  /* Legendary Ocean */
  shell: { name: 'Shell House', sign: 'Shell House', who: 'knight', hot: { t: 'Take the pearl', do: 'TAKE THE PEARL', get: 'a free card', risk: 'she starts with 1 extra', kind: 'card', cost: 'them1' } },
  wreck: { name: 'The Shipwreck', sign: 'The Shipwreck', who: 'fisher', hard: 1, hot: { t: 'Raid the harpoons', do: 'RAID THE HARPOONS', get: 'an Equip Spell', risk: 'he starts with 1 extra', kind: 'equip', cost: 'them1' } },
  ice: { name: 'Ice Shop', sign: 'Ice Shop', who: 'penguin', hot: { t: 'Break the ice', do: 'BREAK THE ICE', get: 'a rare card', risk: 'losing 1 life', kind: 'rare', cost: 'life' } },
  cove: { name: 'Healing Cove', sign: 'Healing Cove', who: 'cure', hot: { t: 'Drink the water', do: 'DRINK THE WATER', get: '1000 more LP next duel', risk: 'she starts with 1 extra', kind: 'lp', cost: 'them1' } },
  cave: { name: 'Black Cave', sign: 'Black Cave', who: 'beast', hard: 1, hot: { t: 'Rob the nest', do: 'ROB THE NEST', get: 'a WATER monster', risk: 'it starts with 1 extra', kind: 'realm', cost: 'them1' } },
  fort: { name: 'Iron Hull', sign: 'Iron Hull', who: 'orca', hot: { t: 'Crack the safe', do: 'CRACK THE SAFE', get: '1 extra perk', risk: 'losing 1 life', kind: 'perk', cost: 'life' } },
  shrine: { name: 'Water Shrine', sign: 'Water Shrine', who: 'suijin', hard: 1, hot: { t: 'Ring the bell', do: 'RING THE BELL', get: 'a rare card', risk: 'start 1000 LP lower', kind: 'rare', cost: 'lp' } },
  ruins: { name: 'Old Rotunda', sign: 'Old Rotunda', rest: 1, two: ['Old', 'Rotunda'], line: 'The palace is just ahead' },
  palace: { name: 'The palace', sign: 'The palace', who: 'levia', boss: 1, hot: { t: 'Touch the orb', do: 'TOUCH THE ORB', get: '1 extra card in hand', risk: 'start 1000 LP lower', kind: 'hand', cost: 'lp' } },
  /* Sanctuary in the Sky */
  pavilion: { name: 'Harp Pavilion', sign: 'Harp Pavilion', who: 'harp', hot: { t: 'Play the harp', do: 'PLAY THE HARP', get: 'a free card', risk: 'she starts with 1 extra', kind: 'card', cost: 'them1' } },
  forge: { name: 'The Forge', sign: 'The Forge', who: 'mars', hard: 1, hot: { t: 'Take the sword', do: 'TAKE THE SWORD', get: 'an Equip Spell', risk: 'he starts with 1 extra', kind: 'equip', cost: 'them1' } },
  market: { name: 'Orb Market', sign: 'Orb Market', who: 'venus', hot: { t: 'Break the orb', do: 'BREAK THE ORB', get: 'a rare card', risk: 'losing 1 life', kind: 'rare', cost: 'life' } },
  library: { name: 'The Library', sign: 'The Library', who: 'hysteric', hot: { t: 'Read the book', do: 'READ THE BOOK', get: 'a Fairy card', risk: 'she starts with 1 extra', kind: 'realm', cost: 'them1' } },
  arena: { name: 'The Arena', sign: 'The Arena', who: 'dunames', hard: 1, hot: { t: 'Claim the trophy', do: 'CLAIM THE TROPHY', get: '1 extra perk', risk: 'losing 1 life', kind: 'perk', cost: 'life' } },
  observatory: { name: 'Observatory', sign: 'Observatory', who: 'saturn', hot: { t: 'Read the stars', do: 'READ THE STARS', get: 'a rare card', risk: 'start 1000 LP lower', kind: 'rare', cost: 'lp' } },
  whitechapel: { name: 'White Chapel', sign: 'White Chapel', who: 'joan', hard: 1, hot: { t: 'Take the blessing', do: 'TAKE THE BLESSING', get: '1000 more LP next duel', risk: 'she starts with 1 extra', kind: 'lp', cost: 'them1' } },
  oldtemple: { name: 'Old Temple', sign: 'Old Temple', rest: 1, two: ['Old', 'Temple'], line: 'The sanctuary is just ahead' },
  sanctuary: { name: 'The sanctuary', sign: 'The sanctuary', who: 'parshath', boss: 1, hot: { t: 'Take the halo', do: 'TAKE THE HALO', get: '1 extra card in hand', risk: 'start 1000 LP lower', kind: 'hand', cost: 'lp' } },
  /* Necrovalley */
  lookout: { name: 'The Lookout', sign: 'The Lookout', who: 'gkspy', hot: { t: 'Take the map', do: 'TAKE THE MAP', get: 'a free card', risk: 'she starts with 1 extra', kind: 'card', cost: 'them1' } },
  garrison: { name: 'Guard Gate', sign: 'Guard Gate', who: 'gkspear', hard: 1, hot: { t: 'Take the spear', do: 'TAKE THE SPEAR', get: 'an Equip Spell', risk: 'he starts with 1 extra', kind: 'equip', cost: 'them1' } },
  tombshop: { name: 'Tomb Market', sign: 'Tomb Market', who: 'wdjatman', hot: { t: 'Open the coffin', do: 'OPEN THE COFFIN', get: 'a rare card', risk: 'losing 1 life', kind: 'rare', cost: 'life' } },
  pyramid: { name: 'The Pyramid', sign: 'The Pyramid', who: 'pturtle', hot: { t: 'Lift the scarab', do: 'LIFT THE SCARAB', get: 'an Earth monster', risk: 'it starts with 1 extra', kind: 'realm', cost: 'them1' } },
  sphinx: { name: 'The Sphinx', sign: 'The Sphinx', who: 'gsphinx', hard: 1, hot: { t: 'Read the riddle', do: 'READ THE RIDDLE', get: '1 extra perk', risk: 'losing 1 life', kind: 'perk', cost: 'life' } },
  jackal: { name: 'Jackal Hall', sign: 'Jackal Hall', who: 'mkjackal', hot: { t: 'Weigh your heart', do: 'WEIGH YOUR HEART', get: '1000 more LP next duel', risk: 'he starts with 1 extra', kind: 'lp', cost: 'them1' } },
  pharaoh: { name: 'Royal Tomb', sign: 'Royal Tomb', who: 'spharaoh', hard: 1, hot: { t: 'Take the mask', do: 'TAKE THE MASK', get: 'a rare card', risk: 'start 1000 LP lower', kind: 'rare', cost: 'lp' } },
  oasis: { name: 'The Oasis', sign: 'The Oasis', rest: 1, two: ['The', 'Oasis'], line: 'The temple is just ahead' },
  necrotemple: { name: 'The temple', sign: 'The temple', who: 'chief', boss: 1, hot: { t: 'Touch the eye', do: 'TOUCH THE EYE', get: '1 extra card in hand', risk: 'start 1000 LP lower', kind: 'hand', cost: 'lp' } },
  /* Pandemonium */
  post: { name: 'Guard Post', sign: 'Guard Post', who: 'pawn', hot: { t: 'Take the shield', do: 'TAKE THE SHIELD', get: 'a free card', risk: 'he starts with 1 extra', kind: 'card', cost: 'them1' } },
  rook: { name: 'Rook Tower', sign: 'Rook Tower', who: 'desrook', hard: 1, hot: { t: 'Take the helm', do: 'TAKE THE HELM', get: 'an Equip Spell', risk: 'it starts with 1 extra', kind: 'equip', cost: 'them1' } },
  bazaar: { name: 'Lamp Shop', sign: 'Lamp Shop', who: 'lajinn', hot: { t: 'Rub the lamp', do: 'RUB THE LAMP', get: 'a rare card', risk: 'losing 1 life', kind: 'rare', cost: 'life' } },
  mitre: { name: 'Dark Chapel', sign: 'Dark Chapel', who: 'bishop', hot: { t: 'Make a move', do: 'MAKE A MOVE', get: 'a Fiend card', risk: 'he starts with 1 extra', kind: 'realm', cost: 'them1' } },
  stable: { name: 'The Stables', sign: 'The Stables', who: 'shknight', hard: 1, hot: { t: 'Pull the sword', do: 'PULL THE SWORD', get: '1 extra perk', risk: 'losing 1 life', kind: 'perk', cost: 'life' } },
  thorns: { name: 'Thorn Palace', sign: 'Thorn Palace', who: 'queen', hot: { t: 'Take the crown', do: 'TAKE THE CROWN', get: 'a rare card', risk: 'start 1000 LP lower', kind: 'rare', cost: 'lp' } },
  king: { name: 'Throne Hall', sign: 'Throne Hall', who: 'terror', hard: 1, hot: { t: 'Drink the fire', do: 'DRINK THE FIRE', get: '1000 more LP next duel', risk: 'he starts with 1 extra', kind: 'lp', cost: 'them1' } },
  ribs: { name: 'The Rib Cage', sign: 'The Rib Cage', rest: 1, two: ['The', 'Rib Cage'], line: 'The keep is just ahead' },
  keep: { name: 'The keep', sign: 'The keep', who: 'skull', boss: 1, hot: { t: 'Grab the lightning', do: 'GRAB THE LIGHTNING', get: '1 extra card in hand', risk: 'start 1000 LP lower', kind: 'hand', cost: 'lp' } },
  /* Magical Citadel */
  whitehall: { name: 'White Tower', sign: 'White Tower', who: 'swhite', hot: { t: 'Hold the orb', do: 'HOLD THE ORB', get: 'a free card', risk: 'he starts with 1 extra', kind: 'card', cost: 'them1' } },
  darkkeep: { name: 'Storm Keep', sign: 'Storm Keep', who: 'sdark', hard: 1, hot: { t: 'Open the jar', do: 'OPEN THE JAR', get: '1 extra perk', risk: 'losing 1 life', kind: 'perk', cost: 'life' } },
  moonshop: { name: 'Moon Shop', sign: 'Moon Shop', who: 'faith', hot: { t: 'Open the book', do: 'OPEN THE BOOK', get: 'a rare card', risk: 'losing 1 life', kind: 'rare', cost: 'life' } },
  hathouse: { name: 'Hat House', sign: 'Hat House', who: 'dmgirl', hot: { t: 'Try on the hat', do: 'TRY ON THE HAT', get: 'a Spellcaster card', risk: 'she starts with 1 extra', kind: 'realm', cost: 'them1' } },
  armory: { name: 'The Armory', sign: 'The Armory', who: 'breaker', hard: 1, hot: { t: 'Take the shield', do: 'TAKE THE SHIELD', get: 'an Equip Spell', risk: 'he starts with 1 extra', kind: 'equip', cost: 'them1' } },
  silenthall: { name: 'Silent Hall', sign: 'Silent Hall', who: 'smagician', hot: { t: 'Ring the bell', do: 'RING THE BELL', get: '1000 more LP next duel', risk: 'she starts with 1 extra', kind: 'lp', cost: 'them1' } },
  blackspire: { name: 'Chaos Tower', sign: 'Chaos Tower', who: 'blackchaos', hard: 1, hot: { t: 'Feed the fire', do: 'FEED THE FIRE', get: 'a rare card', risk: 'start 1000 LP lower', kind: 'rare', cost: 'lp' } },
  oldlibrary: { name: 'The Library', sign: 'The Library', rest: 1, two: ['The', 'Library'], line: 'The great tower is just ahead' },
  greattower: { name: 'The Citadel', sign: 'The Citadel', who: 'dmagician', boss: 1, hot: { t: 'Take a counter', do: 'TAKE A COUNTER', get: '1 extra card in hand', risk: 'start 1000 LP lower', kind: 'hand', cost: 'lp' } },
  /* Toon World */
  swamphut: { name: 'Swamp Hut', sign: 'Swamp Hut', who: 'tgator', hot: { t: 'Pull the axe', do: 'PULL THE AXE', get: 'a free card', risk: 'he starts with 1 extra', kind: 'card', cost: 'them1' } },
  papersea: { name: 'Paper Sea', sign: 'Paper Sea', who: 'tmermaid', hard: 1, hot: { t: 'Take the pearl', do: 'TAKE THE PEARL', get: '1 extra perk', risk: 'losing 1 life', kind: 'perk', cost: 'life' } },
  eggshop: { name: 'Egg Shop', sign: 'Egg Shop', who: 'ryuran', hot: { t: 'Open the egg', do: 'OPEN THE EGG', get: 'a rare card', risk: 'losing 1 life', kind: 'rare', cost: 'life' } },
  daisytower: { name: 'Daisy Tower', sign: 'Daisy Tower', who: 'tsorcerer', hot: { t: 'Try the mask', do: 'TRY THE MASK', get: 'a Toon card', risk: 'he starts with 1 extra', kind: 'realm', cost: 'them1' } },
  cannonfort: { name: 'Cannon Fort', sign: 'Cannon Fort', who: 'tcannon', hard: 1, hot: { t: 'Light the fuse', do: 'LIGHT THE FUSE', get: 'a rare card', risk: 'start 1000 LP lower', kind: 'rare', cost: 'lp' } },
  twinspires: { name: 'Twin Spires', sign: 'Twin Spires', who: 'tgemini', hot: { t: 'Use the mirror', do: 'USE THE MIRROR', get: '1000 more LP next duel', risk: 'they start with 1 extra', kind: 'lp', cost: 'them1' } },
  helmethut: { name: 'Helmet Hut', sign: 'Helmet Hut', who: 'tgoblin', hard: 1, hot: { t: 'Take the club', do: 'TAKE THE CLUB', get: 'an Equip Spell', risk: 'they start with 1 extra', kind: 'equip', cost: 'them1' } },
  readingnook: { name: 'Reading Corner', sign: 'Reading Corner', rest: 1, two: ['Reading', 'Corner'], line: 'The castle is just ahead' },
  tooncastle: { name: 'Toon Castle', sign: 'Toon Castle', who: 'tdragon', boss: 1, hot: { t: 'Turn the page', do: 'TURN THE PAGE', get: '1 extra card in hand', risk: 'start 1000 LP lower', kind: 'hand', cost: 'lp' } },
  /* Harpies’ Hunting Ground */
  pinknest: { name: 'Pink Nest', sign: 'Pink Nest', who: 'hgirl', hot: { t: 'Open the box', do: 'OPEN THE BOX', get: 'a free card', risk: 'she starts with 1 extra', kind: 'card', cost: 'them1' } },
  goldcrest: { name: 'Gold Crest Tower', sign: 'Gold Crest Tower', who: 'birdface', hard: 1, hot: { t: 'Ring the gong', do: 'RING THE GONG', get: '1 extra perk', risk: 'losing 1 life', kind: 'perk', cost: 'life' } },
  hollowtree: { name: 'Hollow Tree', sign: 'Hollow Tree', who: 'luckowl', hot: { t: 'Spin the wheel', do: 'SPIN THE WHEEL', get: 'a rare card', risk: 'losing 1 life', kind: 'rare', cost: 'life' } },
  greenwing: { name: 'Green Wing House', sign: 'Green Wing House', who: 'hlady1', hot: { t: 'Crack the whip', do: 'CRACK THE WHIP', get: '1000 more LP next duel', risk: 'she starts with 1 extra', kind: 'lp', cost: 'them1' } },
  feathermill: { name: 'Feather Mill', sign: 'Feather Mill', who: 'hlady3', hard: 1, hot: { t: 'Use the grindstone', do: 'USE THE GRINDSTONE', get: 'an Equip Spell', risk: 'she starts with 1 extra', kind: 'equip', cost: 'them1' } },
  steelcage: { name: 'Steel Cage', sign: 'Steel Cage', who: 'cyberharpie', hot: { t: 'Look in the mirror', do: 'LOOK IN THE MIRROR', get: 'a WIND card', risk: 'she starts with 1 extra', kind: 'realm', cost: 'them1' } },
  threeroosts: { name: 'Three Roosts', sign: 'Three Roosts', who: 'hsisters', hard: 1, hot: { t: 'Break the locks', do: 'BREAK THE LOCKS', get: 'a rare card', risk: 'start 1000 LP lower', kind: 'rare', cost: 'lp' } },
  quietnest: { name: 'Quiet Nest', sign: 'Quiet Nest', rest: 1, two: ['Quiet', 'Nest'], line: 'The peak is just ahead' },
  dragonpeak: { name: 'Dragon Peak', sign: 'Dragon Peak', who: 'petdragon', boss: 1, hot: { t: 'Break the chain', do: 'BREAK THE CHAIN', get: '1 extra card in hand', risk: 'start 1000 LP lower', kind: 'hand', cost: 'lp' } },
  /* Dragon Ravine */
  spearpoint: { name: 'Spearpoint Tower', sign: 'Spearpoint Tower', who: 'speard', hot: { t: 'Pull out the spear', do: 'PULL OUT THE SPEAR', get: 'a free card', risk: 'he starts with 1 extra', kind: 'card', cost: 'them1' } },
  sapphirecave: { name: 'Sapphire Cave', sign: 'Sapphire Cave', who: 'lusterd', hard: 1, hot: { t: 'Take the sapphire', do: 'TAKE THE SAPPHIRE', get: '1 extra perk', risk: 'losing 1 life', kind: 'perk', cost: 'life' } },
  dragonflute: { name: 'Flute Hut', sign: 'Flute Hut', who: 'lordd', hot: { t: 'Play the flute', do: 'PLAY THE FLUTE', get: 'a rare card', risk: 'losing 1 life', kind: 'rare', cost: 'life' } },
  redeyedkeep: { name: 'Red-Eyed Keep', sign: 'Red-Eyed Keep', who: 'redeyes', hot: { t: 'Touch the red orb', do: 'TOUCH THE RED ORB', get: '1000 more LP next duel', risk: 'he starts with 1 extra', kind: 'lp', cost: 'them1' } },
  spikedfort: { name: 'Spiked Fort', sign: 'Spiked Fort', who: 'armedd', hard: 1, hot: { t: 'Start the drill', do: 'START THE DRILL', get: 'an Equip Spell', risk: 'he starts with 1 extra', kind: 'equip', cost: 'them1' } },
  tyranthall: { name: 'Tyrant’s Hall', sign: 'Tyrant’s Hall', who: 'tyrantd', hot: { t: 'Feed the furnace', do: 'FEED THE FURNACE', get: 'a Dragon card', risk: 'he starts with 1 extra', kind: 'realm', cost: 'them1' } },
  silverspire: { name: 'Silver Flame Spire', sign: 'Silver Flame Spire', who: 'horusd', hard: 1, hot: { t: 'Touch the black flame', do: 'TOUCH THE BLACK FLAME', get: 'a rare card', risk: 'start 1000 LP lower', kind: 'rare', cost: 'lp' } },
  hotspring: { name: 'Steam Hollow', sign: 'Steam Hollow', rest: 1, two: ['Steam', 'Hollow'], line: 'The white dragon is just above' },
  whitekeep: { name: 'White Dragon’s Keep', sign: 'White Dragon’s Keep', who: 'blueeyes', boss: 1, hot: { t: 'Take the blue orb', do: 'TAKE THE BLUE ORB', get: '1 extra card in hand', risk: 'start 1000 LP lower', kind: 'hand', cost: 'lp' } },
  /* Sogen */
  captaintent: { name: 'War Tent', sign: 'War Tent', who: 'mcaptain', hot: { t: 'Blow the war horn', do: 'BLOW THE WAR HORN', get: 'a free card', risk: 'he starts with 1 extra', kind: 'card', cost: 'them1' } },
  elvenlodge: { name: 'Elven Lodge', sign: 'Elven Lodge', who: 'celticg', hard: 1, hot: { t: 'Try on the helm', do: 'TRY ON THE HELM', get: '1 extra perk', risk: 'losing 1 life', kind: 'perk', cost: 'life' } },
  sevenweapons: { name: 'Weapon Stall', sign: 'Weapon Stall', who: 'hunter7', hot: { t: 'Spin the wheel', do: 'SPIN THE WHEEL', get: 'a rare card', risk: 'losing 1 life', kind: 'rare', cost: 'life' } },
  ironforge: { name: 'Iron Forge', sign: 'Iron Forge', who: 'gearfried', hard: 1, hot: { t: 'Strike the anvil', do: 'STRIKE THE ANVIL', get: 'an Equip Spell', risk: 'he starts with 1 extra', kind: 'equip', cost: 'them1' } },
  flamehall: { name: 'Flame Hall', sign: 'Flame Hall', who: 'flamesm', hot: { t: 'Pull out the sword', do: 'PULL OUT THE SWORD', get: '1000 more LP next duel', risk: 'he starts with 1 extra', kind: 'lp', cost: 'them1' } },
  lancestable: { name: 'Lance Stable', sign: 'Lance Stable', who: 'gaiak', hot: { t: 'Hit the target', do: 'HIT THE TARGET', get: 'a Warrior card', risk: 'he starts with 1 extra', kind: 'realm', cost: 'them1' } },
  slayershall: { name: 'Slayer’s Hall', sign: 'Slayer’s Hall', who: 'bblader', hard: 1, hot: { t: 'Touch the skull', do: 'TOUCH THE SKULL', get: 'a rare card', risk: 'start 1000 LP lower', kind: 'rare', cost: 'lp' } },
  barracks: { name: 'The Barracks', sign: 'The Barracks', rest: 1, two: ['The', 'Barracks'], line: 'One more gate after this' },
  blacklustergate: { name: 'Black Luster Gate', sign: 'Black Luster Gate', who: 'blsoldier', boss: 1, hot: { t: 'Touch the altar', do: 'TOUCH THE ALTAR', get: '1 extra card in hand', risk: 'start 1000 LP lower', kind: 'hand', cost: 'lp' } }
};

/* ---------- perks: [name, two short lines, the whole line, icon] ---------- */
export const perks = {
  /* the ones a run can start with: they shape your deck and your run, never the duel itself (Zack, 2026-12-25) */
  wide: ['Wide choice', ['Your first 3 picks show', '4 cards instead of 3'], 'cards'],
  fresh: ['Fresh picks', ['Change the cards of', 'a pick, 3 times'], 'hourglass'],
  cut: ['Clean cut', ['Drop 2 of your starter', 'cards after the draft'], 'stack'],
  rare: ['Rare find', ['Start with a Super Rare', 'or better for your deck'], 'star'],
  cash: ['Head start', ['Start with 60 Credits', 'to spend'], 'coins'],
  shop: ['Good customer', ['Cards in the shop', 'cost 25% less'], 'purse'],
  safe: ['Safety net', ['The first duel you lose', 'costs no life'], 'heart'],
  /* the ones you earn on the way */
  hp: ['Thick skin', ['Start every duel with', '500 more Life Points'], 'heart'],
  redraw: ['Second look', ['Redraw your opening hand', 'once every duel'], 'cards'],
  eye: ['Collector’s eye', ['Every win offers', '1 more card to pick from'], 'gem'],
  purse: ['Deep pockets', ['Every win pays', '30 more Credits'], 'purse'],
  bet: ['High roller', ['Side bets pay twice as much'], 'coins'],
  peek: ['Inside info', ['See the hand of Hard', 'opponents and bosses'], 'eye'],
  short: ['Bad reputation', ['Everyone starts with', '500 fewer Life Points'], 'skull'],
  cold: ['Cold start', ['Bosses open with', '1 card fewer'], 'ice'],
  grab: ['Pickpocket', ['They discard a random', 'card on their first turn'], 'mask'],
  sig: ['Signature card', ['Pick a card. It is in', 'every opening hand'], 'star'],
  limit: ['Past the limit', ['Choose a Limited card.', 'Get 1 extra copy'], 'stack'],
  heart: ['Last light', ['Once per run, survive', 'the loss that would end it'], 'candle']
};
export const has = (r, k) => !!r?.adventure?.items.includes(k);
export const needsCard = k => k === 'sig' || k === 'limit';

/* ---------- reasons to run it again: kept per profile on this device ---------- */
for (const [k, R] of Object.entries(realms)) for (const at of (R.road || []).flat()) places[at].realm = k;   // which realm a place is in
const BOOK = () => profileKey('lrplay:adventure:book2');
export function book() { let b = {}; try { b = JSON.parse(localStorage.getItem(BOOK()) || '{}') || {}; } catch { /* unreadable: start fresh */ } return { beat: b.beat || {}, clear: b.clear || {}, deal: b.deal || null, fin: b.fin || [], won: b.won || 0 }; }
const mark = fn => { const b = book(); fn(b); try { localStorage.setItem(BOOK(), JSON.stringify(b)); } catch { /* storage full: the run itself still plays */ } };
/* the perk a run starts with: 3 of them, dealt at random, none locked (Zack, 2026-12-25). They stay the same until a run begins, so leaving and coming back never deals new ones */
export const starts = ['wide', 'fresh', 'cut', 'rare', 'cash', 'shop', 'safe'];
export function deal() { const d = book().deal; if (d?.length === 3 && d.every(k => starts.includes(k))) return d; const n = shuffle([...starts]).slice(0, 3); mark(b => { b.deal = n; }); return n; }

/* ---------- the road ---------- */
/* the run grows (Zack, 2026-12-25): Life Points and deck size by realm. One length for everyone, single duels, bosses best of three */
export const LPS = [4000, 6000, 8000, 8000], SIZES = [20, 30, 40, 40], CORE = 8, PICKS = 12, SETS = 3;
export const LAST = LPS.length - 1, TOTAL = 16;   // four realms, four opponents each (Zack, 2026-12-25); with best-of-three bosses that is 20 to 24 duels
export const lastBoss = (r, s = r.road[r.stop]) => !!s?.boss && legOf(r) === LAST;   // beating it wins the run: no card, perk or sets after it
const legOf = r => Math.min(LPS.length - 1, r.adventure.leg || 0);
export const lpOf = r => LPS[legOf(r)], sizeOf = r => SIZES[legOf(r)], boOf = (r, s = r.road[r.stop]) => s?.boss ? 3 : 1;
export const STOPS = 6;   // stops in a realm, before the choice of the next one: road[0] is the choice of the first realm, then road[] holds STOPS + 1 entries for each realm the run has entered
const leg = (realm, l) => { let n = l * 4; return [...realms[realm].road.map((x, i) => { const stage = i < 2 ? 0 : i < 4 ? 1 : 2; if (Array.isArray(x)) return { realm, stage, n: ++n, d: null, fork: [...x] }; const p = places[x];
  return p.boss ? { realm, stage, n: ++n, at: x, d: p.who, boss: true } : p.rest ? { realm, stage, rest: 1, at: x } : { realm, stage, s: 'shop', at: x }; }), { realm, stage: 2, cross: true }]; };
export const local = k => (k + STOPS) % (STOPS + 1), baseOf = r => r.stop - local(r.stop);   // a stop's place in its own realm, and where that realm starts on the run's road
export function create(start) {
  mark(b => { delete b.deal; });
  return { road: [{ realm: null, stage: 0, cross: true }], tw: {}, adventure: { v: 8, leg: 0, ph: 'draft', picks: 0, sets: 0, realm: null, items: [starts.includes(start) ? start : 'cash'], look: null, used: {}, owe: 0, book: {} } };
}
/* what a shop's sign says (Coffin Shop), and anybody else's own name */
export const nameOf = mo => mo.deck ? mo.name : mo.two.join(' ');
export const current = r => r?.adventure?.v === 8;   // runs of the older builds can't continue
const st = r => r.road[r.stop];
export const atOf = r => st(r)?.at || r.adventure.look;
export const placeOf = r => places[atOf(r)] || null;
export const realmOf = r => realms[st(r)?.realm || r.adventure.realm];
export const committed = r => !st(r)?.fork || !!st(r).shut;
export const duelNo = r => { const n = r.road.slice(r.stop).find(s => s.n)?.n; return n || Math.min(TOTAL, Math.max(...r.road.map(s => s.n || 0)) + 1); };   // between realms: the duel that comes next
const set = (r, ph) => { r.adventure.ph = ph; save(r); return true; };
export const phase = (r, ph) => set(r, ph);

/* ---------- the draft: 12 times, one card out of three goes into the deck ---------- */
export function draftTake(r, id) { const a = r.adventure; if (a.ph !== 'draft' || !id || a.picks >= PICKS) return false; return batch(r, () => { r.deck.main.push(String(id)); a.picks++; return set(r, a.picks < PICKS ? 'draft' : has(r, 'cut') ? 'cut' : drafted(r)); }); }
/* the Extra Deck's first card comes right after the draft, in the pools that have one */
export const hasExtra = r => r.fmt === 'edison' || r.fmt === 'hat';
const drafted = r => hasExtra(r) ? 'extra' : 'cross';
/* id: the card you take, or null (nothing to offer, or nothing wanted) */
export function takeExtra(r, id) { const a = r.adventure; if (a.ph !== 'extra') return false; return batch(r, () => { if (id) r.deck.extra.push(String(id)); delete a.ex; return a.realm ? after(r) : set(r, 'cross'); }); }
export const exCost = (r, tier) => Math.ceil([0, 60, 150, 270][tier] * (has(r, 'shop') ? .75 : 1));
/* what the starting perk changes before the first duel. rare: the card Rare find brings, in place of a plain starter of its kind (gauntlet cards know which) */
export function outfit(r, core, rare) { const a = r.adventure; r.deck.main = core.map(String); if (rare) { r.deck.main[rare.at] = String(rare.id); a.rare = String(rare.id); } a.core = [...r.deck.main]; if (has(r, 'cash')) r.tickets += 60; if (has(r, 'fresh')) a.fresh = 3; return save(r) && true; }
export const drafts = r => has(r, 'wide') && r.adventure.picks < 3 ? 4 : 3;
export function freshen(r) { const a = r.adventure; if (a.ph !== 'draft' || !(a.fresh > 0)) return false; a.fresh--; a.turn = (a.turn || 0) + 1; save(r); return true; }
/* Clean cut: two different places in the starter list */
export function cutTwo(r, at) { const a = r.adventure; if (a.ph !== 'cut' || at?.length !== 2 || at[0] === at[1] || !at.every(i => a.core?.[i])) return false; return batch(r, () => { for (const i of at) { const j = r.deck.main.indexOf(a.core[i]); if (j >= 0) r.deck.main.splice(j, 1); } return set(r, drafted(r)); }); }
/* the sets a beaten boss leaves: three times, one set of three cards */
export function takeSet(r, ids) { const a = r.adventure; if (a.ph !== 'sets' || !(a.sets > 0) || !ids?.length) return false; return batch(r, () => { r.deck.main.push(...ids.map(String)); (a.got ||= []).push(...ids.map(String)); a.sets--; return after(r); }); }

/* walk up to a house. Until you duel or use something in the room, you can still turn around and take the other road */
export function enter(r, at) {
  const s = st(r), a = r.adventure; if (r.inDuel != null || a.ph !== 'map' || !s || !(s.at === at || s.fork?.includes(at) && !s.shut)) return false;
  return batch(r, () => { if (s.fork) { a.look = at; s.at = null; s.d = places[at].who; s.elite = !!places[at].hard; } return set(r, 'room'); });
}
export function leave(r) { const s = st(r), a = r.adventure; if (a.ph !== 'room' || s.fork && s.shut) return false; if (s.s || s.rest) return next(r); return batch(r, () => { if (s.fork) { a.look = null; s.d = null; s.elite = false; } return set(r, 'map'); }); }
export function shut(r) { const s = st(r); if (s?.fork && !s.shut) { s.at = r.adventure.look; s.shut = s.fork.find(x => x !== s.at); save(r); } }
export function next(r) { return batch(r, () => { const a = r.adventure; r.stop++; a.look = null; delete a.back; if (st(r)?.cross) { mark(b => { b.clear[a.realm] = (b.clear[a.realm] || 0) + 1; if (a.leg >= LAST) b.won++; }); if (a.leg >= LAST) { r.over = a.won = true; gxNote(r.gxId, true); } } return set(r, st(r)?.cross ? 'cross' : 'map'); }); }

/* ---------- the object in the room ---------- */
export function hotWhy(r) {   // why it can't be used, or null
  const h = placeOf(r)?.hot; if (!h || r.adventure.used[atOf(r)]) return 'used';
  if (h.cost === 'life' && r.lives < 2) return 'You need 2 lives for this';
  if (h.kind === 'perk' && !perkPool(r).length) return 'You have every perk'; return null;
}
export function useHot(r, card) {   // card: the rolled prize, when the object holds one
  const a = r.adventure, at = atOf(r), h = placeOf(r)?.hot; if (a.ph !== 'room' || hotWhy(r) || (!['perk', 'hand', 'lp'].includes(h.kind) && !card)) return false;
  return batch(r, () => { a.used[at] = 1; shut(r); const k = a.risk?.stop === r.stop ? a.risk : a.risk = { stop: r.stop };
    if (h.cost === 'life') r.lives--; if (h.cost === 'them1') k.them = 1; if (h.cost === 'lp') k.lp = -1000; if (h.kind === 'hand') k.me = 1; if (h.kind === 'lp') k.lp = 1000;
    a.back = 'room'; if (h.kind === 'perk') a.owe++; if (card) { a.take = String(card); a.from = 'hot'; } save(r); return h.kind === 'hand' || h.kind === 'lp' ? set(r, 'room') : after(r); });
}

/* ---------- what a duel starts with ---------- */
export function duelStart(r, stop) {
  const a = r.adventure, s = r.road[stop], R = realms[s.realm].rule, k = a.risk?.stop === stop ? a.risk : {}, big = s.boss || s.elite, lp = [lpOf(r), lpOf(r)], hand = [...(R.hand || [5, 5])];
  if (has(r, 'hp')) lp[0] += 500; if (has(r, 'short')) lp[1] -= 500; if (has(r, 'cold') && s.boss) hand[1]--;
  hand[0] += k.me || 0; hand[1] += k.them || 0; lp[0] += k.lp || 0;
  const out = { sr: 1, lpp: lp.map(n => Math.max(1000, n)), hand0: hand.map(n => Math.max(3, Math.min(8, n))) };
  for (const q of ['light', 'ward', 'tomb', 'rise', 'cast', 'toon', 'gust', 'hide', 'grass']) if (R[q]) out[q] = 1; if (has(r, 'peek') && big) { out.peek = [1, 0]; out.lay = 1; }   // a computer screen lays their hand out whole, beside the prompt
  if (has(r, 'redraw')) out.mull = 1; if (has(r, 'grab')) out.disc = [1, 1];
  if (has(r, 'sig') && a.sig && r.deck.main.map(String).includes(String(a.sig))) out.open = [+a.sig, 0];
  return out;
}

/* ---------- side bets: 25 Credits up, 75 back ---------- */
export const STAKE = 25;
export const payout = r => STAKE * (has(r, 'bet') ? 5 : 3);
export const BETS = { fast: ['Quick work', () => 'Win by turn 8', 'hourglass'], hp: ['Stay healthy', n => `Finish with ${n.toLocaleString('en-US')} LP or more`, 'heart'], solo: ['No help', () => 'Win without Hints', 'lamp'] };
export const betGoal = r => Math.max(1000, duelStart(r, r.stop).lpp[0] - 2000);
export const betOffer = r => st(r)?.d && r.tickets >= STAKE ? rollOnce(r, 'bets:' + r.stop, () => shuffle(Object.keys(BETS)).slice(0, 2)) : null;
export function setBet(r, k) { const a = r.adventure; if (r.inDuel != null) return false; if (!k) { delete a.bet; return save(r) && true; } if (!betOffer(r)?.includes(k)) return false; a.bet = { stop: r.stop, k, hp: betGoal(r) }; save(r); return true; }

/* ---------- the duel is over. x: { turns, hints, lp }. Returns the money lines the room shows ---------- */
export const PAY = { normal: 60, hard: 90, boss: 150 };
export const payOf = (r, s = st(r)) => (s.boss ? PAY.boss : (s.at ? places[s.at].hard : s.elite) ? PAY.hard : PAY.normal) + (has(r, 'purse') ? 30 : 0);
export function settle(r, won, x) {
  const a = r.adventure, s = st(r), b = a.bet?.stop === r.stop ? a.bet : null, lines = [];
  if (won) lines.push([s.boss ? 'Boss beaten' : 'Duel won', payOf(r, s)]);
  if (b) { const ok = won && (b.k === 'hp' ? (x.lp || 0) >= b.hp : b.k === 'fast' ? x.turns <= 8 : !x.hints); lines.push([ok ? 'Side bet won' : 'Side bet lost', ok ? payout(r) - STAKE : -Math.min(STAKE, r.tickets)]); delete a.bet; }
  const sum = lines.reduce((n, l) => n + l[1], 0); r.tickets = Math.max(0, r.tickets + sum); r.earned = (r.earned || 0) + Math.max(0, sum); a.lines = lines;
  if (won) { r.done[r.stop] = { won: true, turns: x.turns, hints: x.hints, at: s.at }; delete a.risk; a.back = 'next'; if (!lastBoss(r, s)) { if (s.elite || s.boss) a.owe++; if (s.boss) { a.sets = SETS; if (hasExtra(r)) a.ex = 1; } } mark(q => { q.beat[s.d] = (q.beat[s.d] || 0) + 1; }); a.ph = 'win'; }
  return lines;
}
/* a loss costs a life. What you risked in the room still counts on the next try */
export function lost(r) {
  const a = r.adventure; r.log.push({ stop: r.stop, lost: 'duel' }); a.saved = 0;
  if (has(r, 'safe') && !a.net) { a.net = 1; a.saved = 'safe'; return set(r, 'lost'); }
  r.lives = Math.max(0, r.lives - 1);
  if (!r.lives && has(r, 'heart') && !a.light) { a.light = 1; a.saved = 'heart'; r.lives = 1; }
  if (!r.lives) r.over = true; return set(r, 'lost');
}
export const retry = r => r.adventure.ph === 'lost' && !r.over && set(r, 'room');

/* ---------- cards you win: pick, then trade one out or keep both ---------- */
export function takePrize(r, id) { const a = r.adventure; if (a.ph !== 'win') return false; if (!id) return after(r); a.take = String(id); a.from = 'win'; return after(r); }
export function buy(r, id, cost, ex) { const a = r.adventure; if (a.ph !== 'room' || !st(r).s || a.bought?.stop === r.stop || r.tickets < cost) return false; return batch(r, () => { r.tickets -= cost; a.bought = { stop: r.stop, id: String(id) }; if (ex) { r.deck.extra.push(String(id)); return set(r, 'room'); } a.take = String(id); a.from = 'shop'; a.back = 'room'; return after(r); }); }
/* the stop before a boss (Zack, 2026-12-25): one of three things, once. shop: three more cards, buy one. drop: two cards leave your deck. life: one life back */
export const RESTS = { shop: ['Trade', ['See 3 more cards', 'and buy one'], 'coins'], drop: ['Travel light', ['Take 2 cards', 'out of your deck'], 'stack'], life: ['Rest', ['Get 1 life back', ''], 'heart'] };
export const livesOf = r => r.mode === 'hardcore' ? 1 : 3;
export function restWhy(r, k, cheapest = 0) { return k === 'life' ? r.lives >= livesOf(r) ? 'You have all your lives' : null : k === 'drop' ? r.deck.main.length < 12 ? 'Your deck is too small' : null : r.tickets < cheapest ? 'Not enough Credits' : null; }
export function rest(r, k, x) {   // x: the card bought { id, cost }, or the two places in the deck that leave
  const a = r.adventure, m = r.deck.main; if (a.ph !== 'room' || !st(r)?.rest || restWhy(r, k)) return false;
  if (k === 'drop' && (x?.length !== 2 || x[0] === x[1] || !x.every(i => m[i]))) return false; if (k === 'shop' && (!x?.id || r.tickets < x.cost)) return false;
  return batch(r, () => { a.back = 'next'; if (k === 'life') r.lives++; if (k === 'drop') for (const i of [...x].sort((p, q) => q - p)) { const [c] = m.splice(i, 1); (r.side.length < 15 ? r.side : r.binder).push(String(c)); } if (k === 'shop') { r.tickets -= x.cost; a.take = String(x.id); a.from = 'shop'; } return after(r); });
}
export function trade(r, out) {   // out: the card that leaves for the Side Deck, or null to keep both
  const a = r.adventure, m = r.deck.main, i = out == null ? -1 : m.findIndex(x => String(x) === String(out)); if (a.ph !== 'swap' || !a.take || out != null && i < 0) return false;
  return batch(r, () => { if (i >= 0) { const [c] = m.splice(i, 1); (r.side.length < 15 ? r.side : r.binder).push(String(c)); } m.push(a.take); (a.got ||= []).push(a.take); delete a.take; return after(r); });
}
/* what comes next: the card in hand, a perk that is owed, then the room or the road */
export function after(r) {
  const a = r.adventure; if (a.take) return set(r, 'swap'); if (a.want) return set(r, 'perkcard');
  if (a.owe > 0) { if (!a.offer) a.offer = shuffle(perkPool(r)).slice(0, 3); if (a.offer.length) return set(r, 'perk'); a.owe = 0; delete a.offer; }
  if (a.sets > 0) return set(r, 'sets'); if (a.ex) return set(r, 'extra');
  return a.back === 'room' ? set(r, 'room') : next(r);
}

/* ---------- perks ---------- */
let limited = () => true; export const configure = o => { limited = o.limited; };   // whether the deck holds a Limited card (gauntlet.js knows the list)
export const perkPool = r => Object.keys(perks).filter(k => !starts.includes(k) && !has(r, k) && !(k === 'heart' && r.mode === 'hardcore') && !(k === 'limit' && !limited(r)));
export function claim(r, k) { const a = r.adventure; if (a.ph !== 'perk' || !a.offer?.includes(k)) return false; a.items.push(k); a.owe--; delete a.offer; if (needsCard(k)) a.want = k; return after(r); }
export function giveCard(r, id) { const a = r.adventure, k = a.want; if (!k) return false; a[k] = String(id); if (k === 'limit') r.deck.main.push(String(id)); delete a.want; return after(r); }
export function begin(r) { const a = r.adventure; if (a.ph !== 'intro') return false; return set(r, 'map'); }

/* ---------- the next realm. The first three: two gates at random, never a realm this run has been through. The fourth: one gate, one of the final realms. A player
   goes through every final realm once before any comes back; from then on it is random (Zack, 2026-12-27). Its road is added to the run, and Life Points and decks grow ---------- */
const been = r => new Set(r.road.map(s => s.realm)), first = r => !r.adventure.realm, legNext = r => first(r) ? 0 : legOf(r) + 1;
export const lastGate = r => legNext(r) === LAST;
/* settled at the last gate, never before: it is a surprise, and a run that ends early uses none up */
export const finalOf = r => rollOnce(r, 'final', () => { const l = Object.keys(realms).filter(k => realms[k].built && realms[k].final), seen = book().fin, fresh = l.filter(k => !seen.includes(k)); return shuffle(fresh.length ? fresh : l)[0]; });
export const nextRealms = r => legNext(r) > LAST ? [] : rollOnce(r, 'realms:' + r.stop, () => { if (lastGate(r)) return [finalOf(r)]; const b = been(r), l = Object.keys(realms).filter(k => realms[k].built && !realms[k].final && !b.has(k)); return shuffle(l).slice(0, 2); });
export function choose(r, k) { const a = r.adventure; if (a.ph !== 'cross' || r.over || !nextRealms(r).includes(k)) return false;
  return batch(r, () => { a.leg = legNext(r); a.realm = k; a.look = null; delete a.risk; delete a.bet; delete a.back; if (realms[k].final) mark(b => { if (!b.fin.includes(k)) b.fin.push(k); }); r.road.push(...leg(k, a.leg)); r.stop++; return set(r, 'intro'); }); }
export const price = { c: 30, r: 40, s: 60, u: 90 };
/* prices rise with each realm, so what you win stays worth thinking about (2026-12-27: a run earned about 1,500 Credits and could only spend 500) */
export const DEAR = [1, 2, 3, 4], dear = r => DEAR[Math.min(3, r.adventure.leg || 0)];
export const costOf = (r, rarity) => Math.ceil(price[rarity] * dear(r) * (has(r, 'shop') ? .75 : 1));
/* beating a realm's boss for the first time wins its two duel boards; the screen after the duel shows them once */
export function boardsSeen(r) { if (!r.adventure.boards) return false; delete r.adventure.boards; save(r); return true; }
