/* Learn Retro computer player (first version 2026-11-20; Goat knowledge and the four levels 2026-11-24). Built on js/engine.js.
 For each decision it copies the duel (E.clone), tries every choice, plays the copy forward until the next free
 action, and scores the position. It never sees hidden cards: in every copy the opponent's hand, face-down cards
 and Deck are swapped for blank stand-ins, and its own Deck is shuffled, so it plays like a person who only knows what they can see.
 Levels: see LEVELS below (Beginner to Tournament). */
(function (root) {
'use strict';
const AI = {};
const E = () => root.EdisonEngine;
const I = () => E()._internal;
// BRAINS:BEGIN written by build/make_ai_brains.js from js/ai/edison.js and js/ai/goat.js (the format brains); do not edit here
const BRAINS = {
  edison: ({
  // cards worth more than their stats (in or out of the hand)
  value: { // cards worth more than their stats (in or out of the hand)
  'Heavy Storm': 1700, 'Mirror Force': 1600, 'Torrential Tribute': 1600, 'Solemn Judgment': 1500, 'Brain Control': 1400, 'Mystical Space Typhoon': 1100,
  'Bottomless Trap Hole': 1300, 'Dimensional Prison': 1200, 'Book of Moon': 1100, 'Dark Armed Dragon': 2600, 'Gorz the Emissary of Darkness': 1800,
  'Royal Oppression': 1300, 'Trap Dustshoot': 900, 'Dark Bribe': 1100, 'Icarus Attack': 1300, 'Raigeki Break': 1200, 'Allure of Darkness': 1100,
  'Gold Sarcophagus': 900, 'Reinforcement of the Army': 1000, 'E - Emergency Call': 1000, 'One for One': 900, 'Scapegoat': 1100, 'Enemy Controller': 1100,
  'Miracle Fusion': 1200, 'Compulsory Evacuation Device': 1100, 'Dust Tornado': 900, 'Black Whirlwind': 1300, 'Battle Fader': 1000, 'Tragoedia': 1300,
  'Plaguespreader Zombie': 1100, 'Card Trooper': 1000, 'Spirit Reaper': 1000, 'Dupe Frog': 900, 'Treeborn Frog': 900, 'Blackwing - Kalut the Moon Shadow': 1000,
  'Caius the Shadow Monarch': 1800, 'Stardust Dragon': 2800, 'Brionac, Dragon of the Ice Barrier': 2600,
},
  /* On the field a monster is worth its stats plus what its effect keeps doing there; cards like Battle Fader or Gorz
   are worth a lot in the hand and little once summoned. */
  fieldBonus: { 'Dark Armed Dragon': 1400, 'Stardust Dragon': 700, 'Brionac, Dragon of the Ice Barrier': 700, 'Dark End Dragon': 500, 'Blackwing - Gale the Whirlwind': 300,
  'Card Trooper': 300, 'Spirit Reaper': 500, 'Dupe Frog': 500, 'Substitoad': 500, 'Thought Ruler Archfiend': 300, 'Blackwing Armor Master': 600, 'Goyo Guardian': 300,
  'Tragoedia': 300, 'Elemental HERO Ocean': 300, 'Swap Frog': 200, 'Blackwing - Sirocco the Dawn': 200, 'Armory Arm': 300, 'Red Dragon Archfiend': 300 },
  // which Set cards to guess at when checking the best plays (none for Edison: an Edison list tested no better, 2026-11-27)
  trapGuess: null,
  /* The Set Traps the new levels guess at (2026-12-02; only levels with setRisk read it, so the live levels are unchanged). Weight: the
   share of the 55 Edison decks that run the Trap in the Main Deck (play/.audit/new-levels/trap-shares.mjs). Only Traps that answer my
   plays are listed: Trap Dustshoot (49%), Call of the Haunted (36%), Dust Tornado (18%) and Return from the Different Dimension (16%)
   are left out. q: these are 54% of the Trap copies in the decks, and some Set cards are Spells, so about half a Set card is one. */
  setGuess: { q: 0.5, cards: [['Mirror Force', 0.71], ['Solemn Judgment', 0.71], ['Torrential Tribute', 0.6], ['Bottomless Trap Hole', 0.56],
    ['Dimensional Prison', 0.51], ['Starlight Road', 0.33], ['Royal Oppression', 0.18]] },
  /* Traps tied to one deck (run by 3 decks or fewer), in game-engine's readSets shape: sig = up to 3 non-Trap cards that mark the deck
   (run by 3 decks or fewer, the ones it runs most), weight = copies / 3. Diva Hero has no marking card and is left out. */
  deckTraps: [
    {"deck": "Blackwing", "sig": ["Blackwing - Blizzard the Far North", "Blackwing - Bora the Spear", "Blackwing - Kalut the Moon Shadow"], "cards": [["Icarus Attack", 1]]},
    {"deck": "Hybrid", "sig": ["Blackwing - Kalut the Moon Shadow", "Black Whirlwind", "Blackwing - Blizzard the Far North"], "cards": [["Icarus Attack", 1]]},
    {"deck": "Hero Frog", "sig": ["Dupe Frog", "Evil HERO Malicious Edge", "Junk Synchron"], "cards": [["Raigeki Break", 1]]},
    {"deck": "Junk Frog", "sig": ["Junk Synchron", "Dupe Frog", "Raiza the Storm Monarch"], "cards": [["Threatening Roar", 0.67]]},
    {"deck": "Diva Hero Beat", "sig": ["Gemini Spark"], "cards": [["Hero Blast", 0.67]]},
    {"deck": "Lightsworn", "sig": ["Solar Recharge", "Wulf, Lightsworn Beast", "Celestia, Lightsworn Angel"], "cards": [["Royal Decree", 0.67]]},
    {"deck": "Gladiator Beast", "sig": ["Shrink", "Test Tiger", "Elemental HERO Prisma"], "cards": [["Trap Stun", 0.33], ["Gladiator Beast War Chariot", 0.67]]},
    {"deck": "Hero Beat", "sig": ["Gemini Spark", "Elemental HERO Captain Gold", "Skyscraper"], "cards": [["Hero Blast", 0.67]]},
    {"deck": "Norleras", "sig": ["Phantom of Chaos", "The Dark Creator", "Sky Scourge Norleras"], "cards": [["Treacherous Trap Hole", 0.33]]},
    {"deck": "Ancient Gear", "sig": ["Ancient Gear Gadjiltron Dragon", "Geartown", "Machina Peacekeeper"], "cards": [["Raigeki Break", 1]]},
    {"deck": "Gemini", "sig": ["Gemini Spark", "Supervise", "Blazewing Butterfly"], "cards": [["Reinforce Truth", 1], ["Ultimate Offering", 0.67], ["Imperial Iron Wall", 0.67], ["Scrap-Iron Scarecrow", 0.67]]},
    {"deck": "Gravekeeper", "sig": ["Gravekeeper's Assailant", "Gravekeeper's Commandant", "Gravekeeper's Stele"], "cards": [["Rite of Spirit", 1]]},
    {"deck": "Machina Roid", "sig": ["Armoroid", "Expressroid", "Drillroid"], "cards": [["Raigeki Break", 0.33]]},
    {"deck": "Quickdraw Volcanic", "sig": ["Quickdraw Synchron", "Volcanic Rocket", "Volcanic Shell"], "cards": [["Royal Decree", 0.67]]},
    {"deck": "Alien", "sig": ["Alien Ammonite", "Alien Shocktrooper", "Alien Warrior"], "cards": [["Imperial Iron Wall", 0.67], ["Offering to the Snake Deity", 0.67], ["Planet Pollutant Virus", 0.67]]},
    {"deck": "Anti-Meta", "sig": ["Doomcaliber Knight", "King Tiger Wanghu", "Breaker the Magical Warrior"], "cards": [["Mind Crush", 0.33]]},
    {"deck": "Assault Mode", "sig": ["Assault Beast", "Arcane Apprentice", "D.D. Crow"], "cards": [["Assault Mode Activate", 1]]},
    {"deck": "Bushi", "sig": ["Kuraz the Light Monarch", "Magic Planter", "Solidarity"], "cards": [["Imperial Custom", 0.67], ["Scrubbed Raid", 1], ["Jar of Greed", 1]]},
    {"deck": "Cloudian", "sig": ["Cloudian - Acid Cloud", "Cloudian - Altus", "Cloudian - Cirrostratus"], "cards": [["Begone, Knave!", 0.33], ["Ultimate Offering", 0.67]]},
    {"deck": "Codarus", "sig": ["A Legendary Ocean", "Codarus", "Mother Grizzly"], "cards": [["Forgotten Temple of the Deep", 0.33]]},
    {"deck": "Crystal Beast", "sig": ["Crystal Beacon", "Crystal Beast Sapphire Pegasus", "Crystal Beast Topaz Tiger"], "cards": [["Crystal Raigeki", 1], ["Trap Stun", 0.67]]},
    {"deck": "Earthbound Immortal", "sig": ["Book of Life", "Earthbound Immortal Aslla piscu", "Geartown"], "cards": [["Revival of the Immortals", 0.67], ["Earthbound Wave", 1]]},
    {"deck": "Insect", "sig": ["Aztekipede, the Worm Warrior", "Flying Kamakiri 1", "Howling Insect"], "cards": [["Lair Wire", 0.67]]},
    {"deck": "Koa'ki Meiru", "sig": ["Core Transport Unit", "Iron Core of Koa'ki Meiru", "Koa'ki Meiru Boulder"], "cards": [["Core Reinforcement", 1], ["Iron Core Luster", 0.33]]},
    {"deck": "Neo-Spacian", "sig": ["Convert Contact", "Cross Porter", "Neo-Spacian Aqua Dolphin"], "cards": [["Mind Crush", 0.33]]},
    {"deck": "Morphtronic", "sig": ["Machine Duplication", "Morphtronic Boarden", "Morphtronic Celfon"], "cards": [["Morphtronic Bind", 1]]},
    {"deck": "Ojama", "sig": ["Instant Fusion", "Junk Synchron", "Ojama Blue"], "cards": [["Treacherous Trap Hole", 0.67]]},
    {"deck": "Psychic", "sig": ["Overdrive Teleporter", "Brain Research Lab", "Krebons"], "cards": [["Treacherous Trap Hole", 0.33]]},
    {"deck": "Uria", "sig": ["Magic Planter", "Uria, Lord of Searing Flames", "Des Lacooda"], "cards": [["Gravity Bind", 0.33], ["Imperial Custom", 1], ["Mask of Restrict", 0.33], ["Metal Reflect Slime", 0.67], ["Nightmare Wheel", 1], ["Pole Position", 0.33], ["Wall of Revealing Light", 0.33], ["Zoma the Spirit", 1]]},
    {"deck": "X-Saber", "sig": ["Giant Rat", "X-Saber Airbellum", "XX-Saber Emmersblade"], "cards": [["Gravity Bind", 0.33], ["Gottoms' Emergency Call", 1]]},
  ],
  /* changes to a difficulty level for Edison. Advanced keeps its first settings (a full move of lookahead), which already sat
   well between Intermediate and Tournament here; Tournament re-checks its best 3 plays one move deeper, not 6 (2026-11-27) */
  levels: { advanced: { slip: 0.09, missResponse: 0.18, noise: 220, depth: 1, width: 10, beam: 0 }, tournament: { beam: 3 } },
  chaos: [],
  /* New levels on trial (brain split step 6, part 2; edison-engine 2026-12-01). Played as 'new-<level>'; players never see them.
   Beginner plays like the weakest Edison players (the weaker half of the Intermediate band, 5+ duels): they beat the old Beginner
   73% and the old Intermediate 34%, respond in 35% of their windows, attack 94% of the time they can, summon or Set 54% of the
   time they can, and Set a quarter of their monsters (play/.audit/new-levels/profile.py). So its mistakes are human-shaped
   (slipStyle 'human' with those Edison rates) instead of random buttons, and it misjudges card values (know 0.35) and ignores Set
   cards (careful 0). Chosen from 10 candidates (play/.audit/new-levels/r1 to r3): 77% over the old Beginner and 38% against the
   old Intermediate in 100 duels each, rubric 61 (Zack's band 55 to 65).
   LOCKED 2026-12-01 by the lock rules (BRAIN_SPLIT_PLAN.md): rubric 61 on 3 runs; 75% vs old Beginner and 38% vs old Intermediate
   over 300 duels each (levels.mjs 100 + sim 200; players 73% and 34%); guards pass; slowest 1 in 10 choices 20 ms, slowest 88 ms.
   Goes live only on Zack's OK, with the rest of the new Edison set. */
  newLevels: {
    beginner: { slip: 0.3, slipStyle: 'human', slipPass: 0.65, slipAttack: 0.94, slipSummon: 0.54, missResponse: 0.1, noise: 900,
      depth: 0, width: 14, careful: 0, samples: 1, beam: 0, know: 0.35, trapRisk: 0 },
    /* Intermediate plays like the stronger half of the Intermediate band (11 players, 5+ duels): they respond in 18% of their
     windows, attack 96% of the time they can, summon or Set 36% of the time they can, and beat the old Intermediate 76% (41 duels)
     and the old Advanced 52% (27 duels). Human-shaped slips at those rates, full card values, careful with Set cards, and a short
     small fixed amount of thinking (re-checks its best 3 plays, work 15 so its slow moves stay under half a second). Chosen from 8
     candidates (play/.audit/new-levels/i1 to i8): 150 duels each, 76% vs the locked new Beginner, 70% vs old Intermediate, 45% vs
     old Advanced, 39% vs old Tournament; rubric 76 (band 75 to 80). A work-55 version matched the players more closely but took up to
     1.7 s on a move; work 25 and 30 took up to 1.2 s and landed no closer (69% and 65% vs old Intermediate).
     LOCKED 2026-12-02 on Zack's OK ("yes lock the edison intermediate") with two approved misses of the ladder rule: 70% vs old
     Intermediate (players 76%) and 45% vs old Advanced (players 52%). Rubric 76 (band 75 to 80); 76% vs the new Beginner (65 to 85);
     guards pass; slowest move 0.43 s (game-engine's ruling: under 1 s for Beginner and Intermediate). Goes live only with the set. */
    intermediate: { slip: 0.08, slipStyle: 'human', slipPass: 0.82, slipAttack: 0.96, slipSummon: 0.36, missResponse: 0.1, noise: 220,
      depth: 0, width: 6, width2: 6, careful: 1, samples: 1, beam: 3, know: 1, trapRisk: 1, budget: 200, work: 15, quiesce: 1, expose: 1, sanity: 1 },
    /* Advanced plays like the Advanced band (42 players, 5+ duels): they beat the old Intermediate 89%, the old Advanced 72% and the
     old Tournament 50%. Few slips, the old Edison Advanced's full move of lookahead (width 10, depth 1), and setRisk: it discounts a
     board it commits into their Set Spells and Traps (2026-12-02; before it, every Edison level attacked into Set Mirror Force and
     Set its own MST, and no setting got the rubric past 82). Chosen from 12 candidates (play/.audit/new-levels/a1, a5): 100 duels
     each, 62% vs the new Intermediate, 79% vs old Intermediate, 56% vs old Advanced, 44% vs old Tournament; rubric 87 (band 85 to 90).
     work 40 (not 55) keeps it as fast as the old Advanced: p90 194 ms, p99 729 ms, slowest 1548 ms (old: 183, 653, 1565). Lock check
     2026-12-02 (play/.audit/new-levels/lock-adv/REPORT.md), 200 duels each: 63.5% vs new Intermediate, 79% vs old Intermediate, 61.5% vs
     old Advanced, 46.5% vs old Tournament; rubric 84 on 3 runs; guards pass.
     LOCKED 2026-12-02 on Zack's OK ("yes lock the edison advanced") with approved misses: 63.5% vs new Intermediate (rule 65 to 85),
     79% vs old Intermediate (players 89), 61.5% vs old Advanced (players 72), rubric 84 to 87 by the dice (band 85 to 90). Passes:
     46.5% vs old Tournament (players 50), speed within 15% of the old Advanced (slowest 1548 vs 1565 ms), guards. Goes live only with the set. */
    advanced: { slip: 0.01, slipStyle: 'human', slipPass: 0.86, slipAttack: 0.97, slipSummon: 0.6, missResponse: 0.02, noise: 50,
      depth: 1, width: 10, width2: 10, beam: 0, careful: 1, samples: 1, know: 1, trapRisk: 1, setRisk: 1, budget: 600, work: 40, quiesce: 1, expose: 1, sanity: 1 },
    /* Tournament: no slips, a full move of lookahead with 3 hidden-hand guesses, re-checks its best 3 plays a move deeper and against
     guesses at your Set cards, reads your Set cards from the Edison staples and your deck's own Traps (and rules out the ones you've
     used up), and checks its own Damage Step plays (readSets, dmgStep). Chosen from candidates t5 to t10 (play/.audit/new-levels/t7,
     t10): rubric 95 (band 95 to 99; the earlier candidates scored 100); 81% vs old Intermediate, 47% vs the new Advanced; speed equal to
     or faster than the old Tournament in the same session (p90 582 vs 570 ms, p99 2045 vs 2391 ms).
     LOCKED 2026-12-03 on Zack's OK ("if it's close, we can lock it... let's get this out"): one rubric run instead of 3, and the runs vs
     old Advanced and old Tournament stopped early; the miss vs the new Advanced (47%, rule 65 to 85) matches Goat Tournament's approved
     miss. More tuning comes from real players' duels once it's live. */
    tournament: { slip: 0, missResponse: 0, noise: 12, depth: 1, width: 14, width2: 10, careful: 1, samples: 3, beam: 3, know: 1, trapRisk: 1,
      trapSamples: 2, trapTop: 1, budget: 1200, work: 50, quiesce: 1, expose: 1, sanity: 1, setRisk: 1, readSets: 1, dmgStep: 1 },
  },
}),
  goat: ({
  /* Goat (2005) values (2026-11-24), from the site's Goat lessons and matchup notes (goat/data/lessons-*.js, opponents.js):
   the format is won one card at a time, so the steal (Snatch Steal), the mass removal (Heavy Storm, Mirror Force,
   Torrential, Ring of Destruction) and the cards that answer anything (Book of Moon, Nobleman, Sakuretsu, Dustshoot) are
   worth far more than a card's stats, and so are the monsters that make a plus (Sangan, Magician of Faith, Tsukuyomi,
   Breaker, D.D. Warrior Lady, Tribe-Infecting Virus, Airknight) and the two Chaos monsters. The draw cards (Pot, Graceful
   Charity, Delinquent Duo) are valued at less than what they bring in, so the computer plays them instead of holding them. */
  value: {
  'Pot of Greed': 1000, 'Graceful Charity': 900, 'Delinquent Duo': 950, 'Snatch Steal': 1500, 'Heavy Storm': 1600, 'Mirror Force': 1500,
  'Torrential Tribute': 1500, 'Ring of Destruction': 1350, 'Book of Moon': 1250, 'Scapegoat': 1350, 'Nobleman of Crossout': 1150, 'Sakuretsu Armor': 1150,
  'Trap Dustshoot': 1050, 'Raigeki Break': 1150, 'Mystical Space Typhoon': 1050, 'Dust Tornado': 950, 'Metamorphosis': 950, 'Card Destruction': 800,
  'Premature Burial': 1150, 'Call of the Haunted': 1100, 'Confiscation': 1300, 'Exiled Force': 1200, 'Solemn Judgment': 1400, 'Magic Cylinder': 1000,
  'Black Luster Soldier - Envoy of the Beginning': 2700, 'Chaos Sorcerer': 2200, 'Breaker the Magical Warrior': 1500, 'Tsukuyomi': 1350, 'Sangan': 1150,
  'Magician of Faith': 1250, 'Airknight Parshath': 1500, 'Asura Priest': 1200, 'D.D. Warrior Lady': 1300, 'Tribe-Infecting Virus': 1350,
  'Dekoichi the Battlechanted Locomotive': 1000, 'Dark Mimic LV1': 1000, 'Sinister Serpent': 600, 'Thunder Dragon': 950, 'Night Assailant': 1150,
  'Gravekeeper\'s Spy': 950, 'Mystic Tomato': 950, 'Kycoo the Ghost Destroyer': 1150, 'Magical Merchant': 950, 'Skilled White Magician': 1100,
  'Jinzo': 1700, 'Dark Magician of Chaos': 1900, 'Cyber Jar': 1200, 'Morphing Jar': 1100, 'Spirit Reaper': 1100, 'Twin-Headed Behemoth': 1100,
},
  fieldBonus: { 'Black Luster Soldier - Envoy of the Beginning': 1100, 'Chaos Sorcerer': 550, 'Thousand-Eyes Restrict': 1500, 'Airknight Parshath': 500,
  'Breaker the Magical Warrior': 150, 'Tribe-Infecting Virus': 500, 'D.D. Warrior Lady': 350, 'Asura Priest': 300, 'Sangan': 350, 'Mystic Tomato': 250,
  'Kycoo the Ghost Destroyer': 250, 'Skilled White Magician': 250, 'Jinzo': 900, 'Dark Magician of Chaos': 600, 'Spirit Reaper': 500, 'Night Assailant': 150,
  'Magician of Faith': 100, 'Sheep Token': 100 },
  // Set cards to guess at when checking the best plays (Goat's common Traps; levels without readSets)
  trapGuess: { q: 0.3, cards: [['Mirror Force', 0.35], ['Sakuretsu Armor', 0.35], ['Torrential Tribute', 0.3]] },
  /* For a level with readSets (goat-engine, 2026-12-02): the 8 Traps that answer an attack, a summon or a face-up monster.
   Weight = half the share of our 53 Goat deck lists that run it, half how often players had it Set in 1,937 saved Goat duels
   (scaled to the deck share): Ring of Destruction 44 decks / 22.5% of duels, Mirror Force 31 / 13.1%, Torrential Tribute 24 / 13.1%,
   Solemn Judgment 21 / 14.7%, Call of the Haunted 17 / 10.4%, Sakuretsu Armor 13 / 9.9%, Raigeki Break 4 / 10.1%, Magic Cylinder 3 / 5.4%.
   Trap Dustshoot and Dust Tornado are common but answer neither an attack nor a summon, so they are left out. q 0.3: the top
   decks run 6 or 7 Traps among 22 or 23 Spells and Traps. */
  setGuess: { q: 0.3, cards: [['Ring of Destruction', 0.83], ['Mirror Force', 0.53], ['Torrential Tribute', 0.47], ['Solemn Judgment', 0.47],
    ['Call of the Haunted', 0.35], ['Sakuretsu Armor', 0.31], ['Raigeki Break', 0.22], ['Magic Cylinder', 0.13]] },
  /* Traps tied to a few decks (run by 5 decks or fewer: the Burn Traps sit in 5), in game-engine's readSets shape: sig = up to 3
   non-Trap cards that mark the deck (run by 3 decks or fewer, the ones it runs most), weight = copies / 3. Left out as no threat
   to an attack or summon: Jar of Greed, Trap Dustshoot, Dust Tornado, Reckless Greed, Return from the Different Dimension,
   Mind Crush, Robbin' Goblin. Royal Decree (9 decks) and Desert Sunlight (6) are spread too wide to mark a deck. */
  deckTraps: [
    {"deck": "Burn", "sig": ["Giant Germ", "Big Shield Gardna"], "cards": [["Just Desserts", 1], ["Ojama Trio", 1], ["Secret Barrel", 1], ["Ceasefire", 0.33]]},
    {"deck": "Lockdown Burn", "sig": ["Lava Golem", "Messenger of Peace", "Stealth Bird"], "cards": [["Nightmare Wheel", 1], ["Gravity Bind", 0.67], ["Ceasefire", 0.33]]},
    {"deck": "Reasoning Gate", "sig": ["Sacred Crane", "Monster Gate", "Reasoning"], "cards": [["Ceasefire", 0.33]]},
    {"deck": "Panda Burn", "sig": ["Gyaku-Gire Panda", "Big Shield Gardna"], "cards": [["Just Desserts", 1], ["Nightmare Wheel", 1], ["Ojama Trio", 1], ["Secret Barrel", 1], ["Gravity Bind", 0.67], ["Ceasefire", 0.33]]},
    {"deck": "Relinquished", "sig": ["Manju of the Ten Thousand Hands", "Relinquished", "Black Illusion Ritual"], "cards": [["Phoenix Wing Wind Blast", 1]]},
    {"deck": "Flip Control", "sig": ["Mask of Darkness", "Golem Sentry"], "cards": [["Nightmare Wheel", 1]]},
    {"deck": "Tiger Stun", "sig": ["King Tiger Wanghu"], "cards": [["Compulsory Evacuation Device", 1], ["Light of Intervention", 0.67]]},
    {"deck": "Drain Burn", "sig": ["Wave-Motion Cannon", "Ryu Kokki"], "cards": [["Nightmare Wheel", 1], ["Seven Tools of the Bandit", 1], ["Skill Drain", 1], ["Gravity Bind", 0.67], ["Magic Jammer", 0.67]]},
    {"deck": "Bazoo Return", "sig": ["Bazoo the Soul-Eater", "Skilled Dark Magician"], "cards": [["Widespread Ruin", 1]]},
    {"deck": "Stein OTK", "sig": ["Byser Shock", "Emergency Provisions", "Gear Golem the Moving Fortress"], "cards": [["Secret Barrel", 0.33]]},
    {"deck": "Drain Beat", "sig": ["Jirai Gumo", "Zombyra the Dark", "Goblin Attack Force"], "cards": [["Skill Drain", 0.67], ["Widespread Ruin", 0.67]]},
    {"deck": "Stall Burn", "sig": ["Nimble Momonga", "Giant Germ", "Wave-Motion Cannon"], "cards": [["Just Desserts", 1], ["Nightmare Wheel", 1], ["Ojama Trio", 1]]},
    {"deck": "Warrior Control", "sig": ["D.D. Survivor", "My Body as a Shield", "Airknight Parshath"], "cards": [["Mirror Wall", 0.33]]},
    {"deck": "Chaos Zombie", "sig": ["Vampire Lord", "Book of Life"], "cards": [["Bottomless Trap Hole", 0.67]]},
    {"deck": "Jar Burn", "sig": ["Book of Taiyou", "The Shallow Grave", "Monster Reincarnation"], "cards": [["Secret Barrel", 1]]},
    {"deck": "Heavy Slump", "sig": ["Chain Energy", "Nightmare Penguin", "Golem Sentry"], "cards": [["Compulsory Evacuation Device", 1], ["Heavy Slump", 1]]},
    {"deck": "Bazoo Burn", "sig": ["Bazoo the Soul-Eater"], "cards": [["Just Desserts", 1], ["Ojama Trio", 1], ["Secret Barrel", 0.67], ["Ceasefire", 0.33]]},
    {"deck": "Last Turn", "sig": ["Jowgen the Spiritualist"], "cards": [["Self-Destruct Button", 1], ["Wall of Revealing Light", 1], ["Last Turn", 0.67]]}
  ],
  // Goat uses the shared level settings as they are
  levels: {},
  /* New levels on trial (brain split step 6; play as 'new-<level>'; players don't see them yet). new-beginner (goat-engine,
   2026-12-02): built from 100,775 Goat player decisions, not from the old Beginner. Its mistakes follow weak players' habits
   (slipStyle 'human': pass 90% of response windows, attack 95% in battle, summon or Set 72% in a Main Phase) instead of
   random buttons, it half-knows what cards are worth (know 0.4) and is only a little careful of Set cards. Version b (Dec 2): rubric 61
   (target 55 to 65), beats the old Beginner 76% and the old Intermediate 36% of 100 duels; details in notes/sessions/goat-engine/levels/.
   LOCKED Dec 2 (Zack: "yes lock it"): he approved that it wins 36% vs the old Intermediate where weak players win 44%. */
  newLevels: {
    beginner: { slip: 0.4, slipStyle: 'human', missResponse: 0.6, noise: 800, depth: 0, width: 14, careful: 0.4, samples: 1, beam: 0, know: 0.4, trapRisk: 0 },
    /* new-intermediate (goat-engine, Dec 2, on trial): plays like Goat's Intermediate-band players (rating 900 to 1100). Human-shaped
     slips at their rates (respond in 16% of windows, attack 96%, summon or Set 68%), most card values, fairly careful of Set cards.
     Version i7: rubric 79 on all 19 positions (91 on the 8 checked), beats the new Beginner 68%, old Beginner 86%, old Intermediate 52%,
     old Advanced 22%, old Tournament 24% (100 duels each; those players win 79, 46, 18, 20%). Guards pass.
     LOCKED Dec 2 (Zack: "yes lock it"): he approved the misses vs old Beginner (86% vs 79%) and old Intermediate (52% vs 46%). */
    intermediate: { slip: 0.18, slipStyle: 'human', slipPass: 0.84, slipAttack: 0.96, slipSummon: 0.68, missResponse: 0.18, noise: 400, depth: 0, width: 12, careful: 0.55, samples: 1, beam: 0, know: 0.72, trapRisk: 0.55 },
    /* new-advanced (goat-engine, Dec 2, on trial): plays like Goat's Advanced-band players (rating 1100 to 1300, 49 players). The old
     Advanced's thinking (re-checks its best 3 plays, full card values, careful of Set cards) with rare slips, shaped like those
     players' (respond in 14% of windows, attack 97%, summon or Set 64%). Version a4 (100 duels each): 77% vs new Intermediate,
     81% vs old Intermediate, 53% vs old Tournament (players 83, 52); rubric 86 on all 19 positions on 3 runs (93 on the 8 checked);
     59% vs old Advanced (players 62). Guards pass; slowest move 0.9 s vs the old Advanced's 1.3 s in the same run. Passes every lock rule.
     LOCKED Dec 2 (game-engine: passes every lock rule Zack approved, no extra OK needed). */
    /* Set-card reading on (Zack, 2026-12-02: "yes turn it on for goat advanced"): lean check vs live, rubric 100 checked / 84 all (same),
     82% vs new Intermediate (live 77%), speed the same. It counts their used Traps and reads their deck's own Traps. */
    advanced: { slip: 0.02, slipStyle: 'human', slipPass: 0.86, slipAttack: 0.97, slipSummon: 0.64, missResponse: 0.04, noise: 90, width: 6, width2: 6, beam: 3, depth: 0, careful: 1, samples: 1, know: 1, trapRisk: 1, budget: 600, work: 55, quiesce: 1, expose: 1, sanity: 1 , readSets: 1 },
    /* new-tournament (goat-engine, Dec 2): the old Tournament's settings (no slips, one move of look-ahead, checks its best plays
     against guesses at Set cards), measured on game-engine's Dec 2 fix to the extra checks' allowance. Version B1: rubric 100 on the
     8 checked positions and 94 on all 19 on 3 runs alone, 96 on a recheck after locking (misses only drafts: G-CA-3, sometimes G-SEQ-2). 100 duels each: 52% vs new
     Advanced, 69% vs old Advanced, 81% vs old Intermediate (Tournament-band players win 75 and 92%). Guards pass. Solo speed:
     slowest move 3.0 s, slowest 1 in 100 about 2.5 s, slowest 1 in 10 under 1.2 s. Under heavy CPU load its time limit cuts the
     Set-card checks, so it plays weaker on a busy or slow device (55% vs old Advanced in a shared-CPU run).
     LOCKED Dec 2 (Zack: "yes lock the goat tournament"): he approved the miss vs new Advanced (52%, rule 65 to 85%).
     Dec 2, shipping ahead of Edison: budget 1200 -> 10000, so the time limit (twice the budget, now 20 s) is only a safety net and
     a slow phone finishes its Set-card checks instead of cutting them. Thinking stays fixed by work: 120. Zack: "if its longer but
     that means better decision making thats totally fine - players are used to playing humans and waiting much longer than that". */
    tournament: { slip: 0, missResponse: 0, noise: 12, careful: 1, know: 1, trapRisk: 1, quiesce: 1, expose: 1, sanity: 1, depth: 1, width: 14, width2: 10, samples: 3, beam: 6, trapSamples: 2, trapTop: 4, budget: 10000, work: 120 },
  },
  // the two Chaos monsters (need a LIGHT and a DARK in the Graveyard)
  chaos: ['Black Luster Soldier - Envoy of the Beginning', 'Chaos Sorcerer'],
}),
  pc: ({
  /* Card values: Goat's for the cards still legal, then the new staples. The format is still won one card at a time, so removal that
   answers anything, the monsters that make a plus and the Traps every deck runs are worth more than their stats.
   Game plans of the Top 5 decks, carried by these values and the field bonuses (the computer has no separate plan reader):
   - Perfect Circle Monarch (43% of lists): Tribute Summon a Monarch for a free removal (Zaborg, Mobius, Raiza), with Treeborn Frog,
     Cyber Dragon and Destiny HEROes (Diamond Dude, Malicious, Disk Commander) as Tribute fodder and card advantage, and Light and
     Darkness Dragon as the boss that stops the opponent's first effects. Values: Monarchs, Treeborn Frog, the D-HEROes, LaDD.
   - Macro Monarch (8%): Monarchs plus Macro Cosmos and banish cards (D.D. Survivor, D.D. Scout Plane, Banisher of the Radiance) so
     the opponent's Graveyard plays stop working. Values: Macro Cosmos, Banisher; its Traps in deckTraps.
   - Diamond Dude Turbo (6%): Elemental HERO Stratos and E - Emergency Call search Destiny HERO - Diamond Dude, which flips Spells off
     the Deck for their effect; Destiny Draw and Disk Commander dig. Values: Stratos, Emergency Call, Diamond Dude, Destiny Draw.
   - Baboon Burn (6%): stall with Nimble Momonga, Green Baboon and burn Traps (Ojama Trio, Just Desserts, Secret Barrel) while
     Protector of the Sanctuary stops searches. Values: Baboon, Momonga, Protector; its burn Traps in deckTraps.
   - Gladiator Beast (5%): win a battle, then tag the Gladiator Beast out for the next from the Deck (Bestiari destroys a Spell or
     Trap, Laquari attacks for 2100), with Test Tiger and Heraklinos. Values: the Gladiator Beasts, Test Tiger, Heraklinos. */
  value: {
  'Heavy Storm': 1600, 'Mirror Force': 1500, 'Torrential Tribute': 1500, 'Book of Moon': 1250, 'Scapegoat': 1350, 'Nobleman of Crossout': 1150,
  'Sakuretsu Armor': 1150, 'Trap Dustshoot': 1050, 'Raigeki Break': 1150, 'Mystical Space Typhoon': 1050, 'Dust Tornado': 950, 'Card Destruction': 800,
  'Premature Burial': 1150, 'Call of the Haunted': 1100, 'Exiled Force': 1200, 'Solemn Judgment': 1400, 'Magic Cylinder': 1000,
  'Breaker the Magical Warrior': 1500, 'Sangan': 1150, 'Magician of Faith': 1250, 'Airknight Parshath': 1500, 'Asura Priest': 1200,
  'D.D. Warrior Lady': 1300, 'Dekoichi the Battlechanted Locomotive': 1000, 'Dark Mimic LV1': 1000, 'Thunder Dragon': 950, 'Night Assailant': 1150,
  'Gravekeeper\'s Spy': 950, 'Mystic Tomato': 950, 'Kycoo the Ghost Destroyer': 1150, 'Magical Merchant': 950, 'Skilled White Magician': 1100,
  'Jinzo': 1700, 'Dark Magician of Chaos': 1900, 'Morphing Jar': 1100, 'Spirit Reaper': 1100, 'Twin-Headed Behemoth': 1100,
  // 2006 to 2007 staples
  'Light and Darkness Dragon': 2400, 'Cyber Dragon': 1300, 'Treeborn Frog': 1100, 'Card Trooper': 1100, 'Brain Control': 1250, 'Enemy Controller': 1150,
  'Gold Sarcophagus': 1000, 'Soul Exchange': 1000, 'Crush Card Virus': 1300, 'Smashing Ground': 1050, 'Dimensional Prison': 1300,
  'Bottomless Trap Hole': 1350, 'Phoenix Wing Wind Blast': 1150, 'Royal Oppression': 1150, 'Pulling the Rug': 1000, 'Threatening Roar': 800,
  'Zaborg the Thunder Monarch': 1450, 'Mobius the Frost Monarch': 1450, 'Raiza the Storm Monarch': 1350, 'Thestalos the Firestorm Monarch': 1300,
  'Granmarg the Rock Monarch': 1250, 'Destiny HERO - Diamond Dude': 1150, 'Destiny HERO - Malicious': 1050, 'Destiny HERO - Disk Commander': 1200,
  'Destiny Draw': 900, 'Elemental HERO Stratos': 1300, 'E - Emergency Call': 1000, 'Reinforcement of the Army': 1050,
  'Macro Cosmos': 1200, 'Banisher of the Radiance': 1100, 'D.D. Survivor': 1000, 'D.D. Scout Plane': 900,
  'Green Baboon, Defender of the Forest': 1100, 'Nimble Momonga': 1000, 'Protector of the Sanctuary': 1100, 'Gyaku-Gire Panda': 1000,
  'Gladiator Beast Bestiari': 1300, 'Gladiator Beast Laquari': 1100, 'Gladiator Beast Hoplomus': 1000, 'Test Tiger': 1000,
  'Green Gadget': 1150, 'Red Gadget': 1150, 'Yellow Gadget': 1150,
},
  fieldBonus: { 'Airknight Parshath': 500, 'Breaker the Magical Warrior': 150, 'D.D. Warrior Lady': 350, 'Asura Priest': 300, 'Sangan': 350, 'Mystic Tomato': 250,
  'Kycoo the Ghost Destroyer': 250, 'Skilled White Magician': 250, 'Jinzo': 900, 'Dark Magician of Chaos': 600, 'Spirit Reaper': 500, 'Night Assailant': 150,
  'Magician of Faith': 100, 'Light and Darkness Dragon': 1200, 'Gladiator Beast Heraklinos': 900, 'Banisher of the Radiance': 300, 'Cyber Dragon': 150,
  'Treeborn Frog': 150, 'Gladiator Beast Bestiari': 200, 'Gladiator Beast Laquari': 200, 'Green Gadget': 150, 'Red Gadget': 150, 'Yellow Gadget': 150 },
  // Set cards to guess at when checking the best plays (levels without readSets): the three Traps most Perfect Circle lists run
  trapGuess: { q: 0.5, cards: [['Mirror Force', 0.35], ['Torrential Tribute', 0.35], ['Dimensional Prison', 0.3]] },
  /* For a level with readSets: the Traps that answer an attack, a summon or a face-up monster. Weight = the share of the 81 lists that
   run it (no saved Perfect Circle duels yet): Mirror Force 75, Torrential Tribute 73, Dimensional Prison 48, Solemn Judgment 45,
   Call of the Haunted 45, Threatening Roar 29, Bottomless Trap Hole 27, Phoenix Wing Wind Blast 20, Magic Cylinder 11, Sakuretsu Armor 9,
   Royal Oppression 8. Pulling the Rug (60) answers only a monster effect on a Normal Summon; Dustshoot, Dust Tornado and Crush Card Virus
   answer neither an attack nor a summon, so they are left out, as in Goat. q 0.5: the Top 5 lists' Spells and Traps are 48% Traps. */
  setGuess: { q: 0.5, cards: [['Mirror Force', 0.93], ['Torrential Tribute', 0.9], ['Dimensional Prison', 0.59], ['Solemn Judgment', 0.56],
    ['Call of the Haunted', 0.56], ['Threatening Roar', 0.36], ['Bottomless Trap Hole', 0.33], ['Phoenix Wing Wind Blast', 0.25],
    ['Magic Cylinder', 0.14], ['Sakuretsu Armor', 0.11], ['Royal Oppression', 0.1]] },
  /* Traps tied to a few deck types (run by 4 or fewer), in Goat's deckTraps shape: sig = up to 3 non-Trap cards that mark the deck
   (run by 3 deck types or fewer, the ones it runs most), weight = copies per list / 3. Left out as no threat to an attack or summon:
   Jar of Greed, Accumulated Fortune, Good Goblin Housekeeping, Reckless Greed, Mind Crush, The Transmigration Prophecy,
   Spiritual Water Art - Aoi, Interdimensional Matter Transporter, Seven Tools of the Bandit, Fake Trap. */
  deckTraps: [
    {"deck": "Macro Monarch", "sig": ["D.D. Survivor", "D.D. Scout Plane", "Zaborg the Thunder Monarch"], "cards": [["Macro Cosmos", 0.73]]},
    {"deck": "Baboon Burn", "sig": ["Gyaku-Gire Panda", "Des Koala", "Green Baboon, Defender of the Forest"], "cards": [["Ojama Trio", 1], ["Just Desserts", 0.8], ["Secret Barrel", 0.8], ["Ceasefire", 0.33], ["Mask of Restrict", 0.07]]},
    {"deck": "Gladiator Beast", "sig": ["Test Tiger", "Gladiator Beast Laquari", "Gladiator Beast Bestiari"], "cards": [["Waboku", 0.67], ["Sakuretsu Armor", 0.13]]},
    {"deck": "Gadget", "sig": ["Green Gadget", "Red Gadget", "Yellow Gadget"], "cards": [["Royal Oppression", 0.2], ["Macro Cosmos", 0.07]]},
    {"deck": "Volcanic", "sig": ["Volcanic Rocket", "Royal Firestorm Guards", "Volcanic Scattershot"], "cards": [["Raigeki Break", 0.33], ["Sakuretsu Armor", 0.33]]},
    {"deck": "Demise OTK", "sig": ["Manju of the Ten Thousand Hands", "Doom Dozer", "Demise, King of Armageddon"], "cards": [["Threatening Roar", 0.33]]},
    {"deck": "Six Samurai", "sig": ["Grandmaster of the Six Samurai", "The Six Samurai - Irou", "The Six Samurai - Zanji"], "cards": [["Widespread Ruin", 0.25]]},
    {"deck": "Ocean Control", "sig": ["Elemental HERO Ocean", "Elemental HERO Neos Alius", "Skyscraper 2 - Hero City"], "cards": [["Needle Ceiling", 0.17], ["Royal Oppression", 0.08], ["Sakuretsu Armor", 0.08]]},
    {"deck": "Monarch", "sig": ["Mobius the Frost Monarch", "Zaborg the Thunder Monarch", "Cold Wave"], "cards": [["Widespread Ruin", 0.33]]},
    {"deck": "Wind Beat", "sig": ["Hunter Owl", "Flying Kamakiri #1", "Winged Rhynos"], "cards": [["Icarus Attack", 1]]},
    {"deck": "Volcanic Monarch", "sig": ["Volcanic Shell", "Crystal Seer", "Volcanic Rocket"], "cards": [["Sakuretsu Armor", 0.17]]},
    {"deck": "Panda Burn", "sig": ["Gyaku-Gire Panda", "Des Koala", "Goblin of Greed"], "cards": [["Just Desserts", 1], ["Ojama Trio", 1], ["Secret Barrel", 1], ["Mask of Restrict", 0.67], ["Desert Sunlight", 0.33]]},
    {"deck": "Counter Fairy", "sig": ["Bountiful Artemis", "Harvest Angel of Wisdom", "Luminous Spark"], "cards": [["Magic Drain", 1]]},
    {"deck": "Spirit Control", "sig": ["Maharaghi", "Mystic Box", "Asura Priest"], "cards": [["Widespread Ruin", 0.33]]},
    {"deck": "Stall Mill", "sig": ["Needle Worm", "Necroface", "Morphing Jar #2"], "cards": [["Macro Cosmos", 1]]},
    {"deck": "Chain Burn", "sig": ["Poison of the Old Man", "Lava Golem", "Chain Strike"], "cards": [["Dimension Wall", 1], ["Just Desserts", 1], ["Ojama Trio", 1], ["Secret Barrel", 1], ["Waboku", 1], ["Threatening Roar", 0.67], ["Ceasefire", 0.33]]},
    {"deck": "Baboon Stun", "sig": ["Nimble Momonga", "Pyramid Turtle", "Amazoness Chain Master"], "cards": [["Skill Drain", 1], ["Royal Oppression", 0.67], ["Mask of Restrict", 0.33], ["Skull Lair", 0.33]]},
    {"deck": "Macro Stun", "sig": ["D.D. Survivor", "Gravekeeper's Servant", "Soul Taker"], "cards": [["Macro Cosmos", 1]]},
    {"deck": "Drain Burn", "sig": ["Wave-Motion Cannon", "Dark Mimic LV3"], "cards": [["Skill Drain", 1], ["Dimension Wall", 1], ["Ceasefire", 0.33]]}
  ],
  // the shared level settings as they are, like Goat
  levels: {},
  /* The four levels are Goat's locked levels, unchanged (game-engine, 2026-12-04: "start from Goat's brain and locked levels").
   Not tuned on Perfect Circle duels yet; tune them from players' duels once the format is live. */
  newLevels: {
    beginner: { slip: 0.4, slipStyle: 'human', missResponse: 0.6, noise: 800, depth: 0, width: 14, careful: 0.4, samples: 1, beam: 0, know: 0.4, trapRisk: 0 },
    intermediate: { slip: 0.18, slipStyle: 'human', slipPass: 0.84, slipAttack: 0.96, slipSummon: 0.68, missResponse: 0.18, noise: 400, depth: 0, width: 12, careful: 0.55, samples: 1, beam: 0, know: 0.72, trapRisk: 0.55 },
    advanced: { slip: 0.02, slipStyle: 'human', slipPass: 0.86, slipAttack: 0.97, slipSummon: 0.64, missResponse: 0.04, noise: 90, width: 6, width2: 6, beam: 3, depth: 0, careful: 1, samples: 1, know: 1, trapRisk: 1, budget: 600, work: 55, quiesce: 1, expose: 1, sanity: 1, readSets: 1 },
    tournament: { slip: 0, missResponse: 0, noise: 12, careful: 1, know: 1, trapRisk: 1, quiesce: 1, expose: 1, sanity: 1, depth: 1, width: 14, width2: 10, samples: 3, beam: 6, trapSamples: 2, trapTop: 4, budget: 10000, work: 120 },
  },
  // both Chaos monsters are Forbidden in September 2007
  chaos: [],
}),
};
// BRAINS:END
const brainOf = f => BRAINS[f] || BRAINS.edison; // the brain of the format being played
const CHAOS = new Set(BRAINS.goat.chaos);
const goat = () => E().format && (E().format() === 'goat' || E().format() === 'pc'); // pc (Perfect Circle, 2007) plays the Goat way (PERFECT_CIRCLE_RULES.md)
const goat05 = () => E().format && E().format() === 'goat'; // Goat alone: terms tied to the April 2005 banlist (Chaos fuel, Sinister Serpent; both Forbidden in Perfect Circle)
const brainKey = () => { const f = E().format && E().format(); return BRAINS[f] ? f : 'edison'; }; // the brain and roles of the format being played (edison, goat, pc)
/* Card roles (2026-11-28, Zack approved the list: "the CPU needs to know what every card does"). Every card the game can
 play has one or more roles for the job it does in a deck (searcher, floater, boss, floodgate, Book / Blanket...), read from
 its text and checked by hand for the deck cards (play/.audit/roles/, the review page and its definitions). The hand-tuned
 tables above still win for the cards they name; roles cover every other card, which the computer used to value by stats
 alone (any Spell or Trap it didn't know was a flat 750). Only roles of high confidence are here. */
// ROLES:BEGIN written by build/make_ai_roles.js from play/.audit/roles (approved 2026-11-28); do not edit by hand
const ROLE_LISTS = {"edison":{"boss":"Airknight Parshath|Ancient Gear Gadjiltron Dragon|Arcanite Magician|Archlord Kristya|Black Luster Soldier - Envoy of the Beginning|Black Rose Dragon|Blackwing - Silverwind the Ascendant|Blackwing Armor Master|Blue-Eyes Ultimate Dragon|Blue-Eyes White Dragon|Brionac, Dragon of the Ice Barrier|Chaos Emperor Dragon - Envoy of the End|Chaos Sorcerer|Chimeratech Fortress Dragon|Colossal Fighter|Cyber End Dragon|Cyber Twin Dragon|Dark Armed Dragon|Dark End Dragon|Dark Magician of Chaos|Dark Strike Fighter|Destiny HERO - Dogma|Destiny HERO - Plasma|Elemental HERO Absolute Zero|Elemental HERO Gaia|Exodia the Forbidden One|Five-Headed Dragon|Gilford the Lightning|Gladiator Beast Heraklinos|Goyo Guardian|Jinzo|Judgment Dragon|Light and Darkness Dragon|Machina Force|Machina Fortress|Mist Wurm|Montage Dragon|Obelisk the Tormentor|Prime Material Dragon|Red Dragon Archfiend|Red-Eyes Darkness Metal Dragon|Sacred Phoenix of Nephthys|Stardust Dragon|The Dark Creator|The Wicked Avatar|The Wicked Dreadroot|The Wicked Eraser|Thought Ruler Archfiend|Thousand-Eyes Restrict|Tytannial, Princess of Camellias|Uria, Lord of Searing Flames|Vampire Lord","negation":"A-Team: Trap Disposal Unit|Amplifier|Ancient City - Rainbow Ruins|Ancient Gear Beast|Anti Raigeki|Anti-Spell|Arcana Force EX - The Light Ruler|Arcana Knight Joker|Armed Sea Hunter|Armor Break|Armored Glass|Assault Counter|Bait Doll|Bending Destiny|Black Horn of Heaven|By Order of the Emperor|Call of the Grave|Carrierroid|Chaos Command Magician|Counter Counter|Curse of Royal|Cursed Seal of the Forbidden Spell|Cyber Blader|Damage Polarizer|Dark Balter the Terrible|Dark Bribe|Dark Illusion|Dark Lucius LV4|Dark Lucius LV6|Dark Paladin|Dark Ruler Ha Des|Darkbishop Archfiend|Desrook Archfiend|Destiny HERO - Plasma|Destruction Jammer|Dice Try!|Disarm|Divine Wrath|Doomcaliber Knight|Earthbound Wave|Element Doom|Element Saurus|Element Soldier|Feather Wind|Fiend Skull Dragon (Archfiend)|Fiendish Chain|Flamvell Counter|Forbidden Chalice|Forced Back|Fossil Excavation|Fushioh Richie|Fusion Guard|Gemini Counter|Gemini Imps|Gladiator Beast Heraklinos|Gladiator Beast War Chariot|Goblin Out of the Frying Pan|Gora Turtle of Illusion|Gravekeeper's Watcher|Great Dezard|Gryphon Wing|Guardian Baou|Harpie Lady 2|Herald of Green Light|Herald of Orange Light|Herald of Purple Light|Hero's Rule 2|Horn of Heaven|Horus the Black Flame Dragon LV8|Infernalqueen Archfiend|Iron Core Luster|Jar Robber|Judgment of Anubis|Judgment of the Pharaoh|Koa'ki Meiru Doom|Koa'ki Meiru Guardian|Lifeforce Harmonizer|Light and Darkness Dragon|Magic Drain|Magic Jammer|Majestic Red Dragon|Majestic Star Dragon|Malfunction|Maryokutai|Mid Shield Gardna|Mind Over Matter|Morphtronic Forcefield|My Body as a Shield|Nega-Ton Corepanel|Obsidian Dragon|Overwhelm|Parry|Phoenix Gearfried|Pollinosis|Prime Material Dragon|Prime Material Falcon|Pulling the Rug|Rare Metalmorph|Revived King Ha Des|Riryoku Field|Royal Oppression|Royal Surrender|Ryu Senshi|Saber Hole|Seven Tools of the Bandit|Shadowknight Archfiend|Shining Silver Force|Silent Insect|Skull Archfiend of Lightning|Sky Scourge Invicil|Snake Deity's Command|Solemn Judgment|Sorcerer of Dark Magic|Spell Shield Type-8|Spell Vanishing|Spell-Stopping Statute|Stardust Dragon|Stardust Dragon Assault Mode|Starlight Road|Super Polymerization|Super-Electromagnetic Voltech Dragon|Superancient Deepsea King Coelacanth|Swallow Flip|Terrorking Archfiend|The Dragon's Bead|The Selection|Thought Ruler Archfiend|Thunder King Rai-Oh|Trap Jammer|Trap Stun|Trap of Board Eraser|Tutan Mask|Twin-Headed Wolf|Tytannial, Princess of Camellias|Van'Dalgyon the Dark Dragon Lord|Vanity's Call|Vanquishing Light|Vilepawn Archfiend|White Night Dragon|Wicked-Breaking Flamberge - Baou","protection":"Imperial Custom|Interdimensional Matter Transporter|My Body as a Shield|Spirit Barrier|Stardust Dragon|Starlight Road","spot_backrow":"Alien Telepath|Ancient Gear Engineer|Anteatereatingant|Arcane Archer of the Forest|Armed Ninja|Assault Mercenary|Aswan Apparition|B.E.S. Tetran|Batteryman Industrial Strength|Battlestorm|Black Brutdrago|Bone Crusher|Breaker the Magical Warrior|Brionac, Dragon of the Ice Barrier|Burning Beast|Caius the Shadow Monarch|Chiron the Mage|Cloudian - Acid Cloud|Crimson Ninja|Curse of Royal|Cursed Fig|Cyclone Blade|Dark Catapulter|Dark General Freed|Dark Nephthys|Dark Scorpion - Cliff the Trap Remover|De-Spell|Desert Twister|Destiny HERO - Dread Servant|Destructotron|Driving Snow|Dust Tornado|Elemental HERO Stratos|Elemental HERO Wild Wingman|Explosive Magician|Fairy Guardian|Fiend Skull Dragon (Archfiend)|Freed the Matchless General|Freezing Beast|Gladiator Beast Bestiari|Gladiator Beast Octavius|Gladiator Beast's Battle Halberd|Gren, Tactician of Dark World|Gust|Hannibal Necromancer|Icarus Attack|Koa'ki Meiru Sea Panther|Lyla, Lightsworn Sorceress|Magicat|Magna-Slash Dragon|Mobius the Frost Monarch|Morphtronic Cord|Mystical Space Typhoon|Mystical Wind Typhoon|Nobleman of Extermination|Nubian Guard|Orbital Bombardment|Orca Mega-Fortress of Darkness|Phoenix Wing Wind Blast|Pseudo Space|Raigeki Break|Rain Storm|Raiza the Storm Monarch|Rod of Silence - Kay'est|Ryko, Lightsworn Hunter|Sinister Sprocket|Snipe Hunter|Spell Striker|Spiritualism|Stamping Destruction|Stealthroid|Swarm of Locusts|The Six Samurai - Kamon|The Six Samurai - Yaichi|Twister|Unifrog|Uria, Lord of Searing Flames|Victory Viper XX03|Worm Apocalypse|XY-Dragon Cannon|XZ-Tank Cannon|Yamato-no-Kami","mass_removal":"4-Starred Ladybug of Doom|7|A Major Upset|A Wingbeat of Giant Dragon|Acid Rain|Anti Raigeki|Arcana Force EX - The Dark Ruler|Arcanite Magician Assault Mode|Archlord Zerato|Armed Dragon LV10|Armed Dragon LV7|Armoroid|Assault Revival|Assault Slash|Beast King Barbaros|Big Wave Small Wave|Black Rose Dragon|Blast Held by a Tribute|Blasting Fuse|Blind Destruction|Breath of Light|Burst Breath|Burst Return|Burst Stream of Destruction|Byser Shock|Card Rotator|Card of Sanctity|Cell Explosion Virus|Chain Destruction|Chaos Emperor Dragon - Envoy of the End|Chaos End|Chimeratech Overdragon|Chosen One|Colossal Fighter Assault Mode|Contact|Counter Gem|Crystal Abundance|Cyber Eltanin|Cyber Jar|Cyber Prima|Cyclone Boomerang|Dark Armed Dragon|Dark Dust Spirit|Dark Hole|Dark Hunter|Dark Magic Attack|Dark Master - Zorc|Dark Mirror Force|Darklord Zerato|Darkness Neosphere|Deck Devastation Virus|Delta Crow - Anti Reverse|Demise, King of Armageddon|Des Croaking|Destiny Board|Destiny HERO - Dreadmaster|Destruction Cyclone|Detonate|Diffusion Wave-Motion|Disarmament|Doom Shaman|Doomsday Horror|Dragon Piper|Earthbound Immortal Aslla piscu|Earthbound Immortal Ccarayhua|Earthbound Whirlwind|Elemental Burst|Elemental HERO Absolute Zero|Elemental HERO Chaos Neos|Elemental HERO Magma Neos|Elemental HERO Storm Neos|Eliminating the League|Eradicator Epidemic Virus|Eternal Rest|Evil HERO Wild Cyclone|Exile of the Wicked|Fairy Wind|Final Destiny|Firestorm Prominence|Flash of the Forbidden Spell|Froggy Forcefield|Fuh-Rin-Ka-Zan|Fushioh Richie|Gambler of Legend|Gandora the Dragon of Destruction|Garlandolf, King of Destruction|Gatling Dragon|Gemini Trap Hole|Genesis Dragon|Giant Trap Hole|Giant Trunade|Gigantes|Gigastone Omega|Gilford the Lightning|Gozen Match|Grand Convergence|Gravity Behemoth|Great Dezard|Gryphon Wing|Gryphon's Feather Duster|Guardian Sphinx|Harpie's Feather Duster|Heavy Storm|Huge Revolution|Icarus Attack|Ice Master|Ido the Supreme Magical Force|Il Blud|Jigen Bakudan|Jinzo - Lord|Judgment Dragon|Justi-Break|Karma Cut|Koa'ki Meiru Tornado|Koa'ki Meiru War Arms|Lady Ninja Yae|Last Day of Witch|Legendary Flame Lord|Levia-Dragon - Daedalus|Lightning Vortex|Magnetic Mosquito|Majestic Red Dragon|Majestic Star Dragon|Major Riot|Makiu, the Magical Mist|Malevolent Catastrophe|Malice Dispersion|Mega Ton Magical Cannon|Minefield Eruption|Mirror Force|Mispolymerization|Mist Wurm|Moisture Creature|Mormolith|Needle Ceiling|Obelisk the Tormentor|Ocean Dragon Lord - Neo-Daedalus|Offering to the Snake Deity|Ojama Delta Hurricane!!|Ojamuscle|Planet Pollutant Virus|Proof of Powerlessness|Psi-Impulse|Radiant Mirror Force|Radiant Spirit|Raging Earth|Raging Mad Plants|Raigeki|Rainbow Dark Dragon|Rainbow Dragon|Rainbow Neos|Really Eternal Rest|Reckoned Power|Red Dragon Archfiend|Red Dragon Archfiend Assault Mode|Reign-Beaux, Overlord of Dark World|Relinquished Spider|Reptilianne Hydra|Reversal Quiz|Sacred Phoenix of Nephthys|Sand Gambler|Savage Colosseum|Short Circuit|Silent Abyss|Sky Scourge Norleras|Special Hurricane|Spell Gear|Spell Purification|Spell Shattering Arrow|Spell Vanishing|Straight Flush|Swift Birdman Joe|Swords of Concealing Light|System Down|The First Sarcophagus|The Last Warrior from Another Planet|The Law of the Normal|The Wicked Eraser|Thousand Energy|Thunder Crash|Time Wizard|Token Feastevil|Token Thanksgiving|Torrential Tribute|Tragedy|Triangle Power|Tribe-Infecting Virus|Trident Dragion|Tualatin|Umbral Soul|Volcanic Doomfire|Volcanic Eruption|Volcanic Scattershot|Wall of Thorns|Warrior Elimination|Weed Out|Wild Fire|Winged Kuriboh LV10|Wrath of Neos|Yubel - Terror Incarnate","spot_monster":"Abyss Soldier|Adhesive Explosive|Ally of Justice Catastor|Ancient Gear Fist|Anti-Fusion Device|Arcanite Magician|Armed Dragon LV5|Armed Sea Hunter|Armored Cybern|Automatic Laser|Barrel Dragon|Batteryman Industrial Strength|Black Luster Soldier - Envoy of the Beginning|Blackwing - Silverwind the Ascendant|Blade Rabbit|Blast Magician|Blast Sphere|Blaze Accelerator|Blowback Dragon|Book of Life|Bottomless Shifting Sand|Bottomless Trap Hole|Brionac, Dragon of the Ice Barrier|Caius the Shadow Monarch|Catoblepas and the Witch of Fate|Chaos Sorcerer|Clay Charge|Cloudian - Cirrostratus|Cloudian - Poison Cloud|Compulsory Evacuation Device|Continuous Destruction Punch|Core Blaster|Core Reinforcement|Crass Clown|Cross Counter|Crush Card Virus|Cyber Laser Dragon|Cyberdark Edge|Cyberdark Horn|Cyberdark Keel|D - Counter|D.D. Assailant|D.D. Warrior Lady|Dangerous Machine Type-6|Dark Armed Dragon|Dark Core|Dark End Dragon|Dark Master - Zorc|Dark Valkyria|Des Kangaroo|Destiny End Dragoon|Destiny HERO - Doom Lord|Destruction Punch|Destruction Ring|Detonator Circle A|Dimensional Prison|Disc Fighter|Disciple of the Forbidden Spell|Divine Wrath|Domino Effect|Dragon Seeker|Drillroid|Edge Hammer|Ehren, Lightsworn Monk|Elemental HERO Darkbright|Elemental HERO Grand Neos|Elemental HERO Necroid Shaman|Elemental HERO Thunder Giant|Eliminating the League|Evil HERO Lightning Golem|Exiled Force|Exploder Dragon|Exploder Dragonwing|Fissure|Flint Missile|Flip Flop Frog|Fortune Lady Fire|Freed the Brave Wanderer|Frost and Flame Dragon|Future Samurai|Gale Lizard|Gearfried the Swordmaster|Gemini Spark|Getsu Fuhma|Gladiator Beast Murmillo|Golem Sentry|Gravekeeper's Descendant|Gravekeeper's Guard|Gravi-Crush Dragon|Guardian Ceal|Guardian Statue|Hammer Shot|Hand of the Six Samurai|Hero Blast|Hero Counterattack|Horn of Heaven|Icarus Attack|Infernity Force|Jester Confit|Judgment of Anubis|Junk Archer|Kahkki, Guerilla of Dark World|Kaiser Glider|Kaminote Blow|Karma Cut|Koa'ki Meiru Guardian|Koa'ki Meiru Ice|Kryuel|Kuraz the Light Monarch|Legendary Jujitsu Master|Machina Fortress|Magical Dimension|Magical Marionette|Man-Eater Bug|Master Gig|Medusa Worm|Mermaid Archer|Michizure|Miracle Flipper|Mirror of Oaths|Mysterious Guard|Mysterious Triangle|Mystic Box|Mystic Swordsman LV2|Mystic Swordsman LV4|Mystic Swordsman LV6|Nanobreaker|Needle Wall|Neo-Spacian Grand Mole|Nettles|Newdoria|Night Assailant|Ninja Grandmaster Sasuke|Nobleman of Crossout|Offerings to the Doomed|Old Vindictive Magician|Orca Mega-Fortress of Darkness|Order to Charge|Paladin of White Dragon|Phoenix Wing Wind Blast|Pole Position|Psychic Tuning|Pulling the Rug|Rai-Jin|Raigeki Break|Raiza the Storm Monarch|Razor Lizard|Release from Stone|Relinquished|Reptilianne Vaskii|Ring of Destruction|Ritual Sealing|Roulette Barrel|Ryko, Lightsworn Hunter|Ryu Kokki|Sakuretsu Armor|Sasuke Samurai|Search Striker|Security Orb|Shreddder|Skull Lair|Smashing Ground|Snipe Hunter|Snowman Eater|Soul Taker|Stealthroid|Sun Dragon Inti|Swarm of Scarabs|Sword of Dragon's Soul|Synchro Blast Wave|Synchro Deflector|Telepathic Power|The Six Samurai - Irou|The Six Samurai - Zanji|Thousand Knives|Thousand Needles|Thousand-Eyes Restrict|Throwstone Unit|Trap Hole|Treacherous Trap Hole|Tri-Blaze Accelerator|Tribute to the Doomed|Trojan Blast|Turbo Booster|Turbo Cannon|Two Thousand Needles|Underground Arachnid|Vanquishing Light|Vicious Claw|Viser Des|Widespread Ruin|YZ-Tank Dragon|Yomi Ship|Yubel - The Ultimate Nightmare|Zaborg the Thunder Monarch","steal":"Alien Brain|Alien Hypno|Aussa the Earth Charmer|Brain Control|Brain Jacker|Brainwashing Beam|Change of Heart|Chthonian Polymer|Creature Swap|Dark Necrofear|Dharc the Dark Charmer|Doomkaiser Dragon|Dragon Manipulator|Earthbound Immortal Uru|Electric Virus|Enemy Controller|Eria the Water Charmer|Falling Down|Goyo Guardian|Hiita the Fire Charmer|Informer Spider|Intercept|Interplanetary Invader A|Jowls of Dark Demise|Lava Golem|Magical Arm Shield|Marionette Mite|Mark of the Rose|Mass Hypnosis|Mind Control|Mutant Mindmaster|Mystic Box|Possessed Dark Soul|Puppet Plant|Rafflesia Seduction|Reptilianne Viper|Reshef the Dark Being|Shadow Tamer (Archfiend)|Snatch Steal|Synchro Control|Tragoedia|Tuner's Scheme|Union Rider|Wynn the Wind Charmer","revival":"Agido|Alien Ammonite|Apocatequil|Arcanite Magician Assault Mode|Archfiend's Roar|Armored Axon Kicker|Assault Revival|Athena|Autonomous Action Unit|Backs to the Wall|Battery Charger|Beast of the Pharaoh|Black Garden|Black Salvo|Blackwing - Blizzard the Far North|Blazewing Butterfly|Bone Temple Block|Book of Life|Branch!|Call of the Haunted|Call of the Reaper|Chimera the Flying Mythical Beast|Cloudian - Turbulence|Cocoon Party|Cocoon Rebirth|Cocoon Veil|Code A Ancient Ruins|Colossal Fighter|Colossal Fighter Assault Mode|Core Reinforcement|Crystal Abundance|Cunning of the Six Samurai|Cyborg Doctor|Dark Bug|Dark Horus|Debris Dragon|Decoy Dragon|Descending Lost Star|Destiny HERO - Captain Tenacious|Destiny HERO - Dreadmaster|Destiny HERO - Fear Monger|Dimension Fusion|Doom Shaman|Doomkaiser Dragon Assault Mode|Elemental HERO Necroid Shaman|Emergency Assistance|Falchion Beta|Fire Ant Ascator|Fortune Lady Dark|Fossil Excavation|Fulfillment of the Contract|Fushioh Richie|Gaia Plate the Earth Giant|Gateway of the Six|Gateway to Dark World|Give and Take|Gladiator Beast Darius|Gottoms' Emergency Call|Gravekeeper's Chief|Hyper Psychic Blaster Assault Mode|Hysteric Party|Ido the Supreme Magical Force|Il Blud|Infernity Force|Iron Chain Repairman|Jinzo - Returner|Junk Box|Junk Synchron|Kinka-byo|Lava Dragon|Level Modulation|Limit Reverse|Lord Poison|Lumina, Lightsworn Summoner|Machine Assembly Line|Majestic Red Dragon|Majestic Star Dragon|Mezuki|Miracle Fertilizer|Miracle Restoring|Mokey Mokey King|Monster Reborn|Moon Dragon Quilla|Morphtronic Map|O - Oversoul|Ojama Country|Paladin of the Cursed Dragon|Phoenix Gearfried|Plant Food Chain|Premature Burial|Raging Cloudian|Re-Fusion|Red Dragon Archfiend Assault Mode|Red-Eyes Darkness Metal Dragon|Red-Eyes Wyvern|Rekindling|Return from the Different Dimension|Return of the Six Samurai|Revival of the Immortals|Rite of Spirit|Seed of Flame|Silent Doom|Skyscraper 2 - Hero City|Spell Striker|Spirit Caller|Spirit of the Pharaoh|Spiritual Earth Art - Kurogane|Spyder Spider|Stardust Dragon Assault Mode|Summon Cloud|Sun Dragon Inti|Supersonic Skull Flame|Supervise|Swing of Memories|Symbols of Duty|Telekinetic Power Well|The Creator|The Dark Creator|The Puppet Magic of Dark Ruler|The Shallow Grave|The World Tree|Treeborn Frog|Ultimate Ancient Gear Golem|Vampire Genesis|Van'Dalgyon the Dark Dragon Lord|Vanguard of the Dragon|Variety Comes Out|Victoria|Wicked Rebirth|XX-Saber Faultroll|XX-Saber Fulhelmknight|Zombie Master","extender":"Alien Dog|Allure Queen LV3|Allure Queen LV5|Ancient Fairy Dragon|Ancient Gear|Arcana Force III - The Empress|Archlord Kristya|Armed Dragon LV3|Armed Dragon LV5|Avalanching Aussa|Batteryman Charger|Beast Machine King Barbaros Ür|Bicular|Blackwing - Blizzard the Far North|Blackwing - Bora the Spear|Blackwing - Gale the Whirlwind|Blackwing - Sirocco the Dawn|Blackwing - Vayu the Emblem of Honor|Blazing Hiita|Chrysalis Chicky|Chrysalis Dolphin|Chrysalis Larva|Chrysalis Mole|Chrysalis Pantail|Chrysalis Pinny|Commander Covington|Cross Porter|Cyber Dinosaur|Cyber Dragon|Dark Grepher|Dark Lucius LV4|Dark Lucius LV6|Debris Dragon|Decayed Commander|Deep Sea Diva|Destiny HERO - Disk Commander|Destiny HERO - Malicious|Doom Shaman|Emergency Teleport|Geartown|Gemini Scorpion|Gigantes|Gigaplant|Gilasaurus|Goka, the Pyre of Malice|Gorz the Emissary of Darkness|Grandmaster of the Six Samurai|Great Dezard|Great Shogun Shien|Guardian Eatos|Guardian of Order|Hand of Nephthys|Hardened Armed Dragon|Horus the Black Flame Dragon LV4|Horus the Black Flame Dragon LV6|Ice Master|Il Blud|Instant Fusion|Izanagi|Jester Confit|Junk Synchron|Kaibaman|Knight of the Red Lotus|Last Will|Level Warrior|Lonefire Blossom|Machina Soldier|Magical Exemplar|Marauding Captain|Mausoleum of the Emperor|Morphtronic Cameran|Morphtronic Scopen|Mystic Swordsman LV4|Neo-Parshath, the Sky Paladin|Ogre of the Scarlet Sorrow|Ojama Red|One for One|Oracle of the Sun|Paladin of White Dragon|Peten the Dark Clown|Phantom Dragon|Phoenixian Seed|Pinch Hopper|Plaguespreader Zombie|Puppet King|Quickdraw Synchron|Raging Eria|Red-Eyes Darkness Metal Dragon|Rescue Cat|Silent Magician LV4|Silent Swordsman LV3|Silent Swordsman LV5|Skilled White Magician|Skull Conductor|Skull Flame|Spell Striker|Storming Wynn|Summon Reactor SK|Summoner Monk|Swap Frog|Sword Master|Test Tiger|The Agent of Creation - Venus|The Creator Incarnate|The Fiend Megacyber|The Thing in the Crater|The Tricky|Tragoedia|Tricular|Tualatin|Turbo Booster|Turbo Synchron|Turret Warrior|Twilight Rose Knight|Ultimate Insect LV1|Ultimate Insect LV3|Ultimate Insect LV5|Ultimate Offering|Vampiric Orchis|Van'Dalgyon the Dark Dragon Lord|Winged Kuriboh LV9|XX-Saber Gardestrike|Yubel - Terror Incarnate","beatstick":"Abyss Soldier|Airknight Parshath|Alien Shocktrooper|Alien Warrior|Ancient Gear Knight|Apocatequil|Archfiend General|Armed Sea Hunter|Armor Exe|Arsenal Bug|Assault Beast|Assault Mercenary|Asura Priest|Avenging Knight Parshath|Aztekipede, the Worm Warrior|Bazoo the Soul-Eater|Beast Striker|Berserk Gorilla|Black Veloci|Blackwing - Bora the Spear|Blackwing - Shura the Blue Flame|Blackwing - Sirocco the Dawn|Blackwing Armed Wing|Blade Knight|Blindly Loyal Goblin|Blizzard Dragon|Boar Soldier|Breaker the Magical Warrior|Brron, Mad King of Dark World|Cactus Bouncer|Cactus Fighter|Caius the Shadow Monarch|Card Trooper|Catoblepas and the Witch of Fate|Cave Dragon|Chainsaw Insect|Chiron the Mage|Cross-Sword Beetle|Crusader of Endymion|Crystal Beast Sapphire Pegasus|Cyber Dragon|Cyber Harpie Lady|D.D. Survivor|D.D. Warrior Lady|Dark Elf|Dark Valkyria|Dark Zebra|Destroyersaurus|Djinn Presider of Rituals|Don Zaloog|Doomcaliber Knight|Drill Warrior|Elemental HERO Captain Gold|Elemental HERO Neos Alius|Elemental HERO Stratos|Evil HERO Malicious Edge|Evocator Chevalier|Exarion Universe|Exodia Necross|Familiar-Possessed - Aussa|Familiar-Possessed - Eria|Familiar-Possessed - Hiita|Familiar-Possessed - Wynn|Flamvell Firedog|Flamvell Uruquizas|Flash Assailant|Fossil Tusker|Gaia Knight, the Force of Earth|Gaia Soul the Combustible Collective|Garoth, Lightsworn Warrior|Gearfried the Iron Knight|Gemini Lancer|Giant Kozaky|Giant Orc|Gigantes|Gigantic Cephalotus|Gladiator Beast Laquari|Goblin Attack Force|Goblin Elite Attack Force|Granadora|Gravekeeper's Spear Soldier|Gyaku-Gire Panda|Harpie Queen|Harvest Angel of Wisdom|Herald of Creation|Homunculus the Alchemic Being|Hydra Viper|Hysteric Fairy|Immortal Ruler|Indomitable Fighter Lei Lei|Infernal Dragon|Infernity Archfiend|Injection Fairy Lily|Jain, Lightsworn Paladin|Jinzo|Jirai Gumo|Junk Warrior|Koa'ki Meiru Beetle|Koa'ki Meiru Crusader|Koa'ki Meiru Drago|Koa'ki Meiru Gravirose|Koa'ki Meiru Guardian|Koa'ki Meiru Ice|Koa'ki Meiru Powerhand|Koa'ki Meiru Sea Panther|Koa'ki Meiru Urnight|Kunoichi|Kycoo the Ghost Destroyer|Machina Gearframe|Machina Sniper|Mad Archfiend|Mataza the Zapper|Max Warrior|Metabo-Shark|Mirage Dragon|Mobius the Frost Monarch|Mystic Swordsman LV4|Neo Space Pathfinder|Ninja Grandmaster Sasuke|Nitro Warrior|Nuvia the Wicked|Oxygeddon|Paladin of White Dragon|Paladin of the Cursed Dragon|Panther Warrior|Phantom of Chaos|Princess Curran|Princess Pikeru|Psychic Snail|Raiza the Storm Monarch|Rare Metal Dragon|Regenerating Mummy|Reptilianne Scylla|Rockstone Warrior|Ryu Kokki|Shadowknight Archfiend|Skull Conductor|Slate Warrior|Soul of Purity and Light|Spear Dragon|Spined Gillman|St. Joan|Steamroid|Sunlight Unicorn|Superalloy Beast Raptinus|Susa Soldier|Terrorking Archfiend|The Bistro Butcher|The Six Samurai - Zanji|The Unfriendly Amazon|Thunder King Rai-Oh|Thunder Nyan Nyan|Toon Gemini Elf|Toon Goblin Attack Force|Trap Eater|Tribe-Infecting Virus|Tuned Magician|Turbo Warrior|Vampire Lord|Victoria|Volcanic Rocket|Volcanic Slicer|Voltic Kong|Warrior of Atlantis|Wind Effigy|Winged Rhynos|Wulf, Lightsworn Beast|X-Saber Galahad|Zaborg the Thunder Monarch|Zeradias, Herald of Heaven|Zombie Mammoth|Zombie Master|Zombyra the Dark","hand_trap":"Battle Fader|Blackwing - Kalut the Moon Shadow|D.D. Crow|Gorz the Emissary of Darkness|Honest|Kuriboh|Tragoedia","wall":"Amazoness Fighter|Ambush Fangs|Arcana Force XIV - Temperance|Arcanite Magician Assault Mode|Archfiend of Gilfer|Armored Cybern|B.E.S. Tetran|Banisher of the Light|Battle Fader|Big Shield Gardna|Black Stego|Blackwing Armor Master|Book of Eclipse|Boot-Up Soldier - Dread Dynamo|Botanical Lion|Castle Gate|Catapult Turtle|Changing Destiny|Cloudian - Ghost Fog|Cocoon of Evolution|Consecrated Light|Criosphinx|Crystal Beast Emerald Tortoise|Crystal Pair|Curse of Anubis|Cyber Archfiend|Cyber Barrier Dragon|Cyber Valley|D - Fortune|D.D. Assailant|Dark Flare Knight|Dark Necrofear|Dark Red Enchanter|Dark Sage|Dark Spirit of the Silent|Defender, the Magical Knight|Depth Amulet|Des Dendle|Des Wombat|Despair from the Dark|Destiny HERO - Defender|Destiny HERO - Dreadmaster|Dimensional Prison|Disenchanter|Djinn Releaser of Rituals|Dragon Capture Jar|Dragon Ice|Dragon Queen of Tragic Endings|Dragon Seeker|Draining Shield|Dupe Frog|Earth Effigy|Earthquake|Elemental HERO Poison Rose|Elemental HERO Woodsman|Emissary of the Oasis|Emperor Sem|Exxod, Master of The Guard|Fiendish Chain|Flamvell Guard|Flying Saucer Muusik'i|Fortress Warrior|Fossil Dyna Pachycephalo|Fushioh Richie|G.B. Hunter|Gear Golem the Moving Fortress|Giant Axe Mummy|Gigastone Omega|Gladiator Beast Hoplomus|Gorz the Emissary of Darkness|Grapple Blocker|Grave Protector|Gravity Bind|Great Dezard|Guardian Sphinx|Half or Nothing|Harpie Lady Sisters|Harpie's Pet Dragon|Hedge Guard|Hino-Kagu-Tsuchi|Infernity Necromancer|Insect Neglect|Insect Queen|Javelin Beetle|Jenis, Lightsworn Mender|Kid Guard|Koa'ki Meiru Speeder|Krebons|Kuriboh|Kuribon|Legendary Jujitsu Master|Level Limit - Area B|Lightsworn Barrier|Magic Cylinder|Magic Hole Golem|Maiden of the Aqua|Manga Ryu-Ran|Marshmallon|Messenger of Peace|Mind Protector|Miracle Jurassic Egg|Moai Interceptor Cannons|Moisture Creature|Monk Fighter|Morphtransition|Morphtronic Boomboxen|Mutant Mindmaster|Necro Gardna|Negate Attack|Neo-Spacian Glow Moss|Neo-Spacian Twinkle Moss|No Entry!!|Obsidian Dragon|Offering to the Immortals|Oracle of the Sun|Phantom Beast Thunder-Pegasus|Prickle Fairy|Pumpking the King of Ghosts|Radiant Jeral|Rainbow Path|Reptilianne Gardna|Ritual Cage|Rocket Warrior|Rockstone Warrior|Royal Magical Library|Sakuretsu Armor|Sand Moth|Sauropod Brachion|Scapegoat|Scary Moth|Scrap-Iron Scarecrow|Scrubbed Raid|Serpentine Princess|Shark Cruiser|Shield Worm|Skull Guardian|Slip of Fortune|Spell Striker|Sphinx Teleia|Spider Egg|Spirit Barrier|Spirit Reaper|Stone Statue of the Aztecs|Summon Reactor SK|Super Junior Confrontation|Swords of Concealing Light|Swords of Revealing Light|Synchro Deflector|The Creator|The Forgiving Maiden|The Lady in Wight|Thousand-Eyes Jellyfish|Thousand-Eyes Restrict|Threatening Roar|Throwstone Unit|Tornado Wall|Total Defense Shogun|Truckroid|Turret Warrior|Valkyrion the Magna Warrior|Victory Dragon|Waboku|Wall Shadow|Wall of Revealing Light|Winged Kuriboh|Witch Doctor of Sparta|X-Saber Galahad|Yamata Dragon|Yubel|Yubel - Terror Incarnate|Yubel - The Ultimate Nightmare|Zeman the Ape King|Zero Gardna","burn":"Abare Ushioni|Amazoness Archer|Ameba|Ancient Gear Cannon|Ancient Gear Explosive|Ancient Gear Tank|Andro Sphinx|Anti-Aircraft Flower|Armory Arm|Athena|Attack and Receive|Backfire|Bad Reaction to Simochi|Barrel Behind the Door|Black Pendant|Blast Asmodian|Blast Held by a Tribute|Blast Sphere|Blasting the Ruins|Bowganian|Brutal Potion|Burning Skull Head|Caius the Shadow Monarch|Cannon Soldier|Cannon Soldier MK-2|Castle Gate|Catapult Turtle|Ceasefire|Cemetary Bomb|Chain Detonation|Chain Strike|Change of Hero - Reflector Ray|Chaos Burst|Chaos Emperor Dragon - Envoy of the End|Clay Charge|Cloudian - Poison Cloud|Cobra Jar|Coffin Seller|Cyber Summon Blaster|Cyberdark Keel|Cyclone Boomerang|D - Chain|D.D. Dynamite|Dark Eradicator Warlock|Dark Room of Nightmare|Dark Strike Fighter|Darkblaze Dragon|Des Koala|Des Volstgalph|Destiny End Dragoon|Destiny HERO - Dunker|Destruction Ring|Destructive Draw|Detonator Circle A|Divine Dragon - Excelion|Doppelganger|Dora of Fate|Dragon's Gunfire|Earthbound Immortal Aslla piscu|Earthbound Immortal Ccapac Apu|Earthbound Immortal Chacu Challhua|Ebon Magician Curran|Edge Hammer|Elemental HERO Flame Wingman|Elemental HERO Lady Heat|Elemental HERO Shining Flare Wingman|Elephant Statue of Disaster|Everliving Underworld Cannon|Evil Blast|Evil HERO Infernal Sniper|Evil Thorn|Exploder Dragonwing|Exxod, Master of The Guard|Final Flame|Fire Darts|Fire Princess|Fire Sorcerer|Fire Trooper|Flame Spirit Ignis|Flamvell Commando|Flamvell Dragnov|Flying Fortress SKY FIRE|Fortune Lady Earth|Fortune Lady Fire|Fossil Tusker|Fuhma Shuriken|Full Salvo|Gallis the Star Beast|Gem Flash Energy|Giant Germ|Gladiator Beast Gaiodiaz|Goblin Thief|Grand Convergence|Grave Ohja|Gravekeeper's Cannonholder|Gravekeeper's Curse|Graverobber's Retribution|Hamon, Lord of Striking Thunder|Hate Buster|Hinotama|Hyper Psychic Blaster Assault Mode|Inferno|Inferno Fire Blast|Iron Chain Blaster|Iron Chain Repairman|Jenis, Lightsworn Mender|Jigen Bakudan|Jinzo - Lord|Judgment of Anubis|Junk Barrage|Just Desserts|KA-2 Des Scissors|King Pyron|Kozaky's Self-Destruct Button|Lady Assailant of Flames|Lava Golem|Legendary Black Belt|Linear Accelerator Cannon|Magic Cylinder|Magical Blast|Magical Explosion|Man-Thro' Tro'|Marshmallon|Mask of the Accursed|Masked Chopper|Mass Driver|Mecha Bunny|Mecha-Dog Marron|Memory Crusher|Meteor Flare|Meteor of Destruction|Minar|Mine Golem|Minefield Eruption|Minor Goblin Official|Mirage Tube|Misfortune|Morphtronic Clocken|Morphtronic Datatron|Natural Disaster|Needle Burrower|Neo-Spacian Aqua Dolphin|Neo-Spacian Marine Dolphin|Neos Force|Neos Wiseman|Nightmare Wheel|Nimble Musasabi|Nitro Unit|Ominous Fortunetelling|Ookazi|Paralyzing Chain|Phantom Beast Rock-Lizard|Phantom Skyblaster|Phoenixian Cluster Amaryllis|Poison Mummy|Poison of the Old Man|Princess Curran|Princess of Tsurugi|Psi-Curse|Pursuit Chaser|Rapid-Fire Magician|Reflect Bounder|Restructer Revolution|Ring of Destruction|Roar of the Earthbound Immortal|Rock Bombardment|Rose Tentacles|Royal Writ of Taxation|Secret Barrel|Seed Cannon|Seismic Crasher|Shadowpriestess of Ohm|Shinato, King of a Higher Plane|Skull Invitation|Solar Flare Dragon|Solar Ray|Soul of Fire|Sparks|Spell Reactor RE|Spell Shattering Arrow|Sphinx Teleia|Spirit Burner|Spiritual Fire Art - Kurenai|Stamping Destruction|Stealth Bird|Summon Reactor SK|Sun Dragon Inti|Super Conductor Tyranno|Supersonic Skull Flame|Synchronized Realm|Tempest Magician|The Agent of Judgment - Saturn|Thestalos the Firestorm Monarch|Thunder Crash|Token Feastevil|Toon Cannon Soldier|Trap Reactor Y FI|Tremendous Fire|Tri-Blaze Accelerator|Trojan Blast|Turbo Rocket|Tyler the Great Warrior|Type Zero Magic Crusher|Ultimate Baseball Kid|Updraft|Van'Dalgyon the Dark Dragon Lord|Venom Burn|Vicious Claw|Volcanic Doomfire|Volcanic Hammerer|Volcanic Queen|Volcanic Scattershot|Volcanic Slicer|Wave-Motion Cannon|White Potan|Winged Kuriboh LV10|Witch Doctor of Sparta|Woodland Sprite|Yubel|Yubel - Terror Incarnate|Yubel - The Ultimate Nightmare|Zoma the Spirit","hand_disruption":"Amazoness Chain Master|Appointer of the Red Lotus|Card Destruction|Cloudian - Altus|Confiscation|Crush Card Virus|D.D. Designator|Dangerous Machine Type-6|Dark Deal|Dark Red Enchanter|Deck Devastation Virus|Delinquent Duo|Don Zaloog|Dragged Down into the Grave|Dragon Queen of Tragic Endings|Drop Off|Eliminating the League|Eradicator Epidemic Virus|Exchange|Fengsheng Mirror|Fuh-Rin-Ka-Zan|Gambler of Legend|Gladiator Lash|Great Phantom Thief|Introduction to Gallantry|Jowgen the Spiritualist|Light of Judgment|Machina Fortress|Mazera DeVille|Mind Crush|Mind Haxorz|Mirage of Nightmare|Morphing Jar|Necklace of Command|Neo-Spacian Aqua Dolphin|Neo-Spacian Marine Dolphin|Reaper on the Nightmare|Reload|Robbin' Goblin|Secrets of the Gallant|Silpheed|Smoke Grenade of the Thief|Spell Vanishing|Spirit Reaper|Spiritual Water Art - Aoi|Terrible Deal|The Forceful Sentry|The Secret of the Bandit|Thestalos the Firestorm Monarch|Toon Gemini Elf|Trap Dustshoot|White Magical Hat|X-Saber Airbellum|X-Saber Urbellum|XX-Saber Gottoms","book":"Book of Moon|Tsukuyomi","searcher":"Ancient Fairy Dragon|Arcane Apprentice|Archfiend General|Arsenal Summoner|Assault Beast|Berfomet|Birdface|Black Whirlwind|Botanical Girl|Charge of the Light Brigade|Core Transport Unit|Cross Porter|D - Time|Dark General Freed|Dark Sage|Dark Scorpion - Meanae the Thorn|Destroyersaurus|Doctor Cranium|Dupe Frog|E - Emergency Call|Elemental HERO Captain Gold|Elemental HERO Stratos|Flamvell Dragnov|Flying Saucer Muusik'i|Fossil Dig|Freed the Matchless General|Fusion Sage|Gather Your Mind|Generation Shift|Gladiator Beast Samnite|Gladiator Beast Spartacus|Gladiator Proving Ground|Goblin Zombie|Gokipon|Gold Sarcophagus|Gravekeeper's Commandant|Green Gadget|Harpie Queen|Hecatrice|Hidden Armory|Infernity Archfiend|Iron Blacksmith Kotetsu|Jade Knight|Kid Guard|King of the Swamp|Koa'ki Meiru Boulder|Machina Defender|Machina Gearframe|Machina Peacekeeper|Manju of the Ten Thousand Hands|Morphtronic Forcefield|Morphtronic Remoten|Ocean's Keeper|Offering to the Immortals|Ojama Blue|Ojamagic|Oracle of the Sun|Oshaleon|Preparation of Rites|Rai-Mei|Rainbow Path|Raptor Wing Strike|Red Gadget|Reinforcement of the Army|Reptilianne Gardna|Sangan|Scarr, Scout of Dark World|Senju of the Thousand Hands|Sonic Bird|Spell Power Grasp|Sphere of Chaos|Summoner's Art|Swap Frog|Terraforming|The White Stone of Legend|Thunder Dragon|Toon Table of Contents|Violet Witch|Volcanic Shell|Warrior of Atlantis|Witch of the Black Forest|Woodland Archer|Worm Cartaros|XX-Saber Garsem|Yellow Gadget|Zeradias, Herald of Heaven","floodgate":"Ancient Gear Gadjiltron Dragon|Archlord Kristya|Banisher of the Radiance|Chain Energy|Cold Wave|Consecrated Light|Dimensional Fissure|Fossil Dyna Pachycephalo|Gravity Bind|Imperial Iron Wall|Jinzo|Jowgen the Spiritualist|King Tiger Wanghu|Koa'ki Meiru Drago|Kycoo the Ghost Destroyer|Lava Golem|Level Limit - Area B|Light-Imprisoning Mirror|Mask of Restrict|Messenger of Peace|Mirage Dragon|Necrovalley|Nightmare Wheel|Prohibition|Rivalry of Warlords|Royal Decree|Royal Oppression|Shadow-Imprisoning Mirror|Skill Drain|Soul Release|Spell Canceller|Thousand-Eyes Restrict|Thunder King Rai-Oh|Vanity's Fiend|Wall of Revealing Light|Xing Zhen Hu|Zombie World","flip":"4-Starred Ladybug of Doom|A Cat of Ill Omen|Alien Grey|An Owl of Luck|Armed Ninja|Arsenal Summoner|Aussa the Earth Charmer|Batteryman Micro-Cell|Big Eye|Bite Shoes|Bombardment Beetle|Brain Jacker|Bubonic Vermin|Castle of Dark Illusions|Cobra Jar|Crimson Ninja|Crystal Seer|Cyber Jar|DUCKER Mobile Cannon|Dark Cat with White Tail|Dark Mimic LV1|Dark-Eyes Illusionist|Dekoichi the Battlechanted Locomotive|Des Feral Imp|Des Koala|Desertapir|Dharc the Dark Charmer|Dice Jar|Dimension Jar|Dragon Manipulator|Dragon Piper|Dummy Golem|Eria the Water Charmer|Fiber Jar|Fire Sorcerer|Gadget Arms|Gale Lizard|Gravekeeper's Guard|Gravekeeper's Spy|Gravitic Orb|Greenkappa|Guard Dog|Hade-Hane|Hane-Hane|Hiita the Fire Charmer|Hiro's Shadow Scout|Invader of the Throne|Iron Blacksmith Kotetsu|Jigen Bakudan|Jowls of Dark Demise|Lady Assailant of Flames|Machina Defender|Magical Merchant|Magical Plant Mandragola|Magician of Faith|Magnetic Mosquito|Man-Eater Bug|Mask of Darkness|Morphing Jar|Morphing Jar 2|Mysterious Guard|Needle Worm|Night Assailant|Nobleman-Eater Bug|Old Vindictive Magician|Parasite Paracide|Penguin Soldier|Phantom Cricket|Poison Mummy|Princess of Tsurugi|Rafflesia Seduction|Reaper of the Cards|Rigorous Reaver|Rinyan, Lightsworn Rogue|Ryko, Lightsworn Hunter|Searchlightman|Shadow Tamer (Archfiend)|Skelengel|Slate Warrior|Snowman Eater|Sonic Jammer|Spear Cretin|Spirit Caller|Summoner of Illusions|Super-Nimble Mega Hamster|Supply|The Immortal of Thunder|The Stern Mystic|Tornado Bird|Trap Master|Wall of Ivy|Weather Report|Whirlwind Weasel|White Ninja|Witch Doctor of Chaos|Worm Apocalypse|Worm Cartaros|Worm Dimikles|Wynn the Wind Charmer","mill":"Archfiend's Oath|Armageddon Knight|Aurkus, Lightsworn Druid|Card Destruction|Card Trooper|Celestia, Lightsworn Angel|Charge of the Light Brigade|Colossal Fighter Assault Mode|Conscription|Crystal Seer|Dark Grepher|Destiny HERO - Diamond Dude|Ehren, Lightsworn Monk|Elemental HERO Prisma|Enchanting Fitting Room|Featherizer|Fiend Comedian|Foolish Burial|Future Fusion|Garoth, Lightsworn Warrior|Glorious Illusion|Graceful Charity|Gragonith, Lightsworn Dragon|Hero Mask|Hidden Armory|Iron Chain Dragon|Jain, Lightsworn Paladin|Lightsworn Barrier|Lumina, Lightsworn Summoner|Lyla, Lightsworn Sorceress|Magical Merchant|Monster Gate|Morphing Jar 2|Needlebug Nest|Next to be Lost|Reasoning|Rock Bombardment|Ryko, Lightsworn Hunter|Scrap Recycler|Shire, Lightsworn Spirit|Skreech|Solar Recharge|Sunlight Unicorn|Swap Frog|Venom Shot","tuner":"Alien Ammonite|Arcane Apprentice|Black Salvo|Blackwing - Blizzard the Far North|Blackwing - Gale the Whirlwind|Blackwing - Mistral the Silver Shield|Blackwing - Vayu the Emblem of Honor|Chaos-End Master|Comrade Swordsman of Landstar|Copy Plant|Counselor Lily|Cryomancer of the Ice Barrier|Dark Resonator|Dark Tinker|Debris Dragon|Deep Sea Diva|Drill Synchron|Eccentric Boy|Emissary from Pandemonium|Fire Ant Ascator|Fishborg Blaster|Flamvell Guard|Flamvell Magician|Frequency Magician|Hanewata|Herald of Orange Light|Hyper Synchron|Iron Chain Coil|Junk Synchron|Jutte Fighter|Krebons|Magna Drago|Majestic Dragon|Mind Master|Mist Valley Shaman|Mist Valley Soldier|Morphtronic Remoten|Morphtronic Scopen|Nettles|Night's End Sorcerer|Nitro Synchron|Plaguespreader Zombie|Psychic Commander|Psychic Jumper|Quickdraw Synchron|Reptilianne Viper|Road Synchron|Rose, Warrior of Revenge|Royal Swamp Eel|Shiba-Warrior Taro|Sinister Sprocket|Stygian Security|Sunny Pixie|Supay|Sword Master|The White Stone of Legend|Torapart|Trap Eater|Turbo Rocket|Turbo Synchron|Twilight Rose Knight|Witch of the Black Rose|X-Saber Airbellum|XX-Saber Fulhelmknight","gy_effect":"Arcane Apprentice|Archfiend of Gilfer|Beast of the Pharaoh|Beiige, Vanguard of Dark World|Black Ptera|Blackwing - Vayu the Emblem of Honor|Botanical Girl|Broww, Huntsman of Dark World|Burning Algae|Cockroach Knight|Counselor Lily|Cross Porter|Dandylion|Dark Necrofear|Dark Nephthys|Dark Simorgh|Dark Verger|Deepsea Macrotrema|Destiny End Dragoon|Destiny HERO - Dasher|Destiny HERO - Departed|Destiny HERO - Fear Monger|Destiny HERO - Malicious|Djinn Cursenchanter of Rituals|Djinn Disserere of Rituals|Djinn Presider of Rituals|Djinn Prognosticator of Rituals|Djinn Releaser of Rituals|Dragon Queen of Tragic Endings|Dupe Frog|Electric Snake|Emissary of the Afterlife|Fishborg Blaster|Flamvell Dragnov|Fox Fire|Genesis Dragon|Goldd, Wu-Lord of Dark World|Gren, Tactician of Dark World|Hyper Synchron|Infernal Dragon|Informer Spider|Jinzo - Returner|Kahkki, Guerilla of Dark World|Kryuel|Level Eater|Machina Fortress|Magicat|Makyura the Destructor|Malice Doll of Demise|Manticore of Darkness|Masked Beast Des Gardius|Mezuki|Necro Gardna|Nitro Synchron|Oyster Meister|Peten the Dark Clown|Phoenixian Cluster Amaryllis|Pixie Knight|Plaguespreader Zombie|Quillbolt Hedgehog|Radiant Jeral|Red-Eyes Wyvern|Reign-Beaux, Overlord of Dark World|Sacred Phoenix of Nephthys|Samsara Lotus|Sangan|Shield Warrior|Shiny Black C|Sillva, Warlord of Dark World|Sinister Serpent|Sinister Sprocket|Skull-Mark Ladybug|Spear Cretin|Stardust Dragon Assault Mode|Stardust Xiaolong|Sunny Pixie|Supay|Supersonic Skull Flame|The Immortal Bushi|The Immortal of Thunder|The Unhappy Maiden|The White Stone of Legend|Totem Dragon|Treeborn Frog|Tuningware|Vampire Lord|Volcanic Counter|Volcanic Scattershot|Witch of the Black Forest|Wulf, Lightsworn Beast|Zeta Reticulant","floater":"Card Trooper|Dandylion|Elemental HERO Absolute Zero|Flying Kamakiri 1|Giant Germ|Giant Rat|Goblin Zombie|Howling Insect|Hyena|Machina Peacekeeper|Masked Dragon|Mother Grizzly|Mystic Tomato|Nimble Momonga|Nova Summoner|Pyramid Turtle|Sangan|Shien's Footsoldier|Shining Angel|Stygian Security|Troop Dragon|UFO Turtle|Warrior Lady of the Wasteland|XX-Saber Emmersblade","fodder":"Arcana Force VI - The Lovers|Arcana Force XVIII - The Moon|Bamboo Scrap|Black Garden|Blockman|Blue Thunder T-45|Cactus Fighter|Cloning|Cloudian - Sheep Cloud|Cobra Jar|Damage Translation|Dandylion|Des Dendle|Destiny HERO - Double Dude|Destiny HERO - Malicious|Double Coston|Earth Effigy|Exiled Force|Fiend's Sanctuary|Fiendish Engine Omega|Fires of Doomsday|Flame Ruler|Gellenduo|Goka, the Pyre of Malice|Grinder Golem|Horseytail|Insect Queen|Jam Breeding Machine|Kaiser Sea Horse|Lekunga|Limit Impulse|Lord British Space Fighter|Metabo Globster|Multiplication of Ants|Multiply|Mystik Wok|Nightmare Archfiends|Offering to the Immortals|Ojama Trio|Oyster Meister|Phantasmal Martyrs|Phantom Skyblaster|Physical Double|Raviel, Lord of Phantasms|Regenerating Rose|Reptilianne Spawn|Revival Gift|Rockstone Warrior|Sangan|Scapegoat|Seed of Flame|Sinister Seeds|Sinister Serpent|Soul Exchange|Spider Egg|Statue of the Wicked|Stray Lambs|Substitoad|Synthetic Seraphim|Thunder Dragon|Token Feastevil|Totem Dragon|Treeborn Frog|Tricky Spell 4|Vicious Claw|Victory Viper XX03|Wall of Ivy|Wild Fire|Wind Effigy|Worm Bait|Zeta Reticulant","draw":"7|Accumulated Fortune|Advance Draw|Airknight Parshath|Alchemy Cycle|Alien Grey|Allure of Darkness|Arcane Barrier|Assault Teleport|At One With the Sword|Avatar of The Pot|Batteryman Micro-Cell|Bee List Soldier|Blizzed, Defender of the Ice Barrier|Bountiful Artemis|Break! Draw!|Broww, Huntsman of Dark World|Card Trader|Cards of Consonance|Chaos Greed|Common Charity|Convert Contact|Core Compression|Cup of Ace|Cyber Archfiend|Cyber Jar|Cyber Valley|Dangerous Machine Type-6|Dark Mimic LV1|Dark Mimic LV3|Dark Spirit Art - Greed|Darknight Parshath|Defense Draw|Dekoichi the Battlechanted Locomotive|Des Lacooda|Destiny Draw|Destiny HERO - Diamond Dude|Destiny HERO - Disk Commander|Diamond-Dust Cyclone|Electric Snake|Evil HERO Infernal Prodigy|Fifth Hope|Fish Depth Charge|Flame Ogre|Fortune Lady Water|Fortune's Future|Fragrance Storm|Garoth, Lightsworn Warrior|Gemini Imps|Gemini Spark|Gladiator Beast's Respite|Gladiator's Return|Golden Bamboo Sword|Good Goblin Housekeeping|Graceful Charity|Greed Grado|Guard Penalty|Heart of the Underdog|Heavy Slump|Helping Robo for Combat|Hero Medal|Iris, the Earth Mother|Ivy Shackles|Jar of Greed|Kuraz the Light Monarch|Legacy of Yata-Garasu|Lighten the Load|Lucky Chance|Lucky Cloud|Lucky Iron Axe|Lucky Pied Piper|Mad Reloader|Magic Planter|Majestic Mech - Senku|Masked Sorcerer|Mirage of Nightmare|Mirror of Oaths|Molten Zombie|Monster Recovery|Moray of Greed|Morphing Jar|Neo-Parshath, the Sky Paladin|Neo-Spacian Twinkle Moss|Nitro Synchron|Oilman|Pot of Avarice|Pot of Greed|Precious Cards from Beyond|Pride of the Weak|Psychic Overload|Reckless Greed|Rinyan, Lightsworn Rogue|Royal Firestorm Guards|Royal Magical Library|Sacred Crane|Scrap Recycler|Shutendoji|Six Samurai United|Skelengel|Sky Scourge Norleras|Solar Recharge|Space Gift|Spiral Spear Strike|Spirit of the Six Samurai|Supercharge|Tempest Magician|Tethys, Goddess of Light|The Agent of Wisdom - Mercury|The Beginning of the End|Tongue Twister|Toon Masked Sorcerer|Trade-In|Treasure Map|Trojan Gladiator Beast|Tuningware|Upstart Goblin|Vengeful Shinobi|Vortex Trooper|Witch of the Black Rose|X-Saber Axel|Yamata Dragon","recruiter":"Blackwing - Shura the Blue Flame|Deep Sea Diva|Flying Kamakiri 1|Giant Germ|Giant Rat|Gravekeeper's Spy|Howling Insect|Hyena|Last Will|Lonefire Blossom|Machina Armored Unit|Masked Dragon|Monster Gate|Mother Grizzly|Mystic Tomato|Nimble Momonga|Nova Summoner|One for One|Pyramid Turtle|Reasoning|Rescue Cat|Shien's Footsoldier|Shining Angel|Stygian Security|Substitoad|Summoner Monk|Super Solar Nutrient|Super-Nimble Mega Hamster|Troop Dragon|UFO Turtle|Warrior Lady of the Wasteland|XX-Saber Emmersblade","recursion":"A Feather of the Phoenix|Ambulanceroid|Beckoning Light|Behemoth the King of All Animals|Burial from a Different Dimension|Dark Magician of Chaos|Dimensional Alchemist|Drill Warrior|Elemental HERO Ocean|Genesis Dragon|Gladiator Beast Equeste|Hero Blast|Izanami|Koa'ki Meiru Crusader|Lich Lord, King of the Underworld|Magician of Faith|Mask of Darkness|Mind Trust|Moja|Monster Reincarnation|Morphtronic Remoten|Night Assailant|Pot of Avarice|Preparation of Rites|Quick Charger|Return Zombie|Salvage|Sinister Serpent|Skull Flame|Spell Reproduction|Spirit Force|The Transmigration Prophecy|XX-Saber Ragigura","buff":"A Legendary Ocean|Big Bang Shot|Blackwing - Gale the Whirlwind|Blackwing - Kalut the Moon Shadow|Forbidden Chalice|Honest|Limiter Removal|Megamorph|Shrink|Skyscraper|Solidarity|Soul of Purity and Light|United We Stand","summon_enabler":"Advanced Ritual Art|Ascending Soul|Black Illusion Ritual|Black Luster Ritual|Black Magic Ritual|Branch!|Chain Material|Chthonian Polymer|Commencement Dance|Contract with the Abyss|Contract with the Dark Master|Curse of the Masked Beast|Cyber-Stein|Cyberdark Impact!|Dark Calling|Dark Fusion|De-Fusion|Doriado's Blessing|Dragon's Mirror|Earth Chant|Emblem of the Awakening|End of the World|Final Ritual of the Ancients|Fortress Whale's Oath|Fusion Gate|Fusion Recovery|Fusion Sage|Future Fusion|Garma Sword Oath|Hamburger Recipe|Incandescent Ordeal|Instant Fusion|Javelin Beetle Pact|Metamorphosis|Miracle Fusion|NEX|Non-Fusion Area|Novox's Prayer|Overload Fusion|Polymerization|Power Bond|Revival of Dokurorider|Revoke Fusion|Ritual Buster|Ritual Foregone|Ritual of Destruction|Ritual of Grace|Samsara|Shinato's Ark|Skilled Dark Magician|Super Polymerization|Synthesis Spell|Turtle Oath|War-Lion Ritual|White Dragon Ritual|Zera Ritual","position_change":"Enemy Controller|Gravekeeper's Assailant","battle_recruiter":"Flying Kamakiri 1|Giant Germ|Giant Rat|Gladiator Beast Murmillo|Gladiator Beast Retiari|Gladiator Beast Secutor|Howling Insect|Hyena|Masked Dragon|Mother Grizzly|Mystic Tomato|Nimble Momonga|Nova Summoner|Pyramid Turtle|Shien's Footsoldier|Shining Angel|Stygian Security|Troop Dragon|UFO Turtle|Warrior Lady of the Wasteland|XX-Saber Emmersblade"},"goat":{"draw":"7|Airknight Parshath|Avatar of The Pot|Chaos Greed|Cyber Jar|Dark Mimic LV1|Dark Mimic LV3|Dekoichi the Battlechanted Locomotive|Des Lacooda|Electric Snake|Good Goblin Housekeeping|Graceful Charity|Heart of the Underdog|Heavy Slump|Helping Robo for Combat|Jar of Greed|Lighten the Load|Masked Sorcerer|Mirage of Nightmare|Molten Zombie|Monster Recovery|Morphing Jar|Pot of Greed|Precious Cards from Beyond|Reckless Greed|Royal Magical Library|Sacred Crane|Spiral Spear Strike|The Agent of Wisdom - Mercury|Toon Masked Sorcerer|Upstart Goblin|Yamata Dragon","mill":"Archfiend's Oath|Card Destruction|Enchanting Fitting Room|Graceful Charity|Magical Merchant|Monster Gate|Morphing Jar #2|Reasoning|Rock Bombardment","mass_removal":"4-Starred Ladybug of Doom|7|A Wingbeat of Giant Dragon|Acid Rain|Anti Raigeki|Archlord Zerato|Armed Dragon LV7|Big Wave Small Wave|Blast Held by a Tribute|Blind Destruction|Burst Breath|Burst Stream of Destruction|Byser Shock|Card of Sanctity|Chain Destruction|Chaos Emperor Dragon - Envoy of the End|Chaos End|Chosen One|Cyber Jar|Dark Dust Spirit|Dark Hole|Dark Magic Attack|Dark Master - Zorc|Dark Mirror Force|Deck Devastation Virus|Destiny Board|Diffusion Wave-Motion|Disarmament|Dragon Piper|Elemental Burst|Eternal Rest|Exile of the Wicked|Final Destiny|Fuh-Rin-Ka-Zan|Fushioh Richie|Gatling Dragon|Giant Trunade|Gigantes|Great Dezard|Gryphon Wing|Gryphon's Feather Duster|Guardian Sphinx|Harpie's Feather Duster|Heavy Storm|Huge Revolution|Jigen Bakudan|Lady Ninja Yae|Legendary Flame Lord|Levia-Dragon - Daedalus|Lightning Vortex|Major Riot|Malice Dispersion|Mega Ton Magical Cannon|Minefield Eruption|Mirror Force|Mispolymerization|Moisture Creature|Needle Ceiling|Ocean Dragon Lord - Neo-Daedalus|Ojama Delta Hurricane!!|Raigeki|Really Eternal Rest|Reversal Quiz|Sacred Phoenix of Nephthys|Sand Gambler|Special Hurricane|Spell Purification|Spell Vanishing|Swords of Concealing Light|The First Sarcophagus|The Law of the Normal|Thousand Energy|Thunder Crash|Time Wizard|Token Feastevil|Token Thanksgiving|Torrential Tribute|Tragedy|Triangle Power|Tribe-Infecting Virus","spot_backrow":"Arcane Archer of the Forest|Armed Ninja|Aswan Apparition|Breaker the Magical Warrior|Burning Beast|Chiron the Mage|Crimson Ninja|Curse of Royal|Dark Scorpion - Cliff the Trap Remover|De-Spell|Driving Snow|Dust Tornado|Fairy Guardian|Freed the Matchless General|Freezing Beast|Gust|Mobius the Frost Monarch|Mystical Space Typhoon|Nobleman of Extermination|Nubian Guard|Orca Mega-Fortress of Darkness|Phoenix Wing Wind Blast|Raigeki Break|Rod of Silence - Kay'est|Spiritualism|Stamping Destruction|Swarm of Locusts|XY-Dragon Cannon|XZ-Tank Cannon","steal":"Aussa the Earth Charmer|Brain Control|Brain Jacker|Change of Heart|Creature Swap|Dark Necrofear|Dragon Manipulator|Enemy Controller|Eria the Water Charmer|Falling Down|Hiita the Fire Charmer|Jowls of Dark Demise|Lava Golem|Mind Control|Possessed Dark Soul|Rafflesia Seduction|Reshef the Dark Being|Shadow Tamer|Snatch Steal|Union Rider|Wynn the Wind Charmer","spot_monster":"Abyss Soldier|Armed Dragon LV5|Barrel Dragon|Black Luster Soldier - Envoy of the Beginning|Blade Rabbit|Blast Magician|Blowback Dragon|Book of Life|Bottomless Shifting Sand|Bottomless Trap Hole|Chaos Sorcerer|Compulsory Evacuation Device|Continuous Destruction Punch|Crass Clown|Cross Counter|D.D. Assailant|D.D. Warrior Lady|Dark Core|Dark Master - Zorc|Des Kangaroo|Destruction Punch|Destruction Ring|Disc Fighter|Divine Wrath|Dragon Seeker|Elemental HERO Thunder Giant|Exiled Force|Freed the Brave Wanderer|Gale Lizard|Gearfried the Swordmaster|Getsu Fuhma|Golem Sentry|Gravekeeper's Guard|Guardian Ceal|Guardian Statue|Hammer Shot|Horn of Heaven|Judgment of Anubis|Kaiser Glider|Kaminote Blow|Kryuel|Legendary Jujitsu Master|Magical Marionette|Man-Eater Bug|Medusa Worm|Michizure|Mysterious Guard|Mystic Swordsman LV2|Mystic Swordsman LV4|Mystic Swordsman LV6|Needle Wall|Newdoria|Night Assailant|Ninja Grandmaster Sasuke|Nobleman of Crossout|Offerings to the Doomed|Old Vindictive Magician|Orca Mega-Fortress of Darkness|Order to Charge|Paladin of White Dragon|Phoenix Wing Wind Blast|Pole Position|Raigeki Break|Relinquished|Ring of Destruction|Roulette Barrel|Ryu Kokki|Sakuretsu Armor|Sasuke Samurai|Skull Lair|Smashing Ground|Swarm of Scarabs|Sword of Dragon's Soul|Thousand Knives|Thousand Needles|Thousand-Eyes Restrict|Throwstone Unit|Trap Hole|Tribute to the Doomed|Two Thousand Needles|Widespread Ruin|YZ-Tank Dragon|Yomi Ship|Zaborg the Thunder Monarch","burn":"Abare Ushioni|Amazoness Archer|Ameba|Andro Sphinx|Anti-Aircraft Flower|Attack and Receive|Backfire|Bad Reaction to Simochi|Barrel Behind the Door|Black Pendant|Blast Held by a Tribute|Blasting the Ruins|Bowganian|Cannon Soldier|Catapult Turtle|Ceasefire|Cemetary Bomb|Chaos Emperor Dragon - Envoy of the End|Cobra Jar|Coffin Seller|D.D. Dynamite|Dark Room of Nightmare|Des Koala|Des Volstgalph|Destruction Ring|Dora of Fate|Dragon's Gunfire|Elemental HERO Flame Wingman|Elephant Statue of Disaster|Final Flame|Fire Princess|Fire Sorcerer|Fuhma Shuriken|Giant Germ|Goblin Thief|Grave Ohja|Gravekeeper's Cannonholder|Gravekeeper's Curse|Graverobber's Retribution|Hinotama|Inferno|Inferno Fire Blast|Jigen Bakudan|Judgment of Anubis|Just Desserts|KA-2 Des Scissors|Kozaky's Self-Destruct Button|Lady Assailant of Flames|Lava Golem|Legendary Black Belt|Magic Cylinder|Man-Thro' Tro'|Mask of the Accursed|Mass Driver|Mecha-Dog Marron|Meteor of Destruction|Minar|Mine Golem|Minefield Eruption|Minor Goblin Official|Needle Burrower|Nightmare Wheel|Nitro Unit|Ominous Fortunetelling|Ookazi|Poison Mummy|Poison of the Old Man|Princess of Tsurugi|Reflect Bounder|Restructer Revolution|Ring of Destruction|Rock Bombardment|Secret Barrel|Shinato, King of a Higher Plane|Skull Invitation|Solar Flare Dragon|Solar Ray|Sparks|Sphinx Teleia|Stamping Destruction|Stealth Bird|The Agent of Judgment - Saturn|Thestalos the Firestorm Monarch|Thunder Crash|Token Feastevil|Toon Cannon Soldier|Tremendous Fire|Type Zero Magic Crusher|Ultimate Baseball Kid|Wave-Motion Cannon|Woodland Sprite","beatstick":"Abyss Soldier|Airknight Parshath|Armor Exe|Arsenal Bug|Asura Priest|Bazoo the Soul-Eater|Berserk Gorilla|Black Skull Dragon|Blade Knight|Blindly Loyal Goblin|Boar Soldier|Breaker the Magical Warrior|Cave Dragon|Chiron the Mage|Cipher Soldier|Cyber Harpie Lady|D.D. Survivor|D.D. Warrior Lady|Dark Elf|Dark Zebra|Don Zaloog|Exodia Necross|Fiend Skull Dragon|Flash Assailant|Gagagigo|Gaia Soul the Combustible Collective|Gearfried the Iron Knight|Giant Orc|Gigantes|Goblin Attack Force|Granadora|Gyaku-Gire Panda|Homunculus the Alchemic Being|Hysteric Fairy|Injection Fairy Lily|Jinzo|Jirai Gumo|Kycoo the Ghost Destroyer|Master of Oz|Mataza the Zapper|Mobius the Frost Monarch|Mystic Swordsman LV4|Ninja Grandmaster Sasuke|Nuvia the Wicked|Paladin of White Dragon|Rare Metal Dragon|Regenerating Mummy|Ryu Kokki|Shadowknight Archfiend|Slate Warrior|Spear Dragon|St. Joan|Susa Soldier|Terrorking Archfiend|The Bistro Butcher|The Unfriendly Amazon|Thousand Dragon|Thunder Nyan Nyan|Toon Gemini Elf|Toon Goblin Attack Force|Tribe-Infecting Virus|Twin-Headed Thunder Dragon|Vampire Lord|Zaborg the Thunder Monarch|Zombyra the Dark","boss":"Airknight Parshath|Black Luster Soldier - Envoy of the Beginning|Chaos Emperor Dragon - Envoy of the End|Chaos Sorcerer|Dark Magician of Chaos|Exodia the Forbidden One|Jinzo|Sacred Phoenix of Nephthys|Thousand-Eyes Restrict|Vampire Lord","wall":"A Feint Plan|Amazoness Fighter|Array of Revealing Light|B.E.S. Big Core|Banisher of the Light|Big Shield Gardna|Burst Stream of Destruction|Catapult Turtle|Charm of Shabti|Cocoon of Evolution|Criosphinx|Curse of Anubis|D.D. Assailant|Dark Necrofear|Dark Sage|Dark Spirit of the Silent|Des Dendle|Des Wombat|Despair from the Dark|Different Dimension Dragon|Diffusion Wave-Motion|Dragon Capture Jar|Dragon Seeker|Draining Shield|Earthquake|Ekibyo Drakmord|Emissary of the Oasis|Exodia Necross|Fushioh Richie|Gear Golem the Moving Fortress|Giant Axe Mummy|Giant Soldier of Stone|Grave Protector|Gravity Bind|Great Dezard|Guardian Sphinx|Harpie Lady Sisters|Harpie's Pet Dragon|Hino-Kagu-Tsuchi|Inferno Fire Blast|Insect Barrier|Kaiser Glider|Kuriboh|Legendary Jujitsu Master|Level Limit - Area B|Magic Cylinder|Maiden of the Aqua|Manga Ryu-Ran|Mask of the Accursed|Messenger of Peace|Moai Interceptor Cannons|Moisture Creature|Monk Fighter|Paralyzing Potion|Prickle Fairy|Pumpking the King of Ghosts|Raregold Armor|Royal Magical Library|Sakuretsu Armor|Scapegoat|Serpentine Princess|Shadow Spell|Skull Guardian|Spellbinding Circle|Sphinx Teleia|Spirit Barrier|Spirit Reaper|Stone Statue of the Aztecs|Swords of Concealing Light|Swords of Revealing Light|The Creator|The Forgiving Maiden|The Regulation of Tribe|Thousand-Eyes Restrict|Threatening Roar|Throwstone Unit|Tornado Wall|Tribute Doll|Valkyrion the Magna Warrior|Vengeful Bog Spirit|Waboku|Wall Shadow|Wall of Revealing Light|Winged Kuriboh|Yamata Dragon","floodgate":"Chain Energy|Cold Wave|Dark Blade the Dragon Knight|Gravity Bind|Jinzo|Jowgen the Spiritualist|King Tiger Wanghu|Kycoo the Ghost Destroyer|Lava Golem|Level Limit - Area B|Mask of Restrict|Messenger of Peace|Necrovalley|Nightmare Wheel|Ojama King|Prohibition|Rivalry of Warlords|Royal Decree|Royal Oppression|Skill Drain|Soul Release|Spell Canceller|The Last Warrior from Another Planet|Thousand-Eyes Restrict|Wall of Revealing Light|Xing Zhen Hu","floater":"Dark Flare Knight|Flying Kamakiri #1|Giant Germ|Giant Rat|Howling Insect|Hyena|Masked Dragon|Mother Grizzly|Mystic Tomato|Nimble Momonga|Pyramid Turtle|Sangan|Shining Angel|Troop Dragon|UFO Turtle","searcher":"Arsenal Summoner|Birdface|Dark Sage|Dark Scorpion - Meanae the Thorn|Freed the Matchless General|Fusion Sage|Gather Your Mind|Iron Blacksmith Kotetsu|King of the Swamp|Manju of the Ten Thousand Hands|Reinforcement of the Army|Sangan|Senju of the Thousand Hands|Sonic Bird|Terraforming|Thunder Dragon|Toon Table of Contents|Witch of the Black Forest","gy_effect":"Burning Algae|Cockroach Knight|Dark Necrofear|Electric Snake|Emissary of the Afterlife|Fox Fire|Kryuel|Makyura the Destructor|Malice Doll of Demise|Manticore of Darkness|Peten the Dark Clown|Pixie Knight|Sacred Phoenix of Nephthys|Sangan|Sinister Serpent|Skull-Mark Ladybug|Spear Cretin|The Immortal of Thunder|The Unhappy Maiden|Vampire Lord|Witch of the Black Forest","fodder":"Cobra Jar|Des Dendle|Double Coston|Exiled Force|Flame Ruler|Jam Breeding Machine|Kaiser Sea Horse|Lekunga|Multiplication of Ants|Mystik Wok|Ojama Trio|Physical Double|Sangan|Scapegoat|Sinister Serpent|Soul Exchange|Statue of the Wicked|Stray Lambs|Thunder Dragon|Token Feastevil","hand_disruption":"Amazoness Chain Master|Card Destruction|Confiscation|D.D. Designator|Deck Devastation Virus|Delinquent Duo|Don Zaloog|Dragged Down into the Grave|Drop Off|Exchange|Fengsheng Mirror|Fuh-Rin-Ka-Zan|Great Phantom Thief|Jowgen the Spiritualist|Light of Judgment|Mazera DeVille|Mind Crush|Mind Haxorz|Mirage of Nightmare|Morphing Jar|Necklace of Command|Reaper on the Nightmare|Reload|Robbin' Goblin|Silpheed|Smoke Grenade of the Thief|Spell Vanishing|Spirit Reaper|The Forceful Sentry|The Secret of the Bandit|Thestalos the Firestorm Monarch|Toon Gemini Elf|Trap Dustshoot|White Magical Hat","negation":"A-Team: Trap Disposal Unit|Amplifier|Ancient Gear Beast|Anti Raigeki|Anti-Spell|Armor Break|Armored Glass|Bait Doll|Call of the Grave|Chaos Command Magician|Curse of Royal|Cursed Seal of the Forbidden Spell|Dark Balter the Terrible|Dark Paladin|Dark Ruler Ha Des|Darkbishop Archfiend|Desrook Archfiend|Divine Wrath|Element Doom|Element Saurus|Element Soldier|Fiend Skull Dragon|Fushioh Richie|Gora Turtle of Illusion|Gravekeeper's Watcher|Great Dezard|Gryphon Wing|Guardian Baou|Harpie Lady 2|Horn of Heaven|Horus the Black Flame Dragon LV8|Infernalqueen Archfiend|Jar Robber|Judgment of Anubis|Magic Drain|Magic Jammer|Maryokutai|Mid Shield Gardna|My Body as a Shield|Rare Metalmorph|Riryoku Field|Royal Oppression|Royal Surrender|Ryu Senshi|Seven Tools of the Bandit|Shadowknight Archfiend|Skull Archfiend of Lightning|Solemn Judgment|Sorcerer of Dark Magic|Spell Shield Type-8|Spell Vanishing|Spell-Stopping Statute|Terrorking Archfiend|The Dragon's Bead|Trap Jammer|Trap of Board Eraser|Tutan Mask|Twin-Headed Wolf|Vilepawn Archfiend|Wicked-Breaking Flamberge - Baou","book":"Book of Moon|Tsukuyomi","revival":"Agido|Archfiend's Roar|Autonomous Action Unit|Battery Charger|Book of Life|Call of the Haunted|Dimension Fusion|Fulfillment of the Contract|Fushioh Richie|Gravekeeper's Chief|Lord Poison|Miracle Restoring|Mokey Mokey King|Monster Reborn|Premature Burial|Re-Fusion|Return from the Different Dimension|Rite of Spirit|Spirit Caller|Spirit of the Pharaoh|The Creator|The Puppet Magic of Dark Ruler|The Shallow Grave|Vampire Genesis","protection":"King Dragun|My Body as a Shield|Spirit Barrier","recursion":"A Feather of the Phoenix|Beckoning Light|Behemoth the King of All Animals|Dark Magician of Chaos|Magician of Faith|Mask of Darkness|Monster Reincarnation|Night Assailant|Salvage|Sinister Serpent|Spell Reproduction","flip":"4-Starred Ladybug of Doom|A Cat of Ill Omen|An Owl of Luck|Armed Ninja|Arsenal Summoner|Aussa the Earth Charmer|Big Eye|Bite Shoes|Bombardment Beetle|Brain Jacker|Bubonic Vermin|Castle of Dark Illusions|Cobra Jar|Crimson Ninja|Cyber Jar|Dark Cat with White Tail|Dark Mimic LV1|Dekoichi the Battlechanted Locomotive|Des Feral Imp|Des Koala|Desertapir|Dice Jar|Dimension Jar|Dragon Manipulator|Dragon Piper|Dummy Golem|Eria the Water Charmer|Fiber Jar|Fire Sorcerer|Gale Lizard|Gravekeeper's Guard|Gravekeeper's Spy|Greenkappa|Hade-Hane|Hane-Hane|Hiita the Fire Charmer|Hiro's Shadow Scout|Invader of the Throne|Iron Blacksmith Kotetsu|Jigen Bakudan|Jowls of Dark Demise|Lady Assailant of Flames|Magical Merchant|Magical Plant Mandragola|Magician of Faith|Man-Eater Bug|Mask of Darkness|Morphing Jar|Morphing Jar #2|Mysterious Guard|Needle Worm|Night Assailant|Nobleman-Eater Bug|Old Vindictive Magician|Parasite Paracide|Penguin Soldier|Poison Mummy|Princess of Tsurugi|Rafflesia Seduction|Reaper of the Cards|Shadow Tamer|Slate Warrior|Sonic Jammer|Spear Cretin|Spirit Caller|Summoner of Illusions|Supply|The Immortal of Thunder|The Stern Mystic|Tornado Bird|Trap Master|Weather Report|White Ninja|Witch Doctor of Chaos|Wynn the Wind Charmer","recruiter":"Flying Kamakiri #1|Giant Germ|Giant Rat|Gravekeeper's Spy|Howling Insect|Hyena|Last Will|Masked Dragon|Monster Gate|Mother Grizzly|Mystic Tomato|Nimble Momonga|Pyramid Turtle|Reasoning|Rescue Cat|Shining Angel|Troop Dragon|UFO Turtle","summon_enabler":"Black Illusion Ritual|Black Luster Ritual|Commencement Dance|Contract with the Abyss|Contract with the Dark Master|Curse of the Masked Beast|Cyber-Stein|De-Fusion|Doriado's Blessing|Earth Chant|Final Ritual of the Ancients|Fusion Gate|Fusion Sage|Hamburger Recipe|Incandescent Ordeal|Metamorphosis|Novox's Prayer|Polymerization|Revival of Dokurorider|Shinato's Ark|Skilled Dark Magician|Turtle Oath|White Dragon Ritual","battle_recruiter":"Flying Kamakiri #1|Giant Germ|Giant Rat|Howling Insect|Hyena|Masked Dragon|Mother Grizzly|Mystic Tomato|Nimble Momonga|Pyramid Turtle|Shining Angel|Troop Dragon|UFO Turtle","position_change":"Enemy Controller","buff":"A Legendary Ocean|Axe of Despair|Big Bang Shot|Limiter Removal|Mage Power|Megamorph|United We Stand","extender":"Armed Dragon LV3|Armed Dragon LV5|Decayed Commander|Gigantes|Gilasaurus|Great Dezard|Hand of Nephthys|Horus the Black Flame Dragon LV4|Horus the Black Flame Dragon LV6|Kaibaman|Last Will|Marauding Captain|Mystic Swordsman LV4|Paladin of White Dragon|Peten the Dark Clown|Pinch Hopper|Rescue Cat|Silent Magician LV4|Silent Swordsman LV3|Silent Swordsman LV5|Skilled White Magician|The Agent of Creation - Venus|The Creator Incarnate|The Fiend Megacyber|The Thing in the Crater|Ultimate Insect LV1|Ultimate Insect LV3|Ultimate Insect LV5|Ultimate Offering|Vampiric Orchis","hand_trap":"Kuriboh"},"pc":{"spot_backrow":"Alien Telepath|Ancient Gear Engineer|Anteatereatingant|Arcane Archer of the Forest|Armed Ninja|Aswan Apparition|B.E.S. Tetran|Breaker the Magical Warrior|Burning Beast|Chiron the Mage|Cloudian - Acid Cloud|Crimson Ninja|Curse of Royal|Cyclone Blade|Dark Catapulter|Dark Scorpion - Cliff the Trap Remover|De-Spell|Desert Twister|Driving Snow|Dust Tornado|Elemental HERO Stratos|Elemental HERO Wild Wingman|Fairy Guardian|Freed the Matchless General|Freezing Beast|Gladiator Beast Bestiari|Gladiator Beast Octavius|Gladiator Beast's Battle Halberd|Gren, Tactician of Dark World|Gust|Icarus Attack|Magna-Slash Dragon|Mobius the Frost Monarch|Mystical Space Typhoon|Mystical Wind Typhoon|Nobleman of Extermination|Nubian Guard|Orbital Bombardment|Orca Mega-Fortress of Darkness|Phoenix Wing Wind Blast|Raigeki Break|Rain Storm|Raiza the Storm Monarch|Rod of Silence - Kay'est|Snipe Hunter|Spell Striker|Spiritualism|Stamping Destruction|Stealthroid|Swarm of Locusts|The Six Samurai - Kamon|The Six Samurai - Yaichi|Twister|Uria, Lord of Searing Flames|Victory Viper XX03|XY-Dragon Cannon|XZ-Tank Cannon","mass_removal":"4-Starred Ladybug of Doom|7|A Wingbeat of Giant Dragon|Acid Rain|Anti Raigeki|Archlord Zerato|Armed Dragon LV10|Armed Dragon LV7|Big Wave Small Wave|Blast Held by a Tribute|Blasting Fuse|Blind Destruction|Breath of Light|Burst Breath|Burst Return|Burst Stream of Destruction|Byser Shock|Card of Sanctity|Cell Explosion Virus|Chain Destruction|Chaos End|Chimeratech Overdragon|Chosen One|Contact|Crystal Abundance|Cyber Prima|Cyclone Boomerang|Dark Dust Spirit|Dark Magic Attack|Dark Master - Zorc|Dark Mirror Force|Deck Devastation Virus|Demise, King of Armageddon|Des Croaking|Destiny Board|Destiny HERO - Dreadmaster|Destruction Cyclone|Diffusion Wave-Motion|Disarmament|Doom Shaman|Dragon Piper|Elemental Burst|Elemental HERO Chaos Neos|Elemental HERO Magma Neos|Eliminating the League|Eradicator Epidemic Virus|Eternal Rest|Exile of the Wicked|Final Destiny|Firestorm Prominence|Flash of the Forbidden Spell|Fuh-Rin-Ka-Zan|Fushioh Richie|Gambler of Legend|Gatling Dragon|Giant Trunade|Gigantes|Gilford the Lightning|Grand Convergence|Great Dezard|Gryphon Wing|Gryphon's Feather Duster|Guardian Sphinx|Heavy Storm|Huge Revolution|Icarus Attack|Il Blud|Jigen Bakudan|Justi-Break|Karma Cut|Lady Ninja Yae|Last Day of Witch|Legendary Flame Lord|Levia-Dragon - Daedalus|Lightning Vortex|Major Riot|Malevolent Catastrophe|Malice Dispersion|Mega Ton Magical Cannon|Minefield Eruption|Mirror Force|Mispolymerization|Moisture Creature|Mormolith|Needle Ceiling|Ocean Dragon Lord - Neo-Daedalus|Ojama Delta Hurricane!!|Ojamuscle|Radiant Mirror Force|Radiant Spirit|Raging Earth|Rainbow Dragon|Really Eternal Rest|Reign-Beaux, Overlord of Dark World|Reversal Quiz|Sacred Phoenix of Nephthys|Sand Gambler|Silent Abyss|Sky Scourge Norleras|Special Hurricane|Spell Purification|Spell Vanishing|Straight Flush|Swift Birdman Joe|Swords of Concealing Light|System Down|The First Sarcophagus|The Law of the Normal|The Wicked Eraser|Thousand Energy|Thunder Crash|Time Wizard|Token Feastevil|Token Thanksgiving|Torrential Tribute|Tragedy|Triangle Power|Umbral Soul|Volcanic Doomfire|Volcanic Eruption|Volcanic Scattershot|Warrior Elimination|Weed Out|Wild Fire|Winged Kuriboh LV10","hand_disruption":"Amazoness Chain Master|Card Destruction|Cloudian - Altus|Crush Card Virus|D.D. Designator|Dark Deal|Deck Devastation Virus|Don Zaloog|Dragged Down into the Grave|Drop Off|Eliminating the League|Eradicator Epidemic Virus|Exchange|Fengsheng Mirror|Fuh-Rin-Ka-Zan|Gambler of Legend|Great Phantom Thief|Introduction to Gallantry|Jowgen the Spiritualist|Light of Judgment|Mazera DeVille|Mind Crush|Mind Haxorz|Morphing Jar|Necklace of Command|Neo-Spacian Aqua Dolphin|Neo-Spacian Marine Dolphin|Reaper on the Nightmare|Reload|Robbin' Goblin|Secrets of the Gallant|Silpheed|Smoke Grenade of the Thief|Spell Vanishing|Spirit Reaper|Spiritual Water Art - Aoi|Terrible Deal|The Secret of the Bandit|Thestalos the Firestorm Monarch|Toon Gemini Elf|Trap Dustshoot|White Magical Hat","negation":"A-Team: Trap Disposal Unit|Amplifier|Ancient City - Rainbow Ruins|Ancient Gear Beast|Anti Raigeki|Anti-Spell|Armor Break|Armored Glass|Bait Doll|Black Horn of Heaven|Call of the Grave|Chaos Command Magician|Counter Counter|Curse of Royal|Cursed Seal of the Forbidden Spell|Cyber Blader|Damage Polarizer|Dark Balter the Terrible|Dark Bribe|Dark Lucius LV4|Dark Lucius LV6|Dark Paladin|Dark Ruler Ha Des|Darkbishop Archfiend|Desrook Archfiend|Destiny HERO - Plasma|Disarm|Divine Wrath|Element Doom|Element Saurus|Element Soldier|Feather Wind|Fiend Skull Dragon|Forced Back|Fossil Excavation|Fushioh Richie|Fusion Guard|Gemini Imps|Gladiator Beast Heraklinos|Goblin Out of the Frying Pan|Gora Turtle of Illusion|Gravekeeper's Watcher|Great Dezard|Gryphon Wing|Guardian Baou|Harpie Lady 2|Herald of Green Light|Herald of Purple Light|Horn of Heaven|Horus the Black Flame Dragon LV8|Infernalqueen Archfiend|Jar Robber|Judgment of Anubis|Judgment of the Pharaoh|Light and Darkness Dragon|Magic Drain|Magic Jammer|Malfunction|Maryokutai|Mid Shield Gardna|My Body as a Shield|Parry|Pulling the Rug|Rare Metalmorph|Riryoku Field|Royal Oppression|Royal Surrender|Ryu Senshi|Seven Tools of the Bandit|Shadowknight Archfiend|Silent Insect|Skull Archfiend of Lightning|Sky Scourge Invicil|Snake Deity's Command|Solemn Judgment|Sorcerer of Dark Magic|Spell Shield Type-8|Spell Vanishing|Spell-Stopping Statute|Super-Electromagnetic Voltech Dragon|Terrorking Archfiend|The Dragon's Bead|Trap Jammer|Trap of Board Eraser|Tutan Mask|Twin-Headed Wolf|Vanity's Call|Vilepawn Archfiend|Wicked-Breaking Flamberge - Baou","spot_monster":"Abyss Soldier|Adhesive Explosive|Ancient Gear Fist|Anti-Fusion Device|Armed Dragon LV5|Barrel Dragon|Blade Rabbit|Blast Magician|Blast Sphere|Blaze Accelerator|Blowback Dragon|Book of Life|Bottomless Shifting Sand|Bottomless Trap Hole|Clay Charge|Cloudian - Cirrostratus|Cloudian - Poison Cloud|Compulsory Evacuation Device|Continuous Destruction Punch|Crass Clown|Cross Counter|Crush Card Virus|Cyber Laser Dragon|Cyberdark Edge|Cyberdark Horn|Cyberdark Keel|D - Counter|D.D. Assailant|D.D. Warrior|D.D. Warrior Lady|Dark Core|Dark Master - Zorc|Des Kangaroo|Destiny HERO - Doom Lord|Destruction Punch|Destruction Ring|Detonator Circle A|Dimensional Prison|Disc Fighter|Disciple of the Forbidden Spell|Divine Wrath|Dragon Seeker|Drillroid|Edge Hammer|Elemental HERO Darkbright|Elemental HERO Grand Neos|Elemental HERO Necroid Shaman|Elemental HERO Thunder Giant|Eliminating the League|Evil HERO Lightning Golem|Exiled Force|Exploder Dragon|Fissure|Flint Missile|Freed the Brave Wanderer|Frost and Flame Dragon|Gale Lizard|Gearfried the Swordmaster|Getsu Fuhma|Gladiator Beast Murmillo|Golem Sentry|Gravekeeper's Guard|Gravi-Crush Dragon|Guardian Ceal|Guardian Statue|Hammer Shot|Hero Counterattack|Horn of Heaven|Icarus Attack|Judgment of Anubis|Kahkki, Guerilla of Dark World|Kaiser Glider|Kaminote Blow|Karma Cut|Kryuel|Legendary Jujitsu Master|Magical Dimension|Magical Marionette|Man-Eater Bug|Medusa Worm|Michizure|Mysterious Guard|Mystic Box|Mystic Swordsman LV2|Mystic Swordsman LV4|Mystic Swordsman LV6|Nanobreaker|Needle Wall|Neo-Spacian Grand Mole|Newdoria|Night Assailant|Ninja Grandmaster Sasuke|Nobleman of Crossout|Offerings to the Doomed|Old Vindictive Magician|Orca Mega-Fortress of Darkness|Order to Charge|Paladin of White Dragon|Phoenix Wing Wind Blast|Pole Position|Pulling the Rug|Raigeki Break|Raiza the Storm Monarch|Razor Lizard|Release from Stone|Relinquished|Ritual Sealing|Roulette Barrel|Ryu Kokki|Sakuretsu Armor|Sasuke Samurai|Security Orb|Shield Crush|Skull Lair|Smashing Ground|Snipe Hunter|Soul Taker|Stealthroid|Swarm of Scarabs|Sword of Dragon's Soul|The Six Samurai - Irou|The Six Samurai - Zanji|Thousand Knives|Thousand Needles|Throwstone Unit|Trap Hole|Tri-Blaze Accelerator|Tribute to the Doomed|Trojan Blast|Two Thousand Needles|Widespread Ruin|YZ-Tank Dragon|Yomi Ship|Zaborg the Thunder Monarch","beatstick":"7 Colored Fish|Abyss Soldier|Airknight Parshath|Alien Shocktrooper|Alien Warrior|Ancient Gear Knight|Archfiend General|Archfiend Soldier|Armor Exe|Arsenal Bug|Asura Priest|Bazoo the Soul-Eater|Berserk Gorilla|Black Skull Dragon|Blade Knight|Blazing Inpachi|Blindly Loyal Goblin|Boar Soldier|Breaker the Magical Warrior|Brron, Mad King of Dark World|Card Trooper|Cave Dragon|Chainsaw Insect|Chiron the Mage|Cipher Soldier|Crystal Beast Sapphire Pegasus|Cyber Dragon|Cyber Harpie Lady|D.D. Survivor|D.D. Warrior Lady|Dark Blade|Dark Elf|Dark Zebra|Destroyersaurus|Don Zaloog|Doom Dozer|Dunames Dark Witch|Elemental HERO Captain Gold|Elemental HERO Neos Alius|Elemental HERO Stratos|Elemental HERO Wildheart|Evil HERO Malicious Edge|Exarion Universe|Exodia Necross|Familiar-Possessed - Aussa|Familiar-Possessed - Eria|Familiar-Possessed - Hiita|Familiar-Possessed - Wynn|Fiend Skull Dragon|Flash Assailant|Fossil Tusker|Gagagigo|Gaia Soul the Combustible Collective|Gearfried the Iron Knight|Gemini Elf|Gene-Warped Warwolf|Giant Kozaky|Giant Orc|Giant Red Seasnake|Gigantes|Gil Garth|Gladiator Beast Laquari|Goblin Attack Force|Goblin Elite Attack Force|Granadora|Gravekeeper's Spear Soldier|Great Angus|Gyaku-Gire Panda|Harpie Queen|Harvest Angel of Wisdom|Herald of Creation|Homunculus the Alchemic Being|Hydrogeddon|Hysteric Fairy|Indomitable Fighter Lei Lei|Infernal Dragon|Injection Fairy Lily|Insect Knight|Jinzo|Jirai Gumo|Kycoo the Ghost Destroyer|La Jinn the Mystical Genie of the Lamp|Luster Dragon|Mad Dog of Darkness|Master of Oz|Mataza the Zapper|Mechanicalchaser|Metal Armored Bug|Mirage Dragon|Mobius the Frost Monarch|Mystic Swordsman LV4|Neo Bug|Neo Space Pathfinder|Nin-Ken Dog|Ninja Grandmaster Sasuke|Nuvia the Wicked|Opticlops|Oxygeddon|Paladin of White Dragon|Panther Warrior|Phantom of Chaos|Princess Curran|Princess Pikeru|Raiza the Storm Monarch|Rare Metal Dragon|Regenerating Mummy|Ryu Kokki|Sabersaurus|Sea Serpent Warrior of Darkness|Shadowknight Archfiend|Sky Scout|Slate Warrior|Soul of Purity and Light|Spear Dragon|St. Joan|Steamroid|Superalloy Beast Raptinus|Susa Soldier|Terrorking Archfiend|The Bistro Butcher|The Six Samurai - Zanji|The Unfriendly Amazon|Thousand Dragon|Thunder Nyan Nyan|Toon Gemini Elf|Toon Goblin Attack Force|Twin-Headed Thunder Dragon|Vampire Lord|Volcanic Rocket|Volcanic Slicer|Vorse Raider|Warrior of Atlantis|Winged Rhynos|X-Head Cannon|Zaborg the Thunder Monarch|Zeradias, Herald of Heaven|Zombie Master|Zombyra the Dark|Zure, Knight of Dark World","wall":"A Feint Plan|Amazoness Fighter|Ambush Fangs|Aqua Madoor|Archfiend of Gilfer|Array of Revealing Light|B.E.S. Big Core|B.E.S. Tetran|Banisher of the Light|Battle Footballer|Big Shield Gardna|Black Stego|Boot-Up Soldier - Dread Dynamo|Burst Stream of Destruction|Catapult Turtle|Chamberlain of the Six Samurai|Charcoal Inpachi|Charm of Shabti|Cloudian - Ghost Fog|Cocoon of Evolution|Criosphinx|Crystal Beast Emerald Tortoise|Curse of Anubis|Cyber Archfiend|Cyber Barrier Dragon|D.D. Assailant|D.D. Trainer|Dark Necrofear|Dark Sage|Dark Spirit of the Silent|Des Dendle|Des Wombat|Despair from the Dark|Destiny HERO - Defender|Destiny HERO - Dreadmaster|Different Dimension Dragon|Diffusion Wave-Motion|Dimensional Prison|Dragon Capture Jar|Dragon Ice|Dragon Seeker|Draining Shield|Earthbound Spirit|Earthquake|Ekibyo Drakmord|Elemental HERO Clayman|Emissary of the Oasis|Exodia Necross|Exxod, Master of The Guard|Flying Saucer Muusik'i|Fushioh Richie|Gadget Soldier|Gear Golem the Moving Fortress|Giant Axe Mummy|Giant Soldier of Stone|Gladiator Beast Hoplomus|Grave Protector|Gravity Bind|Great Dezard|Guardian Sphinx|Gyakutenno Megami|Harpie Lady Sisters|Harpie's Pet Dragon|Hercules Beetle|Hino-Kagu-Tsuchi|Humanoid Slime|Hyozanryu|Illusionist Faceless Mage|Inferno Fire Blast|Insect Barrier|Insect Queen|Island Turtle|Javelin Beetle|Kaiser Glider|Kid Guard|Kuriboh|Labyrinth Wall|Launcher Spider|Legendary Jujitsu Master|Level Limit - Area B|Magic Cylinder|Maiden of the Aqua|Manga Ryu-Ran|Marshmallon|Mask of the Accursed|Messenger of Peace|Metal Guardian|Meteor Dragon|Mikazukinoyaiba|Millennium Golem|Millennium Shield|Miracle Jurassic Egg|Moai Interceptor Cannons|Moisture Creature|Molten Behemoth|Monk Fighter|Mystical Elf|Necro Gardna|Negate Attack|Nekogal 2|Neo Aqua Madoor|Neo-Spacian Glow Moss|No Entry!!|Obnoxious Celtic Guard|Oppressed People|Paralyzing Potion|Phantom Beast Thunder-Pegasus|Prevent Rat|Prickle Fairy|Pumpking the King of Ghosts|Queen Bird|Radiant Jeral|Raregold Armor|Renge, Gatekeeper of Dark World|Rocket Warrior|Royal Magical Library|Ryu-Ran|Sakuretsu Armor|Sand Moth|Scapegoat|Serpent Night Dragon|Serpentine Princess|Shadow Spell|Silent Doom|Skull Dog Marron|Skull Guardian|Slot Machine|Soul Tiger|Spell Striker|Spellbinding Circle|Sphinx Teleia|Spirit Barrier|Spirit Reaper|Spirit of the Harp|Steel Ogre Grotto #2|Stone Dragon|Stone Statue of the Aztecs|Super Junior Confrontation|Swords of Concealing Light|Swords of Revealing Light|The Creator|The Dragon Dwelling in the Cave|The Forgiving Maiden|The Regulation of Tribe|Thousand-Eyes Jellyfish|Threatening Roar|Throwstone Unit|Tornado Wall|Total Defense Shogun|Tribute Doll|Truckroid|Valkyrion the Magna Warrior|Vengeful Bog Spirit|Venom Cobra|Waboku|Wall Shadow|Wall of Revealing Light|Winged Kuriboh|Witch Doctor of Sparta|Woodborg Inpachi|Yamata Dragon","extender":"Allure Queen LV3|Allure Queen LV5|Ancient Gear|Armed Dragon LV3|Armed Dragon LV5|Avalanching Aussa|Blazing Hiita|Chrysalis Chicky|Chrysalis Dolphin|Chrysalis Larva|Chrysalis Mole|Chrysalis Pantail|Chrysalis Pinny|Cyber Dragon|Dark Lucius LV4|Dark Lucius LV6|Decayed Commander|Destiny HERO - Disk Commander|Destiny HERO - Malicious|Doom Dozer|Doom Shaman|Gigantes|Gilasaurus|Grandmaster of the Six Samurai|Great Dezard|Great Shogun Shien|Green Baboon, Defender of the Forest|Hand of Nephthys|Horus the Black Flame Dragon LV4|Horus the Black Flame Dragon LV6|Il Blud|Instant Fusion|Kaibaman|Marauding Captain|Mausoleum of the Emperor|Mystic Swordsman LV4|Neo-Parshath, the Sky Paladin|Paladin of White Dragon|Peten the Dark Clown|Pinch Hopper|Raging Eria|Rescue Cat|Silent Magician LV4|Silent Swordsman LV3|Silent Swordsman LV5|Skilled White Magician|Spell Striker|Storming Wynn|The Agent of Creation - Venus|The Creator Incarnate|The Fiend Megacyber|The Thing in the Crater|Ultimate Insect LV1|Ultimate Insect LV3|Ultimate Insect LV5|Ultimate Offering|Vampiric Orchis","floater":"Card Trooper|D.D. Scout Plane|Dark Flare Knight|Flying Kamakiri #1|Giant Germ|Giant Rat|Howling Insect|Hyena|Masked Dragon|Mother Grizzly|Mystic Tomato|Nimble Momonga|Nova Summoner|Pyramid Turtle|Sangan|Shien's Footsoldier|Shining Angel|Troop Dragon|UFO Turtle|Warrior Lady of the Wasteland","searcher":"Archfiend General|Arsenal Summoner|Birdface|D - Time|Dark Sage|Dark Scorpion - Meanae the Thorn|Destroyersaurus|E - Emergency Call|Elemental HERO Captain Gold|Elemental HERO Stratos|Flying Saucer Muusik'i|Freed the Matchless General|Fusion Sage|Gather Your Mind|Generation Shift|Gladiator Beast Spartacus|Gokipon|Gold Sarcophagus|Grandmaster of the Six Samurai|Gravekeeper's Commandant|Green Gadget|Harpie Queen|Iron Blacksmith Kotetsu|Kid Guard|King of the Swamp|Manju of the Ten Thousand Hands|Ocean's Keeper|Ojamagic|Red Gadget|Reinforcement of the Army|Sangan|Scarr, Scout of Dark World|Senju of the Thousand Hands|Sonic Bird|Summoner's Art|Terraforming|Thunder Dragon|Toon Table of Contents|Volcanic Shell|Warrior of Atlantis|Yellow Gadget|Zeradias, Herald of Heaven","gy_effect":"Archfiend of Gilfer|Beiige, Vanguard of Dark World|Black Ptera|Broww, Huntsman of Dark World|Burning Algae|Cockroach Knight|Dark Necrofear|Destiny HERO - Dasher|Destiny HERO - Fear Monger|Destiny HERO - Malicious|Electric Snake|Emissary of the Afterlife|Fox Fire|Goldd, Wu-Lord of Dark World|Gren, Tactician of Dark World|Infernal Dragon|Kahkki, Guerilla of Dark World|Kryuel|Malice Doll of Demise|Manticore of Darkness|Masked Beast Des Gardius|Necro Gardna|Peten the Dark Clown|Pixie Knight|Radiant Jeral|Reign-Beaux, Overlord of Dark World|Sacred Phoenix of Nephthys|Sangan|Sillva, Warlord of Dark World|Skull-Mark Ladybug|Spear Cretin|The Immortal of Thunder|The Unhappy Maiden|Treeborn Frog|Vampire Lord|Volcanic Scattershot","fodder":"Blockman|Cloning|Cloudian - Sheep Cloud|Cobra Jar|Des Dendle|Destiny HERO - Double Dude|Destiny HERO - Malicious|Double Coston|Exiled Force|Fiend's Sanctuary|Flame Ruler|Gellenduo|Insect Queen|Jam Breeding Machine|Kaiser Sea Horse|Lekunga|Multiplication of Ants|Mystik Wok|Ojama Trio|Phantasmal Martyrs|Physical Double|Raviel, Lord of Phantasms|Sangan|Scapegoat|Soul Exchange|Statue of the Wicked|Stray Lambs|Synthetic Seraphim|Thunder Dragon|Token Feastevil|Treeborn Frog|Victory Viper XX03|Wild Fire","book":"Book of Moon","revival":"Agido|Archfiend's Roar|Autonomous Action Unit|Backs to the Wall|Battery Charger|Blazewing Butterfly|Book of Life|Branch!|Call of the Haunted|Cloudian - Turbulence|Cocoon Party|Cocoon Rebirth|Cocoon Veil|Crystal Abundance|Cunning of the Six Samurai|Decoy Dragon|Destiny HERO - Captain Tenacious|Destiny HERO - Dreadmaster|Destiny HERO - Fear Monger|Dimension Fusion|Doom Shaman|Elemental HERO Necroid Shaman|Fossil Excavation|Fulfillment of the Contract|Fushioh Richie|Gateway to Dark World|Gravekeeper's Chief|Hysteric Party|Il Blud|Level Modulation|Lord Poison|Miracle Restoring|Mokey Mokey King|O - Oversoul|Premature Burial|Re-Fusion|Return from the Different Dimension|Return of the Six Samurai|Rite of Spirit|Silent Doom|Skyscraper 2 - Hero City|Spell Striker|Spirit Caller|Spirit of the Pharaoh|Spiritual Earth Art - Kurogane|Summon Cloud|Swing of Memories|Symbols of Duty|The Creator|The Puppet Magic of Dark Ruler|The Shallow Grave|Treeborn Frog|Vampire Genesis|Zombie Master","hand_trap":"D.D. Crow|Kuriboh","steal":"Alien Hypno|Aussa the Earth Charmer|Brain Control|Brain Jacker|Brainwashing Beam|Chthonian Polymer|Creature Swap|Dark Necrofear|Dragon Manipulator|Electric Virus|Enemy Controller|Eria the Water Charmer|Falling Down|Hiita the Fire Charmer|Jowls of Dark Demise|Lava Golem|Magical Arm Shield|Marionette Mite|Mass Hypnosis|Mind Control|Mystic Box|Possessed Dark Soul|Puppet Plant|Rafflesia Seduction|Reshef the Dark Being|Shadow Tamer|Union Rider|Wynn the Wind Charmer","mill":"Archfiend's Oath|Card Destruction|Card Trooper|Conscription|Crystal Seer|Destiny HERO - Diamond Dude|Enchanting Fitting Room|Fiend Comedian|Foolish Burial|Future Fusion|Magical Merchant|Monster Gate|Morphing Jar #2|Next to be Lost|Reasoning|Rock Bombardment|Skreech|Venom Shot","flip":"4-Starred Ladybug of Doom|A Cat of Ill Omen|Alien Grey|An Owl of Luck|Armed Ninja|Arsenal Summoner|Aussa the Earth Charmer|Big Eye|Bite Shoes|Bombardment Beetle|Brain Jacker|Bubonic Vermin|Castle of Dark Illusions|Cobra Jar|Crimson Ninja|Crystal Seer|Dark Cat with White Tail|Dark Mimic LV1|Dekoichi the Battlechanted Locomotive|Des Feral Imp|Des Koala|Desertapir|Dice Jar|Dimension Jar|Dragon Manipulator|Dragon Piper|Dummy Golem|Eria the Water Charmer|Fire Sorcerer|Gale Lizard|Gravekeeper's Guard|Gravekeeper's Spy|Gravitic Orb|Greenkappa|Guard Dog|Hade-Hane|Hane-Hane|Hiita the Fire Charmer|Hiro's Shadow Scout|Invader of the Throne|Iron Blacksmith Kotetsu|Jigen Bakudan|Jowls of Dark Demise|Lady Assailant of Flames|Magical Merchant|Magical Plant Mandragola|Magician of Faith|Man-Eater Bug|Mask of Darkness|Morphing Jar|Morphing Jar #2|Mysterious Guard|Needle Worm|Night Assailant|Nobleman-Eater Bug|Old Vindictive Magician|Parasite Paracide|Penguin Soldier|Phantom Cricket|Poison Mummy|Princess of Tsurugi|Rafflesia Seduction|Reaper of the Cards|Searchlightman|Shadow Tamer|Skelengel|Slate Warrior|Sonic Jammer|Spear Cretin|Spirit Caller|Summoner of Illusions|Supply|The Immortal of Thunder|The Stern Mystic|Tornado Bird|Trap Master|Weather Report|Whirlwind Weasel|White Ninja|Witch Doctor of Chaos|Wynn the Wind Charmer","draw":"7|Accumulated Fortune|Airknight Parshath|Alien Grey|Avatar of The Pot|Bountiful Artemis|Broww, Huntsman of Dark World|Card Trader|Card of Safe Return|Chaos Greed|Common Charity|Convert Contact|Cyber Archfiend|Dark Mimic LV1|Dark Mimic LV3|Dekoichi the Battlechanted Locomotive|Des Lacooda|Destiny Draw|Destiny HERO - Diamond Dude|Destiny HERO - Disk Commander|Diamond-Dust Cyclone|Electric Snake|Fifth Hope|Flame Ogre|Gemini Imps|Gladiator Beast's Respite|Gladiator's Return|Good Goblin Housekeeping|Guard Penalty|Heart of the Underdog|Heavy Slump|Helping Robo for Combat|Hero Medal|Iris, the Earth Mother|Jar of Greed|Legacy of Yata-Garasu|Lighten the Load|Lucky Cloud|Lucky Iron Axe|Lucky Pied Piper|Mad Reloader|Majestic Mech - Senku|Masked Sorcerer|Molten Zombie|Monster Recovery|Morphing Jar|Neo-Parshath, the Sky Paladin|Pot of Avarice|Precious Cards from Beyond|Reckless Greed|Royal Firestorm Guards|Royal Magical Library|Sacred Crane|Skelengel|Sky Scourge Norleras|Spiral Spear Strike|Spirit of the Six Samurai|Supercharge|The Agent of Wisdom - Mercury|Tongue Twister|Toon Masked Sorcerer|Trade-In|Treasure Map|Upstart Goblin|Vortex Trooper|Yamata Dragon","boss":"Airknight Parshath|Ancient Gear Gadjiltron Dragon|Blue-Eyes Ultimate Dragon|Blue-Eyes White Dragon|Cyber End Dragon|Cyber Twin Dragon|Dark Magician|Dark Magician of Chaos|Destiny HERO - Dogma|Destiny HERO - Plasma|Exodia the Forbidden One|Five-Headed Dragon|Gilford the Lightning|Gladiator Beast Heraklinos|Jinzo|Light and Darkness Dragon|Sacred Phoenix of Nephthys|The Wicked Avatar|The Wicked Dreadroot|The Wicked Eraser|Uria, Lord of Searing Flames|Vampire Lord","floodgate":"Ancient Gear Gadjiltron Dragon|Banisher of the Radiance|Chain Energy|Cold Wave|Dark Blade the Dragon Knight|Dimensional Fissure|Gravity Bind|Jinzo|Jowgen the Spiritualist|King Tiger Wanghu|Kycoo the Ghost Destroyer|Lava Golem|Level Limit - Area B|Light-Imprisoning Mirror|Macro Cosmos|Mask of Restrict|Messenger of Peace|Mirage Dragon|Necrovalley|Nightmare Wheel|Ojama King|Prohibition|Protector of the Sanctuary|Rivalry of Warlords|Royal Decree|Royal Oppression|Shadow-Imprisoning Mirror|Skill Drain|Soul Release|Spell Canceller|The Last Warrior from Another Planet|Vanity's Fiend|Wall of Revealing Light|Xing Zhen Hu","recursion":"A Feather of the Phoenix|Ambulanceroid|Beckoning Light|Behemoth the King of All Animals|Burial from a Different Dimension|Dark Magician of Chaos|Elemental HERO Ocean|Lich Lord, King of the Underworld|Magical Stone Excavation|Magician of Faith|Mask of Darkness|Monster Reincarnation|Night Assailant|Pot of Avarice|Return Zombie|Salvage|Spell Reproduction|The Transmigration Prophecy","recruiter":"Flying Kamakiri #1|Giant Germ|Giant Rat|Gladiator Beast Bestiari|Gladiator Beast Hoplomus|Gladiator Beast Laquari|Gravekeeper's Spy|Howling Insect|Hydrogeddon|Hyena|Masked Dragon|Monster Gate|Mother Grizzly|Mystic Tomato|Nimble Momonga|Nova Summoner|Pyramid Turtle|Reasoning|Rescue Cat|Shien's Footsoldier|Shining Angel|Test Tiger|Troop Dragon|UFO Turtle|Warrior Lady of the Wasteland","battle_recruiter":"Flying Kamakiri #1|Giant Germ|Giant Rat|Gladiator Beast Murmillo|Gladiator Beast Secutor|Howling Insect|Hyena|Masked Dragon|Mother Grizzly|Mystic Tomato|Nimble Momonga|Nova Summoner|Pyramid Turtle|Shien's Footsoldier|Shining Angel|Troop Dragon|UFO Turtle|Warrior Lady of the Wasteland","protection":"Command Knight|Cyber Phoenix|Elemental HERO Wildheart|Interdimensional Matter Transporter|King Dragun|My Body as a Shield|Spirit Barrier|Strike Ninja","burn":"Abare Ushioni|Amazoness Archer|Ameba|Ancient Gear Cannon|Ancient Gear Explosive|Ancient Gear Tank|Andro Sphinx|Anti-Aircraft Flower|Attack and Receive|Backfire|Bad Reaction to Simochi|Barrel Behind the Door|Black Pendant|Blast Asmodian|Blast Held by a Tribute|Blast Sphere|Blasting the Ruins|Bowganian|Brutal Potion|Cannon Soldier|Catapult Turtle|Ceasefire|Cemetary Bomb|Chain Detonation|Chain Strike|Change of Hero - Reflector Ray|Chaos Burst|Clay Charge|Cloudian - Poison Cloud|Cobra Jar|Coffin Seller|Cyber Summon Blaster|Cyberdark Keel|Cyclone Boomerang|D - Chain|D.D. Dynamite|Dark Eradicator Warlock|Dark Room of Nightmare|Darkblaze Dragon|Des Koala|Des Volstgalph|Destruction Ring|Destructive Draw|Detonator Circle A|Divine Dragon - Excelion|Dora of Fate|Dragon's Gunfire|Ebon Magician Curran|Edge Hammer|Elemental HERO Flame Wingman|Elemental HERO Shining Flare Wingman|Elephant Statue of Disaster|Exxod, Master of The Guard|Final Flame|Fire Darts|Fire Princess|Fire Sorcerer|Fossil Tusker|Fuhma Shuriken|Full Salvo|Gem Flash Energy|Giant Germ|Gladiator Beast Gaiodiaz|Goblin Thief|Grand Convergence|Grave Ohja|Gravekeeper's Cannonholder|Gravekeeper's Curse|Graverobber's Retribution|Hamon, Lord of Striking Thunder|Hinotama|Inferno|Inferno Fire Blast|Jigen Bakudan|Judgment of Anubis|Just Desserts|KA-2 Des Scissors|King Pyron|Kozaky's Self-Destruct Button|Lady Assailant of Flames|Lava Golem|Legendary Black Belt|Linear Accelerator Cannon|Magic Cylinder|Magical Blast|Magical Explosion|Man-Thro' Tro'|Marshmallon|Mask of the Accursed|Masked Chopper|Mass Driver|Mecha-Dog Marron|Memory Crusher|Meteor of Destruction|Minar|Mine Golem|Minefield Eruption|Minor Goblin Official|Misfortune|Natural Disaster|Needle Burrower|Neo-Spacian Aqua Dolphin|Neo-Spacian Marine Dolphin|Neos Force|Nightmare Wheel|Nitro Unit|Ominous Fortunetelling|Ookazi|Phantom Beast Rock-Lizard|Poison Mummy|Poison of the Old Man|Princess Curran|Princess of Tsurugi|Rapid-Fire Magician|Reflect Bounder|Restructer Revolution|Rock Bombardment|Royal Writ of Taxation|Secret Barrel|Seismic Crasher|Shinato, King of a Higher Plane|Skull Invitation|Solar Flare Dragon|Solar Ray|Soul of Fire|Sparks|Sphinx Teleia|Spiritual Fire Art - Kurenai|Stamping Destruction|Stealth Bird|Super Conductor Tyranno|The Agent of Judgment - Saturn|Thestalos the Firestorm Monarch|Thunder Crash|Token Feastevil|Toon Cannon Soldier|Tremendous Fire|Tri-Blaze Accelerator|Trojan Blast|Tyler the Great Warrior|Type Zero Magic Crusher|Ultimate Baseball Kid|Updraft|Venom Burn|Volcanic Doomfire|Volcanic Hammerer|Volcanic Scattershot|Volcanic Slicer|Wave-Motion Cannon|Winged Kuriboh LV10|Witch Doctor of Sparta|Woodland Sprite","buff":"A Legendary Ocean|Axe of Despair|Big Bang Shot|Command Knight|Limiter Removal|Mage Power|Megamorph|Shrink|Skyscraper|Soul of Purity and Light|United We Stand","position_change":"Enemy Controller|Gravekeeper's Assailant","summon_enabler":"Advanced Ritual Art|Black Illusion Ritual|Black Luster Ritual|Black Magic Ritual|Branch!|Chthonian Polymer|Commencement Dance|Contract with the Abyss|Contract with the Dark Master|Curse of the Masked Beast|Cyberdark Impact!|Dark Fusion|De-Fusion|Doriado's Blessing|Dragon's Mirror|Earth Chant|Emblem of the Awakening|End of the World|Final Ritual of the Ancients|Fortress Whale's Oath|Fusion Gate|Fusion Recovery|Fusion Sage|Future Fusion|Garma Sword Oath|Hamburger Recipe|Incandescent Ordeal|Instant Fusion|Javelin Beetle Pact|Miracle Fusion|NEX|Non-Fusion Area|Novox's Prayer|Overload Fusion|Polymerization|Power Bond|Revival of Dokurorider|Ritual Foregone|Samsara|Shinato's Ark|Skilled Dark Magician|Synthesis Spell|Turtle Oath|White Dragon Ritual|Zera Ritual"}};
// ROLES:END
const ROLE_SETS = {}, NO_ROLES = new Set();
function roleMap() {
  const f = brainKey(); // each format's own roles (pc reads ROLE_LISTS.pc)
  if (!ROLE_SETS[f]) { const m = new Map(), L = ROLE_LISTS[f] || {}; for (const r in L) for (const n of L[r].split('|')) { if (!m.has(n)) m.set(n, new Set()); m.get(n).add(r); } ROLE_SETS[f] = m; }
  return ROLE_SETS[f];
}
const rolesOf = n => roleMap().get(n) || NO_ROLES;
AI.roles = n => [...rolesOf(n)];
/* What a Spell or Trap the tables don't name is worth in hand, by its best role: mass removal is held for two or more
 cards, negation and steals for a real threat, so they are worth more than they cost to play on something small. */
const ST_ROLE_VALUE = { mass_removal: 1350, steal: 1300, negation: 1150, spot_monster: 1050, floodgate: 1000, book: 1000, revival: 1000,
  spot_backrow: 950, hand_disruption: 950, draw: 900, searcher: 900, protection: 900, wall: 900, position_change: 850, recursion: 850, buff: 800, burn: 800 };
/* What a monster's role adds on the field when the tables don't name it: a boss, a floodgate or a negating monster is the
 one removal is for; a floater, battle recruiter or fodder replaces itself or exists to be used up, so losing it costs less
 and it goes first as a Tribute or cost. */
const FIELD_ROLE = { boss: 300, floodgate: 400, negation: 250, floater: -150, battle_recruiter: -150, fodder: -150 };
/* The discounts (floater, fodder) apply to the opponent's cards only: they say "not worth a removal card". On my own
 side they would only make summoning a blocker look worse (2026-11-28 audit: it kept Destiny HERO - Malicious in hand on
 an empty field); my own fodder goes first as a cost through costRank instead. */
let EVAL_ME = null;
function roleFieldBonus(n, G, theirs) {
  const R = rolesOf(n); if (!R.size) return 0;
  let b = 0; for (const r in FIELD_ROLE) if (R.has(r) && (FIELD_ROLE[r] > 0 || theirs)) b += FIELD_ROLE[r];
  if (!G && R.has('tuner')) b += 120; // a Tuner on the field is half of a Synchro Summon
  return b;
}
let KNOW = 1; // how much of the card-value table this level knows (1 = all; lower levels see more of the plain stats)
/* Face-down, a monster's effect does nothing unless it works from there: a Flip effect (FLIP_WORTH covers it) or one that
 triggers when it leaves the field (Sangan, Mystic Tomato, Dupe Frog). So a Set monster isn't worth its face-up effect bonus
 (2026-12-01, Zack: the Hint said "Set Jinzo", because a Set Jinzo kept 90% of its 900 Trap-lock bonus and so scored nearly
 the same as a face-up one). */
const FACEDOWN_ROLES = ['floater', 'recruiter', 'battle_recruiter', 'searcher', 'gy_effect', 'flip'];
const worksFaceDown = n => { const R = rolesOf(n); return FACEDOWN_ROLES.some(r => R.has(r)); };
function cardValue(g, c, onField) {
  const d = E().data(c); const n = d.n;
  if (n === 'Unknown card') return 1000;
  const G = goat(), B = brainOf(brainKey()), VT = B.value, FB = B.fieldBonus; // each format's own card values (pc reads BRAINS.pc)
  const know = v => KNOW >= 1 ? v : v * KNOW + (1 - KNOW) * 750;
  if (d.k === 'spell' || d.k === 'trap') {
    if (VT[n] != null) return know(VT[n]);
    let rv = 750; for (const r of rolesOf(n)) if (ST_ROLE_VALUE[r] > rv) rv = ST_ROLE_VALUE[r];
    return know(rv);
  }
  const A = onField ? E().atk(g, c) : parseInt(d.atk, 10) || 0, Df = onField ? E().def(g, c) : parseInt(d.def, 10) || 0;
  if (d.k === 'token') return 150 + A * 0.6 + Df * 0.2 + (G ? FB[n] || 0 : 0);
  let stats = 400 + A * 0.75 + Df * 0.15;
  // a wall holds the field in Defense: there its DEF is what it's for
  if (onField && c.pos !== 'atk' && rolesOf(n).has('wall')) stats += Df * 0.2;
  if (onField && c.pos === 'set' && !worksFaceDown(n)) return stats; // face-down: no face-up effect bonus (worksFaceDown)
  if (onField) return stats + (FB[n] != null ? FB[n] : roleFieldBonus(n, G, EVAL_ME != null && c.ctrl !== EVAL_ME)) * KNOW;
  let v = Math.max(know(VT[n] || 0), stats + (d.k === 'effect' ? 150 : 0));
  // a hand trap is worth its effect while it stays in the hand, not its stats on the field
  if (VT[n] == null && rolesOf(n).has('hand_trap')) v = Math.max(v, know(1000));
  if (goat05() && CHAOS.has(n) && !chaosFuel(g, c.owner)) v *= 0.7; // can't be summoned yet: no LIGHT and DARK in the Graveyard (goat05: both Chaos monsters are Forbidden in Perfect Circle)
  return v;
}
/* A Set card of mine keeps most of its worth; in Goat a Set Spell that isn't a Quick-Play only waits there to be hit by
 Heavy Storm or Breaker, so it is worth less than in the hand (play it, or keep it in hand). */
/* Flip monsters (2026-11-28, from a player's report: the computer Normal Summoned Flip monsters face-up every time, in Goat and Edison).
 A Set monster scored 0.9 of a face-up one, so Setting never looked better, and a Flip effect was worth nothing until it
 happened. A Flip monster face-down now keeps its Flip effect's worth (FLIP_WORTH), and one with low ATK (under FLIP_SET_ATK:
 Magician of Faith, Man-Eater Bug, Cyber Jar, Morphing Jar...) is never Normal Summoned face-up when it can be Set, at every
 level (its face-up summon isn't a candidate, so no slip or wobble picks it). Stronger ones (Dekoichi, 1400) weigh the Flip
 against attacking (Zack: "dekoichi could go either way situationally"). */
const FLIP_WORTH = 350, FLIP_SET_ATK = 1200;
const isFlipMon = d => !!(d && (d.flip || /\bFlip\b/.test(d.ab || '')));
// Edison too since 2026-12-01 (a player's report: the computer Set Spells for no reason, only for Heavy Storm to take them): a Set card
// counted 0.9 against 0.8 in the hand, so Setting any Spell looked better than holding it
function setShare(c, i) { const d = E().data(c); if (!goat()) return d.k === 'trap' || d.sub === 'Quick-Play' ? 0.9 : 0.5; return (d.k === 'trap' || d.sub === 'Quick-Play' ? 0.85 : 0.5) - (i >= 2 ? 0.08 * (i - 1) : 0); } // the 3rd Set card on is more Heavy Storm bait
function chaosFuel(g, p) { let l = 0, dk = 0; for (const c of g.p[p].gy) { const d = E().data(c); if (d.k === 'spell' || d.k === 'trap') continue; if (d.a === 'LIGHT') l++; else if (d.a === 'DARK') dk++; } return Math.min(l, dk); }
// a Spell or Trap that only changes ATK until the end of the turn (no destroy, draw, negate, summon or other lasting effect)
const TB_ATK = /ATK/, TB_TURN = /until the end of (this|the) turn|until the End Phase|during this turn|this turn/i,
  TB_OTHER = /destroy|draw|negat|Special Summon|banish|remove .*from play|return|discard|add |cannot be destroyed|damage|Tribute|control/i;
function tempBoostOnly(c) { const d = c && E().data(c); if (!d || (d.k !== 'spell' && d.k !== 'trap')) return false;
  const t = d.ps && !/^No /.test(d.ps) ? d.ps : d.tx || ''; return TB_ATK.test(t) && TB_TURN.test(t) && !TB_OTHER.test(t); }
function evaluate(g, me) {
  if (g.winner != null) return g.winner === me ? 1e7 : g.winner === -1 ? 0 : -1e7;
  // a boost that ends this turn is worth nothing when no battle is left in it for me to use it in: the opponent's turn outside the
  // Battle Phase, or any End Phase (a player's report, 2026-11-30: the CPU used Rush Recklessly in the player's Draw Phase)
  const moot = g.phase === 'end' || (g.tp !== me && g.phase !== 'battle'), kept = [];
  if (moot) for (const c of [...g.p[0].m, ...g.p[1].m]) if (c && c.mods && c.mods.some(m => m.end)) { kept.push([c, c.mods]); c.mods = c.mods.filter(m => !m.end); }
  try { return evalCore(g, me); } finally { for (const [c, m] of kept) c.mods = m; }
}
function evalCore(g, me) {
  let s = 0;
  // an empty Deck loses at its owner's next draw (a player's report, 2026-11-30: the CPU drew its last card with Jar of Greed)
  for (const p of [0, 1]) if (!g.p[p].deck.length) s += (p === me ? -1 : 1) * 3e6;
  for (const p of [0, 1]) {
    const sign = p === me ? 1 : -1, P = g.p[p];
    let v = Math.min(P.lp, 8000) * 0.55 + Math.max(0, P.lp - 8000) * 0.15;
    if (P.lp <= 2000) v -= (2000 - P.lp) * 0.4; // low LP is extra dangerous
    for (const c of P.m) if (c) {
      if (c.pos === 'set') v += p === me ? cardValue(g, c, true) * 0.9 + (isFlipMon(E().data(c)) ? FLIP_WORTH : 0) : 1000;
      else v += cardValue(g, c, true) * (c.ctrl !== c.owner && c.flags.ctrlUntil != null ? 0.15 : 1);
    }
    let nSet = 0;
    // their Set cards are mostly Traps; with my Trap lock face-up (Jinzo) only a Set Spell can still hurt me, so each counts for less
    // and Mystical Space Typhoon isn't spent on a dead Sakuretsu Armor (2026-12-01, Zack's Goat demo)
    const theirSet = p !== me && trapLock(g, me) ? 400 : 850;
    for (const c of P.st) if (c) v += c.pos === 'set' ? (p === me ? setWorth(g, c, P) * setShare(c, nSet++) : theirSet) : 500;
    v += P.hand.length * (p === me ? 0 : 750);
    if (p === me) for (const c of P.hand) v += cardValue(g, c) * 0.8;
    v += Math.min(P.gy.length, 10) * 15;
    s += sign * v;
  }
  // board pressure: their strongest face-up attacker against my best
  const best = p => Math.max(0, ...g.p[p].m.filter(c => c && c.pos === 'atk').map(c => E().atk(g, c)));
  s += (best(me) - best(1 - me)) * 0.2;
  s -= exposure(g, me);
  if (goat()) s += goatTerms(g, me);
  else if (SETRISK) s += SETRISK * setRisk(g, me);
  return s;
}
/* Exposure (2026-11-27): the lookahead never plays their turn, so an open field cost nothing and the computer kept
 Magician of Faith or a Thunder Dragon in hand with Breaker staring at an empty board (a monster is worth less on the
 field than in the hand, so Setting one only ever looked like a loss). This is the damage their face-up attackers can
 deal me next turn past my blockers (each of my monsters stops one attack, their strongest get through), with an extra
 cost when it is lethal. Only my own exposure counts: theirs is what my Battle Phase is for. */
let EXPOSE = 0;
function exposure(g, me) {
  if (!EXPOSE || g.winner != null) return 0;
  const their = g.p[1 - me].m.filter(c => c && c.pos === 'atk').map(c => E().atk(g, c)).filter(a => a > 0).sort((a, b) => b - a);
  const free = their.length - g.p[me].m.filter(Boolean).length; if (free <= 0) return 0;
  const lp = g.p[me].lp; let dmg = 0; for (let i = 0; i < free; i++) dmg += their[i];
  return EXPOSE * (Math.min(dmg, lp) * 0.3 + (dmg >= lp ? 1500 : 0));
}
/* Goat extras (2026-11-24), each a lesson from the site's Goat course:
 - Chaos fuel: with Black Luster Soldier or Chaos Sorcerer still to come, a LIGHT and a DARK monster in the Graveyard
   are worth something (they pay for the summon).
 - Sinister Serpent in the Graveyard comes back every turn, so it is nearly a card in hand.
 - Their Set Spells and Traps: every face-up monster I commit can walk into Mirror Force, Torrential Tribute or
   Sakuretsu Armor, so a board is discounted by what one of those would take (play around Set cards, don't overextend). */
function goatTerms(g, me) {
  let s = 0; const P = g.p[me];
  let chaosLeft = 0; for (const c of [...P.hand, ...P.deck]) if (CHAOS.has(E().data(c).n)) chaosLeft++;
  if (chaosLeft && goat05()) { // Chaos fuel: Goat only (Forbidden in Perfect Circle)
    let l = 0, dk = 0; for (const c of P.gy) { const d = E().data(c); if (d.k === 'spell' || d.k === 'trap') continue; if (d.a === 'LIGHT') l++; else if (d.a === 'DARK') dk++; }
    const pairs = Math.min(l, dk, chaosLeft);
    s += pairs * 260 + Math.min(Math.max(l, dk) - pairs, 1) * 60;
  }
  if (goat05()) for (const p of [0, 1]) for (const c of g.p[p].gy) if (E().data(c).n === 'Sinister Serpent') s += (p === me ? 1 : -1) * 450; // Goat only (Forbidden in Perfect Circle)
  s += setRisk(g, me);
  return s;
}
/* Their Set Spells and Traps (moved out of goatTerms 2026-12-02, edison-engine): Goat always counts it; Edison only for a level
 with setRisk (the new Edison levels), since without it the Edison computer attacked into Set Mirror Force and Set its own MST. */
function setRisk(g, me) {
  let s = 0; const P = g.p[me];
  const sets = g.p[1 - me].st.filter(c => c && c.pos === 'set').length;
  if (sets && TRAPRISK) {
    const mons = P.m.filter(c => c && c.pos !== 'set').map(c => cardValue(g, c, true) * (c.ctrl !== c.owner && c.flags.ctrlUntil != null ? 0.15 : 1));
    if (mons.length) {
      const tot = mons.reduce((a, b) => a + b, 0), top = Math.max(...mons);
      const pMass = 1 - Math.pow(0.82, sets), pOne = 1 - Math.pow(0.7, sets);
      s -= TRAPRISK * SETSHARE * (trapLock(g, me) ? 0.2 : 1) * (pMass * (tot - top) * 0.6 + pOne * top * 0.25); // under Jinzo only a Set Spell can still hit
    }
  }
  return s;
}
let TRAPRISK = 1; let SETRISK = 0; let SETSHARE = 1;
/* Hide what `me` can't see: the opponent's hand, face-down cards, and both Decks become stand-ins. */
let UNKNOWN = null, HIDE_SEED = 1;
function setupUnknown() { // re-inits the engine once per card list with two stand-in cards added, keeping the format (Edison or Goat)
  const E0 = E(); const base = E0.cards ? E0.cards() : root.EDISON_CARDS;
  if (UNKNOWN === base || (base && base.__withUnknown)) return;
  const list = [...base.filter(c => c.n !== 'Unknown card'), { id: 'unk-mon', n: 'Unknown card', k: 'normal', a: 'EARTH', r: 'Warrior', lv: 4, atk: '1000', def: '1200' }, { id: 'unk-st', n: 'Unknown card', k: 'trap', sub: 'Normal' }];
  list.__withUnknown = true;
  E0.init(list, { format: E0.format ? E0.format() : 'edison' });
  UNKNOWN = list;
}
/* Face-down cards it has seen (2026-11-28, from a player's report: the computer used Book of Moon on a monster, then attacked into it
 as if it were an unknown card with 1200 DEF, and lost the battle). A person remembers a card they saw face-up that was
 turned face-down and never left the field, so the computer keeps those cards as they are when it hides the rest. The
 memory is per duel; a card seen anywhere off the field (hand, Deck, Graveyard, banished) is forgotten, so a card Set
 later from the hand stays unknown. */
const SEEN = new WeakMap(); let KNOWN = null;
function remember(g, me) {
  let m = SEEN.get(g); if (!m) SEEN.set(g, m = new Map());
  const o = g.p[1 - me];
  for (const z of ['hand', 'gy', 'ban', 'deck', 'extra']) for (const c of o[z]) m.delete(c.u);
  for (const c of [...o.m, ...o.st]) if (c && c.pos !== 'set') m.set(c.u, c.id);
  KNOWN = m;
}
const known = c => !!(KNOWN && c && KNOWN.get(c.u) === c.id);
function hide(h, me) {
  const o = h.p[1 - me];
  for (const c of o.hand) c.id = 'unk-mon';
  for (const c of o.m) if (c && c.pos === 'set' && !known(c)) c.id = 'unk-mon';
  o.st.forEach((c, i) => { if (c && c.pos === 'set' && !known(c)) c.id = TRAPPLAN && TRAPPLAN.zone === i ? TRAPPLAN.id : 'unk-st'; });
  for (const c of o.deck) c.id = 'unk-mon';
  const d = h.p[me].deck; let a = HIDE_SEED >>> 0; const r = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
  for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
  if (E().hideCore) E().hideCore(h, me); // the YGOPro engine: make the copy's own rules use the same stand-ins (engine-ygo.js)
}
/* Rebuild the real position, hide what `me` can't see (the same way every time within one decision), then play
 the given answers. Lines are always rebuilt from the real game, never from a copy that has stand-ins in it. */
const drop = h => { const e = E(); if (e.drop) e.drop(h); };
function play(g, me, seq) { const h = E().clone(g); hide(h, me); for (const k of seq) E().act(h, k); return h; }
let DREW = false; // set when a line drew or searched from my Deck (only then do more guesses at my Deck order matter)
let DEADLINE = Infinity; // past it, lines are no longer looked at deeper (a time limit per decision; a phone safety net once `work` is set)
let WORK = 0, WORK_END = Infinity; // lines played so far, and the most a decision may play before it stops looking deeper
const WSTAT = { n: 0, work: 0, ms: 0, cut: 0, roomNo: 0, log: null }; // measuring only (AI.workStats; set log to an array to keep each decision)
/* My own response windows inside a line (2026-11-27). Until then a line stopped at my first response window and was
 scored there, so an attack was scored before its damage whenever I held a quick effect or a Trap I could chain (Kalut
 in hand, a Set Solemn Judgment), and the computer skipped direct attacks, even lethal ones. Now a line passes in my
 windows and plays on to the next free action. (Trying each of my responses there as well was tested: it found little
 the real decision at that window doesn't, and it doubled the thinking time.) */
let QUIESCE = false; // score every line at the end of the turn (finishTurn; Advanced and Tournament)
function sim(g, me, keys, depth, pre = [], width = 14, width2 = width) {
  WORK++;
  let h; if (TRAPPLAN) TRAPPLAN.sprung = false;
  try { h = play(g, me, [...pre, keys]); trapGone(h, me); rollout(h, me, true); trapGone(h, me); } catch (e) { return -1e6; }
  const mine = h.prompt && h.prompt.p === me && h.prompt.type === 'idle' && h.tp === me && h.turnNo === g.turnNo, stillBattle = mine && h.phase === 'battle';
  const line = mine ? h.history.slice(g.history.length) : null, opts = mine && depth > 0 ? candidates(h, h.prompt).filter(k => k[0] !== 'end').slice(0, width) : [];
  let v;
  if (QUIESCE && mine) v = finishTurn(h, me); // h is used up here
  // every level plays out the attacks a Battle Phase leads to, the plain way (greedyBattle), before scoring it: entering battle does
  // nothing on its own, so without this the levels that don't look ahead scored it the same as ending the turn and often never
  // attacked (a player's report R-1034, 2026-11-30: an Intermediate CPU kept Junk Synchron and Swap Frog home against an empty field)
  else if (mine && keys[0] === 'bp') { const b = greedyBattle(h, me); v = b === -Infinity ? evaluate(h, me) : b; }
  else {
    v = evaluate(h, me);
    // a line that ends my turn is scored after their draw, the others before it; give that draw back so ending the
    // turn is compared fairly with doing something (otherwise it Sets or summons anything rather than pass the turn).
    // Goat since 2026-11-24, Edison too since 2026-11-27.
    if (h.turnNo > g.turnNo && h.tp !== me && g.tp === me) v += 750;
  }
  if (h.p[me].deck.length !== g.p[me].deck.length) DREW = true;
  if (TRAPPLAN && !TRAPPLAN.sprung) v -= trapLive(h, me);
  drop(h); // finished with this copy: its memory isn't saved (YGOPro engine; phones ran out of memory, 2026-12-01)
  if (depth > 0 && mine && WORK < WORK_END && Date.now() < DEADLINE) {
    // follow-ups: every action except ending the turn (stopping here is already the value v)
    let best = -Infinity;
    for (const k of opts) best = Math.max(best, sim(g, me, k, depth - 1, line, width2, width2));
    if (best > v) v = best;
  }
  /* an attack is also worth whatever ending the battle after it leads to (2026-12-01, from every player decision: Tournament ended
   its Battle Phase with Debris Dragon and Flamvell Guard facing an empty field, because ending battle reached its Main Phase 2
   Synchro in the lookahead while attacking first stopped one step short of it; the computer attacked 76 to 87% of the time it
   could, players 96 to 98%) */
  if (stillBattle && /^atk:/.test(keys[0]) && !TRAPPLAN) v = Math.max(v, sim(g, me, ['endbp'], depth, line, width, width2));
  return v;
}
/* Finishing the turn (2026-11-27, Advanced and Tournament). A line used to be scored wherever the lookahead stopped:
 a summon in Main Phase 1 counted as a body on the field and never as the damage it deals this turn, and only the
 lines that ended the turn saw End Phase effects (Judgment Dragon's mill, Return from the Different Dimension's
 monsters leaving, a stolen monster going back, the hand limit). So the computer skipped attacks into an open field,
 and its choices swung on luck in the End Phase. Now every line is scored at the same point: from where it stops, the
 rest of the Battle Phase is played the plain way (greedyBattle), the turn is ended, and the position is scored once
 the opponent reaches their Main Phase, as a line that ends the turn always was. */
function finishTurn(h, me) {
  try {
    greedyBattle(h, me);
    if (h.prompt && h.prompt.p === me && h.prompt.type === 'idle' && h.tp === me && (h.phase === 'main1' || h.phase === 'main2')) { E().act(h, ['end']); rollout(h, me, true); trapGone(h, me); }
    return evaluate(h, me) + (h.tp !== me ? 750 : 0);
  } catch (e) { return -1e6; }
}
/* The rest of my Battle Phase, played the plain way on the line's own copy: direct attacks first, then attacks that
 win their battle (the most valuable target first), a face-down monster only with 1800 or more ATK. */
// whether the guessed Trap has left its zone (sprung earlier in the line, which a replay doesn't flag)
function trapGone(h, me) { if (!TRAPPLAN || TRAPPLAN.sprung) return; const c = h.p[1 - me].st[TRAPPLAN.zone]; if (!(c && c.u === TRAPPLAN.u && c.pos === 'set')) TRAPPLAN.sprung = true; }
function greedyBattle(h, me) {
  try {
    for (let n = 0; n < 12 && h.prompt && h.prompt.p === me && h.prompt.type === 'idle' && h.tp === me; n++) {
      const pr = h.prompt;
      if (h.phase === 'main1') { if (!pr.opts.some(o => o.key === 'bp')) break; E().act(h, ['bp']); rollout(h, me, true); continue; }
      if (h.phase !== 'battle') break;
      let best = null, bv = -Infinity;
      for (const o of pr.opts) {
        if (o.kind !== 'atk') continue;
        const a = findCard(h, o.u); if (!a) continue; const A = E().atk(h, a);
        let s;
        if (o.t == null) s = 1e5 + A;
        else { const t = findCard(h, o.t); if (!t) continue;
          if (t.pos === 'set' && !known(t)) { if (A < 1800) continue; s = A - 1200; }
          else if (t.pos === 'set') { if (A <= E().def(h, t)) continue; s = 5e4 + cardValue(h, t, true); }
          else { const T = t.pos === 'atk' ? E().atk(h, t) : E().def(h, t); if (A <= T) continue; s = 5e4 + cardValue(h, t, true); } }
        if (s > bv) { bv = s; best = o.key; }
      }
      E().act(h, [best || 'endbp']); rollout(h, me, true);
      if (!best) break;
    }
    return evaluate(h, me);
  } catch (e) { return -Infinity; }
}
/* My battling monster's own Damage Step effect inside a line (dmgStep, 2026-12-02, edison-engine's rubric E-RES-6): a line passed every
 window of mine, so Injection Fairy Lily's 2000 LP for 3000 ATK never happened in the look-ahead and her attack looked like her dying.
 For a level with dmgStep, a Damage Step window where my attacking or attacked monster offers its own activation tries each of those
 and passing on short copies (played to the next free action and scored), then plays the best. Honest-style boosts are covered too. */
let DMGSTEP = false;
function dmgStep(h, me, pr) {
  const aw = h.aw || {}, mine = new Set([aw.a, aw.t].filter(c => c && c.ctrl === me).map(c => c.u));
  const os = mine.size ? pr.opts.filter(o => /^a:/.test(o.key) && mine.has(o.u)) : []; if (!os.length) return false;
  const tryKey = k => { let c; try { c = E().clone(h); E().act(c, [k]); rollout(c, me, true); return evaluate(c, me); } catch (e) { return -Infinity; } finally { drop(c); } };
  let best = 'pass', bv = tryKey('pass'); for (const o of os) { const v = tryKey(o.key); if (v > bv) { bv = v; best = o.key; } }
  E().act(h, [best]); return true;
}
function rollout(h, me, autoPass) { // play forward until the next free action or a real choice for `me`
  for (let n = 0; n < 60 && h.prompt; n++) {
    const pr = h.prompt;
    if (pr.type === 'idle') return;
    if (DMGSTEP && pr.type === 'respond' && pr.p === me && h.inDmg && dmgStep(h, me, pr)) continue;
    if (!autoPass && pr.p === me && pr.type === 'respond' && !(TRAPPLAN && TRAPPLAN.sprung)) return;
    E().act(h, TRAPPLAN && pr.type === 'respond' && pr.p !== me ? trapAnswer(h, pr, me) : defaultAnswer(h, pr));
  }
}
/* Their Set cards (2026-11-24). A stand-in Set card never does anything, so on its own the computer would attack and
 summon into every Set card as if it were a blank. The stronger levels also check their best plays against a guess that one
 of the Set cards is a common Trap of the format (Goat: Mirror Force, Sakuretsu Armor, Torrential Tribute), which the
 opponent springs when it can (Torrential only on a summon that leaves more of my monsters than theirs). The guesses come
 from the format's card pool, never from the real cards. */
let TRAPPLAN = null; const TRAP_IDS = {};
/* A guessed Trap that a line didn't spring is still there for my next attack: it costs about half of the monster it would
 take (my best face-up one). At 300 flat the computer stopped attacking directly with Chaos Sorcerer into two Set cards. */
function trapLive(h, me) { if (trapLock(h, me)) return 60; /* under my Trap lock a guessed Trap can't be sprung while it lasts */ let top = 0; for (const c of h.p[me].m) if (c && c.pos !== 'set') top = Math.max(top, cardValue(h, c, true)); return 150 + top * 0.5; }
function trapId(n) { const k = (E().format ? E().format() : 'edison') + ':' + n; if (!(k in TRAP_IDS)) { const c = (E().cards ? E().cards() : []).find(x => x.n === n); TRAP_IDS[k] = c ? c.id : null; } return TRAP_IDS[k]; }
function trapAnswer(h, pr, me) {
  for (const o of pr.opts) {
    if (!o.u || !TRAPPLAN || o.u !== TRAPPLAN.u) continue;
    if (TRAPPLAN.n === 'Torrential Tribute') { const mine = h.p[me].m.filter(Boolean).length, theirs = h.p[1 - me].m.filter(Boolean).length; if (mine < Math.max(1, theirs)) continue; }
    // an attack Trap only on an attack that hurts them: direct, one that wins its battle, or by a monster worth the Trap
    // (2026-11-27: springing it on anything made a 300-ATK Sinister Serpent attack into a bigger Defense monster look good, as bait)
    if (TRAPPLAN.n !== 'Torrential Tribute' && h.aw && h.aw.a) {
      const a = h.aw.a, t = h.aw.t, A = E().atk(h, a);
      const wins = !t || (t.pos === 'set' ? A > 1200 : A > (t.pos === 'atk' ? E().atk(h, t) : E().def(h, t)));
      if (!wins && cardValue(h, a, true) < 1800) continue;
    }
    TRAPPLAN.sprung = true; return [o.key]; // from here on the line plays itself out (I don't answer their Trap)
  }
  return defaultAnswer(h, pr);
}
function defaultAnswer(g, pr) {
  if (pr.type === 'respond') return ['pass'];
  if (pr.type === 'yesno') return ['y'];
  if (pr.type === 'choose') return [pr.opts[0].key];
  if (pr.type === 'pick') {
    const cards = pr.opts.map(o => findCard(g, o.u));
    const val = c => c ? cardValue(g, c, E().onField(c)) : 0;
    const mine = c => c && (E().onField(c) ? c.ctrl : c.owner) === pr.p;
    let order;
    // a cost (Tribute, discard, material) is paid with fodder, floaters and Graveyard-effect cards first (roles)
    const costRank = c => { if (!c) return 0; const R = rolesOf(E().data(c).n); return val(c) - (R.has('fodder') || R.has('floater') || R.has('gy_effect') ? 400 * KNOW : 0) + (isLive(c) ? 1e5 : 0); }; // a card I could play now goes last (LIVE)
    if (pr.hint === 'cost') order = cards.slice().sort((a, b) => (mine(b) - mine(a)) || costRank(a) - costRank(b));
    // removal goes where battle can't reach (2026-12-01, Zack's Goat demo: banish Spirit Reaper, which can't be destroyed by battle,
    // and let Jinzo run over Airknight Parshath; banishing the bigger Parshath left Reaper standing): a monster of theirs that none
    // of my face-up attackers can destroy in battle counts extra as a target
    else if (pr.hint === 'bad') { const tv = c => val(c) + (c && !mine(c) && c.zone === 'm' && !battleAnswer(g, c, pr.p) ? 1500 : 0);
      order = cards.slice().sort((a, b) => (mine(a) - mine(b)) || tv(b) - tv(a)); }
    else order = cards.slice().sort((a, b) => val(b) - val(a));
    const n = pr.hint === 'cost' ? pr.min : pr.max;
    return order.slice(0, Math.max(pr.min, n)).map(c => 'u' + c.u);
  }
  return [pr.opts[0].key];
}
// a face-up monster of mine that stops Trap Cards from being activated (Jinzo)
const TRAPLOCK = /Trap Cards?,? (and their effects on the field,? )?cannot be activated/i;
// a card's text: its Edison wording when the site has one, else the card's own text (many cards hold the placeholder "No Edison-Accurate
// PSCT available" in ps; reading that hid Debris Dragon's summon effect, 2026-12-01)
const cardText = d => { d = d || {}; return String(d.ps && !/^No Edison-Accurate/i.test(d.ps) ? d.ps : d.tx || ''); };
function trapLock(g, me) { return g.p[me].m.some(c => c && c.pos !== 'set' && TRAPLOCK.test(cardText(E().data(c)))); }
// whether one of my face-up Attack Position monsters could destroy this monster of theirs in battle
function battleAnswer(g, t, me) {
  const d = E().data(t) || {}; if (/cannot be destroyed by battle/i.test(cardText(d))) return false;
  const T = t.pos === 'atk' ? E().atk(g, t) : t.pos === 'set' ? 1500 : E().def(g, t);
  return g.p[me].m.some(c => c && c.pos === 'atk' && c !== t && (E().atk(g, c) || 0) > T);
}
function findCard(g, u) { for (const P of g.p) for (const z of ['hand', 'm', 'st', 'gy', 'ban', 'deck', 'extra']) for (const c of P[z]) if (c && c.u === u) return c; return null; }
function candidates(g, pr) {
  // a declared card name (engine declareName: every name in the pool, the public ones first): only those few are worth scoring (2026-11-28 audit)
  if (pr.declare) return pr.opts.slice(0, Math.max(1, Math.min(pr.suggested || 1, 6))).map(o => [o.key]);
  if (pr.type === 'choose' && pr.opts.length >= 2 && /: which position\?$/.test(pr.text || '') && lowAtkDefense(g, pr)) { const d = pr.opts.find(o => o.label === 'Defense Position') || pr.opts.find(o => /Defense/.test(o.label)); if (d) return [[d.key]]; }
  if (pr.type === 'pick') {
    let popts = pr.opts;
    if (pr.hint === 'cost') { const keep = popts.filter(o => !isLive(findCard(g, o.u))); if (keep.length >= pr.min && keep.length < popts.length) popts = keep; }
    if (pr.max === 1) return popts.map(o => [o.key]);
    const out = []; const keys = popts.map(o => o.key);
    const rec = (s, cur) => { if (out.length > 40) return; if (cur.length >= pr.min && cur.length <= pr.max && cur.length) out.push(cur.slice()); if (cur.length === pr.max) return; for (let i = s; i < keys.length; i++) { cur.push(keys[i]); rec(i + 1, cur); cur.pop(); } };
    rec(0, []); return out.length ? out : [defaultAnswer(g, pr)];
  }
  let opts = pr.opts;
  if (pr.type === 'idle') { // a low-ATK Flip monster that can be Set is never Normal Summoned face-up (FLIP_SET_ATK)
    const setU = new Set(opts.filter(o => o.kind === 'set').map(o => o.u));
    opts = opts.filter(o => !(o.kind === 'ns' && setU.has(o.u) && o.label === 'Normal Summon' && weakFlip(g, o.u)));
    // and the other way round (Zack, 2026-11-30, Goat Beginner: the computer Set Breaker the Magical Warrior into his Set monster
    // and backrow): a monster players Set LEARN_FACEUP of the time or less is summoned face-up at every level, slips included,
    // unless their field could deal lethal next turn (stay alive: then the lookahead weighs both)
    // no Attack Position summon into a bigger monster (a tester's report, 2026-12-04; R-1196 the same day): a face-up Normal Summon that
    // their face-up monster outclasses, with nothing to gain this turn, becomes a Set. Decided first, so a monster players usually
    // summon face-up (learned) or a floater is Set here too: Set, a floater still floats and no Life Points are lost. Guards AI28, AI29.
    const outU = new Set(opts.filter(o => o.kind === 'ns' && opts.some(x => x.kind === 'set' && x.u === o.u) && outclassed(g, pr.p, o.u)).map(o => o.u));
    opts = opts.filter(o => !(o.kind === 'ns' && outU.has(o.u)));
    const nsU = new Set(opts.filter(o => o.kind === 'ns' && o.label === 'Normal Summon').map(o => o.u));
    if (!setSaves(g, pr.p)) opts = opts.filter(o => !(o.kind === 'set' && nsU.has(o.u) && !outU.has(o.u) && strongFace(g, o.u)));
    // a monster worth its face-up effect (Jinzo, Spell Canceller, Thunder King Rai-Oh: floodgates, and negaters players use as
    // beaters) is never Set when it can be Summoned face-up, Tribute Summons included, at every level (Zack, 2026-12-01: "jinzo
    // should never be set"; guard AI12). Set, its effect does nothing.
    // draw first (2026-12-01, players 86%): with a draw Spell playable (Pot of Greed, Graceful Charity) and the Normal Summon still open,
    // summoning waits until the new cards are seen, at every level. A rule, not a nudge: a line with draws is scored on imagined cards
    // and swings by up to 2000 points run to run, more than any nudge.
    if (g.tp === pr.p && g.phase === 'main1' && opts.some(o => /^a:/.test(o.key) && drawSpell(g, o.u))) opts = opts.filter(o => o.kind !== 'ns' && o.kind !== 'set');
    const faceU = new Set(opts.filter(o => o.kind === 'ns').map(o => o.u));
    opts = opts.filter(o => !(o.kind === 'set' && faceU.has(o.u) && faceUpOnly(g, o.u)));
  }
  if (pr.type === 'idle' && g.tp === pr.p) {
    /* a Spell that isn't a Quick-Play is Set only to save it from the hand-size discard (more than 6 cards), and never when it can be
     played right now (2026-12-01, a player's Dragon Turbo report: it Set Trade-In and Upstart Goblin for Heavy Storm to take) */
    const canAct = new Set(opts.filter(o => /^a:/.test(o.key)).map(o => o.u)), big = g.p[pr.p].hand.length > 6;
    opts = opts.filter(o => { if (o.kind !== 'setst') return true; const c = findCard(g, o.u), d = c && E().data(c) || {};
      return d.k !== 'spell' || d.sub === 'Quick-Play' || (big && !canAct.has(o.u)); });
  }
  /* a Spell or Trap whose only effect is an ATK change for this turn (Rush Recklessly, Shrink, Reinforcements, Mask of Weakness...) is not
   used when no battle is left in the turn for it to matter: any End Phase, my own Main Phase 2, or the opponent's turn outside its Battle
   Phase (players' reports 2026-11-30 and R-1114, 2026-12-04: Rush Recklessly in the player's Draw Phase). evaluate()'s end-of-turn boost
   rule reads c.mods, which the YGOPro engine never fills, so the check is made here, from the card's own text. Guard AI26. */
  if (pr.type === 'respond' || pr.type === 'idle') {
    const noBattle = g.phase === 'end' || (g.tp === pr.p && g.phase === 'main2') || (g.tp !== pr.p && g.phase !== 'battle');
    if (noBattle) opts = opts.filter(o => !(/^a:/.test(o.key) && tempBoostOnly(findCard(g, o.u))));
  }
  /* a card whose effect was negated earlier this turn is not activated again this turn: under a lasting negation (Light-Imprisoning
   Mirror on a LIGHT, Skill Drain, Spell Canceller) every try is negated the same way, and the lookahead scored the free retry as
   no worse than passing, so it looped (a player's report R-1166, 2026-12-04: Honest's bounce under Light-Imprisoning Mirror, again
   and again until the player quit). Read from this turn's log. Guard AI27. */
  if (pr.type === 'respond' || pr.type === 'idle') {
    const lg = g.log || []; let i = lg.length - 1; while (i >= 0 && !/^\u2014 Turn /.test(lg[i])) i--;
    const neg = new Set(lg.slice(i + 1).map(l => (String(l).match(/^(.+)'s effect was negated\.$/) || [])[1]).filter(Boolean));
    if (neg.size) opts = opts.filter(o => { if (!/^a:/.test(o.key)) return true; const c = findCard(g, o.u); return !(c && neg.has(E().name(c))); });
  }
  // Super Rejuvenation with no Dragon discarded or Tributed this turn draws nothing (dragonDraws)
  if (dragonDraws(g, pr.p) === 0) opts = opts.filter(o => { if (!/^a:/.test(o.key)) return true; const c = findCard(g, o.u); return !(c && E().name(c) === 'Super Rejuvenation'); });
  return opts.map(o => [o.key]);
}
/* Set, never face-up (2026-11-28, roles): a low-ATK Flip monster (FLIP_SET_ATK) and a wall whose DEF is its point
 (Big Shield Gardna, Marshmallon: under 1200 ATK and more DEF than ATK) are Set when they can be. */
function weakFlip(g, u) {
  const c = findCard(g, u), d = c && E().data(c); if (!d) return false;
  const A = parseInt(d.atk, 10) || 0, Df = parseInt(d.def, 10) || 0;
  if (isFlipMon(d) && A < FLIP_SET_ATK) return true;
  if (learnedSet(d.n) >= LEARN_HARD) return true; // players Set it almost every time (LEARNED)
  return A < FLIP_SET_ATK && Df > A && rolesOf(d.n).has('wall') && !rolesOf(d.n).has('beatstick');
}
// plain draw Spells only: they just draw (a discard or banish cost at most), so seeing the cards first is always free
const DRAW_FIRST = new Set(['Pot of Greed', 'Graceful Charity', 'Upstart Goblin', 'Allure of Darkness', 'Destiny Draw', 'Cards of Consonance', 'Trade-In', 'Pot of Avarice']);
function drawSpell(g, u) { const c = findCard(g, u), d = c && E().data(c); return !!d && d.k === 'spell' && c.zone === 'hand' && DRAW_FIRST.has(d.n); }
/* a monster I'd Normal Summon face-up that their face-up monsters outclass (one has more ATK) and that gets nothing from being face-up
 this turn: no attack it wins (Main Phase 2 has none), no summon effect, no Tuner (Synchro material), no face-up-only effect, not a
 floater that wants to be destroyed. Defense or a Set protects it instead (a tester's report, 2026-12-04). */
function outclassed(g, me, u) {
  const c = findCard(g, u), d = c && E().data(c); if (!d) return false;
  const opp = g.p[1 - me].m.filter(Boolean), up = opp.filter(x => x.pos !== 'set'), A = parseInt(d.atk, 10) || 0;
  if (!up.some(x => (E().atk(g, x) || 0) > A)) return false;
  const t = d.ps && !/^No /.test(d.ps) ? d.ps : d.tx || '';
  // a face-up summon that does something now: a summon trigger, a Tuner with a Synchro to make this turn, a floodgate or negater
  if (/(?:when|if) this card is (?:Normal |Tribute )?(?:or (?:Special |Flip )?)?Summoned|(?:when|if) this card is Normal or Special Summoned/i.test(t)) return false;
  if (/Tuner/.test(d.ab || '') && synchroReach(g, me, d)) return false;
  if (faceUpOnly(g, u)) return false;
  // main1: it can attack something it beats (a face-up monster it outguns, or a Set monster when it has 1600+ ATK)
  if (g.phase === 'main1' && opp.some(x => x.pos === 'set' ? A >= 1600 : x.pos === 'def' ? (parseInt((E().data(x) || {}).def, 10) || 0) < A : (E().atk(g, x) || 0) < A)) return false;
  return true;
}
// a Tuner on summon has a Synchro to make this turn: a Synchro in my Extra Deck whose Level is the Tuner's plus one face-up non-Tuner's I control
function synchroReach(g, me, d) {
  const lv = parseInt(d.lv, 10) || 0, mine = g.p[me].m.filter(x => x && x.pos !== 'set').map(x => E().data(x)).filter(x => x && !/Tuner/.test(x.ab || ''));
  return g.p[me].extra.some(x => { const s = E().data(x); return s && /Synchro/.test(s.ab || '') && mine.some(m => (parseInt(m.lv, 10) || 0) + lv === (parseInt(s.lv, 10) || 0)); });
}
function faceUpOnly(g, u) { const c = findCard(g, u), d = c && E().data(c); if (!d || isFlipMon(d)) return false; const R = rolesOf(d.n);
  return !R.has('wall') && (R.has('floodgate') || (R.has('negation') && (R.has('boss') || R.has('beatstick')))); }
function strongFace(g, u) { const c = findCard(g, u), d = c && E().data(c); if (!d || isFlipMon(d)) return false; const s = learnedSet(d.n); return s >= 0 && s <= LEARN_FACEUP; }
// stay alive: the Set stays open (for the lookahead to weigh) only when the monsters they have out could reach my LP next turn,
// the one spot where a face-down blocker can be what stops lethal (a line stops at my next free action, so it can't see their attacks)
function setSaves(g, me) { return g.p[1 - me].m.reduce((s, c) => s + (c ? E().atk(g, c) || 0 : 0), 0) >= g.p[me].lp; }
/* Low-ATK monsters go to Defense (2026-11-30, a player's report R-1020: the computer Special Summoned Treeborn Frog, 100 ATK, in
 Attack Position when it could choose). A position choice (askPos) for a monster under LOW_ATK goes to Defense at every level, the
 way Set and Flip monsters already work: the lookahead stops before the opponent's turn, so it never saw the attack that a
 100-ATK monster in Attack Position invites, and both positions scored the same. */
const LOW_ATK = 1000;
function lowAtkDefense(g, pr) {
  const n = pr.text.replace(/: which position\?$/, '');
  // on the field already (our engine asks after the summon) or still where it comes from (YGOPro asks before): its ATK either way
  const P = g.p[pr.p], c = [...P.m, ...P.gy, ...P.hand, ...P.ban, ...P.deck, ...P.extra].find(x => x && E().data(x) && E().data(x).n === n);
  return !!(c && (E().atk(g, c) || 0) < LOW_ATK);
}
/* Live cards are never paid as a cost (2026-11-30, a player's report from Instagram, Goat: the computer discarded Pot of Greed for
 Tribute to the Doomed). A card I could activate at my last free action this turn (LIVE: a Spell like Pot of Greed, or a hand
 effect) is kept while anything else in the hand can pay the discard. Hand values rate a card by itself, so a 1900-ATK Gemini Elf
 looked worth more than Pot of Greed, which is really two cards. */
const LIVE = new WeakMap(); let CUR_LIVE = null;
function noteLive(g, me) {
  const pr = g.prompt; if (pr && pr.type === 'idle' && pr.p === me) LIVE.set(g, { turn: g.turnNo, me, us: new Set(pr.opts.filter(o => /^a:/.test(o.key) && o.u != null).map(o => o.u)) });
  const L = LIVE.get(g); CUR_LIVE = L && L.turn === g.turnNo && L.me === me ? L : null;
}
function isLive(c) { return !!(CUR_LIVE && c && c.zone === 'hand' && CUR_LIVE.us.has(c.u)); }
/* Learned from players (2026-11-30, Zack: "log this into the cpu decision making to improve its skill, so structurally the
 cpu will learn the game"). play/tools/learn.mjs replays every saved duel, finds the choices most players make the same
 way in the same kind of spot (at least 30 spots from at least 10 players, one answer 80% of the time or more; the bar in
 play/AI_PLAN.md Part 5) and writes them into the block below. Never edit the block by hand; rerun the tool.
 summon: a monster's share of Sets when its owner could Set it or Normal Summon it face-up (Gravekeeper's Spy, Dekoichi).
 respond: a card players use almost every time it's open in one kind of response window (windowKind: attack,
 negate-summon, after-summon, activation, phase); a rarely used card isn't learned (that means "at the right moment", the
 lookahead's job). A pattern tilts the matching choice by up to LEARN_W (about a card's worth), so the lookahead still
 wins when a line is clearly better; a Set share of LEARN_HARD or more takes the face-up summon away (weakFlip), at every level.
 The learned choices ship with the next game release (Zack, 2026-11-30). */
// LEARNED:BEGIN
const LEARNED = {"updated":"2026-12-04","edison":{"duels":4933,"players":723,"summon":{"Armageddon Knight":{"set":0,"n":371,"players":111},"Aurkus, Lightsworn Druid":{"set":0.16,"n":116,"players":53},"Blackwing - Blizzard the Far North":{"set":0.01,"n":370,"players":111},"Blackwing - Bora the Spear":{"set":0.02,"n":182,"players":77},"Blackwing - Gale the Whirlwind":{"set":0.04,"n":141,"players":59},"Blackwing - Kalut the Moon Shadow":{"set":0.04,"n":145,"players":63},"Blackwing - Shura the Blue Flame":{"set":0,"n":399,"players":124},"Blackwing - Sirocco the Dawn":{"set":0.02,"n":451,"players":141},"Breaker the Magical Warrior":{"set":0,"n":102,"players":39},"Caius the Shadow Monarch":{"set":0,"n":684,"players":195},"Card Trooper":{"set":0.07,"n":357,"players":139},"Celestia, Lightsworn Angel":{"set":0,"n":136,"players":66},"Crystal Beast Amber Mammoth":{"set":0.06,"n":35,"players":13},"Crystal Beast Sapphire Pegasus":{"set":0,"n":50,"players":11},"Crystal Beast Topaz Tiger":{"set":0.05,"n":37,"players":13},"Cyber Dragon":{"set":0.07,"n":46,"players":28},"Cyber Valley":{"set":0.03,"n":108,"players":26},"D.D. Warrior Lady":{"set":0.19,"n":126,"players":59},"Dark Grepher":{"set":0.01,"n":269,"players":93},"Dark Valkyria":{"set":0.03,"n":39,"players":10},"Debris Dragon":{"set":0.14,"n":417,"players":91},"Deep Sea Diva":{"set":0.02,"n":88,"players":54},"Dimensional Alchemist":{"set":0.03,"n":32,"players":14},"Ehren, Lightsworn Monk":{"set":0,"n":118,"players":67},"Elemental HERO Neos Alius":{"set":0.02,"n":225,"players":75},"Elemental HERO Ocean":{"set":0.07,"n":122,"players":63},"Elemental HERO Prisma":{"set":0.02,"n":152,"players":55},"Elemental HERO Stratos":{"set":0.01,"n":356,"players":135},"Flamvell Firedog":{"set":0.01,"n":108,"players":19},"Flamvell Magician":{"set":0.19,"n":81,"players":13},"Garoth, Lightsworn Warrior":{"set":0.04,"n":109,"players":60},"Gladiator Beast Darius":{"set":0.07,"n":54,"players":24},"Gladiator Beast Equeste":{"set":0.03,"n":39,"players":23},"Gladiator Beast Laquari":{"set":0.02,"n":57,"players":32},"Gladiator Beast Murmillo":{"set":0.19,"n":32,"players":20},"Gladiator Beast Retiari":{"set":0.13,"n":32,"players":17},"Gladiator Beast Samnite":{"set":0.13,"n":45,"players":29},"Gorz the Emissary of Darkness":{"set":0,"n":30,"players":25},"Gravekeeper's Assailant":{"set":0.06,"n":64,"players":20},"Gravekeeper's Commandant":{"set":0.05,"n":42,"players":12},"Gravekeeper's Descendant":{"set":0.04,"n":96,"players":28},"Gravekeeper's Spy":{"set":0.93,"n":160,"players":42},"Green Gadget":{"set":0.02,"n":87,"players":24},"Hand of the Six Samurai":{"set":0,"n":43,"players":22},"Jain, Lightsworn Paladin":{"set":0.01,"n":215,"players":84},"Jinzo":{"set":0,"n":38,"players":21},"Junk Synchron":{"set":0.01,"n":276,"players":77},"King Tiger Wanghu":{"set":0.03,"n":40,"players":12},"Koa'ki Meiru Drago":{"set":0.1,"n":126,"players":54},"Krebons":{"set":0.04,"n":179,"players":47},"Kycoo the Ghost Destroyer":{"set":0.03,"n":63,"players":20},"Light and Darkness Dragon":{"set":0,"n":50,"players":14},"Lonefire Blossom":{"set":0.04,"n":128,"players":49},"Lumina, Lightsworn Summoner":{"set":0.02,"n":168,"players":75},"Lyla, Lightsworn Sorceress":{"set":0,"n":333,"players":96},"Machina Gearframe":{"set":0.01,"n":291,"players":80},"Marshmallon":{"set":1,"n":44,"players":16},"Mezuki":{"set":0.11,"n":55,"players":27},"Mobius the Frost Monarch":{"set":0,"n":89,"players":24},"Morphing Jar":{"set":0.99,"n":144,"players":39},"Necro Gardna":{"set":0.76,"n":131,"players":69},"Neo-Spacian Grand Mole":{"set":0.01,"n":83,"players":27},"Raiza the Storm Monarch":{"set":0,"n":211,"players":73},"Red Gadget":{"set":0.02,"n":88,"players":24},"Rescue Cat":{"set":0.02,"n":120,"players":36},"Ryko, Lightsworn Hunter":{"set":0.99,"n":875,"players":197},"Spined Gillman":{"set":0.17,"n":36,"players":20},"Summoner Monk":{"set":0.11,"n":88,"players":19},"Super-Nimble Mega Hamster":{"set":0.92,"n":299,"players":122},"Swap Frog":{"set":0.08,"n":263,"players":66},"The Six Samurai - Irou":{"set":0,"n":39,"players":19},"The Six Samurai - Zanji":{"set":0,"n":47,"players":18},"Thunder King Rai-Oh":{"set":0.04,"n":83,"players":35},"Treeborn Frog":{"set":0.86,"n":125,"players":56},"Unifrog":{"set":0.19,"n":43,"players":29},"X-Saber Airbellum":{"set":0.04,"n":247,"players":37},"XX-Saber Fulhelmknight":{"set":0,"n":131,"players":17},"Yellow Gadget":{"set":0.03,"n":72,"players":22},"Zombie Master":{"set":0.01,"n":146,"players":35}},"respond":{"Black Whirlwind@activation":{"use":0.88,"n":48,"players":25},"Bottomless Trap Hole@after-summon":{"use":0.78,"n":385,"players":160},"Bottomless Trap Hole@phase":{"use":0.76,"n":284,"players":106},"Card Trooper@after-summon":{"use":0.89,"n":350,"players":127},"Gorz the Emissary of Darkness@phase":{"use":0.82,"n":277,"players":117},"Jinzo - Returner@activation":{"use":0.87,"n":30,"players":13},"Jinzo - Returner@phase":{"use":0.98,"n":41,"players":17},"Lonefire Blossom@after-summon":{"use":0.91,"n":156,"players":44},"Prime Material Dragon@activation":{"use":0.87,"n":46,"players":13},"Red-Eyes Darkness Metal Dragon@after-summon":{"use":0.76,"n":331,"players":57},"Rescue Cat@after-summon":{"use":0.96,"n":114,"players":34},"Starlight Road@activation":{"use":0.94,"n":94,"players":56},"Test Tiger@after-summon":{"use":0.88,"n":60,"players":25},"Tragoedia@phase":{"use":0.75,"n":201,"players":61},"Treeborn Frog@phase":{"use":0.79,"n":332,"players":48}}},"goat":{"duels":5143,"players":1161,"summon":{"Abyss Soldier":{"set":0.02,"n":63,"players":31},"Airknight Parshath":{"set":0.03,"n":157,"players":100},"Aqua Madoor":{"set":0.91,"n":43,"players":25},"Archfiend Soldier":{"set":0.02,"n":60,"players":11},"Armed Samurai - Ben Kei":{"set":0.13,"n":38,"players":15},"Asura Priest":{"set":0.07,"n":866,"players":244},"Axe Raider":{"set":0.03,"n":33,"players":19},"Battle Ox":{"set":0.09,"n":33,"players":25},"Bazoo the Soul-Eater":{"set":0.02,"n":56,"players":29},"Berserk Gorilla":{"set":0.02,"n":180,"players":77},"Big Shield Gardna":{"set":1,"n":201,"players":100},"Blackland Fire Dragon":{"set":0.07,"n":30,"players":22},"Blade Knight":{"set":0.03,"n":569,"players":176},"Blowback Dragon":{"set":0.05,"n":42,"players":35},"Blue-Eyes White Dragon":{"set":0.02,"n":45,"players":30},"Breaker the Magical Warrior":{"set":0.01,"n":960,"players":445},"Cannon Soldier":{"set":0.09,"n":32,"players":24},"Cyber Jar":{"set":0.99,"n":341,"players":157},"Cyber-Stein":{"set":0.11,"n":111,"players":62},"D.D. Assailant":{"set":0.09,"n":155,"players":72},"D.D. Survivor":{"set":0.06,"n":31,"players":19},"D.D. Warrior Lady":{"set":0.19,"n":631,"players":321},"Dark Magician of Chaos":{"set":0,"n":40,"players":36},"Dark Magician":{"set":0.02,"n":43,"players":29},"Dark Mimic LV1":{"set":0.88,"n":248,"players":153},"Dekoichi the Battlechanted Locomotive":{"set":0.83,"n":838,"players":305},"Des Koala":{"set":0.97,"n":434,"players":146},"Don Zaloog":{"set":0.15,"n":330,"players":119},"Dragon Zombie":{"set":0.16,"n":38,"players":25},"Exiled Force":{"set":0.05,"n":360,"players":180},"Gear Golem the Moving Fortress":{"set":0.92,"n":38,"players":19},"Gearfried the Iron Knight":{"set":0.06,"n":136,"players":60},"Gemini Elf":{"set":0.01,"n":71,"players":12},"Goblin Attack Force":{"set":0.01,"n":135,"players":69},"Golem Sentry":{"set":0.87,"n":47,"players":22},"Gravekeeper's Spear Soldier":{"set":0.02,"n":50,"players":23},"Gravekeeper's Spy":{"set":0.92,"n":612,"players":213},"Gyaku-Gire Panda":{"set":0.14,"n":111,"players":40},"Horus the Black Flame Dragon LV6":{"set":0,"n":43,"players":22},"Injection Fairy Lily":{"set":0.15,"n":155,"players":87},"Iron Blacksmith Kotetsu":{"set":0.88,"n":33,"players":21},"Jinzo":{"set":0,"n":215,"players":124},"Jirai Gumo":{"set":0,"n":30,"players":17},"King Tiger Wanghu":{"set":0.03,"n":80,"players":42},"Koumori Dragon":{"set":0.14,"n":44,"players":30},"Kycoo the Ghost Destroyer":{"set":0.03,"n":712,"players":265},"La Jinn the Mystical Genie of the Lamp":{"set":0.06,"n":31,"players":16},"Luster Dragon":{"set":0.03,"n":102,"players":20},"Magical Merchant":{"set":0.91,"n":225,"players":124},"Magician of Faith":{"set":0.96,"n":1056,"players":396},"Maha Vailo":{"set":0.09,"n":46,"players":26},"Man-Eater Bug":{"set":0.98,"n":106,"players":32},"Manju of the Ten Thousand Hands":{"set":0.06,"n":99,"players":41},"Mask of Darkness":{"set":0.95,"n":60,"players":32},"Mataza the Zapper":{"set":0.04,"n":75,"players":42},"Mobius the Frost Monarch":{"set":0,"n":76,"players":39},"Morphing Jar":{"set":0.99,"n":286,"players":160},"Mystic Swordsman LV2":{"set":0.12,"n":190,"players":93},"Mystical Elf":{"set":0.95,"n":43,"players":11},"Night Assailant":{"set":0.97,"n":381,"players":155},"Nimble Momonga":{"set":0.91,"n":44,"players":20},"Ninja Grandmaster Sasuke":{"set":0.03,"n":205,"players":105},"Penguin Soldier":{"set":0.98,"n":47,"players":21},"Peten the Dark Clown":{"set":0.84,"n":49,"players":10},"Reflect Bounder":{"set":0.03,"n":75,"players":41},"Regenerating Mummy":{"set":0,"n":45,"players":11},"Rescue Cat":{"set":0.03,"n":36,"players":14},"Roulette Barrel":{"set":0.88,"n":48,"players":30},"Ryu Kokki":{"set":0,"n":45,"players":28},"Sacred Crane":{"set":0.13,"n":101,"players":51},"Skilled Dark Magician":{"set":0.02,"n":217,"players":102},"Skilled White Magician":{"set":0.14,"n":227,"players":117},"Slate Warrior":{"set":0.15,"n":55,"players":20},"Spirit Reaper":{"set":0.8,"n":295,"players":140},"Stealth Bird":{"set":0.91,"n":233,"players":79},"Stone Statue of the Aztecs":{"set":0.98,"n":42,"players":20},"Summoned Skull":{"set":0,"n":69,"players":35},"Thunder Dragon":{"set":0.04,"n":235,"players":131},"Toon Cannon Soldier":{"set":0.13,"n":39,"players":16},"Tribe-Infecting Virus":{"set":0.02,"n":410,"players":197},"Vampire Lord":{"set":0.03,"n":59,"players":37},"Wall of Illusion":{"set":0.94,"n":64,"players":13},"Zaborg the Thunder Monarch":{"set":0,"n":100,"players":59},"Zolga":{"set":0.12,"n":52,"players":26},"Zombyra the Dark":{"set":0,"n":76,"players":52}},"respond":{"Cyber-Stein@after-summon":{"use":0.87,"n":103,"players":63},"Injection Fairy Lily@phase":{"use":0.88,"n":262,"players":95},"Relinquished@after-summon":{"use":0.85,"n":46,"players":24},"Rescue Cat@after-summon":{"use":0.85,"n":34,"players":11},"Thousand-Eyes Restrict@after-summon":{"use":0.84,"n":401,"players":203}}}};
// LEARNED:END
const LEARN_W = 400, LEARN_HARD = 0.9, LEARN_FACEUP = 0.1;
function windowKind(t) { t = t || ''; return /attacking/.test(t) ? 'attack' : /Negate it\?/.test(t) ? 'negate-summon' : /summon/i.test(t) ? 'after-summon' : /was activated/.test(t) ? 'activation' : 'phase'; }
/* each format's brain learns only from its own players' duels (brain split step 2, 2026-12-01): LEARNED.edison, LEARNED.goat. An older
 mixed block (summon/respond at the top) still reads, for every format */
const NO_LEARNED = { summon: {}, respond: {} };
const learnedOf = () => { const f = E().format ? E().format() : 'edison'; return LEARNED[f] || (LEARNED.summon ? LEARNED : NO_LEARNED); };
AI.windowKind = windowKind; AI.learned = () => learnedOf();
function learnedSet(n) { const x = learnedOf().summon[n]; return x ? x.set : -1; }
/* Timing principles (2026-12-01, from the player sweep's biggest gaps between players and the computer; Zack: "fix all of these at
 the root"). The lookahead stops at my next free action, so it can't see what waiting buys; these say it directly. Each is small
 next to a real gain, so it decides close calls and order, never a clearly better play.
 - Options first: with the Normal Summon still open, draws, searches, revivals and steals go before it (players use Graceful Charity,
   Premature Burial and Snatch Steal before summoning; the computer summoned first 64 to 74% of the time). What you draw or take
   can change which monster you summon, or give you a Tribute.
 - Revive late: on their turn, a revival Trap (Call of the Haunted) waits for their End Phase or an attack, so the monster dodges
   their Main Phase removal and can still block (players flip it at a phase start 7% of the time, the computer 58%).
 - Disrupt early: a hand-disruption Trap (Trap Dustshoot) goes off at the first chance on their turn, while their hand is biggest
   (players 66%, the computer 8%; the hidden hand made it look like a blank). */
const OPTION_ROLES = ['draw', 'searcher', 'revival', 'steal', 'recruiter'];
/* A Set revival Trap of mine is worth what it can bring back, whenever I choose (Call of the Haunted with Jinzo in the Graveyard is
 a Jinzo on call), not just a card: otherwise holding it looked like losing that monster, and it fired at the first chance. */
function setWorth(g, c, P) {
  const v = cardValue(g, c), d = E().data(c) || {}; if (d.k !== 'trap' || !rolesOf(d.n).has('revival')) return v;
  let best = 0; for (const m of P.gy) { const md = E().data(m) || {}; if (md.k !== 'spell' && md.k !== 'trap') best = Math.max(best, cardValue(g, m)); }
  return Math.max(v, best * 0.8);
}
/* A summon effect with nothing to do (2026-12-01, a player's report: the computer Normal Summoned Debris Dragon with no monster in its
 Graveyard to bring back, and ended its turn): a monster that is mostly its "When this card is Normal Summoned" effect is worth that
 effect in the hand, so summoning it when the effect can't be used costs most of its worth. Seen by playing the summon on a copy. */
const SUMMON_FX = /(^|[①-⑳]\s*)When this card is Normal Summoned/i, SUMMON_FX_COST = 700;
function wastedSummon(g, me, u) {
  const c = findCard(g, u); if (!c) return false; const d = E().data(c) || {}; if (!SUMMON_FX.test(cardText(d))) return false;
  let h; try { h = play(g, me, [['ns:' + u]]); } catch (e) { return false; }
  const nm = E().name(c), used = h.prompt && h.prompt.opts && h.prompt.opts.some(o => o.u === u && o.kind === 'act') || h.prompt && h.prompt.type === 'yesno' && h.prompt.text.includes(nm) || h.log.slice(g.log.length).some(l => l.includes(`activated ${nm}'s effect`));
  drop(h); return !used;
}
/* Super Rejuvenation draws in the End Phase one card per Dragon discarded or Tributed this turn (2026-12-01, a player's report: the
 computer activated it with no Dragon discarded). The engine counts them (E.dragonsOut); with none, it isn't activated, and with some,
 each coming draw is worth a card, since the lookahead stops before the End Phase. */
const dragonDraws = (g, me) => E().dragonsOut ? E().dragonsOut(g, me) : null;
function principleBias(g, me, k) {
  const pr = g.prompt, [a, b] = k[0].split(':');
  // with a Set open it costs more: a face-up 1000 ATK monster with nothing to do is only a target, a Set one is a wall
  if (a === 'ns' && pr.type === 'idle' && wastedSummon(g, me, +b)) return -SUMMON_FX_COST * (pr.opts.some(o => o.kind === 'set' && o.u === +b) ? 2 : 1);
  if (a !== 'a') return 0;
  { const c = findCard(g, +b); if (c && E().name(c) === 'Super Rejuvenation') { const n = dragonDraws(g, me); if (n) return 700 * n; } }
  const c = findCard(g, +b); if (!c) return 0; const d = E().data(c) || {}, R = rolesOf(d.n);
  if (pr.type === 'idle' && g.tp === me && d.k === 'spell' && pr.opts.some(o => o.kind === 'ns' || o.kind === 'set') && OPTION_ROLES.some(r => R.has(r))) return R.has('draw') ? 600 : 200; // a draw shows new cards before the summon is chosen
  // a draw Spell on my own turn is played, summon or not (2026-12-01: with only Trade-In and a Blue-Eyes it can't summon, Intermediate ended
  // its turn): the drawn cards are imagined in the lookahead and score low and unsteady, so the draw gets its card's worth here
  if (pr.type === 'idle' && g.tp === me && (g.phase === 'main1' || g.phase === 'main2') && d.k === 'spell' && R.has('draw')) return 600;
  if (pr.type === 'respond' && g.tp !== me && d.k === 'trap') {
    const w = windowKind(pr.text);
    if (R.has('hand_disruption')) return 400;
  }
  return 0;
}
function learnedBias(g, me, k) {
  const pr = g.prompt, [a, b] = k[0].split(':');
  const tilt = s => LEARN_W * (2 * s - 1); // +W at 100%, 0 at 50%, -W at 0%
  if (pr.type === 'idle' && (a === 'set' || a === 'ns')) {
    const c = findCard(g, +b), s = c ? learnedSet(E().data(c).n) : -1; if (s < 0) return 0;
    if (!pr.opts.some(o => o.u === +b && o.kind === (a === 'set' ? 'ns' : 'set'))) return 0; // only when both were open
    // only the less popular of the two loses ground (2026-12-01): a bonus on the popular one also lifted it over every other play
    // (a face-up Breaker went ahead of Graceful Charity, against the draw-first principle)
    return Math.min(0, a === 'set' ? tilt(s) : -tilt(s));
  }
  if (pr.type === 'respond' && a === 'a') {
    const c = findCard(g, +b), x = c && learnedOf().respond[E().data(c).n + '@' + windowKind(pr.text)];
    return x ? tilt(x.use) : 0;
  }
  return 0;
}
/* Four levels (Zack, 2026-11-24, for Learn Retro Play): Beginner, Intermediate, Advanced, Tournament.
 slip: how often it makes a plain mistake (a random play, or missing a response it had); noise: how much its judgment of a
 play wobbles (variety, and misreads at the low end); depth: how many of its own moves it looks ahead in its Main Phase
 (multi-step plays; the biggest single step in strength); width: how many follow-ups it tries per step; careful: respects
 Set cards when attacking; samples: how many guesses at its own Deck order it checks a drawing line against; beam: re-checks
 its best few plays one move deeper (width2 follow-ups each); know: how much of the card-value table it knows (lower levels
 lean on plain ATK and DEF, so they trade a Mirror Force like any card); trapRisk: how much it discounts a board it commits
 into their Set Spells and Traps (Goat); trapSamples/trapTop: checks its best few plays against guesses at their Set cards
 (TRAP_GUESS; trapSamples only switches the check on since 2026-11-27, when every guess is checked once); budget: a soft
 time limit in ms (the extra checks are skipped when there is no room, so a decision stays well under 4 s); work (2026-12-01):
 the fixed amount of thinking that replaced it, in lines played (about what the time limit allowed on a laptop under load),
 so a position always gets the same answer; the time limit is now only a safety net for slow phones: no extra checks once a decision has used its budget, and no deeper
 looks past twice it (2026-12-01, duel-simulator timed Goat's slowest turns at up to 8.5 s on a laptop with only the work cap). Added
 2026-11-27 for Advanced and Tournament after an audit of Tournament play (build/ai_audit.js): quiesce scores every line at
 the end of the turn (finishTurn), expose counts the damage an open field lets through next turn (exposure), sanity
 swings when the direct attacks on board are lethal. The old names still work: easy = Beginner, normal = Intermediate, hard = Advanced, experienced = Tournament.
 Goat, tier A decks, each level against the one below (2026-11-24, build/test_levels.js): Intermediate won 77% of 60 games,
 Advanced 65% of 60, Tournament 60% of 80 (and 62 to 64% in earlier runs of 60).
 Retuned 2026-11-28 for the role-aware computer (Zack): Beginner slips more and Advanced a little more, so the steps are
 clear again. 80 games each (build/test_levels.js): Edison Intermediate 88% over Beginner, Advanced 81% over
 Intermediate, Tournament 61% over Advanced; Goat 80%, 85%, 66%. A longer Tournament budget wasn't kept (too slow on phones). */
const LEVELS = {
  beginner:     { slip: 0.6, missResponse: 0.75, noise: 1000, depth: 0, width: 14, careful: 0, samples: 1, beam: 0, know: 0.3, trapRisk: 0 },
  intermediate: { slip: 0.16, missResponse: 0.35, noise: 350, depth: 0, width: 14, careful: 0.4, samples: 1, beam: 0, know: 0.65, trapRisk: 0.4 },
  advanced:     { slip: 0.09, missResponse: 0.16, noise: 220, depth: 0, width: 6, width2: 6, careful: 1, samples: 1, beam: 3, know: 1, trapRisk: 1, budget: 600, work: 55, quiesce: 1, expose: 1, sanity: 1 },
  tournament:   { slip: 0, missResponse: 0, noise: 12, depth: 1, width: 14, width2: 10, careful: 1, samples: 3, beam: 6, know: 1, trapRisk: 1, trapSamples: 2, trapTop: 4, budget: 1200, work: 120, quiesce: 1, expose: 1, sanity: 1 },
};
// four levels since 2026-11-24 (Zack cut Experienced); old names still work
const ALIAS = { easy: 'beginner', normal: 'intermediate', hard: 'advanced', experienced: 'tournament' };
AI.LEVELS = Object.keys(LEVELS);
AI.workStats = () => WSTAT;
AI._levels = LEVELS; // the level settings, for the strength tests in build/
/* Per-format changes to a level. Edison's Advanced keeps its first settings (a full move of lookahead), which already sat
 well between Intermediate and Tournament there; Goat's Advanced looks deeper only on its best few plays. */
/* Edison's Tournament re-checks its best 3 plays one move deeper, not 6 (2026-11-27): scoring every line at the end of
 the turn made each line dearer, and 3 kept the thinking time within about 1.5x of before while it still won more. */
/* New levels on trial (brain split step 6, 2026-12-01): 'new-<level>' plays the format brain's newLevels[<level>] (keys it leaves out
 come from the old level of that name). Tests and the ladder tool use these names; players only ever see the four in AI.LEVELS. */
const levelOf = name => {
  if (name && typeof name === 'object') return { ...LEVELS[name.base || 'tournament'], ...name }; // a test's own settings on top of a level (guards for one setting)
  if (typeof name === 'string' && name.startsWith('new-')) { const base = name.slice(4), n = (brainOf(E().format ? E().format() : 'edison').newLevels || {})[base];
    if (n && LEVELS[base]) return { ...LEVELS[base], ...n }; name = base; } // no new version yet: the old level
  const key = LEVELS[ALIAS[name] || name] ? ALIAS[name] || name : 'intermediate';
  const f = brainOf(E().format ? E().format() : 'edison').levels, o = f && f[key];
  return o ? { ...LEVELS[key], ...o } : LEVELS[key];
};
/* Attack order: with their Set cards in play, attack with the weakest monster that still wins first. */
function attackBias(g, me, keys, careful, trapModel) {
  const k = keys[0]; if (!k.startsWith('atk:')) return 0;
  const [, au, tu] = k.split(':'); const a = findCard(g, +au); if (!a) return 0;
  const sets = g.p[1 - me].st.filter(c => c && c.pos === 'set').length;
  let b = 0;
  if (sets && !trapModel && !trapLock(g, me)) b -= E().atk(g, a) * 0.04 * sets * careful; // not when the guesses at their Set cards already price it in (2026-11-27)
  if (tu !== 'd') { const t = findCard(g, +tu); if (t && t.pos === 'set' && !known(t)) b -= 60 + 90 * careful; }
  return b;
}
/* Reading their Set cards (2026-12-02, Zack: "it should know that, okay, hey, they've already played Mirror Force, so they can't have it";
 "recognition on traps that are dedicated to specific decks"). For a level with readSets, the format's Set-Trap guesses are
 1. counted: each Trap's weight is scaled by the copies they still can have (the banlist's limit, Forbidden 0, Limited 1,
    Semi-Limited 2, else 3, minus the copies of theirs already seen in their Graveyard, banished or face-up), and
 2. read: once a card of theirs that marks a deck is seen (a deckTraps entry's sig), that deck's own Traps join the guesses.
 The chance that a Set card is one of the guesses (q) shrinks with what is left. Levels without readSets keep the brain's fixed list. */
const LIMIT = { F: 0, L: 1, S: 2 };
function theirSeen(g, me) {
  const n = new Map(), add = c => { if (!c || c.owner !== 1 - me) return; const d = E().data(c); if (d && d.n) n.set(d.n, (n.get(d.n) || 0) + 1); };
  for (const P of g.p) { for (const c of P.gy) add(c); for (const c of P.ban) add(c); for (const c of [...P.m, ...P.st, P.fz]) if (c && c.pos !== 'set') add(c); }
  return n;
}
const LIMITS = {};
function cardLimit(name) {
  const k = (E().format ? E().format() : 'edison') + ':' + name; if (k in LIMITS) return LIMITS[k];
  let b = 3; const id = trapId(name); if (id != null) { const d = E().data({ id }); if (d && d.b in LIMIT) b = LIMIT[d.b]; }
  return (LIMITS[k] = b);
}
function readGuess(g, me, TG) {
  const B = brainOf(E().format ? E().format() : 'edison'), seen = theirSeen(g, me), out = new Map();
  for (const [n, w] of (TG && TG.cards) || []) out.set(n, (out.get(n) || 0) + w);
  for (const d of B.deckTraps || []) if ((d.sig || []).some(n => seen.has(n))) for (const [n, w] of d.cards) out.set(n, (out.get(n) || 0) + w);
  let before = 0, after = 0; const cards = [];
  const gone = []; for (const [n, w] of out) { const max = cardLimit(n); before += w; if (!max) continue; const left = Math.max(0, max - (seen.get(n) || 0)); if (!left) gone.push(n); const w2 = w * left / max; after += w2; if (w2 > 0) cards.push([n, w2]); }
  const q = TG ? TG.q : 0.3;
  const share = before ? Math.min(1, after / before) : 1;
  // only the 5 likeliest Traps are played out (each guess is a line per checked play); the rest stay in q's share (2026-12-02: Goat's
  // 8-Trap list left no allowance for any check at all, so Jinzo first and Black Luster Soldier first tied, rubric G-SEQ-1)
  cards.sort((a, b) => b[1] - a[1]); cards.length = Math.min(cards.length, 5);
  return cards.length ? { q: q * share, cards, share, gone } : { q: 0, cards: [], share: 0, gone };
}
/* Score every candidate the way level L sees it (no slips, no noise). Guesses at hidden cards: the first guess always;
 more guesses (samples) only for a line that drew or searched, the only lines where my Deck order changes the result. */
function scoreAll(g, me, L, cands) {
  EVAL_ME = me; KNOW = L.know != null ? L.know : 1; TRAPRISK = L.trapRisk != null ? L.trapRisk : 1; SETRISK = L.setRisk || 0; DMGSTEP = !!L.dmgStep; QUIESCE = !!L.quiesce; EXPOSE = L.expose || 0;
  const pr = g.prompt; const depth = pr.type === 'idle' ? L.depth : 0; const w2 = L.width2 || L.width;
  const score = (k, d) => {
    const seed0 = HIDE_SEED; DREW = false;
    let v = sim(g, me, k, d, [], L.width, w2), n = 1;
    if (DREW) for (let i = 1; i < L.samples; i++) { HIDE_SEED = (seed0 + i * 7919) >>> 0; v += sim(g, me, k, d, [], L.width, w2); n++; }
    HIDE_SEED = seed0; return v / n;
  };
  const TG0 = brainOf(E().format ? E().format() : 'edison').trapGuess, BR = brainOf(E().format ? E().format() : 'edison'), RG = L.readSets && (BR.setGuess || TG0 || BR.deckTraps) ? readGuess(g, me, BR.setGuess || TG0) : null, TGm = RG ? (RG.cards.length ? RG : null) : TG0, TM = !!(L.trapSamples && TGm && g.p[1 - me].st.some(c => c && c.pos === 'set'));
  // the board's Set-card worry (setRisk, Goat's terms) eases as their likely Traps run out: never below 40%, since other Traps exist (readSets)
  SETSHARE = RG ? 0.4 + 0.6 * RG.share : 1;
  /* Fixed thinking (2026-12-01): with `work` set, a decision plays at most `work` lines in its first pass and extra checks, and
   stops looking deeper at twice that, so the same position always gets the same answer on any device and in every test run
   (a time limit made rubric scores swing from run to run). The time budget stays only as a safety net for slow phones. */
  const t0 = Date.now(), w0 = WORK, work = L.work || 0, budget = L.budget || Infinity;
  DEADLINE = t0 + budget * 2; WORK_END = work ? w0 + work * 3 : Infinity;
  const used = () => work ? WORK - w0 : Date.now() - t0, cap = work || budget;
  const room = cost => { const ok = used() + cost <= cap && (!work || Date.now() - t0 < budget); if (!ok) WSTAT.roomNo++; return ok; }; // room left for an extra check of the best few
  const scored = cands.map(k => {
    let v = score(k, depth) + attackBias(g, me, k, L.careful, TM);
    if (k[0] === 'pass') v += 5; // break ties toward keeping cards
    if (pointlessAttackPos(g, me, k)) v -= 10; // a switch to Attack Position that does nothing (R-1044): just under the same line otherwise
    if (k[0] === 'end' || k[0] === 'endbp') v += 2;
    return { k, v };
  });
  // the best few, checked one move deeper (Advanced and Tournament)
  const per = used() / Math.max(1, cands.length);
  /* the extra checks get their own allowance (2026-12-02, from goat-engine's Tournament study): with the look-ahead on, a rich position
   used the whole budget in the first pass, so the Set-card check never ran and Tournament couldn't tell "Jinzo first, then Black Luster
   Soldier" from the other order (both scored 8040). Now, with `work`, the deeper re-check may use up to half of `work` again and the
   Set-card check what's left of a full `work`, each on as many of the best plays as fit (the Set-card check on at least the best one). */
  const wX = WORK, extra = share => Math.max(0, work * share - (WORK - wX)), timeOk = () => !work || Date.now() - t0 < budget * 2;
  const nBeam = !L.beam ? 0 : work ? (timeOk() ? Math.min(L.beam, Math.floor(extra(0.5) / Math.max(1, per * 4))) : 0) : room(per * L.beam * 4) ? L.beam : 0;
  if (nBeam && pr.type === 'idle' && scored.length > 1) {
    scored.sort((a, b) => b.v - a.v);
    for (const s of scored.slice(0, nBeam)) if (s.k[0] !== 'end') { s.deep = true; s.v = Math.max(s.v, score(s.k, depth + 1) + attackBias(g, me, s.k, L.careful, TM) + (s.k[0] === 'endbp' ? 2 : 0)); }
  }
  // the best few, checked again against a guess at their Set cards (TRAP_GUESS)
  const TG = TGm; // the guesses at their Set cards (read and counted for a level with readSets)
  const sets = []; g.p[1 - me].st.forEach((c, i) => { if (c && c.pos === 'set') sets.push({ zone: i, u: c.u }); });
  /* 2026-11-27: every guess in TRAP_GUESS is checked once, weighted by its share (it used to draw 2 guesses at random, so
   the same attack was taken in one decision and skipped in the next: a Chaos Sorcerer stopped attacking directly into
   two Set cards whenever both draws came up Mirror Force or Sakuretsu). In the guess where their Trap is real but a
   line doesn't spring it, the Trap is still waiting for a later attack, so that line keeps part of its cost (trapLive). */
  const nTrap = !(L.trapSamples && TG) ? 0 : work ? (timeOk() ? Math.min(L.trapTop || 3, Math.floor(extra(1) / Math.max(1, per * TG.cards.length))) : 0) : room(per * (L.trapTop || 3) * TG.cards.length) ? L.trapTop || 3 : 0;
  let TRAPS_CHECKED = 0;
  // a level that reads their Set cards always checks at least its best play (the allowance alone could leave none: G-SEQ-1)
  const nTrapR = L.readSets && TG && TG.cards && TG.cards.length && timeOk() ? Math.max(1, nTrap) : nTrap;
  if (nTrapR && sets.length && pr.type === 'idle' && scored.length > 1) {
    const w0 = Math.pow(1 - TG.q, sets.length);
    let a = (HIDE_SEED ^ 0x5bd1e995) >>> 0; const r = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
    const plans = [];
    for (const [n, wt] of TG.cards) { const st = sets[Math.floor(r() * sets.length)]; const id = trapId(n); if (id != null) plans.push({ ...st, n, id, wt }); }
    const wsum = plans.reduce((x, p) => x + p.wt, 0);
    if (plans.length) {
      scored.sort((a, b) => b.v - a.v);
      const check = s => {
        /* a play the deeper re-check looked at is checked against their Set cards just as deep (readSets, 2026-12-02): Jinzo, then Dark
         Armed Dragon, then its effect on their Set card is three moves, and checked one move deep the guessed Torrential Tribute made
         Jinzo first look no better than Dark Armed Dragon first (rubric E-SEQ-2, edison-engine) */
        const d2 = L.readSets && s.deep ? depth + 1 : depth;
        let t = 0; for (const pl of plans) { TRAPPLAN = { ...pl, sprung: false }; try { t += pl.wt * score(s.k, d2); } finally { TRAPPLAN = null; } }
        s.v = w0 * s.v + (1 - w0) * (t / wsum + attackBias(g, me, s.k, L.careful, TM) + (s.k[0] === 'pass' ? 5 : 0) + (s.k[0] === 'end' || s.k[0] === 'endbp' ? 2 : 0));
        s.trapped = true; TRAPS_CHECKED++;
      };
      for (const s of scored.slice(0, nTrapR)) check(s);
      /* the play it ends up picking has always been checked against their Set cards too (readSets, 2026-12-02): with a long guess list the
       allowance covered only the best play, so a checked Caius summon (marked down for Solemn and Bottomless) lost to an unchecked
       attack into a Set Mirror Force (rubric E-RES-3, edison-engine). Up to 3 more plays get checked while an unchecked one leads. */
      if (L.readSets) for (let extraN = 0; extraN < 3; extraN++) { const top = scored.reduce((a, b) => (b.v > a.v ? b : a)); if (top.trapped) break; check(top); }
    }
  }
  SINFO = { b: nBeam && pr.type === 'idle' && scored.length > 1 ? Math.min(nBeam, scored.length) : 0, t: TRAPS_CHECKED, tg: TRAPS_CHECKED ? (TG.cards || []).map(c => c[0]) : [], gone: RG ? RG.gone : [], n: WORK - w0, ms: Date.now() - t0, cut: Date.now() >= DEADLINE || WORK >= WORK_END, d: depth };
  if (L.budget) { const ms = Date.now() - t0; WSTAT.n++; WSTAT.work += WORK - w0; WSTAT.ms += ms; if (Date.now() >= DEADLINE || WORK >= WORK_END) WSTAT.cut++; if (WSTAT.log) WSTAT.log.push([L.budget, WORK - w0, ms]); }
  DEADLINE = Infinity; WORK_END = Infinity;
  for (const s of scored) s.v += learnedBias(g, me, s.k) + principleBias(g, me, s.k); // what players do in this kind of spot (LEARNED), and timing principles
  // revive late (principleBias): on their turn before the End Phase and outside an attack, the same revive is still on offer later, so
  // reviving now never scores above waiting (the lookahead can't see that later window, so passing looked like giving the monster up)
  if (pr.type === 'respond' && g.tp !== me && g.phase !== 'end' && windowKind(pr.text) !== 'attack') {
    const ps = scored.find(s => s.k[0] === 'pass');
    if (ps) for (const s of scored) { const [a, b] = s.k[0].split(':'); if (a !== 'a') continue; const c = findCard(g, +b), d = c && E().data(c);
      if (d && d.k === 'trap' && rolesOf(d.n).has('revival') && c.zone === 'st') s.v = Math.min(s.v, ps.v - 300); }
  }
  return scored;
}
/* Must-do plays (2026-11-30, Zack: "make sure the cpu is using anything that can stop a lethal attack... that is also a
 decision that every player at every difficulty level makes - these are the type of decision making frameworks we need to be
 thinking about"). Some choices aren't judgment, every player makes them every time, so they come before slips, missed
 responses, noise and the lookahead, at every level, Beginner included:
  1. Stay alive: in a response window (or a yes/no to activate something) where passing loses the duel, play a response that
     doesn't lose (the best-scored one when there are several). Passing is played forward with my later windows passed.
     Checked only when their monsters plus a burn margin (MUST_BURN) could reach my LP, to keep it fast.
  2. Take the win: in my Battle Phase with lethal in direct attacks, attack, biggest first (sanity; was Advanced and up only).
  3. Chain it or lose it (2026-11-30, a player's report R-1015: Gladiator Beast Gyzarus's effect targeted the computer's Set
     Bottomless Trap Hole, which could answer Gyzarus right then, and Intermediate passed and lost it): when passing a
     response window would take one of my Set Spells or Traps off the field unused, and it can be activated now, activate it,
     unless losing it scores clearly better (by more than CHAIN_TIE; R-1154: near ties go to using it).
 A new rule joins this list only when it's something every player does every time, with a guard in build/test_root.js. */
const MUST_BURN = 2500;
function losesAfter(g, me, k) {
  try { const h = play(g, me, [k]); rollout(h, me, true); drop(h); return h.winner === 1 - me || h.winner === -1 || h.p[me].lp <= 0; } catch (e) { return false; }
}
function mustDo(g, me, cands, L) {
  const pr = g.prompt; if (pr.p !== me) return null;
  if (pr.type === 'respond' || pr.type === 'yesno') {
    const no = pr.type === 'respond' ? 'pass' : 'n'; if (!cands.some(k => k[0] !== no)) return null;
    const threat = g.p[1 - me].m.reduce((s, c) => s + (c ? E().atk(g, c) || 0 : 0), 0) + MUST_BURN;
    if (g.p[me].lp <= threat && losesAfter(g, me, [no])) {
      const outs = cands.filter(k => k[0] !== no && !losesAfter(g, me, k));
      MUSTWHY = 'alive'; if (outs.length <= 1) return outs[0] || null;
      const sc = scoreAll(g, me, { ...L, budget: 300, work: L.work ? Math.round(L.work / 4) : 0 }, outs); sc.sort((a, b) => b.v - a.v); return sc[0].k;
    }
    if (pr.type === 'respond') { const c = chainOrLose(g, me, cands, L); if (c) { MUSTWHY = 'chain'; return c; } }
  }
  if (pr.type === 'idle' && g.tp === me && g.phase === 'battle') { const s = sanity(g, me, ['endbp']); if (s && s[0].startsWith('atk:')) { MUSTWHY = 'win'; return s; } }
  return null;
}
function chainOrLose(g, me, cands, L) {
  const mineSet = cands.filter(k => k[0].startsWith('a:')).map(k => ({ k, c: findCard(g, +k[0].split(':')[1]) }))
    .filter(x => x.c && x.c.zone === 'st' && x.c.pos === 'set' && x.c.ctrl === me);
  if (!mineSet.length) return null;
  let h; try { h = play(g, me, [['pass']]); rollout(h, me, true); } catch (e) { return null; }
  const doomed = mineSet.filter(x => { const c = findCard(h, x.c.u); return !(c && c.zone === 'st' && c.pos === 'set'); });
  if (!doomed.length) return null;
  const sc = scoreAll(g, me, { ...L, budget: 300, work: L.work ? Math.round(L.work / 4) : 0 }, [['pass'], ...doomed.map(x => x.k)]); sc.sort((a, b) => b.v - a.v);
  // the card is gone either way, so near ties go to using it: the score is read at the next free action, before a later phase, so a card
  // whose worth comes later (Threatening Roar stops this turn's attacks) looked as good as losing it (a player's report R-1154, 2026-12-04:
  // Tournament passed Roar to Heavy Storm at 4845 to 4840, then took the attacks). Passing still wins when it is clearly better.
  const pass = sc.find(s => s.k[0] === 'pass'), best = sc.find(s => s.k[0] !== 'pass');
  return best && best.v >= pass.v - CHAIN_TIE ? best.k : null;
}
const CHAIN_TIE = 120;
AI.mustDo = (g, me, level = 'tournament') => { setupUnknown(); const c = candidates(g, g.prompt); return c.length > 1 ? mustDo(g, me, c, levelOf(level)) : null; };
/* One decision path (2026-11-30, Zack: the Hint has to keep up as the computer gets smarter). prepare() and finish() are shared by
 AI.decide (the computer's own move, with its level's slips and noise in between) and AI.best (the strongest move with none: the
 Hint, the review). Every must-do play, candidate rule and last check lives in them, so a new rule reaches the computer and the
 Hint at once. Keep new rules out of decide's middle part, which holds only the deliberate mistakes. */
function prepare(g, me, L) {
  setupUnknown(); HIDE_SEED = Math.floor(Math.random() * 2 ** 31); remember(g, me); noteLive(g, me);
  const pr = g.prompt, cands = candidates(g, pr);
  if (cands.length === 1) return { cands, fixed: cands[0] };
  const must = mustDo(g, me, cands, L); if (must) return { cands, fixed: must, must: true }; // every level, before any slip (Must-do plays)
  if (pr.type === 'pick' && pr.opts.some(o => { const c = findCard(g, o.u); return c && c.zone === 'deck' && c.owner !== me; })) return { cands, fixed: defaultAnswer(g, pr) };
  return { cands, fixed: null };
}
function finish(g, me, L, best) { if (L.sanity) best = sanity(g, me, best); return best || defaultAnswer(g, g.prompt); }
/* A throw-away attack (a player's report, 2026-11-30: Kycoo, 1800 ATK, attacked a face-up 1900 ATK Airknight Parshath at Advanced): attacking
 a face-up monster that wins the battle, with an attacker that gains nothing by being destroyed (not a floater or battle recruiter), is
 never a slip or a judgment wobble: no player makes it. It stays possible when the lookahead itself picks it. */
/* A pointless switch to Attack Position (a player's report R-1044, 2026-12-01: the computer turned a Scapegoat Sheep Token to Attack
 Position for no reason). It scored the same as the best move, because the look-ahead still made its real play afterwards and a weak
 monster in Attack Position cost nothing in the score, so the tie plus each level's wobble picked it often, at every level. A switch to
 Attack Position is pointless when no battle is left this turn, or when the monster beats nothing on their field (a face-down monster
 only with 1800 or more ATK, as greedyBattle attacks one) and can't deal direct damage. No player makes it, so it is never a slip, and
 it scores just under the same line otherwise. */
function pointlessAttackPos(g, me, k) {
  if (!k || !/^pos:/.test(k[0])) return false; const o = (g.prompt.opts || []).find(x => x.key === k[0]); if (!o || !/Attack/.test(o.label || '')) return false;
  const c = findCard(g, o.u); if (!c || c.pos !== 'def' || c.ctrl !== me) return false;
  if (g.tp !== me || g.phase !== 'main1') return true;   // no battle left this turn: Attack Position only gives them a target
  const A = E().atk(g, c), opp = g.p[1 - me].m.filter(Boolean);
  if (!opp.length) return A <= 0;
  return !opp.some(t => t.pos === 'set' ? A >= 1800 : A > (t.pos === 'atk' ? E().atk(g, t) : E().def(g, t)));
}
function throwAway(g, me, k) {
  if (!k || !/^atk:/.test(k[0])) return false; const o = (g.prompt.opts || []).find(x => x.key === k[0]); if (!o || o.t == null) return false;
  const a = findCard(g, o.u), t = findCard(g, o.t); if (!a || !t || t.pos === 'set') return false;
  const r = rolesOf(E().data(a).n); if (r.has('floater') || r.has('battle_recruiter')) return false;
  return t.pos === 'atk' ? E().atk(g, t) > E().atk(g, a) : E().def(g, t) > E().atk(g, a);
}
/* Human-shaped slips (slipStyle: 'human', 2026-12-01, from goat-engine's study of the player decisions): weak players' mistakes
 aren't random buttons. They pass most response windows (slipPass, default 90%; otherwise a random activation), almost always
 attack when they can (slipAttack, 95%; a random attack), and summon or Set when they can (slipSummon, 72%; a random one).
 Only levels that set slipStyle change; anything else falls back to the plain random slip. */
function humanSlip(g, me, L, cands) {
  const pick = a => a[Math.floor(Math.random() * a.length)], pr = g.prompt, has = re => cands.filter(k => re.test(k[0]));
  if (pr.type === 'respond') { if (Math.random() < (L.slipPass ?? 0.9)) return ['pass']; const a = has(/^a:/); return a.length ? pick(a) : ['pass']; }
  if (pr.type !== 'idle') return null;
  const atk = has(/^atk:/); if (atk.length && Math.random() < (L.slipAttack ?? 0.95)) return pick(atk);
  const sum = has(/^(ns|set|ss|sy|fs|ts):/); if (sum.length && Math.random() < (L.slipSummon ?? 0.72)) return pick(sum);
  return null;
}
/* Decision notes (2026-12-02, Zack: "configure the CPUs at each level to basically just like write down... why they're making a certain
 decision"). AI.decide leaves a short note on each choice in AI.lastWhy, which the game saves with the duel (play/js/worker.js) and
 play/tools/why.mjs turns into plain English:
   w   the path: 'one' only move, 'must' a must-do play (m: alive / chain / win), 'deck' a pick from their Deck, 'slip' a planned
       mistake (h: shaped like a player's), 'miss' a missed response, 'think' scored, 'last' the last check (lethal) overrode the score
   top the 3 best moves as [key, score] (scores before the level's wobble), k the move played, wob the level's wobble (+/- half)
   b, t how many top moves got the deeper re-check and the Set-card check; tg the Traps guessed; gone the Traps counted out (used up)
   n, ms, cut lines played, milliseconds, and whether a limit cut the thinking short; f the moves struck off as pointless
 Notes never change a choice: no extra dice are rolled. */
let SINFO = null, MUSTWHY = null;
AI.lastWhy = null;
/* A slip that only hurts the computer (a player's report R-1099, 2026-12-03: an Intermediate slip activated Tribute to the Doomed with only
 its own Berserk Gorilla to destroy). A planned mistake should look like a player's mistake, and no player discards a card to destroy
 their own monster. An activation picked as a slip is checked against doing nothing (one quick look, no look-ahead): when it scores
 over a card's worth below that, it is dropped and the level thinks the choice through. */
function selfHarm(g, me, L, cands, k) {
  // only activations: attacking into a bigger monster or a bad summon are real beginner mistakes and stay possible as slips
  if (!k || !/^a:/.test(k[0])) return false;
  const base = cands.find(x => ['pass', 'endbp', 'end', 'n'].includes(x[0])) || cands.find(x => x[0] === 'bp'); if (!base) return false;
  try { const sc = scoreAll(g, me, { ...L, depth: 0, beam: 0, trapSamples: 0, samples: 1, work: 4, budget: 300, readSets: 0, dmgStep: 0 }, [k, base]);
    const v = x => (sc.find(s => s.k === x) || {}).v; return v(k) < v(base) - 900; } catch (e) { return false; }
}
AI.decide = function (g, me, level = 'intermediate') {
  const L = levelOf(level), pr = g.prompt; let why = null;
  try {
  MUSTWHY = null; SINFO = null;
  const prep = prepare(g, me, L); if (prep.fixed) { why = { w: prep.cands.length === 1 ? 'one' : prep.must ? 'must' : 'deck', m: prep.must ? MUSTWHY : undefined }; return (why.k = prep.fixed); }
  const cands = prep.cands.filter(k => !throwAway(g, me, k) && !pointlessAttackPos(g, me, k)); if (!cands.length) cands.push(...prep.cands);
  const f = prep.cands.length - cands.length;
  // a plain mistake (the levels' deliberate slips; nothing else belongs here)
  if (Math.random() < L.slip) {
    why = { w: 'slip', f };
    let k = null;
    if (L.slipStyle === 'human') { const h = humanSlip(g, me, L, cands); if (h) { why.h = 1; k = h; } }
    if (!k && pr.type === 'respond' && Math.random() < 0.6) k = ['pass'];
    if (!k && pr.type === 'idle') { const act = cands.filter(k => !['end', 'endbp'].includes(k[0])); if (act.length && Math.random() < 0.7) k = act[Math.floor(Math.random() * act.length)]; }
    if (!k) k = cands[Math.floor(Math.random() * cands.length)];
    if (!selfHarm(g, me, L, cands, k)) return (why.k = k);
    why = null;   // a slip that only hurts itself isn't a mistake a player makes: think this one through instead
  }
  if (pr.type === 'respond' && L.missResponse && Math.random() < L.missResponse * 0.5) { why = { w: 'miss' }; return (why.k = ['pass']); } // didn't see the response
  /* a level that plays its own Damage Step effects (dmgStep) lets the scores judge an attack into a bigger monster: Injection Fairy Lily's
   attack on Vorse Raider looked like a throw-away attack and was struck off before her 3000 ATK boost was counted (rubric E-RES-6) */
  const pool = L.dmgStep ? prep.cands.filter(k => !pointlessAttackPos(g, me, k)) : cands;
  const scored = scoreAll(g, me, L, pool.length ? pool : cands);
  let best = null, bestV = -Infinity;
  for (const s of scored) { const v = s.v + (s.v > 5e6 ? 0 : (Math.random() - 0.5) * L.noise); if (v > bestV) { bestV = v; best = s.k; } } // no wobble between won lines (it chained Solemn to its own Brain Control on the way to a win)
  const fin = finish(g, me, L, best);
  why = { w: fin !== best && fin && best && fin[0] !== best[0] ? 'last' : 'think', f, wob: Math.round((L.noise || 0) / 2),
    top: scored.slice().sort((a, b) => b.v - a.v).slice(0, 3).map(s => [s.k.join(' '), Math.round(s.v)]), ...(SINFO || {}) };
  return (why.k = fin);
  } finally { if (why) { why.k = why.k ? why.k.join(' ') : null; AI.lastWhy = why; } else AI.lastWhy = null; }
};
/* The strongest move at a level with no slips or noise, for the Hint and the post-match review (play/js/worker.js):
 { keys, scores: [{k, v}] best first, must }. keys is what decide would play without its mistakes (must-do plays, candidate
 rules and the last check included); scores rank every candidate for explaining it (null when there was only one). */
AI.best = function (g, me, level = 'tournament') {
  const L = levelOf(level);
  const { cands, fixed, must } = prepare(g, me, L);
  if (cands.length === 1) return { keys: cands[0], scores: null, must: false };
  const sc = scoreAll(g, me, L, cands).map(s => ({ k: s.k, v: s.v })).sort((a, b) => b.v - a.v);
  const keys = fixed || finish(g, me, L, sc[0] ? sc[0].k : null);
  const i = sc.findIndex(s => s.k.join() === keys.join()); if (i > 0) sc.unshift(sc.splice(i, 1)[0]); // the chosen move first
  return { keys, scores: sc, must: !!must };
};
/* A last check on the pick (2026-11-27, Advanced and Tournament): with lethal on board in the Battle Phase (direct
 attacks whose ATK adds up to their LP), it swings, biggest first, whatever the lookahead made of it. */
function sanity(g, me, pick) {
  const pr = g.prompt; if (!pick || pr.type !== 'idle' || g.tp !== me || g.phase !== 'battle' || pick[0].startsWith('atk:')) return pick;
  const direct = pr.opts.filter(o => o.kind === 'atk' && o.t == null).map(o => ({ o, a: E().atk(g, findCard(g, o.u)) })).filter(x => x.a > 0);
  const seen = new Set(); let dmg = 0; for (const x of direct) if (!seen.has(x.o.u)) { seen.add(x.o.u); dmg += x.a; }
  if (!direct.length || dmg < g.p[1 - me].lp) return pick;
  direct.sort((x, y) => y.a - x.a); return [direct[0].o.key];
}
/* For the game's post-match review (Learn Retro Play): every legal answer to the current prompt scored the way the
 given level scores them (no slips, no noise), and the position a line leads to, for explaining the difference.
 Keep these two signatures: play/js/worker.js uses them. */
// score just these answers again (the post-match review re-checks a mistake before calling it one, 2026-12-01)
AI.rescore = function (g, me, level, list) { const L = levelOf(level); prepare(g, me, L); return scoreAll(g, me, L, list).map(s => ({ k: s.k, v: s.v })); };
AI.scoreMoves = function (g, me, level = 'tournament') {
  // the same path as AI.best (2026-11-30): the move AI.best would hint always scores at least as high as every other, so the
  // post-match review never calls a must-do play (stay alive, chain it or lose it, take the win) a mistake
  const L = levelOf(level); const { cands, fixed } = prepare(g, me, L);
  const sc = scoreAll(g, me, L, cands);
  const top = sc.reduce((a, b) => (b.v > a.v ? b : a), sc[0]), pick = fixed || finish(g, me, L, top ? top.k : null);
  for (const s of sc) if (pick && s.k.join() === pick.join() && s.v < top.v) s.v = top.v + 1;
  return cands.map(k => sc.find(s => s.k === k)).map(s => ({ k: s.k, v: s.v }));
};
AI.lineState = function (g, me, keys) { setupUnknown(); KNOWN = SEEN.get(g) || null; try { const h = play(g, me, [keys]); rollout(h, me); return h; } catch (e) { return null; } };
/* Siding between games of a match (2026-12-01, best of three with Side Decks, Zack's OK; asked for by duel-simulator).
 AI.side(main, side, extra, info): info = { fmt, game, oppSeen: [ids of the player's cards it saw], won }. Returns { main, side },
 the Main Deck the same size, using only its own Side Deck. Each card is scored for this matchup: its normal worth plus what
 the opponent showed (Spells and Traps to destroy, a Graveyard to banish, Special Summons to stop, big monsters to remove, the
 Attribute or Type they lean on), minus what has nothing to hit. Side cards then replace the weakest Main cards while they score
 clearly better: up to 6 swaps after a loss and 3 after a win, never the deck's engine (bosses, searchers, summoners, Tuners,
 draw). Moving a card between Main and Side keeps its count, so the banlist and the 3-copy limit hold, and a Forbidden card
 never goes in. No Side Deck, or nothing seen: the decks come back unchanged. */
const SIDE_KEEP = ['boss', 'searcher', 'summon_enabler', 'tuner', 'draw', 'extender'];
function matchupTheme(seen) {
  const T = { st: 0, gy: 0, ss: 0, big: 0, mon: 0, attr: {}, race: {} }; let n = 0;
  for (const id of seen) { const d = E().data({ id }); if (!d || d.k === 'token') continue; n++; const R = rolesOf(d.n);
    if (d.k === 'spell' || d.k === 'trap') { T.st++; if (R.has('floodgate') || R.has('negation')) T.st += 1; continue; }
    T.mon++; if (d.a) T.attr[d.a] = (T.attr[d.a] || 0) + 1; if (d.r) T.race[d.r] = (T.race[d.r] || 0) + 1;
    if ((parseInt(d.atk, 10) || 0) >= 2400 || R.has('boss')) T.big++;
    if (R.has('revival') || R.has('recursion') || R.has('gy_effect') || R.has('mill') || CHAOS.has(d.n)) T.gy++;
    if (R.has('recruiter') || R.has('extender') || R.has('summon_enabler') || R.has('tuner') || R.has('floater') || /synchro|fusion/i.test(d.k + ' ' + (d.sub || ''))) T.ss++; }
  T.n = n; const top = o => { let b = null, v = 0; for (const [k, x] of Object.entries(o)) if (x > v) { b = k; v = x; } return v >= 3 && v >= T.mon * 0.5 ? b : null; };
  T.topAttr = top(T.attr); T.topRace = top(T.race); return T;
}
function sideScore(id, T) {
  const d = E().data({ id }); if (!d) return 0; const R = rolesOf(d.n), tx = cardText(d) || '', k0 = KNOW; KNOW = 1;
  let base; try { base = cardValue(null, { id }, false); } catch (e) { base = 750; } finally { KNOW = k0; } let v = 0; // v: the matchup part
  const share = x => T.n ? x / T.n : 0;
  if (R.has('spot_backrow') || /destroy (1|one|all) Spell/i.test(tx)) v += share(T.st) >= 0.45 ? 700 : share(T.st) <= 0.2 ? -500 : 0;
  if (/banish|remove (it|them|that card|.{0,20}) from play|Graveyard.{0,40}(cannot|can't)/i.test(tx) && /Graveyard/i.test(tx)) v += T.gy >= 3 ? 700 : T.gy === 0 ? -400 : 0;
  if (/Special Summon/i.test(tx) && /(negate|cannot be Special Summoned|cannot Special Summon)/i.test(tx)) v += T.ss >= 4 ? 600 : T.ss <= 1 ? -300 : 0;
  if ((R.has('spot_monster') || R.has('mass_removal') || R.has('steal'))) v += T.big >= 3 ? 400 : 0;
  if (T.topAttr && new RegExp('\\b' + T.topAttr + '\\b').test(tx)) v += 500;
  if (T.topRace && new RegExp('\\b' + T.topRace + '(s|-Type)?\\b').test(tx) && !(d.r === T.topRace)) v += 400;
  return { v: base + v, d: v };
}
AI.side = function (main, side, extra, info = {}) {
  main = [...(main || [])]; side = [...(side || [])];
  if (!side.length || !(info.oppSeen || []).length) return { main, side };
  const T = matchupTheme(info.oppSeen), cap = info.won ? 3 : 6, MARGIN = 200;
  const keep = id => { const d = E().data({ id }); return !d || SIDE_KEEP.some(r => rolesOf(d.n).has(r)); };
  // in: only Side cards that answer something it saw; out: first the Main cards that have nothing to hit here, then at most one copy
  // of any other card, so a deck keeps its plan (Panda Burn kept siding out its own burn cards before this)
  const inn = side.map((id, i) => ({ id, i, ...sideScore(id, T) })).filter(x => x.d > 0 && (E().data({ id: x.id }) || {}).b !== 'F').sort((a, b) => b.v - a.v);
  const seenN = new Set(); const out = main.map((id, i) => ({ id, i, ...sideScore(id, T) })).filter(x => !keep(x.id)).sort((a, b) => (a.d < 0) - (b.d < 0) ? (b.d < 0) - (a.d < 0) : a.v - b.v)
    .filter(x => { if (x.d < 0) return true; const n = (E().data({ id: x.id }) || {}).n; if (seenN.has(n)) return false; seenN.add(n); return true; });
  let swaps = 0;
  for (const a of inn) { const o = out[0]; if (!o || swaps >= cap || a.v < o.v + MARGIN) break;
    if (E().data({ id: a.id }) && E().data({ id: o.id }) && E().data({ id: a.id }).n === E().data({ id: o.id }).n) { out.shift(); continue; }
    main[o.i] = a.id; side[a.i] = o.id; out.shift(); swaps++; }
  return { main, side };
};
AI.evaluate = (g, me) => { const k = KNOW, t = TRAPRISK, x = EXPOSE; EVAL_ME = me; KNOW = 1; TRAPRISK = 1; EXPOSE = 1; try { return evaluate(g, me); } finally { KNOW = k; TRAPRISK = t; EXPOSE = x; } };
root.EdisonAI = AI;
})(typeof window !== 'undefined' ? window : globalThis);
