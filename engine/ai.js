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
  /* Edison Tournament rebuild (edison-engine 2026-12-05, from 1,925 live Tournament duels vs players rated 1250+). valuePlus, gyValue,
   gyFuel and setBonus count only for a level with cardPlus (Edison Tournament, newLevels.tournament below), so the other live levels
   keep their values. Read by cardValue, evalCore and gyWorth in js/ai.js.
   valuePlus: Reckless Greed draws 2 now and costs the next 2 draws, which the lookahead never sees, so a Set copy at the Trap-role
   worth fired in 99% of its windows (strong players 4%: they hold it for the End Phase or a chain). Worth about the 2 cards it draws. */
  valuePlus: { 'Reckless Greed': 1500 },
  /* gyValue: a card with a Graveyard effect is worth this much sitting in the Graveyard (either side), so Dark Grepher's mill counts,
   Necro Gardna isn't spent on any attack (players 38%, computer 84%) and Vayu isn't banished at the first chance (28% vs 87%). */
  gyValue: { 'Plaguespreader Zombie': 500, 'Necro Gardna': 600, 'Blackwing - Vayu the Emblem of Honor': 400, 'Treeborn Frog': 500,
    'Destiny HERO - Malicious': 400, 'Il Blud': 300 },
  /* gyFuel: DARKs in my Graveyard pay for Dark Armed Dragon (exactly 3) while one is in my hand or Deck (per each, up to max; over
   3 with it in hand costs over each), and feed its destroy effect once it is face-up on my field (ammo each). */
  gyFuel: { attr: 'DARK', users: ['Dark Armed Dragon'], per: 250, ammo: 300, max: 3, over: 250 },
  /* setBonus: extra worth of my own Set monster that strong players Set rather than summon face-up (Set rate players vs computer):
   Dandylion 88% vs 10% (an attack on it makes 2 tokens), Giant Rat 67% vs 28%, Vayu 54% vs 12%, Sangan 53% vs 6%,
   D.D. Warrior Lady 48% vs 8%, Plaguespreader Zombie 43% vs 5%. A face-up low-ATK monster is a free attack for them. */
  setBonus: { 'Dandylion': 350, 'Giant Rat': 250, 'Blackwing - Vayu the Emblem of Honor': 250, 'Sangan': 150, 'D.D. Warrior Lady': 200,
    'Plaguespreader Zombie': 150 },
  /* On the field a monster is worth its stats plus what its effect keeps doing there; cards like Battle Fader or Gorz
   are worth a lot in the hand and little once summoned. */
  fieldBonus: { 'Dark Armed Dragon': 1400, 'Stardust Dragon': 700, 'Brionac, Dragon of the Ice Barrier': 700, 'Dark End Dragon': 500, 'Blackwing - Gale the Whirlwind': 300,
  'Card Trooper': 300, 'Spirit Reaper': 500, 'Dupe Frog': 500, 'Substitoad': 500, 'Thought Ruler Archfiend': 300, 'Blackwing Armor Master': 600, 'Goyo Guardian': 300,
  'Bujin Yamato': 500, // HAT plays on these values: its End Phase search is never in the lookahead (R-2708)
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
    advanced: { combo: 1, habits: 1, setAfter: 1, slip: 0.01, slipStyle: 'human', slipPass: 0.86, slipAttack: 0.97, slipSummon: 0.6, missResponse: 0.02, noise: 50,
      depth: 1, width: 10, width2: 10, beam: 0, careful: 1, samples: 1, know: 1, trapRisk: 1, setRisk: 1, budget: 600, work: 40, quiesce: 1, expose: 1, sanity: 1 },
    /* Tournament: no slips, a full move of lookahead with 3 hidden-hand guesses, re-checks its best 3 plays a move deeper and against
     guesses at your Set cards, reads your Set cards from the Edison staples and your deck's own Traps (and rules out the ones you've
     used up), and checks its own Damage Step plays (readSets, dmgStep). Chosen from candidates t5 to t10 (play/.audit/new-levels/t7,
     t10): rubric 95 (band 95 to 99; the earlier candidates scored 100); 81% vs old Intermediate, 47% vs the new Advanced; speed equal to
     or faster than the old Tournament in the same session (p90 582 vs 570 ms, p99 2045 vs 2391 ms).
     LOCKED 2026-12-03 on Zack's OK ("if it's close, we can lock it... let's get this out"): one rubric run instead of 3, and the runs vs
     old Advanced and old Tournament stopped early; the miss vs the new Advanced (47%, rule 65 to 85) matches Goat Tournament's approved
     miss. More tuning comes from real players' duels once it's live. */
    /* cardPlus on (edison-engine 2026-12-07, a player's report R-1339): the Graveyard terms (gyValue, gyFuel, setBonus, valuePlus) were
     meant for this level but only turned on with a `strong` key no level had, so live Tournament scored Dark Grepher's and Armageddon
     Knight's mill at 15 a card: it Normal Summoned Grepher on turn 1 and held Armageddon Knight with Necro Gardna, Plaguespreader
     Zombie and Dark Armed Dragon in the Deck. With it on it Normal Summons Armageddon Knight and mills Necro Gardna. Guard AI54.
     Zack's go-ahead: Start building on the R-1339 card (2026-12-07). */
    /* strong 1.5 (Zack, 2026-12-13: "We've been saying for weeks that we need these difficulties to be tuned"): against the same players on the same day, Tournament won about as often as Advanced. Where players rated 1250+ agree, Tournament now follows them at 1.5x weight (Advanced 1x in Goat, off in Edison): 60 duels each vs the old Tournament, Goat 63%, Edison 55%. */
    tournament: { combo: 1, habits: 1, strong: 1.5, setAfter: 1, slip: 0, missResponse: 0, noise: 12, depth: 1, width: 14, width2: 10, careful: 1, samples: 3, beam: 3, know: 1, trapRisk: 1,
      trapSamples: 2, trapTop: 1, budget: 1200, work: 50, quiesce: 1, expose: 1, sanity: 1, setRisk: 1, readSets: 1, dmgStep: 1, cardPlus: 1 },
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
    advanced: { combo: 1, habits: 1, strong: 1, cardPlus: 0, slip: 0.02, slipStyle: 'human', slipPass: 0.86, slipAttack: 0.97, slipSummon: 0.64, missResponse: 0.04, noise: 90, width: 6, width2: 6, beam: 3, depth: 0, careful: 1, samples: 1, know: 1, trapRisk: 1, budget: 600, work: 55, quiesce: 1, expose: 1, sanity: 1 , readSets: 1 },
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
    /* strong 1.5 (Zack, 2026-12-13: "We've been saying for weeks that we need these difficulties to be tuned"): against the same players on the same day, Tournament won about as often as Advanced. Where players rated 1250+ agree, Tournament now follows them at 1.5x weight (Advanced 1x in Goat, off in Edison): 60 duels each vs the old Tournament, Goat 63%, Edison 55%. */
    tournament: { combo: 1, habits: 1, strong: 1.5, cardPlus: 0, slip: 0, missResponse: 0, noise: 12, careful: 1, know: 1, trapRisk: 1, quiesce: 1, expose: 1, sanity: 1, depth: 1, width: 14, width2: 10, samples: 3, beam: 6, trapSamples: 2, trapTop: 4, budget: 10000, work: 120 },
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
    advanced: { combo: 1, habits: 1, slip: 0.02, slipStyle: 'human', slipPass: 0.86, slipAttack: 0.97, slipSummon: 0.64, missResponse: 0.04, noise: 90, width: 6, width2: 6, beam: 3, depth: 0, careful: 1, samples: 1, know: 1, trapRisk: 1, budget: 600, work: 55, quiesce: 1, expose: 1, sanity: 1, readSets: 1 },
    tournament: { combo: 1, habits: 1, slip: 0, missResponse: 0, noise: 12, careful: 1, know: 1, trapRisk: 1, quiesce: 1, expose: 1, sanity: 1, depth: 1, width: 14, width2: 10, samples: 3, beam: 6, trapSamples: 2, trapTop: 4, budget: 10000, work: 120 },
  },
  // both Chaos monsters are Forbidden in September 2007
  chaos: [],
}),
};
// BRAINS:END
/* Yugi Kaiba (May 2002: LOB and the two Starter Decks) plays Goat's way with its own card values and its own guesses at Set cards: none of Goat's common Traps exist
   yet, so Trap Hole, Reinforcements and Waboku are the ones to expect. Guess weights: copies per deck over the event lists in data/yk.js, out of 3 (2027-01-01). */
BRAINS.yk = { ...BRAINS.goat, chaos: [], deckTraps: [], fieldBonus: { 'Lord of D.': 100, 'Wall of Illusion': 200, 'Mysterious Puppeteer': 100 },
  value: { 'Pot of Greed': 1000, 'Raigeki': 1600, 'Dark Hole': 1400, 'Change of Heart': 1350, 'Monster Reborn': 1300, 'Swords of Revealing Light': 1150, 'Trap Hole': 1100, 'Fissure': 1100,
    'Soul Exchange': 1100, 'Man-Eater Bug': 1200, 'Hane-Hane': 950, 'Wall of Illusion': 1100, 'Waboku': 850, 'Reinforcements': 800, 'Card Destruction': 800, 'Last Will': 850, 'Ultimate Offering': 800 },
  trapGuess: { q: 0.4, cards: [['Trap Hole', 0.9], ['Reinforcements', 0.7]] },
  setGuess: { q: 0.4, cards: [['Trap Hole', 0.97], ['Reinforcements', 0.7], ['Ultimate Offering', 0.54], ['Waboku', 0.45], ['Just Desserts', 0.03]] } };
// the format whose play data fits this one: Yugi Kaiba has no duels of its own yet, so it reads Goat's (openings, Sets, learned habits, roles)
const playFmt = () => { const f = E().format ? E().format() : 'edison'; return f === 'yk' ? 'goat' : f; };
const brainOf = f => BRAINS[f] || BRAINS.edison; // the brain of the format being played
const CHAOS = new Set(BRAINS.goat.chaos);
const goat = () => E().format && (playFmt() === 'goat' || E().format() === 'pc'); // pc (Perfect Circle, 2007) plays the Goat way (PERFECT_CIRCLE_RULES.md)
const goat05 = () => E().format && playFmt() === 'goat'; // Goat alone: terms tied to the April 2005 banlist (Chaos fuel, Sinister Serpent; both Forbidden in Perfect Circle)
const brainKey = () => { const f = E().format && E().format(); return BRAINS[f] ? f : 'edison'; }; // the brain and roles of the format being played (edison, goat, pc)
/* Card roles (2026-11-28, Zack approved the list: "the CPU needs to know what every card does"). Every card the game can
 play has one or more roles for the job it does in a deck (searcher, floater, boss, floodgate, Book / Blanket...), read from
 its text and checked by hand for the deck cards (play/.audit/roles/, the review page and its definitions). The hand-tuned
 tables above still win for the cards they name; roles cover every other card, which the computer used to value by stats
 alone (any Spell or Trap it didn't know was a flat 750). Only roles of high confidence are here. */
// ROLES:BEGIN written by build/make_ai_roles.js from play/.audit/roles (approved 2026-11-28); do not edit by hand
const ROLE_LISTS = {"edison":{"boss":"Airknight Parshath|Ancient Gear Gadjiltron Dragon|Arcanite Magician|Archlord Kristya|Black Luster Soldier - Envoy of the Beginning|Black Rose Dragon|Blackwing - Silverwind the Ascendant|Blackwing Armor Master|Blue-Eyes Ultimate Dragon|Blue-Eyes White Dragon|Brionac, Dragon of the Ice Barrier|Chaos Emperor Dragon - Envoy of the End|Chaos Sorcerer|Chimeratech Fortress Dragon|Colossal Fighter|Cyber End Dragon|Cyber Twin Dragon|Dark Armed Dragon|Dark End Dragon|Dark Magician of Chaos|Dark Strike Fighter|Destiny HERO - Dogma|Destiny HERO - Plasma|Elemental HERO Absolute Zero|Elemental HERO Gaia|Exodia the Forbidden One|Five-Headed Dragon|Gilford the Lightning|Gladiator Beast Heraklinos|Goyo Guardian|Jinzo|Judgment Dragon|Light and Darkness Dragon|Machina Force|Machina Fortress|Mist Wurm|Montage Dragon|Obelisk the Tormentor|Prime Material Dragon|Red Dragon Archfiend|Red-Eyes Darkness Metal Dragon|Sacred Phoenix of Nephthys|Stardust Dragon|The Dark Creator|The Wicked Avatar|The Wicked Dreadroot|The Wicked Eraser|Thought Ruler Archfiend|Thousand-Eyes Restrict|Tytannial, Princess of Camellias|Uria, Lord of Searing Flames|Vampire Lord","negation":"A-Team: Trap Disposal Unit|Amplifier|Ancient City - Rainbow Ruins|Ancient Gear Beast|Anti Raigeki|Anti-Spell|Arcana Force EX - The Light Ruler|Arcana Knight Joker|Armed Sea Hunter|Armor Break|Armored Glass|Assault Counter|Bait Doll|Bending Destiny|Black Horn of Heaven|By Order of the Emperor|Call of the Grave|Carrierroid|Chaos Command Magician|Counter Counter|Curse of Royal|Cursed Seal of the Forbidden Spell|Cyber Blader|Damage Polarizer|Dark Balter the Terrible|Dark Bribe|Dark Illusion|Dark Lucius LV4|Dark Lucius LV6|Dark Paladin|Dark Ruler Ha Des|Darkbishop Archfiend|Desrook Archfiend|Destiny HERO - Plasma|Destruction Jammer|Dice Try!|Disarm|Divine Wrath|Doomcaliber Knight|Earthbound Wave|Element Doom|Element Saurus|Element Soldier|Feather Wind|Fiend Skull Dragon (Archfiend)|Fiendish Chain|Flamvell Counter|Forbidden Chalice|Forced Back|Fossil Excavation|Fushioh Richie|Fusion Guard|Gemini Counter|Gemini Imps|Gladiator Beast Heraklinos|Gladiator Beast War Chariot|Goblin Out of the Frying Pan|Gora Turtle of Illusion|Gravekeeper's Watcher|Great Dezard|Gryphon Wing|Guardian Baou|Harpie Lady 2|Herald of Green Light|Herald of Orange Light|Herald of Purple Light|Hero's Rule 2|Horn of Heaven|Horus the Black Flame Dragon LV8|Infernalqueen Archfiend|Iron Core Luster|Jar Robber|Judgment of Anubis|Judgment of the Pharaoh|Koa'ki Meiru Doom|Koa'ki Meiru Guardian|Lifeforce Harmonizer|Light and Darkness Dragon|Magic Drain|Magic Jammer|Majestic Red Dragon|Majestic Star Dragon|Malfunction|Maryokutai|Mid Shield Gardna|Mind Over Matter|Morphtronic Forcefield|My Body as a Shield|Nega-Ton Corepanel|Obsidian Dragon|Overwhelm|Parry|Phoenix Gearfried|Pollinosis|Prime Material Dragon|Prime Material Falcon|Pulling the Rug|Rare Metalmorph|Revived King Ha Des|Riryoku Field|Royal Oppression|Royal Surrender|Ryu Senshi|Saber Hole|Seven Tools of the Bandit|Shadowknight Archfiend|Shining Silver Force|Silent Insect|Skull Archfiend of Lightning|Sky Scourge Invicil|Snake Deity's Command|Solemn Judgment|Sorcerer of Dark Magic|Spell Shield Type-8|Spell Vanishing|Spell-Stopping Statute|Stardust Dragon|Stardust Dragon Assault Mode|Starlight Road|Super Polymerization|Super-Electromagnetic Voltech Dragon|Superancient Deepsea King Coelacanth|Swallow Flip|Terrorking Archfiend|The Dragon's Bead|The Selection|Thought Ruler Archfiend|Thunder King Rai-Oh|Trap Jammer|Trap Stun|Trap of Board Eraser|Tutan Mask|Twin-Headed Wolf|Tytannial, Princess of Camellias|Van'Dalgyon the Dark Dragon Lord|Vanity's Call|Vanquishing Light|Vilepawn Archfiend|White Night Dragon|Wicked-Breaking Flamberge - Baou","protection":"Imperial Custom|Interdimensional Matter Transporter|My Body as a Shield|Spirit Barrier|Stardust Dragon|Starlight Road","spot_backrow":"Alien Telepath|Ancient Gear Engineer|Anteatereatingant|Arcane Archer of the Forest|Armed Ninja|Assault Mercenary|Aswan Apparition|B.E.S. Tetran|Batteryman Industrial Strength|Battlestorm|Black Brutdrago|Bone Crusher|Breaker the Magical Warrior|Brionac, Dragon of the Ice Barrier|Burning Beast|Caius the Shadow Monarch|Chiron the Mage|Cloudian - Acid Cloud|Crimson Ninja|Curse of Royal|Cursed Fig|Cyclone Blade|Dark Catapulter|Dark General Freed|Dark Nephthys|Dark Scorpion - Cliff the Trap Remover|De-Spell|Desert Twister|Destiny HERO - Dread Servant|Destructotron|Driving Snow|Dust Tornado|Elemental HERO Stratos|Elemental HERO Wild Wingman|Explosive Magician|Fairy Guardian|Fiend Skull Dragon (Archfiend)|Freed the Matchless General|Freezing Beast|Gladiator Beast Bestiari|Gladiator Beast Octavius|Gladiator Beast's Battle Halberd|Gren, Tactician of Dark World|Gust|Hannibal Necromancer|Icarus Attack|Koa'ki Meiru Sea Panther|Lyla, Lightsworn Sorceress|Magicat|Magna-Slash Dragon|Mobius the Frost Monarch|Morphtronic Cord|Mystical Space Typhoon|Mystical Wind Typhoon|Nobleman of Extermination|Nubian Guard|Orbital Bombardment|Orca Mega-Fortress of Darkness|Phoenix Wing Wind Blast|Pseudo Space|Raigeki Break|Rain Storm|Raiza the Storm Monarch|Rod of Silence - Kay'est|Ryko, Lightsworn Hunter|Sinister Sprocket|Snipe Hunter|Spell Striker|Spiritualism|Stamping Destruction|Stealthroid|Swarm of Locusts|The Six Samurai - Kamon|The Six Samurai - Yaichi|Twister|Unifrog|Uria, Lord of Searing Flames|Victory Viper XX03|Worm Apocalypse|XY-Dragon Cannon|XZ-Tank Cannon|Yamato-no-Kami","mass_removal":"4-Starred Ladybug of Doom|7|A Major Upset|A Wingbeat of Giant Dragon|Acid Rain|Anti Raigeki|Arcana Force EX - The Dark Ruler|Arcanite Magician Assault Mode|Archlord Zerato|Armed Dragon LV10|Armed Dragon LV7|Armoroid|Assault Revival|Assault Slash|Beast King Barbaros|Big Wave Small Wave|Black Rose Dragon|Blast Held by a Tribute|Blasting Fuse|Blind Destruction|Breath of Light|Burst Breath|Burst Return|Burst Stream of Destruction|Byser Shock|Card Rotator|Card of Sanctity|Cell Explosion Virus|Chain Destruction|Chaos Emperor Dragon - Envoy of the End|Chaos End|Chimeratech Overdragon|Chosen One|Colossal Fighter Assault Mode|Contact|Counter Gem|Crystal Abundance|Cyber Eltanin|Cyber Jar|Cyber Prima|Cyclone Boomerang|Dark Armed Dragon|Dark Dust Spirit|Dark Hole|Dark Hunter|Dark Magic Attack|Dark Master - Zorc|Dark Mirror Force|Darklord Zerato|Darkness Neosphere|Deck Devastation Virus|Delta Crow - Anti Reverse|Demise, King of Armageddon|Des Croaking|Destiny Board|Destiny HERO - Dreadmaster|Destruction Cyclone|Detonate|Diffusion Wave-Motion|Disarmament|Doom Shaman|Doomsday Horror|Dragon Piper|Earthbound Immortal Aslla piscu|Earthbound Immortal Ccarayhua|Earthbound Whirlwind|Elemental Burst|Elemental HERO Absolute Zero|Elemental HERO Chaos Neos|Elemental HERO Magma Neos|Elemental HERO Storm Neos|Eliminating the League|Eradicator Epidemic Virus|Eternal Rest|Evil HERO Wild Cyclone|Exile of the Wicked|Fairy Wind|Final Destiny|Firestorm Prominence|Flash of the Forbidden Spell|Froggy Forcefield|Fuh-Rin-Ka-Zan|Fushioh Richie|Gambler of Legend|Gandora the Dragon of Destruction|Garlandolf, King of Destruction|Gatling Dragon|Gemini Trap Hole|Genesis Dragon|Giant Trap Hole|Giant Trunade|Gigantes|Gigastone Omega|Gilford the Lightning|Gozen Match|Grand Convergence|Gravity Behemoth|Great Dezard|Gryphon Wing|Gryphon's Feather Duster|Guardian Sphinx|Harpie's Feather Duster|Heavy Storm|Huge Revolution|Icarus Attack|Ice Master|Ido the Supreme Magical Force|Il Blud|Jigen Bakudan|Jinzo - Lord|Judgment Dragon|Justi-Break|Karma Cut|Koa'ki Meiru Tornado|Koa'ki Meiru War Arms|Lady Ninja Yae|Last Day of Witch|Legendary Flame Lord|Levia-Dragon - Daedalus|Lightning Vortex|Magnetic Mosquito|Majestic Red Dragon|Majestic Star Dragon|Major Riot|Makiu, the Magical Mist|Malevolent Catastrophe|Malice Dispersion|Mega Ton Magical Cannon|Minefield Eruption|Mirror Force|Mispolymerization|Mist Wurm|Moisture Creature|Mormolith|Needle Ceiling|Obelisk the Tormentor|Ocean Dragon Lord - Neo-Daedalus|Offering to the Snake Deity|Ojama Delta Hurricane!!|Ojamuscle|Planet Pollutant Virus|Proof of Powerlessness|Psi-Impulse|Radiant Mirror Force|Radiant Spirit|Raging Earth|Raging Mad Plants|Raigeki|Rainbow Dark Dragon|Rainbow Dragon|Rainbow Neos|Really Eternal Rest|Reckoned Power|Red Dragon Archfiend|Red Dragon Archfiend Assault Mode|Reign-Beaux, Overlord of Dark World|Relinquished Spider|Reptilianne Hydra|Reversal Quiz|Sacred Phoenix of Nephthys|Sand Gambler|Savage Colosseum|Short Circuit|Silent Abyss|Sky Scourge Norleras|Special Hurricane|Spell Gear|Spell Purification|Spell Shattering Arrow|Spell Vanishing|Straight Flush|Swift Birdman Joe|Swords of Concealing Light|System Down|The First Sarcophagus|The Last Warrior from Another Planet|The Law of the Normal|The Wicked Eraser|Thousand Energy|Thunder Crash|Time Wizard|Token Feastevil|Token Thanksgiving|Torrential Tribute|Tragedy|Triangle Power|Tribe-Infecting Virus|Trident Dragion|Tualatin|Umbral Soul|Volcanic Doomfire|Volcanic Eruption|Volcanic Scattershot|Wall of Thorns|Warrior Elimination|Weed Out|Wild Fire|Winged Kuriboh LV10|Wrath of Neos|Yubel - Terror Incarnate","spot_monster":"Abyss Soldier|Adhesive Explosive|Ally of Justice Catastor|Ancient Gear Fist|Anti-Fusion Device|Arcanite Magician|Armed Dragon LV5|Armed Sea Hunter|Armored Cybern|Automatic Laser|Barrel Dragon|Batteryman Industrial Strength|Black Luster Soldier - Envoy of the Beginning|Blackwing - Silverwind the Ascendant|Blade Rabbit|Blast Magician|Blast Sphere|Blaze Accelerator|Blowback Dragon|Book of Life|Bottomless Shifting Sand|Bottomless Trap Hole|Brionac, Dragon of the Ice Barrier|Caius the Shadow Monarch|Catoblepas and the Witch of Fate|Chaos Sorcerer|Clay Charge|Cloudian - Cirrostratus|Cloudian - Poison Cloud|Compulsory Evacuation Device|Continuous Destruction Punch|Core Blaster|Core Reinforcement|Crass Clown|Cross Counter|Crush Card Virus|Cyber Laser Dragon|Cyberdark Edge|Cyberdark Horn|Cyberdark Keel|D - Counter|D.D. Assailant|D.D. Warrior Lady|Dangerous Machine Type-6|Dark Armed Dragon|Dark Core|Dark End Dragon|Dark Master - Zorc|Dark Valkyria|Des Kangaroo|Destiny End Dragoon|Destiny HERO - Doom Lord|Destruction Punch|Destruction Ring|Detonator Circle A|Dimensional Prison|Disc Fighter|Disciple of the Forbidden Spell|Divine Wrath|Domino Effect|Dragon Seeker|Drillroid|Edge Hammer|Ehren, Lightsworn Monk|Elemental HERO Darkbright|Elemental HERO Grand Neos|Elemental HERO Necroid Shaman|Elemental HERO Thunder Giant|Eliminating the League|Evil HERO Lightning Golem|Exiled Force|Exploder Dragon|Exploder Dragonwing|Fissure|Flint Missile|Flip Flop Frog|Fortune Lady Fire|Freed the Brave Wanderer|Frost and Flame Dragon|Future Samurai|Gale Lizard|Gearfried the Swordmaster|Gemini Spark|Getsu Fuhma|Gladiator Beast Murmillo|Golem Sentry|Gravekeeper's Descendant|Gravekeeper's Guard|Gravi-Crush Dragon|Guardian Ceal|Guardian Statue|Hammer Shot|Hand of the Six Samurai|Hero Blast|Hero Counterattack|Horn of Heaven|Icarus Attack|Infernity Force|Jester Confit|Judgment of Anubis|Junk Archer|Kahkki, Guerilla of Dark World|Kaiser Glider|Kaminote Blow|Karma Cut|Koa'ki Meiru Guardian|Koa'ki Meiru Ice|Kryuel|Kuraz the Light Monarch|Legendary Jujitsu Master|Machina Fortress|Magical Dimension|Magical Marionette|Man-Eater Bug|Master Gig|Medusa Worm|Mermaid Archer|Michizure|Miracle Flipper|Mirror of Oaths|Mysterious Guard|Mysterious Triangle|Mystic Box|Mystic Swordsman LV2|Mystic Swordsman LV4|Mystic Swordsman LV6|Nanobreaker|Needle Wall|Neo-Spacian Grand Mole|Nettles|Newdoria|Night Assailant|Ninja Grandmaster Sasuke|Nobleman of Crossout|Offerings to the Doomed|Old Vindictive Magician|Orca Mega-Fortress of Darkness|Order to Charge|Paladin of White Dragon|Phoenix Wing Wind Blast|Pole Position|Psychic Tuning|Pulling the Rug|Rai-Jin|Raigeki Break|Raiza the Storm Monarch|Razor Lizard|Release from Stone|Relinquished|Reptilianne Vaskii|Ring of Destruction|Ritual Sealing|Roulette Barrel|Ryko, Lightsworn Hunter|Ryu Kokki|Sakuretsu Armor|Sasuke Samurai|Search Striker|Security Orb|Shreddder|Skull Lair|Smashing Ground|Snipe Hunter|Snowman Eater|Soul Taker|Stealthroid|Sun Dragon Inti|Swarm of Scarabs|Sword of Dragon's Soul|Synchro Blast Wave|Synchro Deflector|Telepathic Power|The Six Samurai - Irou|The Six Samurai - Zanji|Thousand Knives|Thousand Needles|Thousand-Eyes Restrict|Throwstone Unit|Trap Hole|Treacherous Trap Hole|Tri-Blaze Accelerator|Tribute to the Doomed|Trojan Blast|Turbo Booster|Turbo Cannon|Two Thousand Needles|Underground Arachnid|Vanquishing Light|Vicious Claw|Viser Des|Widespread Ruin|YZ-Tank Dragon|Yomi Ship|Yubel - The Ultimate Nightmare|Zaborg the Thunder Monarch","steal":"Alien Brain|Alien Hypno|Aussa the Earth Charmer|Brain Control|Brain Jacker|Brainwashing Beam|Change of Heart|Chthonian Polymer|Creature Swap|Dark Necrofear|Dharc the Dark Charmer|Doomkaiser Dragon|Dragon Manipulator|Earthbound Immortal Uru|Electric Virus|Enemy Controller|Eria the Water Charmer|Falling Down|Goyo Guardian|Hiita the Fire Charmer|Informer Spider|Intercept|Interplanetary Invader A|Jowls of Dark Demise|Lava Golem|Magical Arm Shield|Marionette Mite|Mark of the Rose|Mass Hypnosis|Mind Control|Mutant Mindmaster|Mystic Box|Possessed Dark Soul|Puppet Plant|Rafflesia Seduction|Reptilianne Viper|Reshef the Dark Being|Shadow Tamer (Archfiend)|Snatch Steal|Synchro Control|Tragoedia|Tuner's Scheme|Union Rider|Wynn the Wind Charmer","revival":"Agido|Alien Ammonite|Apocatequil|Arcanite Magician Assault Mode|Archfiend's Roar|Armored Axon Kicker|Assault Revival|Athena|Autonomous Action Unit|Backs to the Wall|Battery Charger|Beast of the Pharaoh|Black Garden|Black Salvo|Blackwing - Blizzard the Far North|Blazewing Butterfly|Bone Temple Block|Book of Life|Branch!|Call of the Haunted|Call of the Reaper|Chimera the Flying Mythical Beast|Cloudian - Turbulence|Cocoon Party|Cocoon Rebirth|Cocoon Veil|Code A Ancient Ruins|Colossal Fighter|Colossal Fighter Assault Mode|Core Reinforcement|Crystal Abundance|Cunning of the Six Samurai|Cyborg Doctor|Dark Bug|Dark Horus|Debris Dragon|Decoy Dragon|Descending Lost Star|Destiny HERO - Captain Tenacious|Destiny HERO - Dreadmaster|Destiny HERO - Fear Monger|Dimension Fusion|Doom Shaman|Doomkaiser Dragon Assault Mode|Elemental HERO Necroid Shaman|Emergency Assistance|Falchion Beta|Fire Ant Ascator|Fortune Lady Dark|Fossil Excavation|Fulfillment of the Contract|Fushioh Richie|Gaia Plate the Earth Giant|Gateway of the Six|Gateway to Dark World|Give and Take|Gladiator Beast Darius|Gottoms' Emergency Call|Gravekeeper's Chief|Hyper Psychic Blaster Assault Mode|Hysteric Party|Ido the Supreme Magical Force|Il Blud|Infernity Force|Iron Chain Repairman|Jinzo - Returner|Junk Box|Junk Synchron|Kinka-byo|Lava Dragon|Level Modulation|Limit Reverse|Lord Poison|Lumina, Lightsworn Summoner|Machine Assembly Line|Majestic Red Dragon|Majestic Star Dragon|Mezuki|Miracle Fertilizer|Miracle Restoring|Mokey Mokey King|Monster Reborn|Moon Dragon Quilla|Morphtronic Map|O - Oversoul|Ojama Country|Paladin of the Cursed Dragon|Phoenix Gearfried|Plant Food Chain|Premature Burial|Raging Cloudian|Re-Fusion|Red Dragon Archfiend Assault Mode|Red-Eyes Darkness Metal Dragon|Red-Eyes Wyvern|Rekindling|Return from the Different Dimension|Return of the Six Samurai|Revival of the Immortals|Rite of Spirit|Seed of Flame|Silent Doom|Skyscraper 2 - Hero City|Spell Striker|Spirit Caller|Spirit of the Pharaoh|Spiritual Earth Art - Kurogane|Spyder Spider|Stardust Dragon Assault Mode|Summon Cloud|Sun Dragon Inti|Supersonic Skull Flame|Supervise|Swing of Memories|Symbols of Duty|Telekinetic Power Well|The Creator|The Dark Creator|The Puppet Magic of Dark Ruler|The Shallow Grave|The World Tree|Treeborn Frog|Ultimate Ancient Gear Golem|Vampire Genesis|Van'Dalgyon the Dark Dragon Lord|Vanguard of the Dragon|Variety Comes Out|Victoria|Wicked Rebirth|XX-Saber Faultroll|XX-Saber Fulhelmknight|Zombie Master","extender":"Alien Dog|Allure Queen LV3|Allure Queen LV5|Ancient Fairy Dragon|Ancient Gear|Arcana Force III - The Empress|Archlord Kristya|Armed Dragon LV3|Armed Dragon LV5|Avalanching Aussa|Batteryman Charger|Beast Machine King Barbaros Ür|Bicular|Blackwing - Blizzard the Far North|Blackwing - Bora the Spear|Blackwing - Gale the Whirlwind|Blackwing - Sirocco the Dawn|Blackwing - Vayu the Emblem of Honor|Blazing Hiita|Chrysalis Chicky|Chrysalis Dolphin|Chrysalis Larva|Chrysalis Mole|Chrysalis Pantail|Chrysalis Pinny|Commander Covington|Cross Porter|Cyber Dinosaur|Cyber Dragon|Dark Grepher|Dark Lucius LV4|Dark Lucius LV6|Debris Dragon|Decayed Commander|Deep Sea Diva|Destiny HERO - Disk Commander|Destiny HERO - Malicious|Doom Shaman|Emergency Teleport|Geartown|Gemini Scorpion|Gigantes|Gigaplant|Gilasaurus|Goka, the Pyre of Malice|Gorz the Emissary of Darkness|Grandmaster of the Six Samurai|Great Dezard|Great Shogun Shien|Guardian Eatos|Guardian of Order|Hand of Nephthys|Hardened Armed Dragon|Horus the Black Flame Dragon LV4|Horus the Black Flame Dragon LV6|Ice Master|Il Blud|Instant Fusion|Izanagi|Jester Confit|Junk Synchron|Kaibaman|Knight of the Red Lotus|Last Will|Level Warrior|Lonefire Blossom|Machina Soldier|Magical Exemplar|Marauding Captain|Mausoleum of the Emperor|Morphtronic Cameran|Morphtronic Scopen|Mystic Swordsman LV4|Neo-Parshath, the Sky Paladin|Ogre of the Scarlet Sorrow|Ojama Red|One for One|Oracle of the Sun|Paladin of White Dragon|Peten the Dark Clown|Phantom Dragon|Phoenixian Seed|Pinch Hopper|Plaguespreader Zombie|Puppet King|Quickdraw Synchron|Raging Eria|Red-Eyes Darkness Metal Dragon|Rescue Cat|Silent Magician LV4|Silent Swordsman LV3|Silent Swordsman LV5|Skilled White Magician|Skull Conductor|Skull Flame|Spell Striker|Storming Wynn|Summon Reactor SK|Summoner Monk|Swap Frog|Sword Master|Test Tiger|The Agent of Creation - Venus|The Creator Incarnate|The Fiend Megacyber|The Thing in the Crater|The Tricky|Tragoedia|Tricular|Tualatin|Turbo Booster|Turbo Synchron|Turret Warrior|Twilight Rose Knight|Ultimate Insect LV1|Ultimate Insect LV3|Ultimate Insect LV5|Ultimate Offering|Vampiric Orchis|Van'Dalgyon the Dark Dragon Lord|Winged Kuriboh LV9|XX-Saber Gardestrike|Yubel - Terror Incarnate","beatstick":"Abyss Soldier|Airknight Parshath|Alien Shocktrooper|Alien Warrior|Ancient Gear Knight|Apocatequil|Archfiend General|Armed Sea Hunter|Armor Exe|Arsenal Bug|Assault Beast|Assault Mercenary|Asura Priest|Avenging Knight Parshath|Aztekipede, the Worm Warrior|Bazoo the Soul-Eater|Beast Striker|Berserk Gorilla|Black Veloci|Blackwing - Bora the Spear|Blackwing - Shura the Blue Flame|Blackwing - Sirocco the Dawn|Blackwing Armed Wing|Blade Knight|Blindly Loyal Goblin|Blizzard Dragon|Boar Soldier|Breaker the Magical Warrior|Brron, Mad King of Dark World|Cactus Bouncer|Cactus Fighter|Caius the Shadow Monarch|Card Trooper|Catoblepas and the Witch of Fate|Cave Dragon|Chainsaw Insect|Chiron the Mage|Cross-Sword Beetle|Crusader of Endymion|Crystal Beast Sapphire Pegasus|Cyber Dragon|Cyber Harpie Lady|D.D. Survivor|D.D. Warrior Lady|Dark Elf|Dark Valkyria|Dark Zebra|Destroyersaurus|Djinn Presider of Rituals|Don Zaloog|Doomcaliber Knight|Drill Warrior|Elemental HERO Captain Gold|Elemental HERO Neos Alius|Elemental HERO Stratos|Evil HERO Malicious Edge|Evocator Chevalier|Exarion Universe|Exodia Necross|Familiar-Possessed - Aussa|Familiar-Possessed - Eria|Familiar-Possessed - Hiita|Familiar-Possessed - Wynn|Flamvell Firedog|Flamvell Uruquizas|Flash Assailant|Fossil Tusker|Gaia Knight, the Force of Earth|Gaia Soul the Combustible Collective|Garoth, Lightsworn Warrior|Gearfried the Iron Knight|Gemini Lancer|Giant Kozaky|Giant Orc|Gigantes|Gigantic Cephalotus|Gladiator Beast Laquari|Goblin Attack Force|Goblin Elite Attack Force|Granadora|Gravekeeper's Spear Soldier|Gyaku-Gire Panda|Harpie Queen|Harvest Angel of Wisdom|Herald of Creation|Homunculus the Alchemic Being|Hydra Viper|Hysteric Fairy|Immortal Ruler|Indomitable Fighter Lei Lei|Infernal Dragon|Infernity Archfiend|Injection Fairy Lily|Jain, Lightsworn Paladin|Jinzo|Jirai Gumo|Junk Warrior|Koa'ki Meiru Beetle|Koa'ki Meiru Crusader|Koa'ki Meiru Drago|Koa'ki Meiru Gravirose|Koa'ki Meiru Guardian|Koa'ki Meiru Ice|Koa'ki Meiru Powerhand|Koa'ki Meiru Sea Panther|Koa'ki Meiru Urnight|Kunoichi|Kycoo the Ghost Destroyer|Machina Gearframe|Machina Sniper|Mad Archfiend|Mataza the Zapper|Max Warrior|Metabo-Shark|Mirage Dragon|Mobius the Frost Monarch|Mystic Swordsman LV4|Neo Space Pathfinder|Ninja Grandmaster Sasuke|Nitro Warrior|Nuvia the Wicked|Oxygeddon|Paladin of White Dragon|Paladin of the Cursed Dragon|Panther Warrior|Phantom of Chaos|Princess Curran|Princess Pikeru|Psychic Snail|Raiza the Storm Monarch|Rare Metal Dragon|Regenerating Mummy|Reptilianne Scylla|Rockstone Warrior|Ryu Kokki|Shadowknight Archfiend|Skull Conductor|Slate Warrior|Soul of Purity and Light|Spear Dragon|Spined Gillman|St. Joan|Steamroid|Sunlight Unicorn|Superalloy Beast Raptinus|Susa Soldier|Terrorking Archfiend|The Bistro Butcher|The Six Samurai - Zanji|The Unfriendly Amazon|Thunder King Rai-Oh|Thunder Nyan Nyan|Toon Gemini Elf|Toon Goblin Attack Force|Trap Eater|Tribe-Infecting Virus|Tuned Magician|Turbo Warrior|Vampire Lord|Victoria|Volcanic Rocket|Volcanic Slicer|Voltic Kong|Warrior of Atlantis|Wind Effigy|Winged Rhynos|Wulf, Lightsworn Beast|X-Saber Galahad|Zaborg the Thunder Monarch|Zeradias, Herald of Heaven|Zombie Mammoth|Zombie Master|Zombyra the Dark","hand_trap":"Battle Fader|Blackwing - Kalut the Moon Shadow|D.D. Crow|Gorz the Emissary of Darkness|Honest|Kuriboh|Tragoedia","wall":"Amazoness Fighter|Ambush Fangs|Arcana Force XIV - Temperance|Arcanite Magician Assault Mode|Archfiend of Gilfer|Armored Cybern|B.E.S. Tetran|Banisher of the Light|Battle Fader|Big Shield Gardna|Black Stego|Blackwing Armor Master|Book of Eclipse|Boot-Up Soldier - Dread Dynamo|Botanical Lion|Castle Gate|Catapult Turtle|Changing Destiny|Cloudian - Ghost Fog|Cocoon of Evolution|Consecrated Light|Criosphinx|Crystal Beast Emerald Tortoise|Crystal Pair|Curse of Anubis|Cyber Archfiend|Cyber Barrier Dragon|Cyber Valley|D - Fortune|D.D. Assailant|Dark Flare Knight|Dark Necrofear|Dark Red Enchanter|Dark Sage|Dark Spirit of the Silent|Defender, the Magical Knight|Depth Amulet|Des Dendle|Des Wombat|Despair from the Dark|Destiny HERO - Defender|Destiny HERO - Dreadmaster|Dimensional Prison|Disenchanter|Djinn Releaser of Rituals|Dragon Capture Jar|Dragon Ice|Dragon Queen of Tragic Endings|Dragon Seeker|Draining Shield|Dupe Frog|Earth Effigy|Earthquake|Elemental HERO Poison Rose|Elemental HERO Woodsman|Emissary of the Oasis|Emperor Sem|Exxod, Master of The Guard|Fiendish Chain|Flamvell Guard|Flying Saucer Muusik'i|Fortress Warrior|Fossil Dyna Pachycephalo|Fushioh Richie|G.B. Hunter|Gear Golem the Moving Fortress|Giant Axe Mummy|Gigastone Omega|Gladiator Beast Hoplomus|Gorz the Emissary of Darkness|Grapple Blocker|Grave Protector|Gravity Bind|Great Dezard|Guardian Sphinx|Half or Nothing|Harpie Lady Sisters|Harpie's Pet Dragon|Hedge Guard|Hino-Kagu-Tsuchi|Infernity Necromancer|Insect Neglect|Insect Queen|Javelin Beetle|Jenis, Lightsworn Mender|Kid Guard|Koa'ki Meiru Speeder|Krebons|Kuriboh|Kuribon|Legendary Jujitsu Master|Level Limit - Area B|Lightsworn Barrier|Magic Cylinder|Magic Hole Golem|Maiden of the Aqua|Manga Ryu-Ran|Marshmallon|Messenger of Peace|Mind Protector|Miracle Jurassic Egg|Moai Interceptor Cannons|Moisture Creature|Monk Fighter|Morphtransition|Morphtronic Boomboxen|Mutant Mindmaster|Necro Gardna|Negate Attack|Neo-Spacian Glow Moss|Neo-Spacian Twinkle Moss|No Entry!!|Obsidian Dragon|Offering to the Immortals|Oracle of the Sun|Phantom Beast Thunder-Pegasus|Prickle Fairy|Pumpking the King of Ghosts|Radiant Jeral|Rainbow Path|Reptilianne Gardna|Ritual Cage|Rocket Warrior|Rockstone Warrior|Royal Magical Library|Sakuretsu Armor|Sand Moth|Sauropod Brachion|Scapegoat|Scary Moth|Scrap-Iron Scarecrow|Scrubbed Raid|Serpentine Princess|Shark Cruiser|Shield Worm|Skull Guardian|Slip of Fortune|Spell Striker|Sphinx Teleia|Spider Egg|Spirit Barrier|Spirit Reaper|Stone Statue of the Aztecs|Summon Reactor SK|Super Junior Confrontation|Swords of Concealing Light|Swords of Revealing Light|Synchro Deflector|The Creator|The Forgiving Maiden|The Lady in Wight|Thousand-Eyes Jellyfish|Thousand-Eyes Restrict|Threatening Roar|Throwstone Unit|Tornado Wall|Total Defense Shogun|Truckroid|Turret Warrior|Valkyrion the Magna Warrior|Victory Dragon|Waboku|Wall Shadow|Wall of Revealing Light|Winged Kuriboh|Witch Doctor of Sparta|X-Saber Galahad|Yamata Dragon|Yubel|Yubel - Terror Incarnate|Yubel - The Ultimate Nightmare|Zeman the Ape King|Zero Gardna","burn":"Abare Ushioni|Amazoness Archer|Ameba|Ancient Gear Cannon|Ancient Gear Explosive|Ancient Gear Tank|Andro Sphinx|Anti-Aircraft Flower|Armory Arm|Athena|Attack and Receive|Backfire|Bad Reaction to Simochi|Barrel Behind the Door|Black Pendant|Blast Asmodian|Blast Held by a Tribute|Blast Sphere|Blasting the Ruins|Bowganian|Brutal Potion|Burning Skull Head|Caius the Shadow Monarch|Cannon Soldier|Cannon Soldier MK-2|Castle Gate|Catapult Turtle|Ceasefire|Cemetary Bomb|Chain Detonation|Chain Strike|Change of Hero - Reflector Ray|Chaos Burst|Chaos Emperor Dragon - Envoy of the End|Clay Charge|Cloudian - Poison Cloud|Cobra Jar|Coffin Seller|Cyber Summon Blaster|Cyberdark Keel|Cyclone Boomerang|D - Chain|D.D. Dynamite|Dark Eradicator Warlock|Dark Room of Nightmare|Dark Strike Fighter|Darkblaze Dragon|Des Koala|Des Volstgalph|Destiny End Dragoon|Destiny HERO - Dunker|Destruction Ring|Destructive Draw|Detonator Circle A|Divine Dragon - Excelion|Doppelganger|Dora of Fate|Dragon's Gunfire|Earthbound Immortal Aslla piscu|Earthbound Immortal Ccapac Apu|Earthbound Immortal Chacu Challhua|Ebon Magician Curran|Edge Hammer|Elemental HERO Flame Wingman|Elemental HERO Lady Heat|Elemental HERO Shining Flare Wingman|Elephant Statue of Disaster|Everliving Underworld Cannon|Evil Blast|Evil HERO Infernal Sniper|Evil Thorn|Exploder Dragonwing|Exxod, Master of The Guard|Final Flame|Fire Darts|Fire Princess|Fire Sorcerer|Fire Trooper|Flame Spirit Ignis|Flamvell Commando|Flamvell Dragnov|Flying Fortress SKY FIRE|Fortune Lady Earth|Fortune Lady Fire|Fossil Tusker|Fuhma Shuriken|Full Salvo|Gallis the Star Beast|Gem Flash Energy|Giant Germ|Gladiator Beast Gaiodiaz|Goblin Thief|Grand Convergence|Grave Ohja|Gravekeeper's Cannonholder|Gravekeeper's Curse|Graverobber's Retribution|Hamon, Lord of Striking Thunder|Hate Buster|Hinotama|Hyper Psychic Blaster Assault Mode|Inferno|Inferno Fire Blast|Iron Chain Blaster|Iron Chain Repairman|Jenis, Lightsworn Mender|Jigen Bakudan|Jinzo - Lord|Judgment of Anubis|Junk Barrage|Just Desserts|KA-2 Des Scissors|King Pyron|Kozaky's Self-Destruct Button|Lady Assailant of Flames|Lava Golem|Legendary Black Belt|Linear Accelerator Cannon|Magic Cylinder|Magical Blast|Magical Explosion|Man-Thro' Tro'|Marshmallon|Mask of the Accursed|Masked Chopper|Mass Driver|Mecha Bunny|Mecha-Dog Marron|Memory Crusher|Meteor Flare|Meteor of Destruction|Minar|Mine Golem|Minefield Eruption|Minor Goblin Official|Mirage Tube|Misfortune|Morphtronic Clocken|Morphtronic Datatron|Natural Disaster|Needle Burrower|Neo-Spacian Aqua Dolphin|Neo-Spacian Marine Dolphin|Neos Force|Neos Wiseman|Nightmare Wheel|Nimble Musasabi|Nitro Unit|Ominous Fortunetelling|Ookazi|Paralyzing Chain|Phantom Beast Rock-Lizard|Phantom Skyblaster|Phoenixian Cluster Amaryllis|Poison Mummy|Poison of the Old Man|Princess Curran|Princess of Tsurugi|Psi-Curse|Pursuit Chaser|Rapid-Fire Magician|Reflect Bounder|Restructer Revolution|Ring of Destruction|Roar of the Earthbound Immortal|Rock Bombardment|Rose Tentacles|Royal Writ of Taxation|Secret Barrel|Seed Cannon|Seismic Crasher|Shadowpriestess of Ohm|Shinato, King of a Higher Plane|Skull Invitation|Solar Flare Dragon|Solar Ray|Soul of Fire|Sparks|Spell Reactor RE|Spell Shattering Arrow|Sphinx Teleia|Spirit Burner|Spiritual Fire Art - Kurenai|Stamping Destruction|Stealth Bird|Summon Reactor SK|Sun Dragon Inti|Super Conductor Tyranno|Supersonic Skull Flame|Synchronized Realm|Tempest Magician|The Agent of Judgment - Saturn|Thestalos the Firestorm Monarch|Thunder Crash|Token Feastevil|Toon Cannon Soldier|Trap Reactor Y FI|Tremendous Fire|Tri-Blaze Accelerator|Trojan Blast|Turbo Rocket|Tyler the Great Warrior|Type Zero Magic Crusher|Ultimate Baseball Kid|Updraft|Van'Dalgyon the Dark Dragon Lord|Venom Burn|Vicious Claw|Volcanic Doomfire|Volcanic Hammerer|Volcanic Queen|Volcanic Scattershot|Volcanic Slicer|Wave-Motion Cannon|White Potan|Winged Kuriboh LV10|Witch Doctor of Sparta|Woodland Sprite|Yubel|Yubel - Terror Incarnate|Yubel - The Ultimate Nightmare|Zoma the Spirit","hand_disruption":"Amazoness Chain Master|Appointer of the Red Lotus|Card Destruction|Cloudian - Altus|Confiscation|Crush Card Virus|D.D. Designator|Dangerous Machine Type-6|Dark Deal|Dark Red Enchanter|Deck Devastation Virus|Delinquent Duo|Don Zaloog|Dragged Down into the Grave|Dragon Queen of Tragic Endings|Drop Off|Eliminating the League|Eradicator Epidemic Virus|Exchange|Fengsheng Mirror|Fuh-Rin-Ka-Zan|Gambler of Legend|Gladiator Lash|Great Phantom Thief|Introduction to Gallantry|Jowgen the Spiritualist|Light of Judgment|Machina Fortress|Mazera DeVille|Mind Crush|Mind Haxorz|Mirage of Nightmare|Morphing Jar|Necklace of Command|Neo-Spacian Aqua Dolphin|Neo-Spacian Marine Dolphin|Reaper on the Nightmare|Reload|Robbin' Goblin|Secrets of the Gallant|Silpheed|Smoke Grenade of the Thief|Spell Vanishing|Spirit Reaper|Spiritual Water Art - Aoi|Terrible Deal|The Forceful Sentry|The Secret of the Bandit|Thestalos the Firestorm Monarch|Toon Gemini Elf|Trap Dustshoot|White Magical Hat|X-Saber Airbellum|X-Saber Urbellum|XX-Saber Gottoms","book":"Book of Moon|Tsukuyomi","searcher":"Ancient Fairy Dragon|Arcane Apprentice|Archfiend General|Arsenal Summoner|Assault Beast|Berfomet|Birdface|Black Whirlwind|Botanical Girl|Charge of the Light Brigade|Core Transport Unit|Cross Porter|D - Time|Dark General Freed|Dark Sage|Dark Scorpion - Meanae the Thorn|Destroyersaurus|Doctor Cranium|Dupe Frog|E - Emergency Call|Elemental HERO Captain Gold|Elemental HERO Stratos|Flamvell Dragnov|Flying Saucer Muusik'i|Fossil Dig|Freed the Matchless General|Fusion Sage|Gather Your Mind|Generation Shift|Gladiator Beast Samnite|Gladiator Beast Spartacus|Gladiator Proving Ground|Goblin Zombie|Gokipon|Gold Sarcophagus|Gravekeeper's Commandant|Green Gadget|Harpie Queen|Hecatrice|Hidden Armory|Infernity Archfiend|Iron Blacksmith Kotetsu|Jade Knight|Kid Guard|King of the Swamp|Koa'ki Meiru Boulder|Machina Defender|Machina Gearframe|Machina Peacekeeper|Manju of the Ten Thousand Hands|Morphtronic Forcefield|Morphtronic Remoten|Ocean's Keeper|Offering to the Immortals|Ojama Blue|Ojamagic|Oracle of the Sun|Oshaleon|Preparation of Rites|Rai-Mei|Rainbow Path|Raptor Wing Strike|Red Gadget|Reinforcement of the Army|Reptilianne Gardna|Sangan|Scarr, Scout of Dark World|Senju of the Thousand Hands|Sonic Bird|Spell Power Grasp|Sphere of Chaos|Summoner's Art|Swap Frog|Terraforming|The White Stone of Legend|Thunder Dragon|Toon Table of Contents|Violet Witch|Volcanic Shell|Warrior of Atlantis|Witch of the Black Forest|Woodland Archer|Worm Cartaros|XX-Saber Garsem|Yellow Gadget|Zeradias, Herald of Heaven","floodgate":"Ancient Gear Gadjiltron Dragon|Archlord Kristya|Banisher of the Radiance|Chain Energy|Cold Wave|Consecrated Light|Dimensional Fissure|Fossil Dyna Pachycephalo|Gravity Bind|Imperial Iron Wall|Jinzo|Jowgen the Spiritualist|King Tiger Wanghu|Koa'ki Meiru Drago|Kycoo the Ghost Destroyer|Lava Golem|Level Limit - Area B|Light-Imprisoning Mirror|Mask of Restrict|Messenger of Peace|Mirage Dragon|Necrovalley|Nightmare Wheel|Prohibition|Rivalry of Warlords|Royal Decree|Royal Oppression|Shadow-Imprisoning Mirror|Skill Drain|Soul Release|Spell Canceller|Thousand-Eyes Restrict|Thunder King Rai-Oh|Vanity's Fiend|Wall of Revealing Light|Xing Zhen Hu|Zombie World","flip":"4-Starred Ladybug of Doom|A Cat of Ill Omen|Alien Grey|An Owl of Luck|Armed Ninja|Arsenal Summoner|Aussa the Earth Charmer|Batteryman Micro-Cell|Big Eye|Bite Shoes|Bombardment Beetle|Brain Jacker|Bubonic Vermin|Castle of Dark Illusions|Cobra Jar|Crimson Ninja|Crystal Seer|Cyber Jar|DUCKER Mobile Cannon|Dark Cat with White Tail|Dark Mimic LV1|Dark-Eyes Illusionist|Dekoichi the Battlechanted Locomotive|Des Feral Imp|Des Koala|Desertapir|Dharc the Dark Charmer|Dice Jar|Dimension Jar|Dragon Manipulator|Dragon Piper|Dummy Golem|Eria the Water Charmer|Fiber Jar|Fire Sorcerer|Gadget Arms|Gale Lizard|Gravekeeper's Guard|Gravekeeper's Spy|Gravitic Orb|Greenkappa|Guard Dog|Hade-Hane|Hane-Hane|Hiita the Fire Charmer|Hiro's Shadow Scout|Invader of the Throne|Iron Blacksmith Kotetsu|Jigen Bakudan|Jowls of Dark Demise|Lady Assailant of Flames|Machina Defender|Magical Merchant|Magical Plant Mandragola|Magician of Faith|Magnetic Mosquito|Man-Eater Bug|Mask of Darkness|Morphing Jar|Morphing Jar 2|Mysterious Guard|Needle Worm|Night Assailant|Nobleman-Eater Bug|Old Vindictive Magician|Parasite Paracide|Penguin Soldier|Phantom Cricket|Poison Mummy|Princess of Tsurugi|Rafflesia Seduction|Reaper of the Cards|Rigorous Reaver|Rinyan, Lightsworn Rogue|Ryko, Lightsworn Hunter|Searchlightman|Shadow Tamer (Archfiend)|Skelengel|Slate Warrior|Snowman Eater|Sonic Jammer|Spear Cretin|Spirit Caller|Summoner of Illusions|Super-Nimble Mega Hamster|Supply|The Immortal of Thunder|The Stern Mystic|Tornado Bird|Trap Master|Wall of Ivy|Weather Report|Whirlwind Weasel|White Ninja|Witch Doctor of Chaos|Worm Apocalypse|Worm Cartaros|Worm Dimikles|Wynn the Wind Charmer","mill":"Archfiend's Oath|Armageddon Knight|Aurkus, Lightsworn Druid|Card Destruction|Card Trooper|Celestia, Lightsworn Angel|Charge of the Light Brigade|Colossal Fighter Assault Mode|Conscription|Crystal Seer|Dark Grepher|Destiny HERO - Diamond Dude|Ehren, Lightsworn Monk|Elemental HERO Prisma|Enchanting Fitting Room|Featherizer|Fiend Comedian|Foolish Burial|Future Fusion|Garoth, Lightsworn Warrior|Glorious Illusion|Graceful Charity|Gragonith, Lightsworn Dragon|Hero Mask|Hidden Armory|Iron Chain Dragon|Jain, Lightsworn Paladin|Lightsworn Barrier|Lumina, Lightsworn Summoner|Lyla, Lightsworn Sorceress|Magical Merchant|Monster Gate|Morphing Jar 2|Needlebug Nest|Next to be Lost|Reasoning|Rock Bombardment|Ryko, Lightsworn Hunter|Scrap Recycler|Shire, Lightsworn Spirit|Skreech|Solar Recharge|Sunlight Unicorn|Swap Frog|Venom Shot","tuner":"Alien Ammonite|Arcane Apprentice|Black Salvo|Blackwing - Blizzard the Far North|Blackwing - Gale the Whirlwind|Blackwing - Mistral the Silver Shield|Blackwing - Vayu the Emblem of Honor|Chaos-End Master|Comrade Swordsman of Landstar|Copy Plant|Counselor Lily|Cryomancer of the Ice Barrier|Dark Resonator|Dark Tinker|Debris Dragon|Deep Sea Diva|Drill Synchron|Eccentric Boy|Emissary from Pandemonium|Fire Ant Ascator|Fishborg Blaster|Flamvell Guard|Flamvell Magician|Frequency Magician|Hanewata|Herald of Orange Light|Hyper Synchron|Iron Chain Coil|Junk Synchron|Jutte Fighter|Krebons|Magna Drago|Majestic Dragon|Mind Master|Mist Valley Shaman|Mist Valley Soldier|Morphtronic Remoten|Morphtronic Scopen|Nettles|Night's End Sorcerer|Nitro Synchron|Plaguespreader Zombie|Psychic Commander|Psychic Jumper|Quickdraw Synchron|Reptilianne Viper|Road Synchron|Rose, Warrior of Revenge|Royal Swamp Eel|Shiba-Warrior Taro|Sinister Sprocket|Stygian Security|Sunny Pixie|Supay|Sword Master|The White Stone of Legend|Torapart|Trap Eater|Turbo Rocket|Turbo Synchron|Twilight Rose Knight|Witch of the Black Rose|X-Saber Airbellum|XX-Saber Fulhelmknight","gy_effect":"Arcane Apprentice|Archfiend of Gilfer|Beast of the Pharaoh|Beiige, Vanguard of Dark World|Black Ptera|Blackwing - Vayu the Emblem of Honor|Botanical Girl|Broww, Huntsman of Dark World|Burning Algae|Cockroach Knight|Counselor Lily|Cross Porter|Dandylion|Dark Necrofear|Dark Nephthys|Dark Simorgh|Dark Verger|Deepsea Macrotrema|Destiny End Dragoon|Destiny HERO - Dasher|Destiny HERO - Departed|Destiny HERO - Fear Monger|Destiny HERO - Malicious|Djinn Cursenchanter of Rituals|Djinn Disserere of Rituals|Djinn Presider of Rituals|Djinn Prognosticator of Rituals|Djinn Releaser of Rituals|Dragon Queen of Tragic Endings|Dupe Frog|Electric Snake|Emissary of the Afterlife|Fishborg Blaster|Flamvell Dragnov|Fox Fire|Genesis Dragon|Goldd, Wu-Lord of Dark World|Gren, Tactician of Dark World|Hyper Synchron|Infernal Dragon|Informer Spider|Jinzo - Returner|Kahkki, Guerilla of Dark World|Kryuel|Level Eater|Machina Fortress|Magicat|Makyura the Destructor|Malice Doll of Demise|Manticore of Darkness|Masked Beast Des Gardius|Mezuki|Necro Gardna|Nitro Synchron|Oyster Meister|Peten the Dark Clown|Phoenixian Cluster Amaryllis|Pixie Knight|Plaguespreader Zombie|Quillbolt Hedgehog|Radiant Jeral|Red-Eyes Wyvern|Reign-Beaux, Overlord of Dark World|Sacred Phoenix of Nephthys|Samsara Lotus|Sangan|Shield Warrior|Shiny Black C|Sillva, Warlord of Dark World|Sinister Serpent|Sinister Sprocket|Skull-Mark Ladybug|Spear Cretin|Stardust Dragon Assault Mode|Stardust Xiaolong|Sunny Pixie|Supay|Supersonic Skull Flame|The Immortal Bushi|The Immortal of Thunder|The Unhappy Maiden|The White Stone of Legend|Totem Dragon|Treeborn Frog|Tuningware|Vampire Lord|Volcanic Counter|Volcanic Scattershot|Witch of the Black Forest|Wulf, Lightsworn Beast|Zeta Reticulant","floater":"Card Trooper|Dandylion|Elemental HERO Absolute Zero|Flying Kamakiri 1|Giant Germ|Giant Rat|Goblin Zombie|Howling Insect|Hyena|Machina Peacekeeper|Masked Dragon|Mother Grizzly|Mystic Tomato|Nimble Momonga|Nova Summoner|Pyramid Turtle|Sangan|Shien's Footsoldier|Shining Angel|Stygian Security|Troop Dragon|UFO Turtle|Warrior Lady of the Wasteland|XX-Saber Emmersblade","fodder":"Arcana Force VI - The Lovers|Arcana Force XVIII - The Moon|Bamboo Scrap|Black Garden|Blockman|Blue Thunder T-45|Cactus Fighter|Cloning|Cloudian - Sheep Cloud|Cobra Jar|Damage Translation|Dandylion|Des Dendle|Destiny HERO - Double Dude|Destiny HERO - Malicious|Double Coston|Earth Effigy|Exiled Force|Fiend's Sanctuary|Fiendish Engine Omega|Fires of Doomsday|Flame Ruler|Gellenduo|Goka, the Pyre of Malice|Grinder Golem|Horseytail|Insect Queen|Jam Breeding Machine|Kaiser Sea Horse|Lekunga|Limit Impulse|Lord British Space Fighter|Metabo Globster|Multiplication of Ants|Multiply|Mystik Wok|Nightmare Archfiends|Offering to the Immortals|Ojama Trio|Oyster Meister|Phantasmal Martyrs|Phantom Skyblaster|Physical Double|Raviel, Lord of Phantasms|Regenerating Rose|Reptilianne Spawn|Revival Gift|Rockstone Warrior|Sangan|Scapegoat|Seed of Flame|Sinister Seeds|Sinister Serpent|Soul Exchange|Spider Egg|Statue of the Wicked|Stray Lambs|Substitoad|Synthetic Seraphim|Thunder Dragon|Token Feastevil|Totem Dragon|Treeborn Frog|Tricky Spell 4|Vicious Claw|Victory Viper XX03|Wall of Ivy|Wild Fire|Wind Effigy|Worm Bait|Zeta Reticulant","draw":"7|Accumulated Fortune|Advance Draw|Airknight Parshath|Alchemy Cycle|Alien Grey|Allure of Darkness|Arcane Barrier|Assault Teleport|At One With the Sword|Avatar of The Pot|Batteryman Micro-Cell|Bee List Soldier|Blizzed, Defender of the Ice Barrier|Bountiful Artemis|Break! Draw!|Broww, Huntsman of Dark World|Card Trader|Cards of Consonance|Chaos Greed|Common Charity|Convert Contact|Core Compression|Cup of Ace|Cyber Archfiend|Cyber Jar|Cyber Valley|Dangerous Machine Type-6|Dark Mimic LV1|Dark Mimic LV3|Dark Spirit Art - Greed|Darknight Parshath|Defense Draw|Dekoichi the Battlechanted Locomotive|Des Lacooda|Destiny Draw|Destiny HERO - Diamond Dude|Destiny HERO - Disk Commander|Diamond-Dust Cyclone|Electric Snake|Evil HERO Infernal Prodigy|Fifth Hope|Fish Depth Charge|Flame Ogre|Fortune Lady Water|Fortune's Future|Fragrance Storm|Garoth, Lightsworn Warrior|Gemini Imps|Gemini Spark|Gladiator Beast's Respite|Gladiator's Return|Golden Bamboo Sword|Good Goblin Housekeeping|Graceful Charity|Greed Grado|Guard Penalty|Heart of the Underdog|Heavy Slump|Helping Robo for Combat|Hero Medal|Iris, the Earth Mother|Ivy Shackles|Jar of Greed|Kuraz the Light Monarch|Legacy of Yata-Garasu|Lighten the Load|Lucky Chance|Lucky Cloud|Lucky Iron Axe|Lucky Pied Piper|Mad Reloader|Magic Planter|Majestic Mech - Senku|Masked Sorcerer|Mirage of Nightmare|Mirror of Oaths|Molten Zombie|Monster Recovery|Moray of Greed|Morphing Jar|Neo-Parshath, the Sky Paladin|Neo-Spacian Twinkle Moss|Nitro Synchron|Oilman|Pot of Avarice|Pot of Greed|Precious Cards from Beyond|Pride of the Weak|Psychic Overload|Reckless Greed|Rinyan, Lightsworn Rogue|Royal Firestorm Guards|Royal Magical Library|Sacred Crane|Scrap Recycler|Shutendoji|Six Samurai United|Skelengel|Sky Scourge Norleras|Solar Recharge|Space Gift|Spiral Spear Strike|Spirit of the Six Samurai|Supercharge|Tempest Magician|Tethys, Goddess of Light|The Agent of Wisdom - Mercury|The Beginning of the End|Tongue Twister|Toon Masked Sorcerer|Trade-In|Treasure Map|Trojan Gladiator Beast|Tuningware|Upstart Goblin|Vengeful Shinobi|Vortex Trooper|Witch of the Black Rose|X-Saber Axel|Yamata Dragon","recruiter":"Blackwing - Shura the Blue Flame|Deep Sea Diva|Flying Kamakiri 1|Giant Germ|Giant Rat|Gravekeeper's Spy|Howling Insect|Hyena|Last Will|Lonefire Blossom|Machina Armored Unit|Masked Dragon|Monster Gate|Mother Grizzly|Mystic Tomato|Nimble Momonga|Nova Summoner|One for One|Pyramid Turtle|Reasoning|Rescue Cat|Shien's Footsoldier|Shining Angel|Stygian Security|Substitoad|Summoner Monk|Super Solar Nutrient|Super-Nimble Mega Hamster|Troop Dragon|UFO Turtle|Warrior Lady of the Wasteland|XX-Saber Emmersblade","recursion":"A Feather of the Phoenix|Ambulanceroid|Beckoning Light|Behemoth the King of All Animals|Burial from a Different Dimension|Dark Magician of Chaos|Dimensional Alchemist|Drill Warrior|Elemental HERO Ocean|Genesis Dragon|Gladiator Beast Equeste|Hero Blast|Izanami|Koa'ki Meiru Crusader|Lich Lord, King of the Underworld|Magician of Faith|Mask of Darkness|Mind Trust|Moja|Monster Reincarnation|Morphtronic Remoten|Night Assailant|Pot of Avarice|Preparation of Rites|Quick Charger|Return Zombie|Salvage|Sinister Serpent|Skull Flame|Spell Reproduction|Spirit Force|The Transmigration Prophecy|XX-Saber Ragigura","buff":"A Legendary Ocean|Big Bang Shot|Blackwing - Gale the Whirlwind|Blackwing - Kalut the Moon Shadow|Forbidden Chalice|Honest|Limiter Removal|Megamorph|Shrink|Skyscraper|Solidarity|Soul of Purity and Light|United We Stand","summon_enabler":"Advanced Ritual Art|Ascending Soul|Black Illusion Ritual|Black Luster Ritual|Black Magic Ritual|Branch!|Chain Material|Chthonian Polymer|Commencement Dance|Contract with the Abyss|Contract with the Dark Master|Curse of the Masked Beast|Cyber-Stein|Cyberdark Impact!|Dark Calling|Dark Fusion|De-Fusion|Doriado's Blessing|Dragon's Mirror|Earth Chant|Emblem of the Awakening|End of the World|Final Ritual of the Ancients|Fortress Whale's Oath|Fusion Gate|Fusion Recovery|Fusion Sage|Future Fusion|Garma Sword Oath|Hamburger Recipe|Incandescent Ordeal|Instant Fusion|Javelin Beetle Pact|Metamorphosis|Miracle Fusion|NEX|Non-Fusion Area|Novox's Prayer|Overload Fusion|Polymerization|Power Bond|Revival of Dokurorider|Revoke Fusion|Ritual Buster|Ritual Foregone|Ritual of Destruction|Ritual of Grace|Samsara|Shinato's Ark|Skilled Dark Magician|Super Polymerization|Synthesis Spell|Turtle Oath|War-Lion Ritual|White Dragon Ritual|Zera Ritual","position_change":"Enemy Controller|Gravekeeper's Assailant","battle_recruiter":"Flying Kamakiri 1|Giant Germ|Giant Rat|Gladiator Beast Murmillo|Gladiator Beast Retiari|Gladiator Beast Secutor|Howling Insect|Hyena|Masked Dragon|Mother Grizzly|Mystic Tomato|Nimble Momonga|Nova Summoner|Pyramid Turtle|Shien's Footsoldier|Shining Angel|Stygian Security|Troop Dragon|UFO Turtle|Warrior Lady of the Wasteland|XX-Saber Emmersblade"},"goat":{"draw":"7|Airknight Parshath|Avatar of The Pot|Chaos Greed|Cyber Jar|Dark Mimic LV1|Dark Mimic LV3|Dekoichi the Battlechanted Locomotive|Des Lacooda|Electric Snake|Good Goblin Housekeeping|Graceful Charity|Heart of the Underdog|Heavy Slump|Helping Robo for Combat|Jar of Greed|Lighten the Load|Masked Sorcerer|Mirage of Nightmare|Molten Zombie|Monster Recovery|Morphing Jar|Pot of Greed|Precious Cards from Beyond|Reckless Greed|Royal Magical Library|Sacred Crane|Spiral Spear Strike|The Agent of Wisdom - Mercury|Toon Masked Sorcerer|Upstart Goblin|Yamata Dragon","mill":"Archfiend's Oath|Card Destruction|Enchanting Fitting Room|Graceful Charity|Magical Merchant|Monster Gate|Morphing Jar #2|Reasoning|Rock Bombardment","mass_removal":"4-Starred Ladybug of Doom|7|A Wingbeat of Giant Dragon|Acid Rain|Anti Raigeki|Archlord Zerato|Armed Dragon LV7|Big Wave Small Wave|Blast Held by a Tribute|Blind Destruction|Burst Breath|Burst Stream of Destruction|Byser Shock|Card of Sanctity|Chain Destruction|Chaos Emperor Dragon - Envoy of the End|Chaos End|Chosen One|Cyber Jar|Dark Dust Spirit|Dark Hole|Dark Magic Attack|Dark Master - Zorc|Dark Mirror Force|Deck Devastation Virus|Destiny Board|Diffusion Wave-Motion|Disarmament|Dragon Piper|Elemental Burst|Eternal Rest|Exile of the Wicked|Final Destiny|Fuh-Rin-Ka-Zan|Fushioh Richie|Gatling Dragon|Giant Trunade|Gigantes|Great Dezard|Gryphon Wing|Gryphon's Feather Duster|Guardian Sphinx|Harpie's Feather Duster|Heavy Storm|Huge Revolution|Jigen Bakudan|Lady Ninja Yae|Legendary Flame Lord|Levia-Dragon - Daedalus|Lightning Vortex|Major Riot|Malice Dispersion|Mega Ton Magical Cannon|Minefield Eruption|Mirror Force|Mispolymerization|Moisture Creature|Needle Ceiling|Ocean Dragon Lord - Neo-Daedalus|Ojama Delta Hurricane!!|Raigeki|Really Eternal Rest|Reversal Quiz|Sacred Phoenix of Nephthys|Sand Gambler|Special Hurricane|Spell Purification|Spell Vanishing|Swords of Concealing Light|The First Sarcophagus|The Law of the Normal|Thousand Energy|Thunder Crash|Time Wizard|Token Feastevil|Token Thanksgiving|Torrential Tribute|Tragedy|Triangle Power|Tribe-Infecting Virus","spot_backrow":"Arcane Archer of the Forest|Armed Ninja|Aswan Apparition|Breaker the Magical Warrior|Burning Beast|Chiron the Mage|Crimson Ninja|Curse of Royal|Dark Scorpion - Cliff the Trap Remover|De-Spell|Driving Snow|Dust Tornado|Fairy Guardian|Freed the Matchless General|Freezing Beast|Gust|Mobius the Frost Monarch|Mystical Space Typhoon|Nobleman of Extermination|Nubian Guard|Orca Mega-Fortress of Darkness|Phoenix Wing Wind Blast|Raigeki Break|Rod of Silence - Kay'est|Spiritualism|Stamping Destruction|Swarm of Locusts|XY-Dragon Cannon|XZ-Tank Cannon","steal":"Aussa the Earth Charmer|Brain Control|Brain Jacker|Change of Heart|Creature Swap|Dark Necrofear|Dragon Manipulator|Enemy Controller|Eria the Water Charmer|Falling Down|Hiita the Fire Charmer|Jowls of Dark Demise|Lava Golem|Mind Control|Possessed Dark Soul|Rafflesia Seduction|Reshef the Dark Being|Shadow Tamer|Snatch Steal|Union Rider|Wynn the Wind Charmer","spot_monster":"Abyss Soldier|Armed Dragon LV5|Barrel Dragon|Black Luster Soldier - Envoy of the Beginning|Blade Rabbit|Blast Magician|Blowback Dragon|Book of Life|Bottomless Shifting Sand|Bottomless Trap Hole|Chaos Sorcerer|Compulsory Evacuation Device|Continuous Destruction Punch|Crass Clown|Cross Counter|D.D. Assailant|D.D. Warrior Lady|Dark Core|Dark Master - Zorc|Des Kangaroo|Destruction Punch|Destruction Ring|Disc Fighter|Divine Wrath|Dragon Seeker|Elemental HERO Thunder Giant|Exiled Force|Freed the Brave Wanderer|Gale Lizard|Gearfried the Swordmaster|Getsu Fuhma|Golem Sentry|Gravekeeper's Guard|Guardian Ceal|Guardian Statue|Hammer Shot|Horn of Heaven|Judgment of Anubis|Kaiser Glider|Kaminote Blow|Kryuel|Legendary Jujitsu Master|Magical Marionette|Man-Eater Bug|Medusa Worm|Michizure|Mysterious Guard|Mystic Swordsman LV2|Mystic Swordsman LV4|Mystic Swordsman LV6|Needle Wall|Newdoria|Night Assailant|Ninja Grandmaster Sasuke|Nobleman of Crossout|Offerings to the Doomed|Old Vindictive Magician|Orca Mega-Fortress of Darkness|Order to Charge|Paladin of White Dragon|Phoenix Wing Wind Blast|Pole Position|Raigeki Break|Relinquished|Ring of Destruction|Roulette Barrel|Ryu Kokki|Sakuretsu Armor|Sasuke Samurai|Skull Lair|Smashing Ground|Swarm of Scarabs|Sword of Dragon's Soul|Thousand Knives|Thousand Needles|Thousand-Eyes Restrict|Throwstone Unit|Trap Hole|Tribute to the Doomed|Two Thousand Needles|Widespread Ruin|YZ-Tank Dragon|Yomi Ship|Zaborg the Thunder Monarch","burn":"Abare Ushioni|Amazoness Archer|Ameba|Andro Sphinx|Anti-Aircraft Flower|Attack and Receive|Backfire|Bad Reaction to Simochi|Barrel Behind the Door|Black Pendant|Blast Held by a Tribute|Blasting the Ruins|Bowganian|Cannon Soldier|Catapult Turtle|Ceasefire|Cemetary Bomb|Chaos Emperor Dragon - Envoy of the End|Cobra Jar|Coffin Seller|D.D. Dynamite|Dark Room of Nightmare|Des Koala|Des Volstgalph|Destruction Ring|Dora of Fate|Dragon's Gunfire|Elemental HERO Flame Wingman|Elephant Statue of Disaster|Final Flame|Fire Princess|Fire Sorcerer|Fuhma Shuriken|Giant Germ|Goblin Thief|Grave Ohja|Gravekeeper's Cannonholder|Gravekeeper's Curse|Graverobber's Retribution|Hinotama|Inferno|Inferno Fire Blast|Jigen Bakudan|Judgment of Anubis|Just Desserts|KA-2 Des Scissors|Kozaky's Self-Destruct Button|Lady Assailant of Flames|Lava Golem|Legendary Black Belt|Magic Cylinder|Man-Thro' Tro'|Mask of the Accursed|Mass Driver|Mecha-Dog Marron|Meteor of Destruction|Minar|Mine Golem|Minefield Eruption|Minor Goblin Official|Needle Burrower|Nightmare Wheel|Nitro Unit|Ominous Fortunetelling|Ookazi|Poison Mummy|Poison of the Old Man|Princess of Tsurugi|Reflect Bounder|Restructer Revolution|Ring of Destruction|Rock Bombardment|Secret Barrel|Shinato, King of a Higher Plane|Skull Invitation|Solar Flare Dragon|Solar Ray|Sparks|Sphinx Teleia|Stamping Destruction|Stealth Bird|The Agent of Judgment - Saturn|Thestalos the Firestorm Monarch|Thunder Crash|Token Feastevil|Toon Cannon Soldier|Tremendous Fire|Type Zero Magic Crusher|Ultimate Baseball Kid|Wave-Motion Cannon|Woodland Sprite","beatstick":"Abyss Soldier|Airknight Parshath|Armor Exe|Arsenal Bug|Asura Priest|Bazoo the Soul-Eater|Berserk Gorilla|Black Skull Dragon|Blade Knight|Blindly Loyal Goblin|Boar Soldier|Breaker the Magical Warrior|Cave Dragon|Chiron the Mage|Cipher Soldier|Cyber Harpie Lady|D.D. Survivor|D.D. Warrior Lady|Dark Elf|Dark Zebra|Don Zaloog|Exodia Necross|Fiend Skull Dragon|Flash Assailant|Gagagigo|Gaia Soul the Combustible Collective|Gearfried the Iron Knight|Giant Orc|Gigantes|Goblin Attack Force|Granadora|Gyaku-Gire Panda|Homunculus the Alchemic Being|Hysteric Fairy|Injection Fairy Lily|Jinzo|Jirai Gumo|Kycoo the Ghost Destroyer|Master of Oz|Mataza the Zapper|Mobius the Frost Monarch|Mystic Swordsman LV4|Ninja Grandmaster Sasuke|Nuvia the Wicked|Paladin of White Dragon|Rare Metal Dragon|Regenerating Mummy|Ryu Kokki|Shadowknight Archfiend|Slate Warrior|Spear Dragon|St. Joan|Susa Soldier|Terrorking Archfiend|The Bistro Butcher|The Unfriendly Amazon|Thousand Dragon|Thunder Nyan Nyan|Toon Gemini Elf|Toon Goblin Attack Force|Tribe-Infecting Virus|Twin-Headed Thunder Dragon|Vampire Lord|Zaborg the Thunder Monarch|Zombyra the Dark","boss":"Airknight Parshath|Black Luster Soldier - Envoy of the Beginning|Chaos Emperor Dragon - Envoy of the End|Chaos Sorcerer|Dark Magician of Chaos|Exodia the Forbidden One|Jinzo|Sacred Phoenix of Nephthys|Thousand-Eyes Restrict|Vampire Lord","wall":"A Feint Plan|Amazoness Fighter|Array of Revealing Light|B.E.S. Big Core|Banisher of the Light|Big Shield Gardna|Burst Stream of Destruction|Catapult Turtle|Charm of Shabti|Cocoon of Evolution|Criosphinx|Curse of Anubis|D.D. Assailant|Dark Necrofear|Dark Sage|Dark Spirit of the Silent|Des Dendle|Des Wombat|Despair from the Dark|Different Dimension Dragon|Diffusion Wave-Motion|Dragon Capture Jar|Dragon Seeker|Draining Shield|Earthquake|Ekibyo Drakmord|Emissary of the Oasis|Exodia Necross|Fushioh Richie|Gear Golem the Moving Fortress|Giant Axe Mummy|Giant Soldier of Stone|Grave Protector|Gravity Bind|Great Dezard|Guardian Sphinx|Harpie Lady Sisters|Harpie's Pet Dragon|Hino-Kagu-Tsuchi|Inferno Fire Blast|Insect Barrier|Kaiser Glider|Kuriboh|Legendary Jujitsu Master|Level Limit - Area B|Magic Cylinder|Maiden of the Aqua|Manga Ryu-Ran|Mask of the Accursed|Messenger of Peace|Moai Interceptor Cannons|Moisture Creature|Monk Fighter|Paralyzing Potion|Prickle Fairy|Pumpking the King of Ghosts|Raregold Armor|Royal Magical Library|Sakuretsu Armor|Scapegoat|Serpentine Princess|Shadow Spell|Skull Guardian|Spellbinding Circle|Sphinx Teleia|Spirit Barrier|Spirit Reaper|Stone Statue of the Aztecs|Swords of Concealing Light|Swords of Revealing Light|The Creator|The Forgiving Maiden|The Regulation of Tribe|Thousand-Eyes Restrict|Threatening Roar|Throwstone Unit|Tornado Wall|Tribute Doll|Valkyrion the Magna Warrior|Vengeful Bog Spirit|Waboku|Wall Shadow|Wall of Revealing Light|Winged Kuriboh|Yamata Dragon","floodgate":"Chain Energy|Cold Wave|Dark Blade the Dragon Knight|Gravity Bind|Jinzo|Jowgen the Spiritualist|King Tiger Wanghu|Kycoo the Ghost Destroyer|Lava Golem|Level Limit - Area B|Mask of Restrict|Messenger of Peace|Necrovalley|Nightmare Wheel|Ojama King|Prohibition|Rivalry of Warlords|Royal Decree|Royal Oppression|Skill Drain|Soul Release|Spell Canceller|The Last Warrior from Another Planet|Thousand-Eyes Restrict|Wall of Revealing Light|Xing Zhen Hu","floater":"Dark Flare Knight|Flying Kamakiri #1|Giant Germ|Giant Rat|Howling Insect|Hyena|Masked Dragon|Mother Grizzly|Mystic Tomato|Nimble Momonga|Pyramid Turtle|Sangan|Shining Angel|Troop Dragon|UFO Turtle","searcher":"Arsenal Summoner|Birdface|Dark Sage|Dark Scorpion - Meanae the Thorn|Freed the Matchless General|Fusion Sage|Gather Your Mind|Iron Blacksmith Kotetsu|King of the Swamp|Manju of the Ten Thousand Hands|Reinforcement of the Army|Sangan|Senju of the Thousand Hands|Sonic Bird|Terraforming|Thunder Dragon|Toon Table of Contents|Witch of the Black Forest","gy_effect":"Burning Algae|Cockroach Knight|Dark Necrofear|Electric Snake|Emissary of the Afterlife|Fox Fire|Kryuel|Makyura the Destructor|Malice Doll of Demise|Manticore of Darkness|Peten the Dark Clown|Pixie Knight|Sacred Phoenix of Nephthys|Sangan|Sinister Serpent|Skull-Mark Ladybug|Spear Cretin|The Immortal of Thunder|The Unhappy Maiden|Vampire Lord|Witch of the Black Forest","fodder":"Cobra Jar|Des Dendle|Double Coston|Exiled Force|Flame Ruler|Jam Breeding Machine|Kaiser Sea Horse|Lekunga|Multiplication of Ants|Mystik Wok|Ojama Trio|Physical Double|Sangan|Scapegoat|Sinister Serpent|Soul Exchange|Statue of the Wicked|Stray Lambs|Thunder Dragon|Token Feastevil","hand_disruption":"Amazoness Chain Master|Card Destruction|Confiscation|D.D. Designator|Deck Devastation Virus|Delinquent Duo|Don Zaloog|Dragged Down into the Grave|Drop Off|Exchange|Fengsheng Mirror|Fuh-Rin-Ka-Zan|Great Phantom Thief|Jowgen the Spiritualist|Light of Judgment|Mazera DeVille|Mind Crush|Mind Haxorz|Mirage of Nightmare|Morphing Jar|Necklace of Command|Reaper on the Nightmare|Reload|Robbin' Goblin|Silpheed|Smoke Grenade of the Thief|Spell Vanishing|Spirit Reaper|The Forceful Sentry|The Secret of the Bandit|Thestalos the Firestorm Monarch|Toon Gemini Elf|Trap Dustshoot|White Magical Hat","negation":"A-Team: Trap Disposal Unit|Amplifier|Ancient Gear Beast|Anti Raigeki|Anti-Spell|Armor Break|Armored Glass|Bait Doll|Call of the Grave|Chaos Command Magician|Curse of Royal|Cursed Seal of the Forbidden Spell|Dark Balter the Terrible|Dark Paladin|Dark Ruler Ha Des|Darkbishop Archfiend|Desrook Archfiend|Divine Wrath|Element Doom|Element Saurus|Element Soldier|Fiend Skull Dragon|Fushioh Richie|Gora Turtle of Illusion|Gravekeeper's Watcher|Great Dezard|Gryphon Wing|Guardian Baou|Harpie Lady 2|Horn of Heaven|Horus the Black Flame Dragon LV8|Infernalqueen Archfiend|Jar Robber|Judgment of Anubis|Magic Drain|Magic Jammer|Maryokutai|Mid Shield Gardna|My Body as a Shield|Rare Metalmorph|Riryoku Field|Royal Oppression|Royal Surrender|Ryu Senshi|Seven Tools of the Bandit|Shadowknight Archfiend|Skull Archfiend of Lightning|Solemn Judgment|Sorcerer of Dark Magic|Spell Shield Type-8|Spell Vanishing|Spell-Stopping Statute|Terrorking Archfiend|The Dragon's Bead|Trap Jammer|Trap of Board Eraser|Tutan Mask|Twin-Headed Wolf|Vilepawn Archfiend|Wicked-Breaking Flamberge - Baou","book":"Book of Moon|Tsukuyomi","revival":"Agido|Archfiend's Roar|Autonomous Action Unit|Battery Charger|Book of Life|Call of the Haunted|Dimension Fusion|Fulfillment of the Contract|Fushioh Richie|Gravekeeper's Chief|Lord Poison|Miracle Restoring|Mokey Mokey King|Monster Reborn|Premature Burial|Re-Fusion|Return from the Different Dimension|Rite of Spirit|Spirit Caller|Spirit of the Pharaoh|The Creator|The Puppet Magic of Dark Ruler|The Shallow Grave|Vampire Genesis","protection":"King Dragun|My Body as a Shield|Spirit Barrier","recursion":"A Feather of the Phoenix|Beckoning Light|Behemoth the King of All Animals|Dark Magician of Chaos|Magician of Faith|Mask of Darkness|Monster Reincarnation|Night Assailant|Salvage|Sinister Serpent|Spell Reproduction","flip":"4-Starred Ladybug of Doom|A Cat of Ill Omen|An Owl of Luck|Armed Ninja|Arsenal Summoner|Aussa the Earth Charmer|Big Eye|Bite Shoes|Bombardment Beetle|Brain Jacker|Bubonic Vermin|Castle of Dark Illusions|Cobra Jar|Crimson Ninja|Cyber Jar|Dark Cat with White Tail|Dark Mimic LV1|Dekoichi the Battlechanted Locomotive|Des Feral Imp|Des Koala|Desertapir|Dice Jar|Dimension Jar|Dragon Manipulator|Dragon Piper|Dummy Golem|Eria the Water Charmer|Fiber Jar|Fire Sorcerer|Gale Lizard|Gravekeeper's Guard|Gravekeeper's Spy|Greenkappa|Hade-Hane|Hane-Hane|Hiita the Fire Charmer|Hiro's Shadow Scout|Invader of the Throne|Iron Blacksmith Kotetsu|Jigen Bakudan|Jowls of Dark Demise|Lady Assailant of Flames|Magical Merchant|Magical Plant Mandragola|Magician of Faith|Man-Eater Bug|Mask of Darkness|Morphing Jar|Morphing Jar #2|Mysterious Guard|Needle Worm|Night Assailant|Nobleman-Eater Bug|Old Vindictive Magician|Parasite Paracide|Penguin Soldier|Poison Mummy|Princess of Tsurugi|Rafflesia Seduction|Reaper of the Cards|Shadow Tamer|Slate Warrior|Sonic Jammer|Spear Cretin|Spirit Caller|Summoner of Illusions|Supply|The Immortal of Thunder|The Stern Mystic|Tornado Bird|Trap Master|Weather Report|White Ninja|Witch Doctor of Chaos|Wynn the Wind Charmer","recruiter":"Flying Kamakiri #1|Giant Germ|Giant Rat|Gravekeeper's Spy|Howling Insect|Hyena|Last Will|Masked Dragon|Monster Gate|Mother Grizzly|Mystic Tomato|Nimble Momonga|Pyramid Turtle|Reasoning|Rescue Cat|Shining Angel|Troop Dragon|UFO Turtle","summon_enabler":"Black Illusion Ritual|Black Luster Ritual|Commencement Dance|Contract with the Abyss|Contract with the Dark Master|Curse of the Masked Beast|Cyber-Stein|De-Fusion|Doriado's Blessing|Earth Chant|Final Ritual of the Ancients|Fusion Gate|Fusion Sage|Hamburger Recipe|Incandescent Ordeal|Metamorphosis|Novox's Prayer|Polymerization|Revival of Dokurorider|Shinato's Ark|Skilled Dark Magician|Turtle Oath|White Dragon Ritual","battle_recruiter":"Flying Kamakiri #1|Giant Germ|Giant Rat|Howling Insect|Hyena|Masked Dragon|Mother Grizzly|Mystic Tomato|Nimble Momonga|Pyramid Turtle|Shining Angel|Troop Dragon|UFO Turtle","position_change":"Enemy Controller","buff":"A Legendary Ocean|Axe of Despair|Big Bang Shot|Limiter Removal|Mage Power|Megamorph|United We Stand","extender":"Armed Dragon LV3|Armed Dragon LV5|Decayed Commander|Gigantes|Gilasaurus|Great Dezard|Hand of Nephthys|Horus the Black Flame Dragon LV4|Horus the Black Flame Dragon LV6|Kaibaman|Last Will|Marauding Captain|Mystic Swordsman LV4|Paladin of White Dragon|Peten the Dark Clown|Pinch Hopper|Rescue Cat|Silent Magician LV4|Silent Swordsman LV3|Silent Swordsman LV5|Skilled White Magician|The Agent of Creation - Venus|The Creator Incarnate|The Fiend Megacyber|The Thing in the Crater|Ultimate Insect LV1|Ultimate Insect LV3|Ultimate Insect LV5|Ultimate Offering|Vampiric Orchis","hand_trap":"Kuriboh"},"pc":{"spot_backrow":"Alien Telepath|Ancient Gear Engineer|Anteatereatingant|Arcane Archer of the Forest|Armed Ninja|Aswan Apparition|B.E.S. Tetran|Breaker the Magical Warrior|Burning Beast|Chiron the Mage|Cloudian - Acid Cloud|Crimson Ninja|Curse of Royal|Cyclone Blade|Dark Catapulter|Dark Scorpion - Cliff the Trap Remover|De-Spell|Desert Twister|Driving Snow|Dust Tornado|Elemental HERO Stratos|Elemental HERO Wild Wingman|Fairy Guardian|Freed the Matchless General|Freezing Beast|Gladiator Beast Bestiari|Gladiator Beast Octavius|Gladiator Beast's Battle Halberd|Gren, Tactician of Dark World|Gust|Icarus Attack|Magna-Slash Dragon|Mobius the Frost Monarch|Mystical Space Typhoon|Mystical Wind Typhoon|Nobleman of Extermination|Nubian Guard|Orbital Bombardment|Orca Mega-Fortress of Darkness|Phoenix Wing Wind Blast|Raigeki Break|Rain Storm|Raiza the Storm Monarch|Rod of Silence - Kay'est|Snipe Hunter|Spell Striker|Spiritualism|Stamping Destruction|Stealthroid|Swarm of Locusts|The Six Samurai - Kamon|The Six Samurai - Yaichi|Twister|Uria, Lord of Searing Flames|Victory Viper XX03|XY-Dragon Cannon|XZ-Tank Cannon","mass_removal":"4-Starred Ladybug of Doom|7|A Wingbeat of Giant Dragon|Acid Rain|Anti Raigeki|Archlord Zerato|Armed Dragon LV10|Armed Dragon LV7|Big Wave Small Wave|Blast Held by a Tribute|Blasting Fuse|Blind Destruction|Breath of Light|Burst Breath|Burst Return|Burst Stream of Destruction|Byser Shock|Card of Sanctity|Cell Explosion Virus|Chain Destruction|Chaos End|Chimeratech Overdragon|Chosen One|Contact|Crystal Abundance|Cyber Prima|Cyclone Boomerang|Dark Dust Spirit|Dark Magic Attack|Dark Master - Zorc|Dark Mirror Force|Deck Devastation Virus|Demise, King of Armageddon|Des Croaking|Destiny Board|Destiny HERO - Dreadmaster|Destruction Cyclone|Diffusion Wave-Motion|Disarmament|Doom Shaman|Dragon Piper|Elemental Burst|Elemental HERO Chaos Neos|Elemental HERO Magma Neos|Eliminating the League|Eradicator Epidemic Virus|Eternal Rest|Exile of the Wicked|Final Destiny|Firestorm Prominence|Flash of the Forbidden Spell|Fuh-Rin-Ka-Zan|Fushioh Richie|Gambler of Legend|Gatling Dragon|Giant Trunade|Gigantes|Gilford the Lightning|Grand Convergence|Great Dezard|Gryphon Wing|Gryphon's Feather Duster|Guardian Sphinx|Heavy Storm|Huge Revolution|Icarus Attack|Il Blud|Jigen Bakudan|Justi-Break|Karma Cut|Lady Ninja Yae|Last Day of Witch|Legendary Flame Lord|Levia-Dragon - Daedalus|Lightning Vortex|Major Riot|Malevolent Catastrophe|Malice Dispersion|Mega Ton Magical Cannon|Minefield Eruption|Mirror Force|Mispolymerization|Moisture Creature|Mormolith|Needle Ceiling|Ocean Dragon Lord - Neo-Daedalus|Ojama Delta Hurricane!!|Ojamuscle|Radiant Mirror Force|Radiant Spirit|Raging Earth|Rainbow Dragon|Really Eternal Rest|Reign-Beaux, Overlord of Dark World|Reversal Quiz|Sacred Phoenix of Nephthys|Sand Gambler|Silent Abyss|Sky Scourge Norleras|Special Hurricane|Spell Purification|Spell Vanishing|Straight Flush|Swift Birdman Joe|Swords of Concealing Light|System Down|The First Sarcophagus|The Law of the Normal|The Wicked Eraser|Thousand Energy|Thunder Crash|Time Wizard|Token Feastevil|Token Thanksgiving|Torrential Tribute|Tragedy|Triangle Power|Umbral Soul|Volcanic Doomfire|Volcanic Eruption|Volcanic Scattershot|Warrior Elimination|Weed Out|Wild Fire|Winged Kuriboh LV10","hand_disruption":"Amazoness Chain Master|Card Destruction|Cloudian - Altus|Crush Card Virus|D.D. Designator|Dark Deal|Deck Devastation Virus|Don Zaloog|Dragged Down into the Grave|Drop Off|Eliminating the League|Eradicator Epidemic Virus|Exchange|Fengsheng Mirror|Fuh-Rin-Ka-Zan|Gambler of Legend|Great Phantom Thief|Introduction to Gallantry|Jowgen the Spiritualist|Light of Judgment|Mazera DeVille|Mind Crush|Mind Haxorz|Morphing Jar|Necklace of Command|Neo-Spacian Aqua Dolphin|Neo-Spacian Marine Dolphin|Reaper on the Nightmare|Reload|Robbin' Goblin|Secrets of the Gallant|Silpheed|Smoke Grenade of the Thief|Spell Vanishing|Spirit Reaper|Spiritual Water Art - Aoi|Terrible Deal|The Secret of the Bandit|Thestalos the Firestorm Monarch|Toon Gemini Elf|Trap Dustshoot|White Magical Hat","negation":"A-Team: Trap Disposal Unit|Amplifier|Ancient City - Rainbow Ruins|Ancient Gear Beast|Anti Raigeki|Anti-Spell|Armor Break|Armored Glass|Bait Doll|Black Horn of Heaven|Call of the Grave|Chaos Command Magician|Counter Counter|Curse of Royal|Cursed Seal of the Forbidden Spell|Cyber Blader|Damage Polarizer|Dark Balter the Terrible|Dark Bribe|Dark Lucius LV4|Dark Lucius LV6|Dark Paladin|Dark Ruler Ha Des|Darkbishop Archfiend|Desrook Archfiend|Destiny HERO - Plasma|Disarm|Divine Wrath|Element Doom|Element Saurus|Element Soldier|Feather Wind|Fiend Skull Dragon|Forced Back|Fossil Excavation|Fushioh Richie|Fusion Guard|Gemini Imps|Gladiator Beast Heraklinos|Goblin Out of the Frying Pan|Gora Turtle of Illusion|Gravekeeper's Watcher|Great Dezard|Gryphon Wing|Guardian Baou|Harpie Lady 2|Herald of Green Light|Herald of Purple Light|Horn of Heaven|Horus the Black Flame Dragon LV8|Infernalqueen Archfiend|Jar Robber|Judgment of Anubis|Judgment of the Pharaoh|Light and Darkness Dragon|Magic Drain|Magic Jammer|Malfunction|Maryokutai|Mid Shield Gardna|My Body as a Shield|Parry|Pulling the Rug|Rare Metalmorph|Riryoku Field|Royal Oppression|Royal Surrender|Ryu Senshi|Seven Tools of the Bandit|Shadowknight Archfiend|Silent Insect|Skull Archfiend of Lightning|Sky Scourge Invicil|Snake Deity's Command|Solemn Judgment|Sorcerer of Dark Magic|Spell Shield Type-8|Spell Vanishing|Spell-Stopping Statute|Super-Electromagnetic Voltech Dragon|Terrorking Archfiend|The Dragon's Bead|Trap Jammer|Trap of Board Eraser|Tutan Mask|Twin-Headed Wolf|Vanity's Call|Vilepawn Archfiend|Wicked-Breaking Flamberge - Baou","spot_monster":"Abyss Soldier|Adhesive Explosive|Ancient Gear Fist|Anti-Fusion Device|Armed Dragon LV5|Barrel Dragon|Blade Rabbit|Blast Magician|Blast Sphere|Blaze Accelerator|Blowback Dragon|Book of Life|Bottomless Shifting Sand|Bottomless Trap Hole|Clay Charge|Cloudian - Cirrostratus|Cloudian - Poison Cloud|Compulsory Evacuation Device|Continuous Destruction Punch|Crass Clown|Cross Counter|Crush Card Virus|Cyber Laser Dragon|Cyberdark Edge|Cyberdark Horn|Cyberdark Keel|D - Counter|D.D. Assailant|D.D. Warrior|D.D. Warrior Lady|Dark Core|Dark Master - Zorc|Des Kangaroo|Destiny HERO - Doom Lord|Destruction Punch|Destruction Ring|Detonator Circle A|Dimensional Prison|Disc Fighter|Disciple of the Forbidden Spell|Divine Wrath|Dragon Seeker|Drillroid|Edge Hammer|Elemental HERO Darkbright|Elemental HERO Grand Neos|Elemental HERO Necroid Shaman|Elemental HERO Thunder Giant|Eliminating the League|Evil HERO Lightning Golem|Exiled Force|Exploder Dragon|Fissure|Flint Missile|Freed the Brave Wanderer|Frost and Flame Dragon|Gale Lizard|Gearfried the Swordmaster|Getsu Fuhma|Gladiator Beast Murmillo|Golem Sentry|Gravekeeper's Guard|Gravi-Crush Dragon|Guardian Ceal|Guardian Statue|Hammer Shot|Hero Counterattack|Horn of Heaven|Icarus Attack|Judgment of Anubis|Kahkki, Guerilla of Dark World|Kaiser Glider|Kaminote Blow|Karma Cut|Kryuel|Legendary Jujitsu Master|Magical Dimension|Magical Marionette|Man-Eater Bug|Medusa Worm|Michizure|Mysterious Guard|Mystic Box|Mystic Swordsman LV2|Mystic Swordsman LV4|Mystic Swordsman LV6|Nanobreaker|Needle Wall|Neo-Spacian Grand Mole|Newdoria|Night Assailant|Ninja Grandmaster Sasuke|Nobleman of Crossout|Offerings to the Doomed|Old Vindictive Magician|Orca Mega-Fortress of Darkness|Order to Charge|Paladin of White Dragon|Phoenix Wing Wind Blast|Pole Position|Pulling the Rug|Raigeki Break|Raiza the Storm Monarch|Razor Lizard|Release from Stone|Relinquished|Ritual Sealing|Roulette Barrel|Ryu Kokki|Sakuretsu Armor|Sasuke Samurai|Security Orb|Shield Crush|Skull Lair|Smashing Ground|Snipe Hunter|Soul Taker|Stealthroid|Swarm of Scarabs|Sword of Dragon's Soul|The Six Samurai - Irou|The Six Samurai - Zanji|Thousand Knives|Thousand Needles|Throwstone Unit|Trap Hole|Tri-Blaze Accelerator|Tribute to the Doomed|Trojan Blast|Two Thousand Needles|Widespread Ruin|YZ-Tank Dragon|Yomi Ship|Zaborg the Thunder Monarch","beatstick":"7 Colored Fish|Abyss Soldier|Airknight Parshath|Alien Shocktrooper|Alien Warrior|Ancient Gear Knight|Archfiend General|Archfiend Soldier|Armor Exe|Arsenal Bug|Asura Priest|Bazoo the Soul-Eater|Berserk Gorilla|Black Skull Dragon|Blade Knight|Blazing Inpachi|Blindly Loyal Goblin|Boar Soldier|Breaker the Magical Warrior|Brron, Mad King of Dark World|Card Trooper|Cave Dragon|Chainsaw Insect|Chiron the Mage|Cipher Soldier|Crystal Beast Sapphire Pegasus|Cyber Dragon|Cyber Harpie Lady|D.D. Survivor|D.D. Warrior Lady|Dark Blade|Dark Elf|Dark Zebra|Destroyersaurus|Don Zaloog|Doom Dozer|Dunames Dark Witch|Elemental HERO Captain Gold|Elemental HERO Neos Alius|Elemental HERO Stratos|Elemental HERO Wildheart|Evil HERO Malicious Edge|Exarion Universe|Exodia Necross|Familiar-Possessed - Aussa|Familiar-Possessed - Eria|Familiar-Possessed - Hiita|Familiar-Possessed - Wynn|Fiend Skull Dragon|Flash Assailant|Fossil Tusker|Gagagigo|Gaia Soul the Combustible Collective|Gearfried the Iron Knight|Gemini Elf|Gene-Warped Warwolf|Giant Kozaky|Giant Orc|Giant Red Seasnake|Gigantes|Gil Garth|Gladiator Beast Laquari|Goblin Attack Force|Goblin Elite Attack Force|Granadora|Gravekeeper's Spear Soldier|Great Angus|Gyaku-Gire Panda|Harpie Queen|Harvest Angel of Wisdom|Herald of Creation|Homunculus the Alchemic Being|Hydrogeddon|Hysteric Fairy|Indomitable Fighter Lei Lei|Infernal Dragon|Injection Fairy Lily|Insect Knight|Jinzo|Jirai Gumo|Kycoo the Ghost Destroyer|La Jinn the Mystical Genie of the Lamp|Luster Dragon|Mad Dog of Darkness|Master of Oz|Mataza the Zapper|Mechanicalchaser|Metal Armored Bug|Mirage Dragon|Mobius the Frost Monarch|Mystic Swordsman LV4|Neo Bug|Neo Space Pathfinder|Nin-Ken Dog|Ninja Grandmaster Sasuke|Nuvia the Wicked|Opticlops|Oxygeddon|Paladin of White Dragon|Panther Warrior|Phantom of Chaos|Princess Curran|Princess Pikeru|Raiza the Storm Monarch|Rare Metal Dragon|Regenerating Mummy|Ryu Kokki|Sabersaurus|Sea Serpent Warrior of Darkness|Shadowknight Archfiend|Sky Scout|Slate Warrior|Soul of Purity and Light|Spear Dragon|St. Joan|Steamroid|Superalloy Beast Raptinus|Susa Soldier|Terrorking Archfiend|The Bistro Butcher|The Six Samurai - Zanji|The Unfriendly Amazon|Thousand Dragon|Thunder Nyan Nyan|Toon Gemini Elf|Toon Goblin Attack Force|Twin-Headed Thunder Dragon|Vampire Lord|Volcanic Rocket|Volcanic Slicer|Vorse Raider|Warrior of Atlantis|Winged Rhynos|X-Head Cannon|Zaborg the Thunder Monarch|Zeradias, Herald of Heaven|Zombie Master|Zombyra the Dark|Zure, Knight of Dark World","wall":"A Feint Plan|Amazoness Fighter|Ambush Fangs|Aqua Madoor|Archfiend of Gilfer|Array of Revealing Light|B.E.S. Big Core|B.E.S. Tetran|Banisher of the Light|Battle Footballer|Big Shield Gardna|Black Stego|Boot-Up Soldier - Dread Dynamo|Burst Stream of Destruction|Catapult Turtle|Chamberlain of the Six Samurai|Charcoal Inpachi|Charm of Shabti|Cloudian - Ghost Fog|Cocoon of Evolution|Criosphinx|Crystal Beast Emerald Tortoise|Curse of Anubis|Cyber Archfiend|Cyber Barrier Dragon|D.D. Assailant|D.D. Trainer|Dark Necrofear|Dark Sage|Dark Spirit of the Silent|Des Dendle|Des Wombat|Despair from the Dark|Destiny HERO - Defender|Destiny HERO - Dreadmaster|Different Dimension Dragon|Diffusion Wave-Motion|Dimensional Prison|Dragon Capture Jar|Dragon Ice|Dragon Seeker|Draining Shield|Earthbound Spirit|Earthquake|Ekibyo Drakmord|Elemental HERO Clayman|Emissary of the Oasis|Exodia Necross|Exxod, Master of The Guard|Flying Saucer Muusik'i|Fushioh Richie|Gadget Soldier|Gear Golem the Moving Fortress|Giant Axe Mummy|Giant Soldier of Stone|Gladiator Beast Hoplomus|Grave Protector|Gravity Bind|Great Dezard|Guardian Sphinx|Gyakutenno Megami|Harpie Lady Sisters|Harpie's Pet Dragon|Hercules Beetle|Hino-Kagu-Tsuchi|Humanoid Slime|Hyozanryu|Illusionist Faceless Mage|Inferno Fire Blast|Insect Barrier|Insect Queen|Island Turtle|Javelin Beetle|Kaiser Glider|Kid Guard|Kuriboh|Labyrinth Wall|Launcher Spider|Legendary Jujitsu Master|Level Limit - Area B|Magic Cylinder|Maiden of the Aqua|Manga Ryu-Ran|Marshmallon|Mask of the Accursed|Messenger of Peace|Metal Guardian|Meteor Dragon|Mikazukinoyaiba|Millennium Golem|Millennium Shield|Miracle Jurassic Egg|Moai Interceptor Cannons|Moisture Creature|Molten Behemoth|Monk Fighter|Mystical Elf|Necro Gardna|Negate Attack|Nekogal 2|Neo Aqua Madoor|Neo-Spacian Glow Moss|No Entry!!|Obnoxious Celtic Guard|Oppressed People|Paralyzing Potion|Phantom Beast Thunder-Pegasus|Prevent Rat|Prickle Fairy|Pumpking the King of Ghosts|Queen Bird|Radiant Jeral|Raregold Armor|Renge, Gatekeeper of Dark World|Rocket Warrior|Royal Magical Library|Ryu-Ran|Sakuretsu Armor|Sand Moth|Scapegoat|Serpent Night Dragon|Serpentine Princess|Shadow Spell|Silent Doom|Skull Dog Marron|Skull Guardian|Slot Machine|Soul Tiger|Spell Striker|Spellbinding Circle|Sphinx Teleia|Spirit Barrier|Spirit Reaper|Spirit of the Harp|Steel Ogre Grotto #2|Stone Dragon|Stone Statue of the Aztecs|Super Junior Confrontation|Swords of Concealing Light|Swords of Revealing Light|The Creator|The Dragon Dwelling in the Cave|The Forgiving Maiden|The Regulation of Tribe|Thousand-Eyes Jellyfish|Threatening Roar|Throwstone Unit|Tornado Wall|Total Defense Shogun|Tribute Doll|Truckroid|Valkyrion the Magna Warrior|Vengeful Bog Spirit|Venom Cobra|Waboku|Wall Shadow|Wall of Revealing Light|Winged Kuriboh|Witch Doctor of Sparta|Woodborg Inpachi|Yamata Dragon","extender":"Allure Queen LV3|Allure Queen LV5|Ancient Gear|Armed Dragon LV3|Armed Dragon LV5|Avalanching Aussa|Blazing Hiita|Chrysalis Chicky|Chrysalis Dolphin|Chrysalis Larva|Chrysalis Mole|Chrysalis Pantail|Chrysalis Pinny|Cyber Dragon|Dark Lucius LV4|Dark Lucius LV6|Decayed Commander|Destiny HERO - Disk Commander|Destiny HERO - Malicious|Doom Dozer|Doom Shaman|Gigantes|Gilasaurus|Grandmaster of the Six Samurai|Great Dezard|Great Shogun Shien|Green Baboon, Defender of the Forest|Hand of Nephthys|Horus the Black Flame Dragon LV4|Horus the Black Flame Dragon LV6|Il Blud|Instant Fusion|Kaibaman|Marauding Captain|Mausoleum of the Emperor|Mystic Swordsman LV4|Neo-Parshath, the Sky Paladin|Paladin of White Dragon|Peten the Dark Clown|Pinch Hopper|Raging Eria|Rescue Cat|Silent Magician LV4|Silent Swordsman LV3|Silent Swordsman LV5|Skilled White Magician|Spell Striker|Storming Wynn|The Agent of Creation - Venus|The Creator Incarnate|The Fiend Megacyber|The Thing in the Crater|Ultimate Insect LV1|Ultimate Insect LV3|Ultimate Insect LV5|Ultimate Offering|Vampiric Orchis","floater":"Card Trooper|D.D. Scout Plane|Dark Flare Knight|Flying Kamakiri #1|Giant Germ|Giant Rat|Howling Insect|Hyena|Masked Dragon|Mother Grizzly|Mystic Tomato|Nimble Momonga|Nova Summoner|Pyramid Turtle|Sangan|Shien's Footsoldier|Shining Angel|Troop Dragon|UFO Turtle|Warrior Lady of the Wasteland","searcher":"Archfiend General|Arsenal Summoner|Birdface|D - Time|Dark Sage|Dark Scorpion - Meanae the Thorn|Destroyersaurus|E - Emergency Call|Elemental HERO Captain Gold|Elemental HERO Stratos|Flying Saucer Muusik'i|Freed the Matchless General|Fusion Sage|Gather Your Mind|Generation Shift|Gladiator Beast Spartacus|Gokipon|Gold Sarcophagus|Grandmaster of the Six Samurai|Gravekeeper's Commandant|Green Gadget|Harpie Queen|Iron Blacksmith Kotetsu|Kid Guard|King of the Swamp|Manju of the Ten Thousand Hands|Ocean's Keeper|Ojamagic|Red Gadget|Reinforcement of the Army|Sangan|Scarr, Scout of Dark World|Senju of the Thousand Hands|Sonic Bird|Summoner's Art|Terraforming|Thunder Dragon|Toon Table of Contents|Volcanic Shell|Warrior of Atlantis|Yellow Gadget|Zeradias, Herald of Heaven","gy_effect":"Archfiend of Gilfer|Beiige, Vanguard of Dark World|Black Ptera|Broww, Huntsman of Dark World|Burning Algae|Cockroach Knight|Dark Necrofear|Destiny HERO - Dasher|Destiny HERO - Fear Monger|Destiny HERO - Malicious|Electric Snake|Emissary of the Afterlife|Fox Fire|Goldd, Wu-Lord of Dark World|Gren, Tactician of Dark World|Infernal Dragon|Kahkki, Guerilla of Dark World|Kryuel|Malice Doll of Demise|Manticore of Darkness|Masked Beast Des Gardius|Necro Gardna|Peten the Dark Clown|Pixie Knight|Radiant Jeral|Reign-Beaux, Overlord of Dark World|Sacred Phoenix of Nephthys|Sangan|Sillva, Warlord of Dark World|Skull-Mark Ladybug|Spear Cretin|The Immortal of Thunder|The Unhappy Maiden|Treeborn Frog|Vampire Lord|Volcanic Scattershot","fodder":"Blockman|Cloning|Cloudian - Sheep Cloud|Cobra Jar|Des Dendle|Destiny HERO - Double Dude|Destiny HERO - Malicious|Double Coston|Exiled Force|Fiend's Sanctuary|Flame Ruler|Gellenduo|Insect Queen|Jam Breeding Machine|Kaiser Sea Horse|Lekunga|Multiplication of Ants|Mystik Wok|Ojama Trio|Phantasmal Martyrs|Physical Double|Raviel, Lord of Phantasms|Sangan|Scapegoat|Soul Exchange|Statue of the Wicked|Stray Lambs|Synthetic Seraphim|Thunder Dragon|Token Feastevil|Treeborn Frog|Victory Viper XX03|Wild Fire","book":"Book of Moon","revival":"Agido|Archfiend's Roar|Autonomous Action Unit|Backs to the Wall|Battery Charger|Blazewing Butterfly|Book of Life|Branch!|Call of the Haunted|Cloudian - Turbulence|Cocoon Party|Cocoon Rebirth|Cocoon Veil|Crystal Abundance|Cunning of the Six Samurai|Decoy Dragon|Destiny HERO - Captain Tenacious|Destiny HERO - Dreadmaster|Destiny HERO - Fear Monger|Dimension Fusion|Doom Shaman|Elemental HERO Necroid Shaman|Fossil Excavation|Fulfillment of the Contract|Fushioh Richie|Gateway to Dark World|Gravekeeper's Chief|Hysteric Party|Il Blud|Level Modulation|Lord Poison|Miracle Restoring|Mokey Mokey King|O - Oversoul|Premature Burial|Re-Fusion|Return from the Different Dimension|Return of the Six Samurai|Rite of Spirit|Silent Doom|Skyscraper 2 - Hero City|Spell Striker|Spirit Caller|Spirit of the Pharaoh|Spiritual Earth Art - Kurogane|Summon Cloud|Swing of Memories|Symbols of Duty|The Creator|The Puppet Magic of Dark Ruler|The Shallow Grave|Treeborn Frog|Vampire Genesis|Zombie Master","hand_trap":"D.D. Crow|Kuriboh","steal":"Alien Hypno|Aussa the Earth Charmer|Brain Control|Brain Jacker|Brainwashing Beam|Chthonian Polymer|Creature Swap|Dark Necrofear|Dragon Manipulator|Electric Virus|Enemy Controller|Eria the Water Charmer|Falling Down|Hiita the Fire Charmer|Jowls of Dark Demise|Lava Golem|Magical Arm Shield|Marionette Mite|Mass Hypnosis|Mind Control|Mystic Box|Possessed Dark Soul|Puppet Plant|Rafflesia Seduction|Reshef the Dark Being|Shadow Tamer|Union Rider|Wynn the Wind Charmer","mill":"Archfiend's Oath|Card Destruction|Card Trooper|Conscription|Crystal Seer|Destiny HERO - Diamond Dude|Enchanting Fitting Room|Fiend Comedian|Foolish Burial|Future Fusion|Magical Merchant|Monster Gate|Morphing Jar #2|Next to be Lost|Reasoning|Rock Bombardment|Skreech|Venom Shot","flip":"4-Starred Ladybug of Doom|A Cat of Ill Omen|Alien Grey|An Owl of Luck|Armed Ninja|Arsenal Summoner|Aussa the Earth Charmer|Big Eye|Bite Shoes|Bombardment Beetle|Brain Jacker|Bubonic Vermin|Castle of Dark Illusions|Cobra Jar|Crimson Ninja|Crystal Seer|Dark Cat with White Tail|Dark Mimic LV1|Dekoichi the Battlechanted Locomotive|Des Feral Imp|Des Koala|Desertapir|Dice Jar|Dimension Jar|Dragon Manipulator|Dragon Piper|Dummy Golem|Eria the Water Charmer|Fire Sorcerer|Gale Lizard|Gravekeeper's Guard|Gravekeeper's Spy|Gravitic Orb|Greenkappa|Guard Dog|Hade-Hane|Hane-Hane|Hiita the Fire Charmer|Hiro's Shadow Scout|Invader of the Throne|Iron Blacksmith Kotetsu|Jigen Bakudan|Jowls of Dark Demise|Lady Assailant of Flames|Magical Merchant|Magical Plant Mandragola|Magician of Faith|Man-Eater Bug|Mask of Darkness|Morphing Jar|Morphing Jar #2|Mysterious Guard|Needle Worm|Night Assailant|Nobleman-Eater Bug|Old Vindictive Magician|Parasite Paracide|Penguin Soldier|Phantom Cricket|Poison Mummy|Princess of Tsurugi|Rafflesia Seduction|Reaper of the Cards|Searchlightman|Shadow Tamer|Skelengel|Slate Warrior|Sonic Jammer|Spear Cretin|Spirit Caller|Summoner of Illusions|Supply|The Immortal of Thunder|The Stern Mystic|Tornado Bird|Trap Master|Weather Report|Whirlwind Weasel|White Ninja|Witch Doctor of Chaos|Wynn the Wind Charmer","draw":"7|Accumulated Fortune|Airknight Parshath|Alien Grey|Avatar of The Pot|Bountiful Artemis|Broww, Huntsman of Dark World|Card Trader|Card of Safe Return|Chaos Greed|Common Charity|Convert Contact|Cyber Archfiend|Dark Mimic LV1|Dark Mimic LV3|Dekoichi the Battlechanted Locomotive|Des Lacooda|Destiny Draw|Destiny HERO - Diamond Dude|Destiny HERO - Disk Commander|Diamond-Dust Cyclone|Electric Snake|Fifth Hope|Flame Ogre|Gemini Imps|Gladiator Beast's Respite|Gladiator's Return|Good Goblin Housekeeping|Guard Penalty|Heart of the Underdog|Heavy Slump|Helping Robo for Combat|Hero Medal|Iris, the Earth Mother|Jar of Greed|Legacy of Yata-Garasu|Lighten the Load|Lucky Cloud|Lucky Iron Axe|Lucky Pied Piper|Mad Reloader|Majestic Mech - Senku|Masked Sorcerer|Molten Zombie|Monster Recovery|Morphing Jar|Neo-Parshath, the Sky Paladin|Pot of Avarice|Precious Cards from Beyond|Reckless Greed|Royal Firestorm Guards|Royal Magical Library|Sacred Crane|Skelengel|Sky Scourge Norleras|Spiral Spear Strike|Spirit of the Six Samurai|Supercharge|The Agent of Wisdom - Mercury|Tongue Twister|Toon Masked Sorcerer|Trade-In|Treasure Map|Upstart Goblin|Vortex Trooper|Yamata Dragon","boss":"Airknight Parshath|Ancient Gear Gadjiltron Dragon|Blue-Eyes Ultimate Dragon|Blue-Eyes White Dragon|Cyber End Dragon|Cyber Twin Dragon|Dark Magician|Dark Magician of Chaos|Destiny HERO - Dogma|Destiny HERO - Plasma|Exodia the Forbidden One|Five-Headed Dragon|Gilford the Lightning|Gladiator Beast Heraklinos|Jinzo|Light and Darkness Dragon|Sacred Phoenix of Nephthys|The Wicked Avatar|The Wicked Dreadroot|The Wicked Eraser|Uria, Lord of Searing Flames|Vampire Lord","floodgate":"Ancient Gear Gadjiltron Dragon|Banisher of the Radiance|Chain Energy|Cold Wave|Dark Blade the Dragon Knight|Dimensional Fissure|Gravity Bind|Jinzo|Jowgen the Spiritualist|King Tiger Wanghu|Kycoo the Ghost Destroyer|Lava Golem|Level Limit - Area B|Light-Imprisoning Mirror|Macro Cosmos|Mask of Restrict|Messenger of Peace|Mirage Dragon|Necrovalley|Nightmare Wheel|Ojama King|Prohibition|Protector of the Sanctuary|Rivalry of Warlords|Royal Decree|Royal Oppression|Shadow-Imprisoning Mirror|Skill Drain|Soul Release|Spell Canceller|The Last Warrior from Another Planet|Vanity's Fiend|Wall of Revealing Light|Xing Zhen Hu","recursion":"A Feather of the Phoenix|Ambulanceroid|Beckoning Light|Behemoth the King of All Animals|Burial from a Different Dimension|Dark Magician of Chaos|Elemental HERO Ocean|Lich Lord, King of the Underworld|Magical Stone Excavation|Magician of Faith|Mask of Darkness|Monster Reincarnation|Night Assailant|Pot of Avarice|Return Zombie|Salvage|Spell Reproduction|The Transmigration Prophecy","recruiter":"Flying Kamakiri #1|Giant Germ|Giant Rat|Gladiator Beast Bestiari|Gladiator Beast Hoplomus|Gladiator Beast Laquari|Gravekeeper's Spy|Howling Insect|Hydrogeddon|Hyena|Masked Dragon|Monster Gate|Mother Grizzly|Mystic Tomato|Nimble Momonga|Nova Summoner|Pyramid Turtle|Reasoning|Rescue Cat|Shien's Footsoldier|Shining Angel|Test Tiger|Troop Dragon|UFO Turtle|Warrior Lady of the Wasteland","battle_recruiter":"Flying Kamakiri #1|Giant Germ|Giant Rat|Gladiator Beast Murmillo|Gladiator Beast Secutor|Howling Insect|Hyena|Masked Dragon|Mother Grizzly|Mystic Tomato|Nimble Momonga|Nova Summoner|Pyramid Turtle|Shien's Footsoldier|Shining Angel|Troop Dragon|UFO Turtle|Warrior Lady of the Wasteland","protection":"Command Knight|Cyber Phoenix|Elemental HERO Wildheart|Interdimensional Matter Transporter|King Dragun|My Body as a Shield|Spirit Barrier|Strike Ninja","burn":"Abare Ushioni|Amazoness Archer|Ameba|Ancient Gear Cannon|Ancient Gear Explosive|Ancient Gear Tank|Andro Sphinx|Anti-Aircraft Flower|Attack and Receive|Backfire|Bad Reaction to Simochi|Barrel Behind the Door|Black Pendant|Blast Asmodian|Blast Held by a Tribute|Blast Sphere|Blasting the Ruins|Bowganian|Brutal Potion|Cannon Soldier|Catapult Turtle|Ceasefire|Cemetary Bomb|Chain Detonation|Chain Strike|Change of Hero - Reflector Ray|Chaos Burst|Clay Charge|Cloudian - Poison Cloud|Cobra Jar|Coffin Seller|Cyber Summon Blaster|Cyberdark Keel|Cyclone Boomerang|D - Chain|D.D. Dynamite|Dark Eradicator Warlock|Dark Room of Nightmare|Darkblaze Dragon|Des Koala|Des Volstgalph|Destruction Ring|Destructive Draw|Detonator Circle A|Divine Dragon - Excelion|Dora of Fate|Dragon's Gunfire|Ebon Magician Curran|Edge Hammer|Elemental HERO Flame Wingman|Elemental HERO Shining Flare Wingman|Elephant Statue of Disaster|Exxod, Master of The Guard|Final Flame|Fire Darts|Fire Princess|Fire Sorcerer|Fossil Tusker|Fuhma Shuriken|Full Salvo|Gem Flash Energy|Giant Germ|Gladiator Beast Gaiodiaz|Goblin Thief|Grand Convergence|Grave Ohja|Gravekeeper's Cannonholder|Gravekeeper's Curse|Graverobber's Retribution|Hamon, Lord of Striking Thunder|Hinotama|Inferno|Inferno Fire Blast|Jigen Bakudan|Judgment of Anubis|Just Desserts|KA-2 Des Scissors|King Pyron|Kozaky's Self-Destruct Button|Lady Assailant of Flames|Lava Golem|Legendary Black Belt|Linear Accelerator Cannon|Magic Cylinder|Magical Blast|Magical Explosion|Man-Thro' Tro'|Marshmallon|Mask of the Accursed|Masked Chopper|Mass Driver|Mecha-Dog Marron|Memory Crusher|Meteor of Destruction|Minar|Mine Golem|Minefield Eruption|Minor Goblin Official|Misfortune|Natural Disaster|Needle Burrower|Neo-Spacian Aqua Dolphin|Neo-Spacian Marine Dolphin|Neos Force|Nightmare Wheel|Nitro Unit|Ominous Fortunetelling|Ookazi|Phantom Beast Rock-Lizard|Poison Mummy|Poison of the Old Man|Princess Curran|Princess of Tsurugi|Rapid-Fire Magician|Reflect Bounder|Restructer Revolution|Rock Bombardment|Royal Writ of Taxation|Secret Barrel|Seismic Crasher|Shinato, King of a Higher Plane|Skull Invitation|Solar Flare Dragon|Solar Ray|Soul of Fire|Sparks|Sphinx Teleia|Spiritual Fire Art - Kurenai|Stamping Destruction|Stealth Bird|Super Conductor Tyranno|The Agent of Judgment - Saturn|Thestalos the Firestorm Monarch|Thunder Crash|Token Feastevil|Toon Cannon Soldier|Tremendous Fire|Tri-Blaze Accelerator|Trojan Blast|Tyler the Great Warrior|Type Zero Magic Crusher|Ultimate Baseball Kid|Updraft|Venom Burn|Volcanic Doomfire|Volcanic Hammerer|Volcanic Scattershot|Volcanic Slicer|Wave-Motion Cannon|Winged Kuriboh LV10|Witch Doctor of Sparta|Woodland Sprite","buff":"A Legendary Ocean|Axe of Despair|Big Bang Shot|Command Knight|Limiter Removal|Mage Power|Megamorph|Shrink|Skyscraper|Soul of Purity and Light|United We Stand","position_change":"Enemy Controller|Gravekeeper's Assailant","summon_enabler":"Advanced Ritual Art|Black Illusion Ritual|Black Luster Ritual|Black Magic Ritual|Branch!|Chthonian Polymer|Commencement Dance|Contract with the Abyss|Contract with the Dark Master|Curse of the Masked Beast|Cyberdark Impact!|Dark Fusion|De-Fusion|Doriado's Blessing|Dragon's Mirror|Earth Chant|Emblem of the Awakening|End of the World|Final Ritual of the Ancients|Fortress Whale's Oath|Fusion Gate|Fusion Recovery|Fusion Sage|Future Fusion|Garma Sword Oath|Hamburger Recipe|Incandescent Ordeal|Instant Fusion|Javelin Beetle Pact|Miracle Fusion|NEX|Non-Fusion Area|Novox's Prayer|Overload Fusion|Polymerization|Power Bond|Revival of Dokurorider|Ritual Foregone|Samsara|Shinato's Ark|Skilled Dark Magician|Synthesis Spell|Turtle Oath|White Dragon Ritual|Zera Ritual"},"tengu":{"boss":"Adreus, Keeper of Armageddon|Ally of Justice Decisive Armor|Black-Winged Dragon|Chevalier de Fleur|Dark Highlander|Dark Magician|Elemental HERO Nova Master|Elemental HERO The Shining|Gungnir, Dragon of the Ice Barrier|Hundred Eyes Dragon|Infernity Doom Dragon|Junk Berserker|Junk Destroyer|Karakuri Shogun mdl 00 \"Burei\"|Karakuri Steel Shogun mdl 00X \"Bureido\"|Legendary Six Samurai - Shi En|Locomotion R-Genex|Malefic Cyber End Dragon|Malefic Stardust Dragon|Master Hyperion|Mist Valley Thunder Lord|Naturia Barkion|Number 39: Utopia|Scrap Archfiend|Scrap Dragon|Shooting Star Dragon|Thor, Lord of the Aesir|Tiras, Keeper of Genesis|Trishula, Dragon of the Ice Barrier|Ultimate Axon Kicker|Vision HERO Adoration|Worm King","mass_removal":"Ally of Justice Decisive Armor|Amazoness Shamanism|Arcanite Magician/Assault Mode|Attention!|Blackwing - Abrolhos the Megaquake|Blackwing - Backlash|Buster Blaster|Colossal Fighter/Assault Mode|Dark Highlander|Darkfall|Dragon Laser|Eradicating Aerosol|Eternal Drought|Gotterdammerung|Intercept Wave|Junk Destroyer|Jurrac Meteor|Karakuri Klock|Koa'ki Meiru Shield|Malefic Truth Dragon|Mist Valley Executor|Raigeki Bottle|Red Dragon Archfiend/Assault Mode|Scarlet Security|Scrap Crash|Scrap Searcher|Six Strike - Triple Impact|The Nordic Lights|Token Sundae|Treaty on Uniform Nomenclature|Trishula, Dragon of the Ice Barrier|Wave-Motion Inferno|Worm Victory|ZERO-MAX","hand_disruption":"Fabled Dianaira|Trishula, Dragon of the Ice Barrier|Wattberyx|Wattbetta","hand_trap":"Effect Veiler|Maxx \"C\"|Skull Meister|Swift Scarecrow","draw":"Ally of Justice Field Marshal|Ally of Justice Omni-Weapon|Blackboost|Boon of the Meklord Emperor|Card of Sacrifice|Cards for Black Feathers|Cards from the Sky|Delta Tri|Elemental HERO Nova Master|Fabled Ragin|Fabled Valkyrus|Formula Synchron|Hope for Escape|Horn of the Phantom Beast|Into the Void|Jar Turtle|Jurrac Dino|Karakuri Steel Shogun mdl 00X \"Bureido\"|Maxx \"C\"|Mine Mole|Mystic Piper|Red Dragon Vase|Samurai of the Ice Barrier|Scrapstorm|Strategist of the Ice Barrier|T.G. Hyper Librarian|T.G. Power Gladiator|TGX3-DX2|The Fabled Kokkator|W Nebula Meteorite|Wattjustment|White Elephant's Gift|Wonder Wand|Worm Hope|Worm Linx","spot_monster":"Absolute Crusader|Adreus, Keeper of Armageddon|Ally of Justice Core Destroyer|Ally of Justice Reverse Break|Asleep at the Switch|Black Return|Blackwing - Jin the Rain Shadow|Brain Hazard|Dark Highlander|Darklord Desire|Detonator Circle \"A\"|Dragunity Aklys|Dragunity Legionnaire|Fabled Gallabas|Genex Ally Crusher|Genex Gaia|Gotterdammerung|Gravity Collapse|Guard Mines|Gungnir, Dragon of the Ice Barrier|Half Shut|Hunter of Black Feathers|Infernity Break|Infernity Doom Dragon|Junk Berserker|Jurrac Gallim|Jurrac Velphito|Koa'ki Ring|Legendary Six Samurai - Enishi|Legendary Six Samurai - Mizuho|Liberty at Last!|Master Hyperion|Naturia Horneedle|Naturia Mantis|Nordic Relic Laevateinn|Orient Dragon|Paradox Fusion|Past Image|Sacred Spirit of the Ice Barrier|Sasuke Samurai #4|Scrap Dragon|Scrap Lube|Scrap Mind Reader|Seven Swords Warrior|Six Strike - Thunder Blast|Synch Blast Wave|T.G. Halberd Cannon|The Fabled Catsith|Tiki Curse|Tiras, Keeper of Genesis|Tribute to The Doomed|Wattmole|Wind-Up Juggler|Worm King|Xyz Energy|Zubaba Knight","spot_backrow":"Adreus, Keeper of Armageddon|Amazoness Sage|Double Cyclone|Dragunity Aklys|Elemental HERO Ice Edge|Fiend Skull Dragon|Genex Ally Crusher|Gungnir, Dragon of the Ice Barrier|Hypnocorn|Infernity Break|Legendary Six Samurai - Mizuho|Life Stream Dragon|Lost Blue Breaker|Master Hyperion|Power Breaker|Scrap Dragon|Skull Kraken|T.G. Wonder Magician|TGX1-HL|Tiras, Keeper of Genesis|Treaty on Uniform Nomenclature|Windmill Genex|Worm King","floater":"Elemental HERO The Shining|Flying Kamakiri #1|Frozen Fitzgerald|Gravekeeper's Recruiter|Hundred Eyes Dragon|Hushed Psychic Cleric|Jurrac Velo|Karakuri Soldier mdl 236 \"Nisamu\"|Meklord Army of Skiel|Naturia Cherries|Naturia Cliff|Phantom Magician|Reborn Tengu|Scrap Beast|Scrap Dragon|Serene Psychic Witch|Silent Psychic Wizard|T.G. Power Gladiator|T.G. Rush Rhino|T.G. Striker|T.G. Warwolf|T.G. Wonder Magician|Tanngrisnir of the Nordic Beasts|XX-Saber Darksoul","wall":"Amazoness Queen|Aqua Madoor|Arcanite Magician/Assault Mode|Barrier Resonator|Barrier Wave|Battle Footballer|Blackwing - Boreas the Sharp|Blackwing - Hillen the Tengu-wind|Chamberlain of the Six Samurai|Charcoal Inpachi|Clock Resonator|Corridor of Agony|Crashbug X|D.D. Trainer|Dai-sojo of the Ice Barrier|Darklord Asmodeus|Darkworld Shackles|Earthbound Spirit|Earthquake Giant|Elemental HERO Clayman|Gachi Gachi Gantetsu|Gadget Soldier|General Raiho of the Ice Barrier|Giant Soldier of Stone|Gogogo Golem|Golem Dragon|Gyakutenno Megami|Herald of Perfection|Hercules Beetle|Humanoid Slime|Hyozanryu|Illusionist Faceless Mage|Island Turtle|Jar Turtle|Jurrac Brachis|Karakuri Barrel mdl 96 \"Shinkuro\"|Karakuri Watchdog mdl 313 \"Saizan\"|Labyrinth Wall|Launcher Spider|Legendary Wind-Up Key|Metal Guardian|Meteor Dragon|Mikazukinoyaiba|Millennium Golem|Millennium Shield|Molten Behemoth|Morphtronic Lantron|Morphtronic Staplen|Morphtronics, Scramble!|Mystical Elf|Naturia Beans|Naturia Butterfly|Naturia Dragonfly|Naturia Hydrangea|Naturia Ragweed|Naturia Stinkbug|Necro Defender|Nekogal #2|Neo Aqua Madoor|Nordic Relic Megingjord|Number 39: Utopia|Oppressed People|Pendulum Machine|Pilgrim of the Ice Barrier|Poseidon Wave|Power Frame|Power-Up Adapter|Prevent Rat|Queen Bird|Reese the Ice Mistress|Renge, Gatekeeper of Dark World|Rescue Warrior|Ryu-Ran|Safe Zone|Scrap Goblin|Serpent Night Dragon|Skull Dog Marron|Slot Machine|Soul Tiger|Spellbreaker of the Ice Barrier|Spirit of the Harp|Stardust Phantom|Steel Ogre Grotto #2|Stone Dragon|Summon Reactor ・SK|Super Crashbug|Swift Scarecrow|The Dragon Dwelling in the Cave|The Fabled Kudabbi|The Fabled Rubyruda|Tradetoad|Trust Guardian|Venom Cobra|Vice Dragon|Wattkiwi|Wind-Up Snail|Woodborg Inpachi|Worm Noble|Worm Victory|X-Saber Pashuul","revival":"Amazoness Shamanism|Arcanite Magician/Assault Mode|Archfiend Empress|Blackback|Blackwing - Calima the Haze|Blue-Blooded Oni|Colossal Fighter/Assault Mode|Damage Gate|Darklord Superbia|Doomkaiser Dragon/Assault Mode|Dragunity Darkspear|Fabled Krus|Falchionβ|Geargiano|General Gantala of the Ice Barrier|Hyper Psychic Blaster/Assault Mode|Infernity Launcher|Infernity Mirage|Infernity Reflector|Jurrac Aeolo|Jurrac Meteor|Karakuri Ninja mdl 919 \"Kuick\"|Leviair the Sea Dragon|Red Dragon Archfiend/Assault Mode|Red Screen|Scrap Chimera|Scrap Golem|Scrap Twin Dragon|Sorciere de Fleur|Stardust Dragon/Assault Mode|Surface|Synchron Explorer|Tradetoad|Trigon","negation":"Ally of Justice Nullfier|Burgeoning Whirlflame|Chaos Trap Hole|Chevalier de Fleur|Chivalry|Debunk|Divine Punishment|Effect Veiler|Exterio's Fang|Fiend Skull Dragon|Genex Ally Reliever|Gravity Collapse|Guard Mines|Herald of Perfection|Infernity Barrier|Justice Bringer|Karakuri Cash Shed|Koa'ki Meiru Sandman|Koa'ki Meiru Wall|Legendary Six Samurai - Shi En|Loki, Lord of the Aesir|Meklord Emperor Wisel|Mist Valley Apex Avian|Musakani Magatama|Naturia Barkion|Naturia Beast|Naturia Exterio|Naturia Forest|Naturia Landoise|Naturia Sunflower|Naturia Vein|Odin's Eye|Oh F!sh!|Paradox Fusion|Shooting Star Dragon|Skull Meister|Smashing Horn|Solemn Warning|Stardust Dragon/Assault Mode|Steelswarm Roach|Synchron Explorer|T.G. Blade Blaster|T.G. Halberd Cannon|The Fabled Unicore|Thor, Lord of the Aesir|United Front|Wattsquirrel|Worm Warlord","tuner":"Ally Mind|Ally of Justice Cycle Reader|Ally of Justice Cyclone Creator|Attack Gainer|Barrier Resonator|Blackwing - Breeze the Zephyr|Blackwing - Hillen the Tengu-wind|Blackwing - Jin the Rain Shadow|Blackwing - Kochi the Daybreak|Blackwing - Kogarashi the Wanderer|Bri Synchron|Changer Synchron|Cherry Inmato|Clock Resonator|Creation Resonator|D.D. Sprite|Defender of the Ice Barrier|Delta Flyer|Dewdark of the Ice Barrier|Dragunity Aklys|Dragunity Brandistock|Dragunity Corsesca|Dragunity Darkspear|Dragunity Javelin|Dragunity Partisan|Dragunity Phalanx|Dragunity Pilum|Dread Dragon|Effect Veiler|Egotistical Ape|Elephun|Esper Girl|Fabled Kushano|Fabled Miztoji|Fabled Oltro|Fabled Raven|Flamvell Archer|Flamvell Baby|Flare Resonator|Fleur Synchron|Force Resonator|Formula Synchron|Genex Ally Birdman|Genex Ally Chemistrer|Genex Ally Remote|Genex Controller|Genex Recycled|Genex Spare|Geomancer of the Ice Barrier|Glow-Up Bulb|Guldfaxe of the Nordic Beasts|Infernity Avenger|Infernity Beetle|Jurrac Aeolo|Jurrac Brachis|Jurrac Dino|Jurrac Gallim|Jurrac Monoloph|Kagemusha of the Six Samurai|Karakuri Barrel mdl 96 \"Shinkuro\"|Karakuri Komachi mdl 224 \"Ninishi\"|Karakuri Strategist mdl 248 \"Nishipachi\"|Karakuri Watchdog mdl 313 \"Saizan\"|Key Mouse|Life Stream Dragon|Malefic Parallel Gear|Mara of the Nordic Alfar|Mental Seeker|Mist Valley Baby Roc|Mist Valley Windmaster|Morphtronic Lantron|Naturia Butterfly|Naturia Cherries|Naturia Cosmobeet|Naturia Rosewhip|Naturia Stinkbug|Naturia Tulip|Naturia Vein|Neo Flamvell Hedgehog|Neo Flamvell Origin|Pain Painter|R-Genex Oracle|R-Genex Overseer|Reese the Ice Mistress|Scrap Beast|Scrap Goblin|Scrap Mind Reader|Scrap Orthros|Scrap Soldier|Scrap Worm|Shien's Squire|Snyffus|Spore|Svartalf of the Nordic Alfar|Symphonic Warrior Basses|Symphonic Warrior Drumss|Symphonic Warrior Piaano|Synchro Magnet|T.G. Cyber Magician|T.G. Jet Falcon|T.G. Striker|T.G. Wonder Magician|The Agent of Mystery - Earth|The Fabled Catsith|The Fabled Cerburrel|The Fabled Chawa|The Fabled Peggulsus|The Fabled Rubyruda|Top Runner|Trust Guardian|Tune Warrior|Uni-Horned Familiar|Unknown Synchron|Valkyrie of the Nordic Ascendant|Vanadis of the Nordic Ascendant|Water Spirit|Wattberyx|Wattbetta|Wattfox|Wattkiwi|X-Saber Palomuro|X-Saber Pashuul","recruiter":"A Hero Lives|Amazoness Village|Asceticism of the Six Samurai|Divine Wind of Mist Valley|Flying Kamakiri #1|Jurrac Guaiba|Jurrac Velo|Karakuri Shogun mdl 00 \"Burei\"|Karakuri Soldier mdl 236 \"Nisamu\"|Karakuri Steel Shogun mdl 00X \"Bureido\"|Meklord Army of Skiel|Naturia Cherries|Naturia Cliff|Phantom Magician|Reborn Tengu|Serene Psychic Witch|Shien's Dojo|Tanngnjostr of the Nordic Beasts|Tour Guide From the Underworld","extender":"Alector, Sovereign of Birds|Ally of Justice Cosmic Gateway|Batteryman AAA|Batteryman Fuel Cell|Blackwing - Breeze the Zephyr|Blackwing - Brisote the Tailwind|Blackwing - Ghibli the Searing Wind|Blackwing - Gust the Backblast|Blackwing - Kogarashi the Wanderer|Blackwing - Zephyros the Elite|Boost Warrior|Creation Resonator|D.D. Sprite|Doppelwarrior|Dragunity Aklys|Dragunity Arma Mystletainn|Dragunity Dux|Dragunity Partisan|Dragunity Phalanx|Dragunity Pilum|Elder of the Six Samurai|Extra Veiler|Fabled Oltro|Fleur Synchron|Genex Ally Birdman|Genex Ally Reliever|Genex Worker|Glow-Up Bulb|Goblindbergh|Guldfaxe of the Nordic Beasts|Junk Servant|Jurrac Herra|Kagemusha of the Six Samurai|Karakuri Komachi mdl 224 \"Ninishi\"|Legendary Six Samurai - Kageki|Legendary Six Samurai - Kizan|Legendary Six Samurai - Mizuho|Legendary Six Samurai - Shinai|Ljosalf of the Nordic Alfar|Malefic Cyber End Dragon|Malefic Stardust Dragon|Master Hyperion|Medium of the Ice Barrier|Meklord Emperor Granel|Meklord Emperor Skiel|Meklord Emperor Wisel|Mirror Ladybug|Mist Condor|Naturia Cosmobeet|Naturia Hydrangea|Naturia Pumpkin|Neo Flamvell Origin|Orichalcos Shunoros|Power Giant|R-Genex Overseer|Reed Butterfly|Ronintoadin|Saambell the Summoner|Salvage Warrior|Scrap Breaker|Spore|Stygian Street Patrol|Summon Reactor ・SK|T.G. Striker|T.G. Warwolf|Tanngnjostr of the Nordic Beasts|The Fabled Nozoochee|Tour Guide From the Underworld|Trident Warrior|Unknown Synchron|Vice Dragon|Wingtortoise|Worm Yagan|XX-Saber Boggart Knight","searcher":"Biofalcon|Dragon Ravine|Dragunity Corsesca|Dragunity Knight - Gae Dearg|Dread Dragon|Fabled Grimro|Flamvell Poun|Genex Blastfan|Genex Neutron|Genex Power Planner|Genex Undine|Gladiator Beast Tygerius|Gleipnir, the Fetters of Fenrir|Gravekeeper's Recruiter|Hundred Eyes Dragon|Karakuri Cash Cache|Karakuri Merchant mdl 177 \"Inashichi\"|Key Mouse|Medallion of the Ice Barrier|Meklord Fortress|Nordic Relic Draupnir|Poki Draco|Pot of Duality|R-Genex Crusher|R-Genex Magma|R-Genex Turbo|Resonator Call|Resonator Engine|Scrapyard|Shien's Smoke Signal|Shock Troops of the Ice Barrier|Synchro Fusionist|The Agent of Mystery - Earth|Tuning|Underworld Egg Clutch|Vampire Dragon|Vindikite R-Genex|Vylon Delta|Vylon Filament|Wind-Up Factory|XX-Saber Darksoul","protection":"Forbidden Lance|Gachi Gachi Gantetsu|Malefic Stardust Dragon|Safe Zone|Shooting Star Dragon|Ultimate Axon Kicker","buff":"Amazoness Village|Forbidden Lance|Horn of the Phantom Beast|Junk Berserker|Jurrac Giganoto|Vision HERO Adoration|Wonder Wand","gy_effect":"A/D Changer|Attack Gainer|Bicorn Re'em|Blackwing - Brisote the Tailwind|Blackwing - Hillen the Tengu-wind|Blackwing - Zephyros the Elite|Bri Synchron|Changer Synchron|Damage Eater|Dragunity Aklys|Esper Girl|Fabled Krus|Fabled Kushano|Fabled Lurrie|Fabled Soulkius|Fleur Synchron|Glow-Up Bulb|Hushed Psychic Cleric|Infernity Avenger|Junk Gardna|Magidog|Mine Mole|Mist Valley Baby Roc|Naturia Cliff|Naturia Eggplant|Naturia Ladybug|Naturia Pineapple|Overmind Archfiend|Playful Possum|Revival Rose|Ronintoadin|Scrap Mind Reader|Scrap Searcher|Shiny Black \"C\"|Silent Psychic Wizard|Snyffus|Spore|Stardust Dragon/Assault Mode|Stygian Street Patrol|Synchro Fusionist|T.G. Halberd Cannon|T.G. Jet Falcon|The Fabled Catsith|The Fabled Cerburrel|The Fabled Ganashia|The Fabled Peggulsus|Vice Berserker|Worm Hope|Worm Ugly|Worm Yagan|X-Saber Palomuro","fodder":"Battle Waltz|Cosmic Compass|Darklord Asmodeus|Doppelwarrior|Fiendish Engine Ω|Glow-Up Bulb|Jurrac Spinos|Jurrac Stauriko|Koa'ki Meiru Prototype|Mystic Piper|Royal Knight of the Ice Barrier|Spore|Star Siphon|Tanngrisnir of the Nordic Beasts|The Golden Apples|Valkyrie of the Nordic Ascendant","floodgate":"Naturia Bamboo Shoot|Naturia Barkion|Naturia Beast|Naturia Landoise|The Fabled Unicore|Vanity's Emptiness","recursion":"Dragunity Dux|Elemental HERO The Shining|Magidog|Monster Eye","mill":"Colossal Fighter/Assault Mode|Darklord Asmodeus|Dragon Ravine|Dragunity Tribus|Genex Undine|Infernity Inferno|Morphing Jar #2|Nimble Sunfish|Scrap Hunter|Scrap Shark|Scrapstorm|The Fabled Peggulsus|Tuning|Vanadis of the Nordic Ascendant|Worm Xex","beatstick":"7 Colored Fish|Absolute Crusader|Anarchist Monk Ranshin|Ape Fighter|Archfiend Soldier|Axe Dragonute|Big Jaws|Bird of Roses|Black Skull Dragon|Blazing Inpachi|Cipher Soldier|D.D. Unicorn Knight|Dark Blade|Dodger Dragon|Dunames Dark Witch|Gagagigo|Gemini Elf|Gene-Warped Warwolf|Genex Ally Duradark|Genex Neutron|Giant Red Seasnake|Gil Garth|Gladiator Beast Andal|Gladiator Beast Tygerius|Gogogo Golem|Great Angus|Insect Knight|Karakuri Bushi mdl 6318 \"Muzanichiha\"|Karakuri Muso mdl 818 \"Haipa\"|Koa'ki Meiru Bergzak|Koa'ki Meiru Prototype|Koa'ki Meiru Sandman|Koa'ki Meiru Wall|La Jinn the Mystical Genie of the Lamp|Lancer Lindwurm|Legendary Six Samurai - Kizan|Luster Dragon|Mad Dog of Darkness|Master of the Flaming Dragonswords|Mechanicalchaser|Meklord Army of Wisel|Meklord Emperor Skiel|Meklord Emperor Wisel|Milla the Temporal Magician|Mist Valley Falcon|Naturia Horneedle|Naturia Spiderfang|Naturia White Oak|Neo Bug|Nin-Ken Dog|Opticlops|Power Breaker|R-Genex Ultimum|Rhinotaurus|Sabersaurus|Samurai of the Ice Barrier|Scrap Kong|Scrap Shark|Sea Serpent Warrior of Darkness|Silent Psychic Wizard|Sky Scout|The Agent of Miracles - Jupiter|Trident Warrior|Tyr of the Nordic Champions|Vorse Raider|Wind-Up Soldier|Worm Rakuyeh|Worm Xex|X-Head Cannon|X-Saber Anu Piranha|XX-Saber Boggart Knight|Yaksha|Zure, Knight of Dark World","position_change":"Karakuri Shogun mdl 00 \"Burei\"|Karakuri Steel Shogun mdl 00X \"Bureido\"|Karakuri Strategist mdl 248 \"Nishipachi\"","steal":"Ally of Justice Enemy Catcher|Gladiator Taming|Interplanetary Invader \"A\"|Locomotion R-Genex|Lyna the Light Charmer|Naturia Fruitfly|Number 34: Terror-Byte|Perditious Puppeteer|Rescue Warrior|Shadow Tamer|TG1-EM1","battle_recruiter":"Flying Kamakiri #1|Jurrac Velo|Karakuri Soldier mdl 236 \"Nisamu\"|Meklord Army of Skiel|Phantom Magician","burn":"Achacha Archer|Archfiend Interceptor|Axe of Fools|Barrier Wave|Black Thunder|Black-Winged Dragon|Blackwing - Boobytrap|Blackwing - Etesian of Two Swords|Blood Mefist|Blossom Bombardment|Cracking|Dark Highlander|Darkworld Shackles|Detonator Circle \"A\"|Explosive Urchin|Fairy Archer|Flamvell Grunika|Genex Ally Bellflame|Genex Ally Triforce|Genex Ally Volcannon|Genex Solar|Grenosaurus|Guard Mines|Howl of the Wild|Hyper Psychic Blaster/Assault Mode|Infernity Destroyer|Infernity Doom Dragon|Infernity Randomizer|Infernity Reflector|Laval Magma Cannoneer|Meklord Astro Dragon Asterisk|Meklord Astro Mekanikle|Morphtronic Vacuumen|Naturia Beans|Needle Ball|Neo Flamvell Shaman|Pestilence|Poseidon Wave|Power Break|Seven Swords Warrior|Spell Reactor ・RE|Stygian Street Patrol|Submersible Carrier Aero Shark|Summon Reactor ・SK|Synch Realm|Synchro Soldier|T.G. Jet Falcon|Thermal Genex|Thunder Short|Trap Reactor ・Y FI|Vice Berserker|Wattcannon|Worm Millidith","summon_enabler":"Dawn of the Herald|Mask Change|Miracle Synchro Fusion|Psychic Feel Zone","flip":"Lyna the Light Charmer|Morphing Jar #2|Needle Ball|Shadow Tamer|Worm Falco|Worm Hope|Worm Jetelikpse|Worm Linx|Worm Millidith|Worm Noble|Worm Opera|Worm Victory"},"redu":{"boss":"Evolzar Dolkka|Evolzar Laggia|Grapha, Dragon Lord of Dark World|Number C39: Utopia Ray|Slifer the Sky Dragon|The Winged Dragon of Ra","draw":"Advance Zone|Armor Ninjitsu Art of Alchemy|Caam, Serenity of Gusto|Cardcar D|Dark Scheme|Evoltile Elginero|First Step Towards Infestation|Imairuka|Lucky Punch|Monster Slots|Naturia Marron|Number 10: Illumiknight|Rebound|Shard of Greed|The Gates of Dark World|Trial and Tribulation","revival":"Dark Flattop|Darkflare Dragon|Evolsaur Vulcano|Evoltile Gephyro|Evolutionary Bridge|Gagagarevenge|Gear Gigant X|Gem-Enhancement|Gem-Knight Emerald|Gem-Knight Obsidian|Gishki Beast|Gogogo Giant|Grandsoil the Elemental Lord|Hieratic Dragon of Asar|Hieratic Seal From the Ashes|Infestation Ripples|Inzektor Giga-Mantis|Inzektor Giga-Weevil|Lightpulsar Dragon|Monster Slots|Number 7: Lucky Straight|Prior of the Ice Barrier|Queen Dragun Djinn|Soul of Silvermountain|Spellbook of Life|Steelswarm Mantis|Vylon Tesseract|Wind-Up Rat|Windaar, Sage of Gusto|Xyz Reborn|Zenmailfunction","steal":"Heartfelt Appeal|Number 11: Big Eye|Splash Capture|Zekt Conversion","negation":"Advanced Dark|Barbaroid, the Ultimate Battle Machine|Champion's Vigilance|Evolzar Dolkka|Evolzar Laggia|Gagagarush|Hieratic Seal of Reflection|Laval Stennon|Lightray Gearfried|Madolche Tea Break|Number 25: Force Focus|Photon Strike Bounzer|Rosaria, the Stately Fallen Angel|Shooting Quasar Dragon|The Huge Revolution is Over|Void Ogre Dragon|Void Trap Hole|Vylon Omega|Wattcancel|Xyz Reflect|Xyz Wrath","burn":"Barbaroid, the Ultimate Battle Machine|Blaze Fenix, the Burning Bombardment Bird|Catapult Warrior|Counterforce|Creepy Coney|Double Payback|Eco, Mystical Spirit of the Forest|Gagagarush|Galaxy Wave|Gamushara|Gem-Knight Topaz|Icy Crevasse|Laval Judgment Lord|Laval Warrior|Lightning Warrior|Madolche Waltz|Metaion, the Timelord|Mini-Guts|Number 33: Chronomaly Machu Mech|Photon Strike Bounzer|Superdreadnought Rail Cannon Gustav Max|Xyz Reflect|ZW - Phoenix Bow","gy_effect":"Aqua Armor Ninja|Atlantean Dragoons|Atlantean Heavy Infantry|Atlantean Marksman|Ceruli, Guru of Dark World|Chronomaly Colossal Head|Eclipse Wyvern|Flame Tiger|Friller Rabca|Geargiaccelerator|Gem-Knight Amethyst|Gem-Knight Aquamarine|Gishki Mollusk|Grapha, Dragon Lord of Dark World|Gusto Gulldo|Infernity General|Infernity Knight|Inzektor Earwig|Inzektor Giga-Cricket|Inzektor Giga-Mantis|Inzektor Giga-Weevil|Kayenn, the Master Magma Blacksmith|Latinum, Exarch of Dark World|Laval Forest Sprite|Laval Lakeside Lady|Laval Volcano Handmaiden|Lightpulsar Dragon|Lightserpent|Moonlit Papillon|Needle Sunfish|Nimble Manta|Overlay Eater|Pinecono|Prophecy Destroyer|Quick-Span Knight|Revival Golem|Silver Sentinel|Snoww, Unlight of Dark World|Soaring Eagle Above the Searing Land|Steelswarm Scout|Tasuke Knight|The Supremacy Sun|Tour Bus From the Underworld|Vylon Cube|Vylon Prism|Vylon Sphere|Vylon Stella|Vylon Tetra","extender":"Amores of Prophecy|Chronomaly Crystal Bones|Chronomaly Moai|Damage Mage|Darkflare Dragon|Daybreaker|Earth Armor Ninja|Eco, Mystical Spirit of the Forest|Endless Decay|Evolsaur Elias|Evoltile Odonto|Evoltile Pleuro|Fallen Angel of Roses|Gagaga Gardna|Galaxy-Eyes Photon Dragon|Geargiaccelerator|Geargiano Mk-II|Grapha, Dragon Lord of Dark World|Hammer Shark|Heroic Challenger - Double Lance|Hieratic Dragon of Asar|Hieratic Dragon of Eset|Hieratic Dragon of Gebeb|Hieratic Dragon of Nebthet|Hieratic Dragon of Nuit|Hieratic Dragon of Su|Hieratic Dragon of Tefnuit|Hieratic Seal of the Dragon King|Illusory Snatcher|Interplanetarypurplythorny Dragon|Junk Defender|Junk Forward|Kagemucha Knight|Kagetokage|Laval Burner|Laval Coatl|Lightpulsar Dragon|Lightray Grepher|Lightray Madoor|Madolche Mewfeuille|Noble Knight Gawayn|Photon Caesar|Prior of the Ice Barrier|Rescue Rabbit|Sephylon, the Ultimate Timelord|Shark Stickers|Steelswarm Cell|Uniflora, Mystical Beast of the Forest|Wind-Up Shark","searcher":"Atlantean Dragoons|Chaos Zone|Creeping Darkness|Danipon|Draconnection|Evo-Diversity|Evolsaur Cerato|Evolsaur Pelta|Evoltile Elginero|Familiar-Possessed - Dharc|Geargiarmor|Gem-Armadillo|Gem-Turtle|Generation Force|Gishki Abyss|Gishki Ariel|Gishki Chain|Gishki Shadow|Gishki Vision|Hieratic Seal of Convocation|Inzektor Centipede|Lavalval Dragun|Madolche Butlerusk|Madolche Magileine|Ninja Grandmaster Hanzo|Phantom Bounzer|Photon Lizard|Photon Sabre Tiger|Photon Veil|Snoww, Unlight of Dark World|Spellbook Magician of Prophecy|Spellbook of Power|Spellbook of Secrets|Vylon Component|Vylon Cube|Vylon Material|Vylon Segment|Where Arf Thou?","wall":"Advanced Dark|Amores of Prophecy|Aquamirror Illusion|Armor Ninjitsu Art of Freezing|Attraffic Control|Berserk Scales|Bunilla|Chronomaly Crystal Chrononaut|Cross Attack|Cyber Larva|Daigusto Sphreez|Dark Diviner|Double Defender|Driven Daredevil|Evolsaur Elias|Evolsaur Pelta|Evoltile Najasho|Friller Rabca|Gagaga Gardna|Gem-Knight Iolite|Gem-Knight Sapphire|Gem-Turtle|Heartfelt Appeal|Heroic Challenger - Swordshield|Heroic Chance|Impenetrable Attack|Inzektor Giga-Weevil|Latinum, Exarch of Dark World|Lightray Madoor|Lumenize|Machina Cannon|Metaion, the Timelord|Number 12: Crimson Shadow Armor Ninja|Number 83: Galaxy Queen|Photon Caesar|Photon Sanctuary|Queen Dragun Djinn|Revival Golem|Tasuke Knight|Turnabout|Wind-Up Knight","spot_backrow":"Commander of Swords|Dicephoon|Evolsaur Diplo|Grapha, Dragon Lord of Dark World|Hieratic Dragon of Su|Night Beam|Photon Trident|Spiritual Light Art - Hijiri","beatstick":"Alexandrite Dragon|Atlantean Dragoons|Blade Bounzer|Bright Star Dragon|Charioteer of Prophecy|Chow Len the Prophet|Dark Blade the Captain of the Evil World|Evolsaur Cerato|Familiar-Possessed - Dharc|Flame Tiger|Gem-Knight Alexandrite|Gem-Knight Emerald|Gem-Knight Garnet|Gishki Chain|Gladiator Beast Lanista|Goblin Marauding Squad|Gogogo Giant|Hieratic Dragon of Gebeb|Jumbo Drill|Laval Warrior|Lion Alligator|Musto, Oracle of Gusto|Ninja Grandmaster Hanzo|Noble Knight Artorigus|Noble Knight Gawayn|Photon Crusher|Photon Sabre Tiger|Photon Thrasher|Prominence, Molten Swordsman|Steelswarm Sting|Swallowtail Butterspy|Tardy Orc|Vampiric Koala|Vylon Hept|Wind-Up Knight|ZW - Unicorn Spear","recruiter":"Cyber Larva|Gusto Egul|Rescue Rabbit|Wind-Up Honeybee|Winda, Priestess of Gusto","spot_monster":"Cameraclops|Daigusto Gulldos|Dimension Slice|Evolzar Solda|Full-Force Strike|Grapha, Dragon Lord of Dark World|Hieratic Dragon of Nebthet|Icy Crevasse|Impenetrable Attack|Infestation Wave|Koalo-Koala|Monster Slots|Murmur of the Forest|Ninjitsu Art of Shadow Sealing|Reeze, Whirlwind of Gusto|Reverse Buster|Rodenut|Sealing Ceremony of Raiton|Steelswarm Longhorn|Sword Breaker|The Winged Dragon of Ra|Three Thousand Needles|Tribe-Shocking Virus|Vylon Disigma|Vylon Epsilon|Vylon Omega|Vylon Stella|Wind-Up Kitten|X-Saber Souza|Xyz Wrath","mill":"Advanced Dark|Catapult Zone|Darkflare Dragon|Dust Knight|Evoltile Lagosucho|Gishki Noellia|Infestation Tool|Laval Miller|Ma'at|Naturia Marron","buff":"The Gates of Dark World","mass_removal":"Absorbing Jar|Armor Ninjitsu Art of Alchemy|Darklight|Darkstorm Dragon|Doom Donuts|Dustflame Blast|Fenghuang|Final Inzektion|Gem-Knight Amethyst|Masked HERO Acid|Murmur of the Forest|Number 7: Lucky Straight|Number 91: Thunder Spark Dragon|Over Capacity|Photon Wyvern|Poseidra, the Atlantean Dragon|Sound the Retreat!|Steelswarm Caucastag|Steelswarm Hercules|Stinging Swordsman|Storm|Superdimensional Robot Galaxy Destroyer|That Wacky Magic!|The Seal of Orichalcos|Thunder End Dragon|Tribe-Shocking Virus|Vylon Omega|Xyz Burst","flip":"Absorbing Jar|Chewbone|Creepy Coney|D-Boyz|Doom Donuts|Dust Knight|Evoltile Westlo|Gem-Turtle|Gishki Ariel|Kamui, Hope of Gusto","recursion":"Advance Zone|Chronomaly Technology|Lavalval Dragun|Revival Golem|Strength of Prophecy|Trial and Tribulation","summon_enabler":"Beastly Mirror Ritual|Forbidden Arts of the Gishki|Gem-Knight Fusion|Gishki Aquamirror|Miracle Contact|Parallel World Fusion|Particle Fusion|Pyroxene Fusion","tuner":"Buten|Gusto Egul|Gusto Falco|Gusto Gulldo|Gusto Squirro|Influence Dragon|Laval Coatl|Laval Forest Sprite|Laval Lakeside Lady|Laval Volcano Handmaiden|Quick-Span Knight|Soaring Eagle Above the Searing Land|Vylon Cube|Vylon Prism|Vylon Sphere|Vylon Stella|Vylon Tetra","hand_disruption":"Ceruli, Guru of Dark World","fodder":"Chewbone|Chronomaly Mayan Machine|Photon Sanctuary|Searing Fire Wall|Steelswarm Genome|Sweet Corn|Tyrant's Throes","battle_recruiter":"Cyber Larva|Gusto Egul|Wind-Up Honeybee|Winda, Priestess of Gusto","floater":"Cyber Larva|Gusto Egul|Wind-Up Honeybee|Winda, Priestess of Gusto"},"hat":{"mass_removal":"Abyss-strom|Avalon|Black Sonic|Bujincident|Bujintei Susanowo|Bujintervention|Cyber Network|Dice-nied|Evilswarm Exciton Knight|Fairy Knight Ingunar|Fire King High Avatar Garunix|Fishborg Archer|Gravekeeper's Oracle|Jurrac Impact|Number 13: Embodiment of Crime|Number 31: Embodiment of Punishment|Number 92: Heart-eartH Dragon|Number C40: Gimmick Puppet of Dark Strings|Number C69: Heraldry Crest of Horror|Number C6: Chronomaly Chaos Atlandis|Photon Alexandra Queen|Pumprincess the Princess of Ghosts|Release, Reverse, Burst|Snow Plow Hustle Rustle|Sonic Boom|Sophia, Goddess of Rebirth|Tachyon Chaos Hole|V Salamander|Windrose the Elemental Lord|World of Prophecy","spot_monster":"Abyss-scorn|Battle Break|Battlin' Boxer Rabbit Puncher|Brotherhood of the Fire Fist - Bear|Bujingi Raven|Circle of the Fire Kings|Constellar Ptolemy M7|Empress of Prophecy|Evilswarm O'lantern|Evilswarm Salamandra|Fencing Fire Ferret|Forbidden Dress|Gauntlet Launcher|Ghostrick Socuteboss|Gorgonic Guardian|Gwenhwyfar, Queen of Noble Arms|Hazy Flame Basiltrice|Heroic Challenger - Night Watchman|Heroic Champion - Gandiva|High Tide on Fire Island|Hyper-Ancient Shark Megalodon|Ignition Beast Volcannon|Mermail Abyssbalaen|Number 40: Gimmick Puppet of Strings|Number 44: Sky Pegasus|Number 50: Blackship of Corn|Number 61: Volcasaurus|Number 72: Shogi Rook|Number C103: Ragnafinity|Number C105: Battlin' Boxer Comet Cestus|Number C32: Shark Drake Veiss|Number C39: Utopia Ray V|Pyrorex the Elemental Lord|Swordsman from a Distant Land|Sylvan Marshalleaf|That Wacky Alchemy!|Umbral Horror Will o' the Wisp|Vampire Hunter|Xyz Block|Xyz Tribalrivals|ZS - Vanish Sage","burn":"Achacha Chanbara|Battlecruiser Dianthus|Berserker Soul|Blizzard Falcon|Bujingi Crow|CXyz Battleship Cherry Blossom|CXyz Coach Lord Ultimatrainer|CXyz Comics Hero Legend Arthur|CXyz Dark Fairy Cheer Girl|CXyz Skypalace Babylon|Coach King Giantrainer|Comics Hero King Arthur|Dimension Wanderer|Doble Passe|Fencing Fire Ferret|Five Brothers Explosion|Gagaga Cowboy|Ghostrick Warwolf|Gimmick Puppet Egg Head|Harpie Lady Phoenix Formation|Ignition Beast Volcannon|Kickfire|Magic Hand|Mighty Warrior|Number 104: Masquerade|Number 15: Gimmick Puppet Giant Grinder|Number 40: Gimmick Puppet of Strings|Number 43: Manipulator of Souls|Number 50: Blackship of Corn|Number 61: Volcasaurus|Number 65: Djinn Buster|Number C102: Archfiend Seraph|Number C103: Ragnafinity|Number C105: Battlin' Boxer Comet Cestus|Number C15: Gimmick Puppet Giant Hunter|Number C39: Utopia Ray V|Number C40: Gimmick Puppet of Dark Strings|Number C88: Gimmick Puppet Disaster Leo|Number C9: Chaos Dyson Sphere|Photon Alexandra Queen|Skypalace Gangaridai|Snow Plow Hustle Rustle|Tatakawa Knight|Thestalos the Mega Monarch|Torrential Reborn|Utopia Buster|V Salamander|Xyz Xtreme !!","negation":"Brotherhood of the Fire Fist - Tiger King|CXyz Simon the Great Moral Leader|Cash Back|Chow Chow Chan|Coach Soldier Wolfbark|Do a Barrel Roll|Gate Blocker|Heraldry Record|Heroic Champion - Kusanagi|Ice Beast Zerofyne|Imperial Tombs of Necrovalley|Madolche Nights|Mermail Abyssgaios|Moon Dance Ritual|Norito the Moral Leader|Number 102: Star Seraph Sentry|Number 104: Masquerade|Number 105: Battlin' Boxer Star Cestus|Number 107: Galaxy-Eyes Tachyon Dragon|Number 65: Djinn Buster|Number 69: Heraldry Crest|Number 74: Master of Blades|Number 85: Crazy Box|Number C102: Archfiend Seraph|Number C104: Umbral Horror Masquerade|Number C106: Giant Red Hand|Number C107: Neo Galaxy-Eyes Tachyon Dragon|Number C92: Heart-eartH Chaos Dragon|Rank-Up-Magic Numeron Force|Retort|Rose Archer|Slacker Magician|The Monarchs Erupt|Totem Bird|Wiretap|Xyz Block","draw":"Ancient Pixie Dragon|Artifact Caduceus|Artifacts Unleashed|Black and White Wave|Brotherhood of the Fire Fist - Snake|Bujintei Tsukuyomi|CXyz Coach Lord Ultimatrainer|CXyz Dark Fairy Cheer Girl|Coach King Giantrainer|Daigusto Emeral|Evigishki Levianima|Fairy Cheer Girl|Gagagadraw|Galactic Charity|Ghostrick Specter|Gishki Zielgigas|Granmarg the Mega Monarch|Guarded Treasure|Heroic Gift|Nikitama|Noble Knight Brothers|Noble Knights of the Round Table|Number 103: Ragnazero|Number 56: Gold Rat|Number 85: Crazy Box|Number C40: Gimmick Puppet of Dark Strings|One-Shot Wand|Paladin of Photon Dragon|Pot of Dichotomy|Sacred Sword of Seven Stars|Silent Wobby|Star Drawing|Starliege Paladynamo|Sylvan Charity|Sylvan Hermitree|The Big Cattle Drive|The Grand Spellbook Tower","revival":"Amulet Dragon|Archfiend Cavalry|Archfiend Commander|Ayers Rock Sunrise|Azure-Eyes Silver Dragon|Battlin' Boxer Switchitter|Battlin' Boxing Spirits|Blizzard Thunderbird|Blue Flame Swordsman|Brotherhood of the Fire Fist - Dragon|Brotherhood of the Fire Fist - Spirit|Bujinfidel|Burst Rebirth|Chronomaly City Babylon|Chronomaly Winged Sphinx|Circle of the Fire Kings|Coach Soldier Wolfbark|Crane Crane|Crimson Knight Vampire Bram|Cyber Dragon Nova|Daigusto Emeral|Dododo Buster|Dragard|Dynatherium|Gagagaback|Galaxy Knight|Galaxy Zero|Gogogo Ghost|Heraldic Beast Unicorn|Heraldry Reborn|Inari Fire|Iron Call|Junk Puppet|Lady of the Lake|Lillybot|Magical Undertaker|Malicevorous Knife|Malicevorous Spoon|Masked Chameleon|Mecha Phantom Beast Concoruda|Mecha Phantom Beast Hamstrat|Meliae of the Trees|Mermail Abyssdine|Mermail Abyssgunde|Mermail Abysstrite|Mogmole|Pilica, Descendant of Gusto|Pinpoint Guard|Princess Cologne|Puny Penguin|Redox, Dragon Ruler of Boulders|Sacred Noble Knight of King Artorigus|Secret Sect Druid Dru|Silver's Cry|Slushy|Special Schedule|Sylvan Peaskeeper|Tachyon Chaos Hole|The Grand Spellbook Tower|Traptrix Dionaea|Ultimate Fire Formation - Seito|Underworld Fighter Balmung|V Salamander|Valkyrian Knight|Vampire Duke|Vampire Takeover|Xyz Revenge|ZW - Sleipnir Mail","mill":"Alsei, the Sylvan High Protector|Altitude Knight|Battlin' Boxer Headgeared|Berserker Soul|Brushfire Knight|Bujintei Kagutsuchi|Dawn Knight|Dragon Shrine|Empress of Prophecy|Fire King Avatar Kirin|Fool of Prophecy|Gimmick Puppet Scissor Arms|Kuribandit|Lavalval Chain|Mathematician|Meliae of the Trees|Michael, the Arch-Lightsworn|Minerva, Lightsworn Maiden|Molten Conduction Field|Mount Sylvania|Noble Knights of the Round Table|Orea, the Sylvan High Arbiter|Raiden, Hand of the Lightsworn|Shore Knight|Slushy|Spellbook Library of the Heliosphere|Sylvan Bladefender|Sylvan Cherubsprout|Sylvan Flowerknight|Sylvan Guardioak|Sylvan Hermitree|Sylvan Komushroomo|Sylvan Lotuswain|Sylvan Marshalleaf|Sylvan Mikorange|Sylvan Peaskeeper|Sylvan Princessprout|Sylvan Sagequoia|Sylvan Snapdrassinagon|Sylvan Waterslide|The Agent of Entropy - Uranus|Tidal, Dragon Ruler of Waterfalls","spot_backrow":"Artifact Durendal|Artifact Ignition|Attack the Moon!|Brotherhood of the Fire Fist - Gorilla|Bujingi Centipede|Chachaka Archer|Deep Sweeper|Evilswarm Ketos|Gorgonic Golem|Green Duston|Ice Hand|Mecha Phantom Beast Stealthray|Noble Knight Gwalchavad|Number C104: Umbral Horror Masquerade|Reverse Breaker|Spell Recycler|Spellbook of Fate|Swords at Dawn|Sylvan Komushroomo|Traptrix Myrmeleo","wall":"Abyss-squall|Alpacaribou, Mystical Beast of the Forest|Ancient Gear Box|Armed Protector Dragon|Armored Kappa|Artifact Achilleshield|Artifact Aegis|Artifact Beagalltach|Artifact Caduceus|Artifacts Unleashed|Bacon Saver|Battle Break|Beelze of the Diabolic Dragons|Big Whale|Blackwing - Gladius the Midnight Sun|Brotherhood of the Fire Fist - Caribou|Bubble Bringer|Bujingi Crow|Bujingi Fox|Bujingi Hare|Bujingi Wolf|CXyz Comics Hero Legend Arthur|Chirubimé, Princess of Autumn Leaves|Coach Captain Bearman|Cockadoodledoo|Condemned Maiden|Confronting the \"C\"|Constellar Acubens|Corrupted Keys|Cyber Dragon Drei|DZW - Chimera Clad|Don Thousand's Throne|Dragonecro Nethersoul Dragon|Evilswarm Obliviwisp|Final Fusion|Galaxy Zero|Ganbara Lancer|Garbage Lord|Gate Blocker|Ghostrick Lantern|Ghostrick Mansion|Ghostrick Museum|Ghostrick Parade|Ghostrick Yeti|Gimmick Puppet Des Troy|Gimmick Puppet Nightmare|Gimmick Puppet Shadow Feeler|Gladiator Beast Nerokius|Gogogo Gigas|Grisaille Prison|Hazy Flame Griffin|Heraldry Change|Interplanetarypurplythorny Beast|Intrigue Shield|Ironhammer the Giant|Labradorite Dragon|Last Counter|Lillybot|Madolche Anjelly|Madolche Marmalmaide|Maiden with Eyes of Blue|Majiosheldon|Mecha Phantom Beast Aerosguin|Mecha Phantom Beast Blackfalcon|Mecha Phantom Beast Blue Impala|Mecha Phantom Beast Coltwing|Mecha Phantom Beast Concoruda|Mecha Phantom Beast Dracossack|Mecha Phantom Beast Hamstrat|Mecha Phantom Beast Harrliard|Mecha Phantom Beast Kalgriffin|Mecha Phantom Beast Megaraptor|Mecha Phantom Beast O-Lion|Mecha Phantom Beast Sabre Hawk|Mecha Phantom Beast Stealthray|Mecha Phantom Beast Tetherwolf|Mecha Phantom Beast Turtletracer|Mecha Phantom Beast Warbluran|Mechquipped Angineer|Megazowler|Mermail Abyssmander|Mermail Abyssteus|Mythic Water Dragon|Noble Knight Brothers|Noble Knight Eachtar|Number 13: Embodiment of Crime|Number 31: Embodiment of Punishment|Number 39: Utopia Roots|Number 43: Manipulator of Souls|Number 54: Lion Heart|Number 64: Ronin Raccoon Sandayu|Number 92: Heart-eartH Dragon|Number C92: Heart-eartH Chaos Dragon|Number C96: Dark Storm|Orbital 7|Panther Shark|Powered Inzektron|Prominence Hand|Redox, Dragon Ruler of Boulders|Relay Soul|Sargasso Lighthouse|Secret Sanctuary of the Spellcasters|Silent Wobby|Slacker Magician|Snow Plow Hustle Rustle|Solar Wind Jammer|Sonic Boom|Stand-Off|Stardust Spark Dragon|Super Defense Robot Elephan|Sword Arm of Dragon|Sylvan Komushroomo|Tin Goldfish|Train Connection|Traptrix Nepenthes|Trifortressops|Vain Betrayer|Xyz Dimension Splash|ZW - Lightning Blade|ZW - Ultimate Shield","searcher":"Ancient Gear Box|Aratama|Archfiend Heiress|Black Dragon Collapserpent|Blaster, Dragon Ruler of Infernos|Brotherhood of the Fire Fist - Rooster|Bujin Mikazuchi|Bujin Yamato|Bujingi Peacock|Bujinunity|Constellar Sheratan|Constellar Zubeneschamali|Cyber Dragon Core|Cyber Repair Plant|Diamond Core of Koa'ki Meiru|Duston Roller|Evilswarm Ophion|Fire Formation - Tenki|Fire King Avatar Barong|Galaxy Wizard|Garbage Ogre|Gem-Knight Sardonyx|Ghostrick Parade|Ghostrick Stein|Hazy Flame Cerbereus|Herald of Pure Light|Heraldic Beast Leo|Heroic Challenger - Clasp Sword|Hysteric Sign|Ignoble Knight of Black Laundsallyn|Ignoble Knight of High Laundsallyn|Infestation Infection|King of the Feral Imps|Madolche Messengelato|Madolche Ticket|Magicalized Duston Mop|Mecha Phantom Beast Megaraptor|Mermaid Shark|Mermail Abyssmegalo|Mermail Abysspike|Mermail Abyssteus|Minerva, Lightsworn Maiden|Mound of the Bound Creator|Onomatopaira|Planet Pathfinder|Quick Booster|Reaper of Prophecy|Redox, Dragon Ruler of Boulders|Sabatiel - The Philosopher's Stone|Single Purchase|Spellbook Star Hall|Stoic of Prophecy|Tempest, Dragon Ruler of Storms|Thunder Sea Horse|Tidal, Dragon Ruler of Waterfalls|Tour Bus To Forbidden Realms|Traptrix Myrmeleo|Vampire Sorcerer|White Dragon Wyverburster|ZW - Leo Arms","extender":"Achacha Chanbara|Archfiend Commander|Archfiend Giant|Artifact Labrys|Battlin' Boxer Sparrer|Battlin' Boxer Veil|Big Belly Knight|Bite Bug|Blackwing - Gladius the Midnight Sun|Blackwing - Oroshi the Squall|Blue Mountain Butterspy|Bonfire Colossus|Brotherhood of the Fire Fist - Coyote|Brotherhood of the Fire Fist - Swallow|Bujin Arasuda|Bujin Mikazuchi|Caligo Claw Crow|Chronomaly Aztec Mask Golem|Chronomaly Gordian Knot|Chronomaly Moai Carrier|Chronomaly Tula Guardian|Cockadoodledoo|Confronting the \"C\"|Constellar Aldebaran|Constellar Algiedi|Constellar Alrescha|Constellar Rasalhague|Constellar Siat|Constellar Virgo|Construction Train Signal Red|Deep-Space Cruiser IX|Dododo Buster|Dynatherium|Eagle Shark|Evilswarm Mandragora|Fire King Avatar Barong|Fire King Avatar Garunix|Fire King Avatar Kirin|Fire King Avatar Yaksha|Flying \"C\"|Gagaga Child|Gagaga Clerk|Galaxy Tyranno|Ganbara Lancer|Garbage Lord|Gentlemander|Ghostrick Specter|Gillagillancer|Gimmick Puppet Des Troy|Gimmick Puppet Humpty Dumpty|Gimmick Puppet Magnet Doll|Gimmick Puppet Nightmare|Gladiator Beast Augustus|Gorgonic Gargoyle|Grandram|Guardian Dreadscythe|Hazy Flame Griffin|Hazy Flame Sphynx|Heraldic Beast Eale|Heroic Challenger - Ambush Soldier|Inari Fire|Ironhammer the Giant|Kidmodo Dragon|Legendary Atlantean Tridon|Maiden with Eyes of Blue|Mecha Phantom Beast Harrliard|Mermail Abyssdine|Mermail Abysshilde|Mimimic|Mythic Water Dragon|Noble Knight Brothers|Overlay Booster|Paladin of Photon Dragon|Panther Shark|Photon Slasher|Prominence Hand|Ra's Disciple|Radius, the Half-Moon Dragon|Schwarzschild Limit Dragon|Shadow Vampire|Sharkraken|Shogi Knight|Silent Wobby|Sirenorca|Snow Plow Hustle Rustle|Snowdust Dragon|Solar Wind Jammer|Star Seraph Sage|Star Seraph Scout|Starship Spy Plane|Super Defense Robot Elephan|Super Defense Robot Lio|Super Defense Robot Monki|Sylvan Sagequoia|The Agent of Entropy - Uranus|Tin Goldfish|Trifortressops|Umbral Horror Ghoul|Xyz Remora|Yellow-Bellied Oni|ZW - Eagle Claw","gy_effect":"Amarylease|Archfiend Heiress|Bacon Saver|Battlin' Boxer Glassjaw|Black Dragon Collapserpent|Blackwing - Oroshi the Squall|Blackwing - Steam the Cloak|Blue Flame Swordsman|Brotherhood of the Fire Fist - Buffalo|Brotherhood of the Fire Fist - Caribou|Brotherhood of the Fire Fist - Raven|Brotherhood of the Fire Fist - Tiger King|Bujingi Boar|Bujingi Centipede|Bujingi Fox|Bujingi Hare|Bujingi Quilin|Bujingi Sinyou|Bujingi Turtle|CXyz Dark Fairy Cheer Girl|Carboneddon|Cyber Dragon Core|D.D. Esper Star Sparrow|Dawn Knight|Fire King High Avatar Garunix|Fishborg Archer|Fishborg Launcher|Fishborg Planter|Gazer Shark|Gem-Knight Lazuli|Ghostrick Alucard|Ghostrick Dullahan|Gimmick Puppet Des Troy|Gimmick Puppet Dreary Doll|Gimmick Puppet Shadow Feeler|Gogogo Gigas|Googly-Eyes Drum Dragon|Gorgonic Golem|Gravekeeper's Ambusher|Guardian Dreadscythe|Heraldic Beast Leo|Heraldic Beast Twin-Headed Eagle|Heraldic Beast Unicorn|Heroic Challenger - Ambush Soldier|Interceptomato|Interplanetarypurplythorny Beast|Kidmodo Dragon|Kuriphoton|Lady of the Lake|Laval Phlogis|Lucent, Netherlord of Dark World|Majiosheldon|Mecha Phantom Beast Blue Impala|Mecha Phantom Beast O-Lion|Mecha Phantom Beast Warbluran|Mermail Abyssgunde|Mermail Abysshilde|Mermail Abyssmander|Minerva, Lightsworn Maiden|Nikitama|Nimble Angler|Noble Knight Peredur|Nopenguin|Number 49: Fortune Tune|Number C101: Silent Honor DARK|Overlay Booster|Overlay Sentinel|Puny Penguin|Puralis, the Purple Pyrotile|Rainbow Kuriboh|Sacred Noble Knight of King Artorigus|Secret Sect Druid Wid|Slushy|Snapdragon|Sonic Warrior|Spell Recycler|Stoic of Prophecy|Sylvan Princessprout|Sylvan Snapdrassinagon|Tackle Crusader|Triple Star Trion|Vampire Grace|Vampire Sorcerer|Vampire Vamp|White Dragon Wyverburster|Xyz Agent","hand_disruption":"Battlin' Boxer Cheat Commissioner|Bujin Hirume|Moulinglacia the Elemental Lord|Number 85: Crazy Box|Swarm of Crows|Thestalos the Mega Monarch","fodder":"Aerial Recharge|Black Wing Revenge|Blackwing - Steam the Cloak|Corrupted Keys|Dragonecro Nethersoul Dragon|Duck Fighter|Mecha Phantom Beast Aerosguin|Mecha Phantom Beast Blackfalcon|Mecha Phantom Beast Blue Impala|Mecha Phantom Beast Coltwing|Mecha Phantom Beast Concoruda|Mecha Phantom Beast Dracossack|Mecha Phantom Beast Hamstrat|Mecha Phantom Beast Harrliard|Mecha Phantom Beast Kalgriffin|Mecha Phantom Beast Megaraptor|Mecha Phantom Beast O-Lion|Mecha Phantom Beast Stealthray|Mecha Phantom Beast Tetherwolf|Mecha Phantom Beast Warbluran|Number 42: Galaxy Tomahawk|Number 48: Shadow Lich|Number 64: Ronin Raccoon Sandayu|Number C43: High Manipulator of Chaos|Oh Tokenbaum!|Rose Witch|Scramble!! Scramble!!|The First Monarch|Vertical Landing","tuner":"Blackwing - Hurricane the Tornado|Blackwing - Oroshi the Squall|Blackwing - Steam the Cloak|Brotherhood of the Fire Fist - Boar|Brotherhood of the Fire Fist - Spirit|Cockadoodledoo|Fishborg Archer|Fishborg Launcher|Galaxy Serpent|Genomix Fighter|Labradorite Dragon|Lady of the Lake|Maiden with Eyes of Blue|Masked Chameleon|Mecha Phantom Beast Blue Impala|Mecha Phantom Beast O-Lion|Mecha Phantom Beast Warbluran|Minerva, Lightsworn Maiden|Mystic Macrocarpa Seed|Phantom King Hydride|Phonon Pulse Dragon|Puralis, the Purple Pyrotile|Raiden, Hand of the Lightsworn|Re-Cover|Rider of the Storm Winds|The Agent of Entropy - Uranus","recursion":"Bujin Yamato|Bujintei Susanowo|Kuribandit|Kuriphoton|Minerva, Lightsworn Maiden|Noble Knight Borz|Rank-Up-Magic Astral Force|Retort|Super Defense Robot Lio|Sylvan Bladefender","beatstick":"Abyss Warrior|Archfiend Cavalry|Battlin' Boxer Glassjaw|Black Brachios|Black Dragon Collapserpent|Blue Flame Swordsman|Brotherhood of the Fire Fist - Dragon|Brotherhood of the Fire Fist - Snake|Bujin Hirume|Bujin Mikazuchi|Bujin Yamato|Bujingi Peacock|Constellar Kaus|Cyber Dragon Drei|Dododo Bot|Evilswarm Heliotrope|Evilswarm Salamandra|Evilswarm Zahak|Express Train Trolley Olley|Fire King Avatar Barong|Fire King Avatar Yaksha|Gagaga Caesar|Galaxy Dragon|Gem-Knight Sardonyx|Gishki Natalia|Gishki Psychelone|Gogogo Ghost|Gravekeeper's Heretic|Heraldic Beast Aberconway|Heraldic Beast Leo|Junk Blader|Lionhearted Locomotive|Mecha Phantom Beast Harrliard|Mecha Phantom Beast Megaraptor|Mecha Phantom Beast Sabre Hawk|Noble Knight Drystan|Noble Knight Joan|Noble Knight Peredur|Overlay Sentinel|Paladin of Photon Dragon|Secret Sect Druid Dru|Sylvan Bladefender|Sylvan Flowerknight|Traptrix Atrax|Umbral Horror Ghoul|Valkyrian Knight|Xyz Avenger|Zubaba Buster","summon_enabler":"Evo-Singularity|Flash Fusion|Fragment Fusion|Gishki Photomirror|Luminous Dragon Ritual|Noble Arms - Excaliburn|Purge Ray|Rank-Up-Magic - The Seventh One|Rank-Up-Magic Admiration of the Thousands|Rank-Up-Magic Argent Chaos Force|Rank-Up-Magic Astral Force|Rank-Up-Magic Barian's Force|Rank-Up-Magic Limited Barian's Force|Rank-Up-Magic Quick Chaos|Resurrection of Chakra|Sabatiel - The Philosopher's Stone|Shadow Impulse|The Eye of Timaeus|Xyz Shift|Xyz Universe","flip":"Baby Raccoon Tantan|Cheepcheepcheep|Electromagnetic Bagworm|Evilswarm Azzathoth|Evilswarm Hraesvelg|Galaxy Mirror Sage|Magical Undertaker|Tour Bus To Forbidden Realms","steal":"Ape Magician|Electromagnetic Bagworm|Emperor of Prophecy|Evilswarm Bahamut|Evilswarm Coppelia|Mind Pollutant|Missing Force|Number 46: Dragluon|Oath of Companionship","recruiter":"Assault Dog|Brotherhood of the Fire Fist - Boar|Fire King High Avatar Garunix|Umbral Horror Unform","battle_recruiter":"Assault Dog|Brotherhood of the Fire Fist - Boar|Fire King High Avatar Garunix|Umbral Horror Unform","floater":"Assault Dog|Brotherhood of the Fire Fist - Boar|Fire King High Avatar Garunix|Umbral Horror Unform"}};
// ROLES:END
const ROLE_SETS = {}, NO_ROLES = new Set(), LATER_FORMATS = ['tengu', 'redu', 'hat'];
function roleMap() {
  // each format's own roles (pc reads ROLE_LISTS.pc); Tengu, REDU and HAT read Edison's plus the new cards of every format up to theirs
  const own = E().format && E().format(), at = LATER_FORMATS.indexOf(own), f = at < 0 ? (own === 'yk' ? 'goat' : brainKey()) : own;
  if (!ROLE_SETS[f]) { const m = new Map(); for (const L of (at < 0 ? [ROLE_LISTS[f]] : ['edison', ...LATER_FORMATS.slice(0, at + 1)].map(k => ROLE_LISTS[k]))) for (const r in L || {}) for (const n of L[r].split('|')) { if (!m.has(n)) m.set(n, new Set()); m.get(n).add(r); } ROLE_SETS[f] = m; }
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
/* A monster of theirs that has used its effect twice or more this turn, with no once-per-turn limit, is what their turn runs on (a player's
 report R-2459, 2026-12-24, Edison Tournament: Phoenix Wing Wind Blast hit Dupe Frog in Defense over Substitoad, which had activated five times
 that turn). Worth REPEAT_WORTH more to remove while that turn lasts. Read from the resolved plays, which both players saw. Guard AI136. */
const REPEAT_WORTH = 700, ONCE = /once per turn|once per Chain|only use|only activate/i;
let REPEAT = null;
function repeaters(g) {
  const n = new Map(); for (const p of g.plays || []) if (p.turn === g.turnNo && p.p === g.tp && p.c && p.c.zone === 'm') n.set(p.c.u, (n.get(p.c.u) || 0) + 1);
  const us = new Set(); for (const [u, k] of n) { if (k < 2) continue; const c = findCard(g, u); if (c && c.zone === 'm' && c.pos !== 'set' && !c.negated && !ONCE.test(cardText(E().data(c)))) us.add(u); }
  return us.size ? { turn: g.turnNo, us } : null;
}
const repeatWorth = (g, c) => REPEAT && REPEAT.turn === g.turnNo && c.ctrl === g.tp && c.ctrl !== EVAL_ME && REPEAT.us.has(c.u) ? REPEAT_WORTH : 0;
/* A card I can never Summon (a player's report R-2718, 2026-12-27, Edison: Machina Gearframe added Machina Force, 4600 ATK, instead of Machina
 Fortress): its text says it must be Special Summoned by one named card, and that card isn't left in my Deck, hand or field. My own cards only.
 Guard AI158. */
const ONLYBY = /must be Special Summoned (?:by|with) "([^"]+)"/i, STUCK_WORTH = 200;
function stuckCard(g, c) {
  if (EVAL_ME == null || c.owner !== EVAL_ME || (c.zone !== 'hand' && c.zone !== 'deck')) return false;
  const m = cardText(E().data(c)).match(ONLYBY); if (!m) return false; const P = g.p[c.owner];
  return ![...P.deck, ...P.hand, ...P.m, ...P.st].some(x => x && x !== c && E().name(x) === m[1]);
}
function cardValue(g, c, onField) {
  const d = E().data(c); const n = d.n;
  if (n === 'Unknown card') return 1000;
  if (!onField && stuckCard(g, c)) return STUCK_WORTH;
  const G = goat(), B = brainOf(brainKey()), VT = B.value, FB = B.fieldBonus; // each format's own card values (pc reads BRAINS.pc)
  const know = v => KNOW >= 1 ? v : v * KNOW + (1 - KNOW) * 750;
  if (d.k === 'spell' || d.k === 'trap') {
    if (CARDPLUS && B.valuePlus && B.valuePlus[n] != null) return know(B.valuePlus[n]);
    if (VT[n] != null) return know(VT[n]);
    let rv = 750; for (const r of rolesOf(n)) if (ST_ROLE_VALUE[r] > rv) rv = ST_ROLE_VALUE[r];
    return know(rv);
  }
  const A = onField ? E().atk(g, c) : parseInt(d.atk, 10) || 0, Df = onField ? E().def(g, c) : parseInt(d.def, 10) || 0;
  if (d.k === 'token') return 150 + A * 0.6 + Df * 0.2 + (G ? FB[n] || 0 : 0);
  let stats = 400 + A * 0.75 + Df * 0.15;
  // a wall holds the field in Defense: there its DEF is what it's for. Only when its DEF is higher than its ATK: Attack Position holds the
  // field as well and threatens too, so Gorz (2700 ATK, 2500 DEF) came out in Defense Position (a Discord report, 2026-12-06, Edison)
  if (onField && c.pos !== 'atk' && Df > A && rolesOf(n).has('wall')) stats += Df * 0.2;
  if (onField && c.pos === 'set' && !worksFaceDown(n)) return stats; // face-down: no face-up effect bonus (worksFaceDown)
  if (onField) return stats + repeatWorth(g, c) * KNOW + (FB[n] != null ? FB[n] : roleFieldBonus(n, G, EVAL_ME != null && c.ctrl !== EVAL_ME)) * KNOW;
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
function setShare(c, i) { const d = E().data(c); if (!goat()) return (d.k === 'trap' || d.sub === 'Quick-Play' ? 0.9 : 0.5) - (SETCAP && i >= 2 ? 0.15 * (i - 1) : 0); // setCap (2026-12-05, strong players' habit): at most 2 Set cards, the rest wait for Heavy Storm
  return (d.k === 'trap' || d.sub === 'Quick-Play' ? 0.85 : 0.5) - (i >= 2 ? 0.08 * (i - 1) : 0); } // the 3rd Set card on is more Heavy Storm bait
function chaosFuel(g, p) { let l = 0, dk = 0; for (const c of g.p[p].gy) { const d = E().data(c); if (d.k === 'spell' || d.k === 'trap') continue; if (d.a === 'LIGHT') l++; else if (d.a === 'DARK') dk++; } return Math.min(l, dk); }
// a Spell or Trap that only changes ATK until the end of the turn (no destroy, draw, negate, summon or other lasting effect)
const TB_ATK = /ATK/, TB_TURN = /until the end of (this|the) turn|until the End Phase|during this turn|this turn/i,
  TB_OTHER = /destroy|draw|negat|Special Summon|banish|remove .*from play|return|discard|add |cannot be destroyed|damage|Tribute|control/i;
function tempBoostOnly(c) { const d = c && E().data(c); if (!d || (d.k !== 'spell' && d.k !== 'trap')) return false;
  const t = d.ps && !/^No /.test(d.ps) ? d.ps : d.tx || ''; return TB_ATK.test(t) && TB_TURN.test(t) && !TB_OTHER.test(t); }
/* A lost position still plays like a player (players' reports R-1414, R-1419 and R-1420, 2026-12-09, Edison Advanced): with lethal coming,
 every choice scored as a loss, the scores differed by less than the level's wobble, and the computer picked at random: Mystical Space
 Typhoon on its own Set Skill Drain, a second Skill Drain for 1000 LP, Solemn Judgment on its own Royal Oppression. When every choice
 loses, decide scores them again with IGNORE_END set, which scores the lost board as a board, so it keeps its cards and Life Points
 and hopes for a mistake. */
let IGNORE_END = false;
function evaluate(g, me) {
  if (g.winner != null && !(IGNORE_END && g.winner !== me)) return g.winner === me ? 1e7 : g.winner === -1 ? 0 : -1e7;
  // a boost that ends this turn is worth nothing when no battle is left in it for me to use it in: the opponent's turn outside the
  // Battle Phase, or any End Phase (a player's report, 2026-11-30: the CPU used Rush Recklessly in the player's Draw Phase)
  const moot = g.phase === 'end' || (g.tp !== me && g.phase !== 'battle'), kept = [];
  if (moot) for (const c of [...g.p[0].m, ...g.p[1].m]) if (c && c.mods && c.mods.some(m => m.end)) { kept.push([c, c.mods]); c.mods = c.mods.filter(m => !m.end); }
  try { return evalCore(g, me); } finally { for (const [c, m] of kept) c.mods = m; }
}
/* A face-up card of theirs that builds up damage to burn me (Wave-Motion Cannon: 1000 for each of its controller's Standby Phases since it
 was activated; or a card that inflicts damage per counter) is a clock, not a flat 500 (a Discord report, 2026-12-05, Goat Advanced,
 Lockdown Burn: the computer's Spell/Trap removal hit another card while an active Wave-Motion Cannon was about to win). Worth the
 damage it could deal in their next Main Phase, as Life Points, plus a lethal margin when that reaches mine. */
const CBURN = /inflict (\d+) damage to your opponent for each (?:\w+ )?counter/i, SBURN = /(\d+) damage[^.]*Standby Phases|Standby Phases[^.]*x (\d+)/i;
function counterBurn(g, c, myLp) {
  const t = cardText(E().data(c)); let dmg = 0, m;
  if ((m = SBURN.exec(t)) && c.turnIn != null) { const next = g.tp === c.ctrl ? g.turnNo : g.turnNo + 1; dmg = +(m[1] || m[2]) * Math.max(0, Math.floor((next - c.turnIn) / 2)); }
  else if ((m = CBURN.exec(t))) dmg = +m[1] * (Object.values(c.ctr || {}).reduce((a, b) => a + (+b || 0), 0) + (/Standby Phase/i.test(t) ? 1 : 0));
  return dmg ? Math.min(dmg, myLp) * 0.55 + (dmg >= myLp ? 2500 : 0) : 0;
}
/* My own Wave-Motion Cannon is a clock too: it was worth a flat face-up card, less than keeping it in the hand, so the computer held it for
 turns with an open zone (R-2437, 2026-12-24, Perfect Circle Tournament). Worth half the damage it could deal after my next Standby Phase
 (they may destroy it first). Guard AI133. */
const BURN_CLOCK = 0.5;
function burnClock(g, c, lp) { const t = cardText(E().data(c)), m = c.turnIn != null && /Standby Phases[^.]*passed/i.test(t) && SBURN.exec(t); if (!m) return 0;
  const next = g.tp === c.ctrl ? g.turnNo + 2 : g.turnNo + 1; return Math.min(+(m[1] || m[2]) * Math.max(0, Math.floor((next - c.turnIn) / 2)), lp) * 0.55 * BURN_CLOCK; }
/* A face-up Future Fusion still counting down brings its Fusion Monster at its controller's next Standby Phases: destroying it first stops
 that summon, so it is worth about a Fusion Monster, not a flat face-up card (a Discord report, 2026-12-10, Edison: the computer's
 Mystical Space Typhoon hit a Set card while the player's Future Fusion had 1 turn left). Once the monster is out, the lookahead already
 sees it destroyed along with Future Fusion. Guard AI84. */
const PENDING_SUMMON = { 'Future Fusion': 1800 };
// the lookahead's copies don't carry the engine's turnsLeft badge count: then it is read from the turn it was activated (Future Fusion
// summons in its controller's 2nd Standby Phase after that, 4 turns on)
function pendingSummon(g, c) { const w = PENDING_SUMMON[E().name(c)]; if (!w) return 0;
  return (c.turnsLeft != null ? c.turnsLeft > 0 : g.turnNo - (c.turnIn || 0) < 4) ? w : 0; }
/* A face-down monster of theirs that I know burns me when flipped (a player's report R-1507, 2026-12-10, Goat Tournament: at 600 LP the
 computer banished D.D. Warrior Lady with Black Luster Soldier instead of the Stealth Bird it had watched turn face-down, and Stealth
 Bird's next Flip Summon won the duel). Worth its damage as Life Points, plus a lethal margin when that reaches mine, like counterBurn.
 Only for a card the computer saw (known): an unseen Set monster stays a flat face-down card. Guard AI86. */
const FLIPBURN = /(?:When this card is (?:Flip Summoned|flipped face-up)|FLIP:)[^.]*?[Ii]nflict (\d+) damage to your opponent/;
function flipBurn(g, c, myLp) { if (!known(c)) return 0; const m = FLIPBURN.exec(cardText(E().data(c)) || ''); if (!m) return 0;
  const dmg = +m[1]; return Math.min(dmg, myLp) * 0.55 + (dmg >= myLp ? 2500 : 0); }
/* Silent Psychic Wizard banishes a Psychic from my Graveyard and Special Summons it once the Wizard goes from the field to the Graveyard (a
 player's report, 2026-12-26, HAT Tournament: the computer always said no). Every Graveyard card counts 15 and the coming monster counted
 nothing, so yes lost by 15 each time. The Wizard now carries part of that monster's worth; it turns into the whole monster when the Wizard
 is destroyed or used for a Synchro Summon, so the lookahead also wants that. A loss, clear of the lower levels' wobble, when the Wizard would be banished instead (Macro
 Cosmos), or for an Extra Deck monster that was never properly Summoned: it can't come back. Guard AI145. */
const BACK_SHARE = 0.35, BACK_LOST = -300, NO_GY = ['Macro Cosmos', 'Dimensional Fissure', 'Banisher of the Radiance', 'Banisher of the Light'];
function backWorth(g, c) {
  if (c.backU == null) return 0; const b = g.p[c.owner].ban.find(x => x && x.u === c.backU); if (!b) return 0;
  if (/fusion|ritual|synchro|xyz/.test((E().data(b) || {}).k || '') && b.proper === false) return BACK_LOST;
  if (g.p.some(P => [...P.m, ...P.st].some(x => x && x.pos !== 'set' && !x.negated && NO_GY.includes(E().name(x))))) return BACK_LOST;
  return cardValue(g, b) * BACK_SHARE;
}
function evalCore(g, me) {
  let s = 0; const BRN = brainOf(brainKey());
  // an empty Deck loses at its owner's next draw (a player's report, 2026-11-30: the CPU drew its last card with Jar of Greed)
  for (const p of [0, 1]) if (!g.p[p].deck.length) s += (p === me ? -1 : 1) * 3e6;
  for (const p of [0, 1]) {
    const sign = p === me ? 1 : -1, P = g.p[p];
    let v = Math.min(P.lp, 8000) * 0.55 + Math.max(0, P.lp - 8000) * 0.15;
    if (P.lp <= 2000) v -= (2000 - P.lp) * fw(0.4, FIT.low, 'low'); // low LP is extra dangerous
    for (const c of P.m) if (c) {
      if (c.backU != null) v += backWorth(g, c) * (c.owner === p ? 1 : -1);
      if (c.pos === 'set') v += p === me ? cardValue(g, c, true) * 0.9 * fw(1, FIT.mySetM, 'mySetM') + (isFlipMon(E().data(c)) ? FLIP_WORTH : 0) + (CARDPLUS && BRN.setBonus && BRN.setBonus[E().data(c).n] || 0) * KNOW : fw(1000, FIT.theirSetM, 'theirSetM') + flipBurn(g, c, g.p[me].lp);
      else v += cardValue(g, c, true) * fw(1, FIT.mon, 'mon') * (c.ctrl !== c.owner && c.flags.ctrlUntil != null ? 0.15 : 1);
    }
    let nSet = 0;
    // their Set cards are mostly Traps; with my Trap lock face-up (Jinzo) only a Set Spell can still hurt me, so each counts for less
    // and Mystical Space Typhoon isn't spent on a dead Sakuretsu Armor (2026-12-01, Zack's Goat demo)
    const theirSet = (p !== me && trapLock(g, me) ? 400 : 850) * fw(1, FIT.theirSet / 850, 'theirSet');
    for (const c of P.st) if (c) v += c.pos === 'set' ? (p === me ? setWorth(g, c, P) * setShare(c, nSet++) : theirSet) : fw(500, FIT.stUp, 'stUp') + (p !== me ? counterBurn(g, c, g.p[me].lp) : burnClock(g, c, g.p[1 - me].lp)) + pendingSummon(g, c);
    v += P.hand.length * (p === me ? 0 : fw(750, FIT.theirHand, 'theirHand'));
    if (p === me) for (const c of P.hand) v += cardValue(g, c) * HANDKEEP;
    v += Math.min(P.gy.length, 10) * fw(15, FIT.gy, 'gy');
    if (CARDPLUS) v += gyWorth(g, p, me, BRN) * KNOW;
    v += treebornWorth(g, p) + frogLock(g, p);
    s += sign * v;
  }
  // board pressure: their strongest face-up attacker against my best
  const best = p => Math.max(0, ...g.p[p].m.filter(c => c && c.pos === 'atk').map(c => E().atk(g, c)));
  s += (best(me) - best(1 - me)) * fw(0.2, FIT.best, 'best');
  s -= exposure(g, me) * fw(1, FIT.expose, 'expose');
  if (!goat()) s -= fortressRisk(g, me);
  if (goat()) s += goatTerms(g, me);
  else if (SETRISK) s += SETRISK * setRisk(g, me);
  return s;
}
/* The Graveyard as a resource (edison-engine 2026-12-05, from strong players' duels: they use Dark Grepher's effect 82% of the time,
 the computer never did, because a card in the Graveyard was worth 15 and the DARK it discards was worth a card). gyValue: what a
 card with a Graveyard effect is worth sitting there (Plaguespreader Zombie, Necro Gardna...), for either side. gyFuel: DARKs in my
 Graveyard count toward Dark Armed Dragon's summon (exactly 3) while one is still in my hand or Deck, and are its ammunition once it
 is on my field. Brains without these fields (Goat, PC) score 0 here. */
/* The Frog lock (a Discord report, 2026-12-06, Edison Frogs: the computer "does not get there"): Treeborn Frog comes back every Standby
 Phase only while its owner has no Spell or Trap on the field, so a live loop is worth TREEBORN_LIVE (a free Tribute for Caius or Raiza
 each turn) and nothing once a Set card blocks it. Without it the computer Set a Trap and ended the loop for nothing. Every level: a
 card rule, not a tuning term. */
const TREEBORN_LIVE = 700;
function treebornWorth(g, p) { const P = g.p[p], TB = c => c && E().data(c).n === 'Treeborn Frog';
  return P.gy.some(TB) && !P.st.some(Boolean) && P.m.some(c => !c) && !P.m.some(TB) ? TREEBORN_LIVE : 0; }
/* The Frog lock itself (the same player's answer, 2026-12-13, Edison: the lock is "2 Dupe Frog, or Dupe Frog + Substitoad"). Each face-up
 Dupe Frog lets the opponent attack only that Dupe Frog, so two of them stop every attack; with Substitoad face-up no Frog is destroyed by
 battle, so the one attack left does nothing. Worth FROG_LOCK on top of the cards, for either side (mine to build, theirs to break). */
const FROG_LOCK = 1400;
function frogLock(g, p) { if (goat()) return 0; let dupe = 0, sub = 0;
  for (const c of g.p[p].m) if (c && c.pos !== 'set') { const n = E().data(c).n; if (n === 'Dupe Frog') dupe++; else if (n === 'Substitoad') sub++; }
  return dupe >= 2 || (dupe && sub) ? FROG_LOCK : 0; }
function gyWorth(g, p, me, B) {
  const P = g.p[p]; let v = 0;
  if (B.gyValue) for (const c of P.gy) v += B.gyValue[E().data(c).n] || 0;
  const F = B.gyFuel; if (!F || p !== me) return v;
  let n = 0; for (const c of P.gy) { const d = E().data(c); if (d.a === F.attr && d.k !== 'spell' && d.k !== 'trap') n++; }
  const has = cs => cs.some(c => c && F.users.includes(E().data(c).n));
  if (has(P.m) && P.m.some(c => c && c.pos !== 'set' && F.users.includes(E().data(c).n))) v += F.ammo * Math.min(n, F.max);
  else if (has(P.hand) || has(P.deck)) v += F.per * Math.min(n, F.max) - (has(P.hand) ? F.over * Math.max(0, n - F.max) : 0);
  return v;
}
/* Exposure (2026-11-27): the lookahead never plays their turn, so an open field cost nothing and the computer kept
 Magician of Faith or a Thunder Dragon in hand with Breaker staring at an empty board (a monster is worth less on the
 field than in the hand, so Setting one only ever looked like a loss). This is the damage their face-up attackers can
 deal me next turn past my blockers (each of my monsters stops one attack, their strongest get through), with an extra
 cost when it is lethal. Only my own exposure counts: theirs is what my Battle Phase is for. */
let EXPOSE = 0;
// attacks twice every Battle Phase, and attacks again after destroying a monster by battle (cards that need a cost or another card are left out)
const TWICE = new Set(['Cyber Twin Dragon', 'Darkness Destroyer', 'Destiny HERO - Double Dude', 'Hayabusa Knight', 'Master Monk', 'Mataza the Zapper', 'Twinheaded Beast', 'Morphtronic Boomboxen',
  'Wattwoodpecker', 'Wattsquirrel', 'Wattmole', 'Gem-Knight Topaz', 'Double Shark']);
const AGAIN = new Set(['Black Luster Soldier - Envoy of the Beginning', 'Ruin, Queen of Oblivion', "Koa'ki Meiru Bergzak", 'Worm Warlord', 'Stygian Sergeants', 'Lord British Space Fighter']);
function exposure(g, me) {
  if (!EXPOSE || g.winner != null) return 0;
  /* a monster that attacks more than once counts once per attack (a player's report R-2679, 2026-12-27, Goat Tournament: at 1500 LP Chaos Sorcerer
   banished Ninja Grandmaster Sasuke and left Black Luster Soldier, which destroys it and attacks again for the win). Guard AI148. */
  const their = g.p[1 - me].m.filter(c => c && c.pos === 'atk').flatMap(c => { const A = E().atk(g, c) || 0, n = E().name(c);
    return !c.negated && (TWICE.has(n) || AGAIN.has(n) && g.p[me].m.some(x => x && A > ((x.pos === 'atk' ? E().atk(g, x) : E().def(g, x)) || 0))) ? [A, A] : [A]; }).filter(a => a > 0).sort((a, b) => b - a);
  const free = their.length - g.p[me].m.filter(Boolean).length;
  const lp = g.p[me].lp; let dmg = 0; for (let i = 0; i < free; i++) dmg += their[i];
  /* and the battle damage through my weaker Attack Position monsters (a player's report R-1433, 2026-12-09, Edison Advanced: Sangan stayed
   in Attack Position in front of a 3000 ATK Beast King Barbaros, and the switch to Defense, which saves 2000 LP and loses nothing, scored
   below ending the turn): their biggest attackers left after the direct ones, each against my weakest face-up Attack Position monster */
  const pool = their.slice(Math.max(0, free)), weak = g.p[me].m.filter(c => c && c.pos === 'atk').map(c => E().atk(g, c) || 0).sort((a, b) => a - b);
  for (const A of weak) { if (!pool.length || pool[0] <= A) break; dmg += pool.shift() - A; }
  if (dmg <= 0) return 0;
  return EXPOSE * (Math.min(dmg, lp) * 0.3 + (dmg >= lp ? 1500 : 0));
}
/* Chimeratech Fortress Dragon bait (a Discord report, 2026-12-07, Edison: "sim leaving cyber and a machine onboard is a mistake, that
 leaves the sim wide open for me to make chimeratech"). Fortress is made by sending "Cyber Dragon" plus any Machines from either field
 to the GY, so a face-up Cyber Dragon and my face-up Machines hand them a free removal of all of them and a big monster. Their Extra
 Deck is hidden, so this is a risk, not a certainty: the Machines of mine it would take count at RISK of their worth, plus a big
 body for them. Only while they have an Extra Deck. Edison and Perfect Circle (no Fortress in Goat). Guard AI57. */
const FORTRESS_RISK = 0.6, FORTRESS_BODY = 900;
function fortressRisk(g, me) {
  if (!EXPOSE || g.winner != null || !g.p[1 - me].extra.length) return 0;
  const up = c => c && c.pos !== 'set', mach = c => up(c) && /Machine/i.test(E().data(c).r || ''), cyber = c => up(c) && /^(Proto-)?Cyber Dragon$/.test(E().data(c).n);
  if (![...g.p[0].m, ...g.p[1].m].some(cyber)) return 0;
  const mine = g.p[me].m.filter(mach); if (mine.length + g.p[1 - me].m.filter(mach).length < 2 || !mine.length) return 0;
  return EXPOSE * (FORTRESS_RISK * mine.reduce((v, c) => v + cardValue(g, c, true), 0) + FORTRESS_BODY);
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
let TRAPRISK = 1; let SETRISK = 0; let SETSHARE = 1; let SETCAP = 0;
/* cardPlus (edison-engine 2026-12-05): the brain's newer card terms (gyValue, gyFuel, setBonus, valuePlus) count only for a level that
 turns them on, so the locked live levels keep the values they were tuned with. On for Edison Tournament (cardPlus: 1 in js/ai/edison.js, R-1339, 2026-12-07). */
let CARDPLUS = 0;
/* handKeep (2026-12-13, level tuning): what a card in my hand is worth against the same card played, 0.8 by default. Tournament played its
 hand out faster than Advanced and ended turns with fewer monsters and a worse card swing than even the weakest players, so it is a level setting. */
let HANDKEEP = 0.8;
/* Fitted weights (Edison Tournament rebuild step 1, Zack 2026-12-06: "Yes, start step 1"): a logistic fit of who won over 38,958
 start-of-turn positions from 3,734 Edison Tournament duels (play/tools/fit-positions.mjs, fit-eval.py). Against Life Points it
 values the opponent's hand, Set monsters, face-up Spells/Traps, the Graveyard and the strongest attacker more, and a face-up
 monster's own stats less. FITW blends from the live weights (0) to the fitted ones (1); a level's fitW, off in every live level. */
let FITW = 0; const FIT = { mon: 0.30, best: 0.71, mySetM: 2.21, theirSetM: 2329, stUp: 1260, theirSet: 1032, theirHand: 1143, gy: 60, low: 0.68, expose: 0.76 };
let FITP = null; const fw = (live, fit, k) => live + (fit - live) * (FITP && !FITP[k] ? 0 : FITW);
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
 later from the hand stays unknown. My own cards on my field are remembered too (AI176, a player's report R-2909, 2026-12-29, Goat Tournament:
 the player took the computer's Set Gamma the Magnet Warrior with Creature Swap, and it attacked Gamma with a weaker monster). Each side
 has its own memory, so one side's Set cards never reach the other. */
const SEEN = new WeakMap(); let KNOWN = null;
function remember(g, me) {
  let both = SEEN.get(g); if (!both) SEEN.set(g, both = [new Map(), new Map()]);
  const m = both[me], o = g.p[1 - me];
  for (const P of g.p) for (const z of ['hand', 'gy', 'ban', 'deck', 'extra']) for (const c of P[z]) m.delete(c.u);
  for (const c of [...g.p[me].m, ...g.p[me].st]) if (c) m.set(c.u, c.id);
  // a card I own on their side is one they took from me; its id can change on the way when my Deck holds another copy, so go by its owner
  for (const c of [...o.m, ...o.st]) if (c && c.owner === me) m.set(c.u, c.id);
  for (const c of [...o.m, ...o.st]) if (c && c.pos !== 'set') m.set(c.u, c.id);
  KNOWN = m;
  /* Cards they added to their hand in the open (a player's report I-1357, 2026-12-07, Edison: the computer saw Vayu searched with
   Black Whirlwind and never declared it with Mind Crush). A search or a card returned from the Graveyard is shown, so a person knows
   it's in that hand until it leaves. A card new to their hand counts as known when this turn's log says they added a card of that
   name to the hand; a draw stays unknown. hide() keeps these cards as they are, and Mind Crush (any declare) names them first. */
  let k = SEEN_HAND.get(g); if (!k) SEEN_HAND.set(g, k = { known: new Map(), prev: new Set(), log: 0 });
  const lg = g.log || [], added = new Map(), re = new RegExp('^' + (o.name || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' added (.+) to the hand\\.$');
  for (let i = Math.min(k.log, lg.length); i < lg.length; i++) { const x = String(lg[i]).match(re); if (x) added.set(x[1], (added.get(x[1]) || 0) + 1); }
  k.log = lg.length; const now = new Set(o.hand.map(c => c.u));
  for (const u of [...k.known.keys()]) if (!now.has(u)) k.known.delete(u);
  for (const c of o.hand) if (!k.prev.has(c.u)) { const n = E().name(c), left = added.get(n) || 0; if (left) { k.known.set(c.u, c.id); added.set(n, left - 1); } }
  k.prev = now; KHAND = k.known;
}
function crushCard(c) { const d = c && E().data(c); return !!d && d.k !== 'normal' && /Declare 1 card name; if that card is in your opponent's hand, they must discard/i.test(d.tx || ''); }
const SEEN_HAND = new WeakMap(); let KHAND = null;
const knownHand = c => !!(KHAND && c && KHAND.get(c.u) === c.id);
function knownHandNames(g, p) { return g.p[p].hand.filter(knownHand).map(c => E().name(c)); }
const known = c => !!(KNOWN && c && KNOWN.get(c.u) === c.id);
function hide(h, me) {
  const o = h.p[1 - me];
  /* cfg.peek[me] (the Gauntlet's "they Peek you" curse, v1.96): this seat sees the other's hand for the whole duel, so it keeps the real cards */
  const peek = !!(h.cfg && Array.isArray(h.cfg.peek) && h.cfg.peek[me]);
  if (!peek) for (const c of o.hand) if (!knownHand(c)) c.id = 'unk-mon';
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
let TIME_CAP = Infinity; // phones (R-2152, Dec 21): a decision's hard time limit in ms, set by the duel host (AI.setTimeCap); desktop stays Infinity
const WIN_SEEN = 5e6; // a line scored this high ends in a won duel (evaluate gives 1e7)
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
  try { h = play(g, me, [...pre, keys]); trapGone(h, me); rollout(h, me, true, true); trapGone(h, me); } catch (e) { return -1e6; }
  const mix = h.prompt && mixPicks(h, h.prompt, me);
  if (mix) { const at = h.history.slice(g.history.length); drop(h); let best = -Infinity; for (const m of mix) best = Math.max(best, sim(g, me, m, depth, at, width, width2)); return best; }
  comeBack(g, h, me);
  const mine = h.prompt && h.prompt.p === me && h.prompt.type === 'idle' && h.tp === me && h.turnNo === g.turnNo, stillBattle = mine && h.phase === 'battle';
  const line = mine ? h.history.slice(g.history.length) : null, opts = mine && depth > 0 ? candidates(h, h.prompt).filter(k => k[0] !== 'end').slice(0, width) : [];
  let v;
  if (QUIESCE && mine) v = finishTurn(h, me); // h is used up here
  // every level plays out the attacks a Battle Phase leads to, the plain way (greedyBattle), before scoring it: entering battle does
  // nothing on its own, so without this the levels that don't look ahead scored it the same as ending the turn and often never
  // attacked (a player's report R-1034, 2026-11-30: an Intermediate CPU kept Junk Synchron and Swap Frog home against an empty field)
  else if (mine && keys[0] === 'bp') { const b = greedyBattle(h, me); v = b === -Infinity ? evaluate(h, me) : b; }
  // their attacks (2026-12-07, Zack: "general fix"): a choice made on their turn before their Battle Phase is over is scored after their
  // attacks are played out the plain way, so a card whose worth is stopping those attacks (Return from the Different Dimension,
  // Scapegoat, Waboku) is seen for what it saves. Before this the line stopped at their next free action and never saw the damage.
  else if (theirAttacks(g, h, me)) { greedyBattle(h, 1 - me); v = evaluate(h, me); }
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
/* A monster of theirs that goes back to the hand on their turn and can Special Summon itself again for free (a player's report R-2257,
 2026-12-22, Edison Tournament: Compulsory Evacuation Device on Cyber Dragon while the computer had a monster, and Cyber Dragon came
 straight back). The hand counts every card the same, so the line looked like a removal. Now it plays that Summon first when the rules
 offer it at their next free action. A Summon with a cost isn't free, so it's left out. Every level. Guard AI121. */
const SS_COST = /by (?:banishing|removing|discarding|tributing|sending|returning|paying)|(?:discard|tribute|banish|send|pay) .{0,60}(?:to special summon|: special summon)/i;
function comeBack(g, h, me) {
  const pr = h.prompt, op = 1 - me;
  if (g.tp !== op || h.tp !== op || h.turnNo !== g.turnNo || h.winner != null || !pr || pr.p !== op || pr.type !== 'idle' || !/^main/.test(h.phase)) return;
  const was = new Set(g.p[op].m.filter(c => c && c.pos !== 'set').map(c => c.u));
  for (const c of h.p[op].hand) if (was.has(c.u) && pr.opts.some(o => o.key === 'sp:' + c.u) && !SS_COST.test(cardText(E().data(c)) || '')) {
    E().act(h, ['sp:' + c.u]); rollout(h, me, true, true); return; }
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
function theirAttacks(g, h, me) {
  return g.tp !== me && h.tp === g.tp && h.turnNo === g.turnNo && h.winner == null && h.prompt && h.prompt.p !== me && h.prompt.type === 'idle'
    && (h.phase === 'main1' || h.phase === 'battle') && h.p[1 - me].m.some(c => c && c.pos === 'atk') && (g.turnNo > 1 || (g.cfg && g.cfg.board));
}
function trapGone(h, me) { if (!TRAPPLAN || TRAPPLAN.sprung) return; const c = h.p[1 - me].st[TRAPPLAN.zone]; if (!(c && c.u === TRAPPLAN.u && c.pos === 'set')) TRAPPLAN.sprung = true; }
/* An attacker's own Damage-Step-only boost written on its card (a Discord report, 2026-12-09, Edison: the computer Set Jain, Lightsworn
 Paladin, 1800 ATK, instead of attacking over a 2000 ATK Blackwing - Sirocco the Dawn; Jain is 2100 while attacking a monster). The quick
 battle checks compared its plain ATK, so the attack was never played in the lookahead. Covers "If this card attacks an opponent's
 monster, it gains N ATK during the Damage Step only" (Cyber Dragon Zwei, Black Veloci, Max Warrior...), Jain's wording, and the
 Defense Position version (Blackwing Armed Wing). Not while its effects are negated. */
const DSB = {};
function dsBoost(g, a, t) {
  if (!a || !t || a.negated) return 0; const n = E().data(a).n;
  if (!(n in DSB)) { const x = cardText(E().data(a)) || ''; let m;
    DSB[n] = (m = /(?:if this card attacks (?:an opponent's|a) monster,? (?:this card |it )?gains (\d+) ATK|gains (\d+) ATK while attacking an opponent's monster)[^.]*?during the Damage Step only/i.exec(x)) ? { v: +(m[1] || m[2]) }
      : (m = /if this card attacks a Defense Position monster,? (?:this card |it )?gains (\d+) ATK during the Damage Step only/i.exec(x)) ? { v: +m[1], def: true } : null; }
  const b = DSB[n]; return !b ? 0 : b.def && t.pos === 'atk' ? 0 : b.v;
}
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
          else if (t.pos === 'set') { if (A + dsBoost(h, a, t) <= E().def(h, t)) continue; s = 5e4 + cardValue(h, t, true); }
          else { const T = t.pos === 'atk' ? E().atk(h, t) : E().def(h, t); if (A + dsBoost(h, a, t) <= T) continue; s = 5e4 + cardValue(h, t, true); } }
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
/* Their cards I can see answer inside a line (oppVis, 2026-12-05, from the high-level duel videos' most common lessons): a line passed
 every window of theirs, so a Necro Gardna in their Graveyard never stopped an attack and a face-up Stardust Dragon never negated a
 destroy effect, and the computer counted lethal and committed into both. For a level with oppVis, a response window of theirs that
 offers an activation of a card that is face-up on the field, in a Graveyard or banished (public cards, never their hand or Set cards)
 tries passing and each of those on short copies and plays the one worst for me. Not nested (the copies pass), and not inside a
 guessed-Trap line (TRAPPLAN answers those). */
let OPPVIS = false, OPPNEST = false;
function visOpt(h, o) {
  const c = o.u && findCard(h, o.u); if (!c) return false;
  if (E().onField(c)) return c.pos !== 'set';
  return h.p.some(P => P.gy.includes(c) || P.ban.includes(c) && c.pos !== 'set');
}
function oppVisible(h, me, pr) {
  if (TRAPPLAN) return false;
  const os = pr.opts.filter(o => /^a:/.test(o.key) && visOpt(h, o)); if (!os.length) return false;
  OPPNEST = true;
  const tryKey = k => { let c; try { c = E().clone(h); E().act(c, [k]); rollout(c, me, true); return evaluate(c, me); } catch (e) { return Infinity; } finally { drop(c); } };
  let best = 'pass', bv;
  try { bv = tryKey('pass'); for (const o of os) { const v = tryKey(o.key); if (v < bv) { bv = v; best = o.key; } } } finally { OPPNEST = false; }
  E().act(h, [best]); return true;
}
/* Their battling monster's own effect (a player's report R-2823, 2026-12-28, Goat Tournament): Black Luster Soldier attacked D.D. Warrior Lady
 for "lethal" with its second attack, and she banished it first. A line passed every window of theirs, so an optional effect printed on the
 monster in the battle never happened in the plan, and every choice that turn counted as a win. They now take whichever answer is worst for me.
 Every level: the card is face-up and in the battle. Guard AI172. */
function theirBattler(h, me, pr) {
  if (TRAPPLAN || OPPNEST || !h.aw) return false; const us = [h.aw.a, h.aw.t].filter(c => c && c.ctrl !== me && c.pos !== 'set').map(c => c.u);
  return pr.opts.some(o => /^a:/.test(o.key) && us.includes(o.u)) && oppVisible(h, me, { ...pr, opts: pr.opts.filter(o => us.includes(o.u)) });
}
/* Their yes/no choices (a player's report R-1455, 2026-12-09, Edison Tournament). The lookahead answered every one "yes" for them, so it
 pictured them paying 800 LP for Krebons to negate an attack that only cost the computer 700 (Cloudian - Acid Cloud, which can't be
 destroyed in battle, attacking a bigger Krebons) and attacked for nothing. They take whichever answer is worse for me, each played
 to the next free action. Not nested: inside that check their later yes/no choices are "yes" as before. */
let YN_IN = false;
function theirYesNo(h, me) {
  YN_IN = true; const v = {};
  try { for (const a of ['y', 'n']) { let c; try { c = E().clone(h); E().act(c, [a]); rollout(c, me, true); v[a] = evaluate(c, me); } catch (e) { v[a] = Infinity; } if (c) drop(c); } }
  finally { YN_IN = false; }
  return [v.n < v.y ? 'n' : 'y'];
}
function rollout(h, me, autoPass, stopMix) { // play forward until the next free action or a real choice for `me`
  for (let n = 0; n < 60 && h.prompt; n++) {
    const pr = h.prompt;
    if (pr.type === 'idle') return;
    if (stopMix && mixPicks(h, pr, me)) return; // sim tries each mix itself
    if (DMGSTEP && pr.type === 'respond' && pr.p === me && h.inDmg && dmgStep(h, me, pr)) continue;
    if (OPPVIS && !OPPNEST && pr.type === 'respond' && pr.p !== me && oppVisible(h, me, pr)) continue;
    if (pr.type === 'respond' && pr.p !== me && theirBattler(h, me, pr)) continue;
    if (!autoPass && pr.p === me && pr.type === 'respond' && !(TRAPPLAN && TRAPPLAN.sprung)) return;
    if (pr.type === 'yesno' && pr.p !== me && !YN_IN) { E().act(h, theirYesNo(h, me)); continue; }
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
/* A summon of 2 or more cards at once from my own Deck, hand or Graveyard (a player's report, 2026-12-09, Edison: Rescue Cat). The
 default pick takes the highest-valued cards, so the lookahead pictured Rescue Cat bringing two Gladiator Beast Samnites that die in
 the End Phase, scored the Cat below doing nothing and never used it; the real play is Samnite plus Test Tiger, which tags into a
 Gladiator Beast that stays. sim plays each mix of the best few names instead (at most 6 lines). Returns the answers, or null. */
function mixPicks(g, pr, me) {
  if (pr.type !== 'pick' || pr.p !== me || g.tp !== me || pr.declare || pr.hint === 'cost' || pr.hint === 'bad' || !(pr.max >= 2) || pr.min !== pr.max) return null;
  if (!/Special Summon/i.test(pr.text || '')) return null;
  const cards = pr.opts.map(o => findCard(g, o.u)); if (cards.some(c => !c || c.owner !== me || c.zone === 'm' || c.zone === 'st')) return null;
  const byName = new Map(); for (const c of cards) { const n = E().data(c).n; if (!byName.has(n)) byName.set(n, []); byName.get(n).push(c); }
  if (byName.size < 2) return null;
  const val = c => cardValue(g, c, false), names = [...byName.keys()].sort((a, b) => val(byName.get(b)[0]) - val(byName.get(a)[0])).slice(0, 4);
  const out = [], k = pr.max, pick = (i, left, acc) => { if (out.length >= 6) return; if (!left) { out.push(acc.map(c => 'u' + c.u)); return; } if (i >= names.length) return;
    const cs = byName.get(names[i]); for (let t = Math.min(left, cs.length); t >= 0; t--) pick(i + 1, left - t, acc.concat(cs.slice(0, t))); };
  pick(0, k, []); return out.length > 1 ? out : null;
}
// A stat equip stays on its target when temporary control expires. Megamorph
// doubles ATK while behind on LP and halves it while ahead.
function megaTarget(g, me, c) {
  if (!c || c.zone!=='m' || c.pos!=='atk' || c.ctrl!==c.owner) return false;
  const diff=g.p[me].lp-g.p[1-me].lp;
  return diff<0 ? c.ctrl===me : diff>0 && c.ctrl!==me;
}
function megaChoices(g,pr) {
  const link=g.chain?.[g.chain.length-1];
  if (pr.max!==1 || !link?.c || link.p!==pr.p || E().name(link.c)!=='Megamorph') return pr.opts;
  const good=pr.opts.filter(o=>megaTarget(g,pr.p,findCard(g,o.u)));
  return good.length ? good : pr.opts;
}
/* A Spell or Trap already being used that goes to the Graveyard anyway (Mystical Space Typhoon on the chain): destroying it does nothing. The
 lookahead pictured the computer's Dust Tornado hitting the very Mystical Space Typhoon that was about to destroy it, so chaining it scored
 below losing it (a player's report R-2437, 2026-12-24, Perfect Circle Tournament). Swords of Revealing Light and the like stay on the
 field, so they still count. Guard AI132. */
/* Dragon Ravine's rule (cfg.hide: a Spell or Trap can't destroy a Level 7 or higher monster): not a target for one that destroys. The lookahead
 pictured Tribute to the Doomed on the biggest monster, saw nothing happen and never used it on the Level 4 beside it. Guard AI149. */
function shielded(g, c) { if (!g.cfg || !g.cfg.hide || !c || Number(g.selHint) !== 502 || !E().hideSafe) return false;
  const L = (g.solving && g.solving.L) || (g.chain && g.chain[g.chain.length - 1]); return !!(L && L.c) && E().hideSafe(g, L.c, c); }
function spentCard(g, c) { if (!c || c.zone !== 'st' || !(g.chain || []).some(L => L.c && L.c.u === c.u)) return false; const d = E().data(c) || {};
  return (d.k === 'spell' || d.k === 'trap') && !/Continuous|Equip|Field/i.test(d.sub || '') && !/remains? (?:face-up )?on the field|equip (?:it|this card)/i.test((d.tx || '') + ' ' + cardText(d)); }
function defaultAnswer(g, pr) {
  if (pr.type === 'respond') return ['pass'];
  if (pr.type === 'yesno') return ['y'];
  if (pr.type === 'choose') return [pr.opts[0].key];
  if (pr.type === 'pick' && pr.declare) { const kn = knownHandNames(g, 1 - pr.p), o = pr.opts.find(x => kn.includes(x.label)); if (o) return [o.key]; }
  if (pr.type === 'pick') {
    let mc = megaChoices(g,pr); { const pk = pieceKeep(g, pr, mc); if (pk) { if (pk.need) return [...pk.rest, ...pk.pieces.slice(0, pk.need)].map(o => o.key); mc = pk.rest; } }
    const cards = (deckNotField(g, pr, mc) || mc).map(o => findCard(g, o.u));
    const val = c => c ? cardValue(g, c, E().onField(c)) : 0;
    const mine = c => c && (E().onField(c) ? c.ctrl : c.owner) === pr.p;
    let order;
    // a cost (Tribute, discard, material) is paid with fodder, floaters and Graveyard-effect cards first (roles)
    const costRank = c => { if (!c) return 0; const R = rolesOf(E().data(c).n); return val(c) - (R.has('fodder') || R.has('floater') || R.has('gy_effect') ? 400 * KNOW : 0) + (isLive(c) ? 1e5 : 0); }; // a card I could play now goes last (LIVE)
    const detach = pr.opts.length > 0 && pr.opts.every(o => materialOf(g, o.u)); // materials are paid like a cost: the least useful first, no more than asked
    if (detach) order = cards.slice().sort((a, b) => costRank(a) - costRank(b));
    else if (pr.hint === 'cost') order = cards.slice().sort((a, b) => (mine(b) - mine(a)) || costRank(a) - costRank(b));
    // removal goes where battle can't reach (2026-12-01, Zack's Goat demo: banish Spirit Reaper, which can't be destroyed by battle,
    // and let Jinzo run over Airknight Parshath; banishing the bigger Parshath left Reaper standing): a monster of theirs that none
    // of my face-up attackers can destroy in battle counts extra as a target
    else if (pr.hint === 'bad') { const tv = c => shielded(g, c) ? -2 : (spentCard(g, c) ? -1 : val(c)) + (c && !mine(c) && c.zone === 'm' && !battleAnswer(g, c, pr.p) ? 1500 : 0) + (c && !mine(c) && c.zone === 'st' && c.pos !== 'set' ? counterBurn(g, c, g.p[pr.p].lp) + pendingSummon(g, c) : 0) + (c && !mine(c) && c.zone === 'm' && c.pos === 'set' ? flipBurn(g, c, g.p[pr.p].lp) : 0); // a burn clock (Wave-Motion Cannon) or a Future Fusion still counting down too
      order = cards.slice().sort((a, b) => (mine(a) - mine(b)) || tv(b) - tv(a)); }
    // sending my own cards from the Deck to the Graveyard (Dark Grepher, Foolish Burial...): the ones worth most there (brain gyValue)
    // go first and a card the Graveyard fuels (Dark Armed Dragon) last; highest card value first had milled the Dark Armed Dragon itself
    // (edison-engine 2026-12-05)
    else if (cards.every(c => c && c.zone === 'deck' && c.owner === pr.p) && /to the (GY|Graveyard)/i.test(pr.text || '')) {
      const B = brainOf(brainKey()), GV = B.gyValue || {}, U = (B.gyFuel || {}).users || [];
      const gv = c => { const n = E().data(c).n; return (GV[n] || 0) - (U.includes(n) ? 1e4 : 0) - val(c) * 0.01; };
      order = cards.slice().sort((a, b) => gv(b) - gv(a)); }
    /* a target with no hint from the engine (Book of Moon's "Choose a target"): read the card being activated, the top chain link. A
     harmful effect of mine goes on their cards first, a helpful one on mine (a player's report R-1416, 2026-12-09, Edison Advanced: the
     lookahead pictured Book of Moon on the computer's own Thunder King Rai-Oh, its highest-valued card, so using Book on the attacking
     Giant Orc scored below passing and Rai-Oh was destroyed in battle) */
    else if (/target|to equip/i.test(pr.text || '') && targetIntent(g, pr)) { const want = targetIntent(g, pr) === 'bad' ? 0 : 1, aim = want ? aimedAt(g, pr.p) : [];
      order = cards.slice().sort((a, b) => ((mine(b) === !!want) - (mine(a) === !!want)) || aim.includes(b) - aim.includes(a) || val(b) - val(a)); }
    else order = cards.slice().sort((a, b) => val(b) - val(a));
    const n = detach ? Math.max(1, pr.min) : pr.hint === 'cost' ? pr.min : pr.max;
    return order.slice(0, Math.max(pr.min, n)).map(c => 'u' + c.u);
  }
  return [pr.opts[0].key];
}
// whether the card being activated (the top chain link, mine) harms or helps what it targets; null when the text doesn't say or it isn't mine
const HARM = /face-down|\bSet (it|that|them)\b|destroy|banish|remove .{0,30}from play|return .{0,40}to the (owner's )?hand|negate|take control|change .{0,40}(battle )?position|cannot attack|can't attack|send .{0,30}to the (GY|Graveyard)|shuffle .{0,30}into the Deck|loses? \d+ ATK/i,
  HELP = /gains? \d+ ATK|cannot be destroyed|can't be destroyed|increase .{0,20}ATK|equip only to a monster you control/i;
function targetIntent(g, pr) {
  const L = g.chain && g.chain[g.chain.length - 1], c = L && L.c; if (!c || L.p !== pr.p) return null;
  if (battleEquip(c)) return 'good'; // Big Bang Shot's "banish the equipped monster" is its drawback, not its aim (R-1569, guard AI95)
  const t = cardText(E().data(c)), under = g.chain[g.chain.length - 2];
  // Forbidden Lance chained to their Spell or Trap is there to save my monster; read as "loses 800 ATK", the lookahead pictured it on theirs and let
  // Bottomless Trap Hole banish the computer's monster (a player's report R-2708, 2026-12-27, HAT Tournament). Guard AI155
  if (SHIELD.test(t) && under && under.p !== pr.p && under.c && /^(spell|trap)$/.test((E().data(under.c) || {}).k)) return 'good';
  if (hidesFrom(g, pr).length) return 'good'; // Book of Moon chained to save my monster (R-2840)
  return HARM.test(t) ? 'bad' : HELP.test(t) ? 'good' : null;
}
// my face-up monsters their card or effect, right under mine on the chain, targets
const aimedAt = (g, me) => { const u = (g.chain || [])[(g.chain || []).length - 2]; return !u || u.p === me ? [] : (u.t || []).filter(c => c && c.zone === 'm' && c.ctrl === me && c.pos !== 'set'); };
// the same when my card turns a monster face-down and their effect needs its target face-up
const hidesFrom = (g, pr) => { const L = (g.chain || [])[(g.chain || []).length - 1], u = (g.chain || [])[(g.chain || []).length - 2];
  return L && L.c && L.p === pr.p && u && u.c && /face-down (?:Defense|position)/i.test(cardText(E().data(L.c))) && /face-up/i.test(cardText(E().data(u.c))) ? aimedAt(g, pr.p) : []; };
const SHIELD = /unaffected by the effects of other Spells?\/Traps?/i;
// a face-up monster of mine that stops Trap Cards from being activated (Jinzo)
const TRAPLOCK = /Trap Cards?,? (and their effects on the field,? )?cannot be activated/i;
// a card's text: its Edison wording when the site has one, else the card's own text (many cards hold the placeholder "No Edison-Accurate
// PSCT available" in ps; reading that hid Debris Dragon's summon effect, 2026-12-01)
const cardText = d => { d = d || {}; return String(d.ps && !d.pf && !/^No Edison-Accurate/i.test(d.ps) ? d.ps : d.tx || ''); };   // pf: period text for players only (play/tools/period_text.mjs); the rules here match tx
function trapLock(g, me) { return g.p[me].m.some(c => c && c.pos !== 'set' && TRAPLOCK.test(cardText(E().data(c)))); }
// whether one of my face-up Attack Position monsters could destroy this monster of theirs in battle
function battleAnswer(g, t, me) {
  const d = E().data(t) || {}; if (/cannot be destroyed by battle|is not destroyed as a result of battle/i.test(cardText(d))) return false;
  const T = t.pos === 'atk' ? E().atk(g, t) : t.pos === 'set' ? 1500 : E().def(g, t);
  return g.p[me].m.some(c => c && c.pos === 'atk' && c !== t && (E().atk(g, c) || 0) + dsBoost(g, c, t) > T);
}
/* A card whose Graveyard effect only happens when it leaves the field (Sangan, Witch of the Black Forest) or is destroyed there does nothing
 when it's sent from the Deck. It carries the same Graveyard-effect role as Mezuki, so Foolish Burial sent Sangan every time at every level (a
 player's report R-2999, 2026-12-30, Edison). Read from the card text: a "this card is sent from the field / destroyed" line, and no other
 line about this card in the Graveyard. Guard AI180. */
const fieldOnlyMemo = new Map();
function fieldOnly(d) {
  const t = String((d || {}).tx || ''); if (fieldOnlyMemo.has(t)) return fieldOnlyMemo.get(t);
  let left = false, rest = false;
  for (const x of t.replace(/\(?,? ?except (if|when) destroyed by battle\)?/gi, '').replace(/([A-Za-z0-9)"]\.)\s+/g, '$1\n').split('\n') /* no lookbehind: iPhones before iOS 16.4 can't read it and no duel would load (R-3019, 2026-12-30) */) {
    if (/this card[^.]*?(sent from (the field|your side of the field|the Monster Card Zone) to|destroyed[^.]{0,60}?(GY|Graveyard|sent))/i.test(x) && !/another[^.]*destroyed/i.test(x)) left = true;
    else if (/this card[^.]*(GY|Graveyard)|(GY|Graveyard)[^.]*this card/i.test(x)) rest = true; }
  fieldOnlyMemo.set(t, left && !rest); return left && !rest;
}
/* A monster one of my cards (in hand, on the field or in the Graveyard) can Special Summon from the Graveyard by its Type: a Zombie with Book of
 Life, Mezuki or Zombie Master. With nothing better to send, players send one of those (250 Foolish Burials in saved Edison duels, 2026-12-30:
 Sangan 0 times; Zombie decks Plaguespreader Zombie, Mezuki, Goblin Zombie). */
const TYPE_REVIVE = /(?:(?:target|select) 1 (?:Level (\d+) or lower )?([A-Z][A-Za-z -]*?)(?:-Type)? monster (?:in|from) (?:your|either) (?:GY|Graveyard))/i;
function revivable(g, p, c) {
  const d = E().data(c) || {}, Q = g.p[p]; if (/cannot be (Normal Summoned|Special Summoned)/i.test(d.tx || '')) return false;
  return [...Q.hand, ...Q.gy, ...Q.m, ...Q.st].some(x => { const t = x && String((E().data(x) || {}).tx || ''), m = t && /Special Summon/i.test(t) && t.match(TYPE_REVIVE); return !!m && m[2] === d.r && (!m[1] || d.lv <= +m[1]); });
}
/* Sending my own cards from the Deck to the Graveyard by choice (Armageddon Knight, Dark Grepher, Foolish Burial): at every level only the
 cards that do something there are candidates (the brain's gyValue, else a Graveyard-effect or recursion role), never a card the
 Graveyard fuels (Dark Armed Dragon) while others are offered. The lookahead scored a card in the Graveyard at a flat 15, so every
 choice tied and the computer's Vayu Turbo dumped Blackwing - Gale the Whirlwind, which does nothing there (a Discord report,
 2026-12-06, Edison). null: no change. */
function dumpKeep(g, pr, popts) {
  const cs = popts.map(o => [o, findCard(g, o.u)]); if (cs.length < 2 || !cs.every(([, c]) => c && c.zone === 'deck' && c.owner === pr.p) || !/to the (GY|Graveyard)/i.test(pr.text || '')) return null;
  const B = brainOf(brainKey()), GV = B.gyValue || {}, U = (B.gyFuel || {}).users || [];
  const worth = c => { const d = E().data(c), n = d.n, R = rolesOf(n); return U.includes(n) ? -1 : GV[n] || ((R.has('gy_effect') || R.has('recursion')) && !fieldOnly(d) ? 300 : 0); };
  let keep = cs.filter(([, c]) => worth(c) > 0); if (keep.length < pr.min) keep = cs.filter(([, c]) => worth(c) >= 0 && revivable(g, pr.p, c));
  if (keep.length < pr.min) keep = cs.filter(([, c]) => worth(c) >= 0 && !fieldOnly(E().data(c)));
  if (keep.length < pr.min) keep = cs.filter(([, c]) => worth(c) >= 0);
  return keep.length >= Math.max(1, pr.min) && keep.length < cs.length ? keep.map(([o]) => o) : null;
}
/* Sending one of my own cards to the Graveyard, from the Deck or from my field, by an effect (Swap Frog): from the Deck whenever it can, never my
 own monster on the field. A Treeborn Frog on the field looked like a gain, because the free revive is only counted from the Graveyard, so
 Advanced and Tournament sent theirs with 6 Frogs left in the Deck (a player's report R-2617, 2026-12-26, Edison). Every level, slips
 too, and the lookahead's own picks. Guard AI143. null: no change. */
function deckNotField(g, pr, popts) {
  if (!/to the (GY|Graveyard)/i.test(pr.text || '')) return null;
  const cs = popts.map(o => [o, findCard(g, o.u)]); if (!cs.every(([, c]) => c && (c.zone === 'deck' ? c.owner === pr.p : c.zone === 'm' && c.ctrl === pr.p))) return null;
  const keep = cs.filter(([, c]) => c.zone === 'deck');
  return keep.length >= Math.max(1, pr.min) && keep.length < cs.length ? keep.map(([o]) => o) : null;
}
/* Banishing from their Graveyard by choice (Book of Life, Kycoo the Ghost Destroyer): take a card that does something
 there (the brain's gyValue, else a Graveyard-effect or recursion role) over one that doesn't. Every choice scored the same in the
 lookahead, so the computer's Book of Life banished Ryko, Lightsworn Hunter over Blackwing - Vayu (a Discord report, 2026-12-06,
 Edison Zombie). Only banishes: a pick from their Graveyard to Special Summon (Monster Reborn) is about the monster itself. */
function banishKeep(g, pr, popts) {
  const cs = popts.map(o => [o, findCard(g, o.u)]); if (cs.length < 2 || !cs.every(([, c]) => c && c.zone === 'gy' && c.owner !== pr.p) || !/banish/i.test(pr.text || '')) return null;
  const GV = brainOf(brainKey()).gyValue || {};
  const worth = c => { const n = E().data(c).n, R = rolesOf(n); return GV[n] || (R.has('gy_effect') || R.has('recursion') ? 300 : 0); };
  const keep = cs.filter(([, c]) => worth(c) > 0);
  return keep.length >= Math.max(1, pr.min) && keep.length < cs.length ? keep.map(([o]) => o) : null;
}
/* Adding a card from my Deck to my hand by choice (Charge of the Light Brigade, Reinforcement of the Army, Sangan): never a monster
 that can't be Normal Summoned or Set and only comes out by being sent from the Deck to the Graveyard (Wulf, Lightsworn Beast), which
 is a dead card in hand, while another card is offered. Its 2100 ATK made it the highest-value pick, so the computer's Charge of the
 Light Brigade added Wulf (a Discord report, 2026-12-06, Edison). null: no change. */
function handKeep(g, pr, popts) {
  const cs = popts.map(o => [o, findCard(g, o.u)]); if (cs.length < 2 || !cs.every(([, c]) => c && c.zone === 'deck' && c.owner === pr.p) || !/hand/i.test(pr.text || '')) return null;
  const dead = c => { const t = cardText(E().data(c)); return /cannot be Normal Summoned( or |\/)Set/i.test(t) && /sent from (your|the) Deck to the (GY|Graveyard)/i.test(t) && !/from your hand/i.test(t); };
  const keep = cs.filter(([, c]) => !dead(c));
  return keep.length >= Math.max(1, pr.min) && keep.length < cs.length ? keep.map(([o]) => o) : null;
}
/* a card under an Xyz Monster. "Choose Xyz material" offers these; findCard didn't know them, so every line that detached one crashed in
 defaultAnswer and scored as the worst play there is: the computer let Gachi Gachi Gantetsu be destroyed with 2 materials under it (a player's
 report, 2026-12-24, Tengu). Guard AI135. */
function materialOf(g, u) { for (const P of g.p) for (const x of P.m) for (const c of (x && x.materials) || []) if (c && c.u === u) return c; return null; }
function findCard(g, u) { for (const P of g.p) for (const z of ['hand', 'm', 'st', 'gy', 'ban', 'deck', 'extra']) for (const c of P[z]) if (c && c.u === u) return c; return materialOf(g, u); }
function candidates(g, pr) {
  // a declared card name (engine declareName: every name in the pool, the public ones first): only those few are worth scoring (2026-11-28 audit)
  if (pr.declare) { const kn = knownHandNames(g, 1 - pr.p), first = pr.opts.filter(o => kn.includes(o.label)); // known cards in their hand first (I-1357)
    return [...first, ...pr.opts.filter(o => !first.includes(o))].slice(0, Math.max(1, Math.min((pr.suggested || 1) + first.length, 6))).map(o => [o.key]); }
  const low = pr.type === 'choose' && pr.opts.length >= 2 && /: which position\?$/.test(pr.text || '') && lowAtkDefense(g, pr);
  if (low) { const d = low === 'up' ? pr.opts.find(o => o.label === 'Attack Position') : low === 'down' ? pr.opts.find(o => o.label === 'Face-down Defense Position') : pr.opts.find(o => o.label === 'Defense Position') || pr.opts.find(o => /Defense/.test(o.label)); if (d) return [[d.key]]; }
  if (pr.type === 'pick') {
    let popts = megaChoices(g,pr);
    { const pk = pieceKeep(g, pr, popts); if (pk) { if (pk.need) return pk.pieces.slice(0, 5).map((o, i, a) => [...pk.rest, ...Array.from({ length: pk.need }, (_, j) => a[(i + j) % a.length])].map(x => x.key)); popts = pk.rest; } }
    if (pr.hint === 'cost' || handDiscard(g, pr)) { const keep = popts.filter(o => !liveKeep(g, pr.p, findCard(g, o.u))); if (keep.length >= pr.min && keep.length < popts.length) popts = keep; }
    { const deck = deckNotField(g, pr, popts); if (deck) popts = deck; }
    { const keep = dumpKeep(g, pr, popts) || banishKeep(g, pr, popts) || handKeep(g, pr, popts); if (keep) popts = keep; }
    // never aim at a card already being used and on its way to the Graveyard while another card of theirs can be hit (spentCard, AI132)
    if (pr.hint === 'bad') { const cs = popts.map(o => findCard(g, o.u)), keep = popts.filter((o, i) => !spentCard(g, cs[i])); if (keep.length >= pr.min && keep.length < popts.length && keep.some(o => { const c = findCard(g, o.u); return c && c.ctrl !== pr.p; })) popts = keep; }
    { const keep = negateTheirs(g, pr, popts); if (keep) popts = keep; }
    if (pr.max === 1) return popts.map(o => [o.key]);
    const out = []; const keys = popts.map(o => o.key);
    const rec = (s, cur) => { if (out.length > 40) return; if (cur.length >= pr.min && cur.length <= pr.max && cur.length) out.push(cur.slice()); if (cur.length === pr.max) return; for (let i = s; i < keys.length; i++) { cur.push(keys[i]); rec(i + 1, cur); cur.pop(); } };
    rec(0, []); return out.length ? out : [defaultAnswer(g, pr)];
  }
  let opts = pr.opts;
  // an ATK boost that ends this turn (Rush Recklessly) with no face-up monster of mine to boost could only boost theirs: never an option,
  // at any level (R-1216, chainOrLose)
  if ((pr.type === 'respond' || pr.type === 'idle') && !g.p[pr.p].m.some(c => c && c.pos !== 'set'))
    opts = opts.filter(o => !(/^a:/.test(o.key) && o.u != null && tempBoostOnly(findCard(g, o.u))));
  // a hand card that banishes from their Graveyard (D.D. Crow) only when it hits something: a card with a Graveyard effect (Necro Gardna,
  // Vayu, Plaguespreader), a boss worth reviving or a Chaos monster, or when it fuels my Dark Armed Dragon in hand (a Discord report, 2026-12-05, Edison Advanced: it
  // banished Traps that did nothing there)
  if (pr.type === 'respond' || pr.type === 'idle') opts = opts.filter(o => !(/^a:/.test(o.key) && o.u != null && pointlessGyBanish(g, pr.p, findCard(g, o.u))));
  if (pr.type === 'respond' || pr.type === 'idle') opts = opts.filter(o => !(/^a:/.test(o.key) && o.u != null && pointlessSwitch(g, pr.p, findCard(g, o.u))));
  if (pr.type === 'respond' || pr.type === 'idle') opts = opts.filter(o => !(/^a:/.test(o.key) && o.u != null && (pointlessNegate(g, pr.p, findCard(g, o.u)) || earlySanctum(g, pr.p, findCard(g, o.u)))));
  if (pr.type === 'idle' && opts.some(o => o.kind === 'ns' || o.kind === 'set')) { const body = g.p[pr.p].m.some(Boolean) || opts.some(o => o.kind === 'ns' && !HANDCARD.has(E().name(findCard(g, o.u))));
    if (body) opts = opts.filter(o => !((o.kind === 'ns' || o.kind === 'set') && HANDCARD.has(E().name(findCard(g, o.u))))); }
  /* the same in a chain-building pick (a player's report R-1565, 2026-12-11, Goat Tournament: in the player's Standby Phase Snatch Steal's
     trigger asked which effect goes on the chain first, and Book of Moon, offered beside it, turned Blowback Dragon face-down; the player
     just Flip Summoned it back). Only when another activation is left to pick. Guard AI96. */
  if (pr.type === 'choose' && opts.every(o => /^a:/.test(o.key))) { const keep = opts.filter(o => !(o.u != null && pointlessSwitch(g, pr.p, findCard(g, o.u)))); if (keep.length) opts = keep; }
  // Heavy Storm first, then Set (a Discord report, 2026-12-07, Edison: the computer Set Compulsory Evacuation Device, then activated Heavy
  // Storm and destroyed its own backrow). Mass Spell/Trap removal is played only when it takes more of theirs than of mine (never into an
  // empty backrow), and when it is a clear gain (2+ of theirs, more than mine) my own Spells and Traps wait until it has resolved. With
  // less on their side the computer may Set and keep the Storm for later. Every level and the Hint. Guard AI50.
  if (pr.type === 'idle') opts = opts.filter(o => !(/^a:/.test(o.key) && o.u != null && pointlessMassST(g, pr.p, findCard(g, o.u))));
  if (pr.type === 'idle') opts = opts.filter(o => !(/^a:/.test(o.key) && o.u != null && paidBack(g, pr.p, findCard(g, o.u))));
  if (pr.type === 'idle' && g.tp === pr.p && opts.some(o => /^a:/.test(o.key) && o.u != null && massST(findCard(g, o.u)) === 'all' && stCount(g, 1 - pr.p) >= 2))
    opts = opts.filter(o => o.kind !== 'setst');
  // attack with the weakest monster that does the job first (a Discord report, 2026-12-07: "attack with the strongest monsters first, instead
  // of attacking with the lowest possible first"). For each target (or a direct attack), only the weakest of my plain attackers that wins
  // that battle is offered: it draws out their Traps and hand traps, and the stronger monster still attacks after. Attackers with a battle
  // effect (piercing, Gladiator Beasts, "destroys a monster by battle") keep every option. Every level and the Hint. Guard AI51.
  if (pr.type === 'idle' && g.tp === pr.p && g.phase === 'battle') opts = weakestFirst(g, pr.p, opts);
  // a hand trap (Battle Fader, Kuriboh: the hand_trap role, 1000 ATK or less) is never Normal Summoned or Set (a Discord report, 2026-12-07,
  // Edison: the computer summoned Battle Fader in Attack Position for no reason). Its job is in the hand; every player keeps it there.
  if (pr.type === 'idle') opts = opts.filter(o => !((o.kind === 'ns' || o.kind === 'set') && o.u != null && idleHandTrap(findCard(g, o.u))));
  // lethal on board: never switch an attacker to Defense (a Discord report, 2026-12-06: the computer took the player's monster with Brain
  // Control and set it to Defense instead of attacking for the win). Their field is empty and my Attack Position monsters that can still
  // attack this turn deal at least their Life Points, so every player attacks.
  if (pr.type === 'idle' && g.tp === pr.p && (g.phase === 'main1' || g.phase === 'battle') && lethalOnBoard(g, pr.p))
    opts = opts.filter(o => !/^pos:/.test(o.key));
  if (pr.type === 'idle' && g.tp === pr.p && g.phase === 'main1' && opts.some(o => o.key === 'bp')) { const pa = pressAttackers(g, pr.p); // press an open field
    if (pa.length) { const us = new Set(pa.map(c => c.u)); opts = opts.filter(o => o.key !== 'end' && !(/^pos:/.test(o.key) && us.has(o.u))); } }
  if (pr.type === 'idle' && g.tp === pr.p && g.phase === 'battle') // R2a: a recruiter never attacks into a face-up monster that destroys it
    opts = opts.filter(o => { if (o.kind !== 'atk' || o.t == null) return true; const a = findCard(g, o.u), t = findCard(g, o.t);
      return !(recruiter(a) && t && t.pos === 'atk' && (E().atk(g, t) || 0) > (E().atk(g, a) || 0)); });
  if (pr.type === 'idle' && g.tp === pr.p && g.phase !== 'end' && intoBackrow(g, pr.p)) { // R2b
    const big = new Set(g.p[pr.p].m.filter(c => c && c.pos === 'atk' && (E().atk(g, c) || 0) >= GOOD_ATK).map(c => c.u));
    if (big.size) { opts = opts.filter(o => !(/^pos:/.test(o.key) && big.has(o.u)));
      if (behind(g, pr.p)) opts = opts.filter(o => o.kind !== 'atk' || beatsSet(g, o) || !big.has(o.u) && !plainWeak(g, o)); } }
  if (pr.type === 'idle' && g.tp === pr.p && g.p[1 - pr.p].st.some(c => c && c.pos === 'set')) { // R2c: no attacker, no Typhoon/Storm from the hand
    const att = g.phase === 'main1' && canBattle(g) && !trapNegator(g, pr.p) && g.p[pr.p].m.some(c => c && c.pos === 'atk' && (E().atk(g, c) || 0) >= GOOD_ATK);
    if (!att) opts = opts.filter(o => { const c = /^a:/.test(o.key) && findCard(g, o.u); return !(c && stKill(c)) || stormGain(g, pr.p, c) >= 2; }); }
  if (pr.type === 'idle' && g.tp === pr.p && (g.phase === 'main1' || g.phase === 'main2') && !g.p[1 - pr.p].m.some(Boolean) && !lethalOnBoard(g, pr.p)
    && g.p[pr.p].m.filter(c => c && c.pos === 'atk').length >= 2 && g.p[pr.p].st.some(c => c && c.pos === 'set')) // R2d: my backrow up, hold the third
    opts = opts.filter(o => !(o.kind === 'ns' || o.kind === 'set'));
  if (pr.type === 'idle') { // a low-ATK Flip monster that can be Set is never Normal Summoned face-up (FLIP_SET_ATK)
    const setU = new Set(opts.filter(o => o.kind === 'set').map(o => o.u));
    opts = opts.filter(o => !(o.kind === 'ns' && setU.has(o.u) && o.label === 'Normal Summon' && weakFlip(g, o.u)));
    // and the other way round (Zack, 2026-11-30, Goat Beginner: the computer Set Breaker the Magical Warrior into his Set monster
    // and backrow): a monster players Set LEARN_FACEUP of the time or less is summoned face-up at every level, slips included,
    // unless their field could deal lethal next turn (stay alive: then the lookahead weighs both)
    // no Attack Position summon into a bigger monster (a tester's report, 2026-12-04; R-1196 the same day): a face-up Normal Summon that
    // their face-up monster outclasses, with nothing to gain this turn, becomes a Set. Decided first, so a monster players usually
    // summon face-up (learned) or a floater is Set here too: Set, a floater still floats and no Life Points are lost. Guards AI28, AI29.
    if (!setSaves(g, pr.p)) opts = opts.filter(o => !((o.kind === 'set' || (o.kind === 'ns' && g.phase !== 'main1')) && drawsOnSummon(E().data(findCard(g, o.u) || {})))); // AI177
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
    if (g.tp === pr.p && g.phase === 'main1' && opts.some(o => /^a:/.test(o.key) && drawSpell(g, o.u) && allureOk(g, pr.p, o.u))) opts = opts.filter(o => o.kind !== 'ns' && o.kind !== 'set');
    // (allureOk, 2026-12-24: an Allure of Darkness it won't play kept every Normal Summon shut until the hand was empty)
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
   used when no battle is left in the turn for it to matter: my own turn 1 (AI197), any End Phase, my own Main Phase 2, or the opponent's turn outside its Battle
   Phase (players' reports 2026-11-30 and R-1114, 2026-12-04: Rush Recklessly in the player's Draw Phase). evaluate()'s end-of-turn boost
   rule reads c.mods, which the YGOPro engine never fills, so the check is made here, from the card's own text. Guard AI26. */
  if (pr.type === 'respond' || pr.type === 'idle') {
    const noBattle = g.phase === 'end' || (g.tp === pr.p && !canBattle(g)) || (g.tp === pr.p && g.phase === 'main2') || (g.tp !== pr.p && g.phase !== 'battle');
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
  /* no Flip Summon of a low-ATK Flip monster under a face-up Skill Drain (a Discord report, 2026-12-07, Edison: "the sim keeps flipping
     its effect monsters even though their effects get negated"). Skill Drain negates face-up monsters' effects on the field, so the
     Flip effect is worth nothing and the flip only leaves a weak monster in Attack Position. A Flip monster with FLIP_SET_ATK or more
     can still flip up to fight. In candidates(), so slips, the Hint and the review follow it too. Guard AI52. */
  if (pr.type === 'idle' && skillDrainUp(g)) opts = opts.filter(o => { if (!/^flip:/.test(o.key)) return true; const c = findCard(g, o.u), d = c && E().data(c);
    return !(d && isFlipMon(d) && (parseInt(d.atk, 10) || 0) < FLIP_SET_ATK); });
  if (pr.type === 'idle' && g.tp === pr.p) opts = opts.filter(o => !(/^flip:/.test(o.key) && emptyFlip(g, pr.p, findCard(g, o.u)))); // AI170
  /* Cards that stop battle damage or block attacks (Waboku, Scapegoat) wait for an attack on their turn (2026-12-07, Zack: "Waboku/Scapegoat
     after an attack is declared; Threatening Roar at the start of Battle"): used once an attack is declared, in the End Phase
     (Scapegoat as Tribute fodder) or to chain to a card that would destroy them, never earlier, so they've committed first. Guard AI64. */
  if (pr.type === 'respond' && g.tp !== pr.p && !(g.chain || []).length && g.phase !== 'end' && !(g.phase === 'battle' && g.aw && g.aw.a))
    opts = opts.filter(o => !(/^a:/.test(o.key) && o.u != null && holdForAttack(findCard(g, o.u))));
  /* No Scapegoat in my own Main Phase, and no battle Equip Spell when no battle is left this turn (a player's report R-1570, 2026-12-11,
     Goat Ben Kei OTK: going first, the computer activated Scapegoat on turn 1, then put Big Bang Shot and Mask of Brutality on Sheep
     Tokens). Scapegoat stops my other summons that turn and its tokens can't be Tributed, so it waits for their turn (AI64 above), or a
     chain. An Equip Spell that only helps a monster fight (gains ATK, piercing) does nothing on a turn I can't attack (turn 1, Main Phase
     2) and gives their removal a 2-for-1, so it's held. Every level. Guard AI94. */
  if (pr.type === 'idle') opts = opts.filter(o => { if (!/^a:/.test(o.key) || o.u == null) return true; const c = findCard(g, o.u);
    if (c && E().name(c)==='Megamorph') return canBattle(g) && g.phase==='main1' &&
      !attackLocked(g,pr.p) && g.p[pr.p].m.some(m=>m?.pos==='atk') &&
      g.p.some(side=>side.m.some(m=>megaTarget(g,pr.p,m)));
    if (holdForAttack(c) && c.zone === 'hand') return false;
    return !(c && c.zone === 'hand' && battleEquip(c) && !(canBattle(g) && g.phase === 'main1' && !attackLocked(g, pr.p) && g.p[pr.p].m.some(m => m && m.pos === 'atk'))); });
  /* R-1569 (2026-12-11, Goat Ben Kei OTK: under the player's Swords of Revealing Light, with only a Set monster, the computer put both
     Big Bang Shots on the player's monster): a battle Equip Spell also needs a face-up Attack Position monster of mine and no lock on my
     attacks, and it goes on my monster (targetIntent). Guard AI95. */
  /* Threatening Roar at the start of the opponent's Battle Phase (a Discord report, 2026-12-07, Edison: "the sim activated it during my
     second attack... it should activate it at the beginning of the BP"; at Advanced and up it was never used at all, since the lookahead
     never saw the attacks it stops). A Trap that stops attack declarations for the turn is activated in the opponent's Battle Phase as
     soon as one of their monsters that hasn't attacked yet could still attack (an attack already declared goes on: its rulings). Every
     level. Guard AI53. */
  /* One is enough: it already stops every attack this turn, so a second copy on the same chain or later that turn does nothing (a player's
     report R-2435, 2026-12-24, Edison Tournament: three Set copies activated as Chain Links 1, 2 and 3). Every level. Guard AI161. */
  if (noAttackUsed(g, pr.p)) opts = opts.filter(o => !(/^a:/.test(o.key) && noAttackTrap(findCard(g, o.u))));
  if (pr.type === 'respond' && g.tp !== pr.p && g.phase === 'battle') {
    const stop = opts.filter(o => /^a:/.test(o.key) && noAttackTrap(findCard(g, o.u)));
    if (stop.length && attackersLeft(g, g.tp) > 0) opts = stop;
  }
  /* Maxx "C" waits for their Special Summons (a player's report R-2571, 2026-12-25, HAT Tournament: the computer sent it on its own turn 1,
     where the player had nothing to Special Summon). It only draws for their Special Summons this turn, so it's held on my own turn and in
     their End Phase, unless it answers a card of theirs on the chain that Special Summons. Every level, slips and the Hint too. Guard AI140. */
  if ((pr.type === 'idle' || pr.type === 'respond') && (g.tp === pr.p || g.phase === 'end') && !theirSummonOnChain(g, pr.p))
    opts = opts.filter(o => !(/^a:/.test(o.key) && drawsOnTheirSummons(findCard(g, o.u))));
  /* Limiter Removal only when the doubling changes something (a Discord report, 2026-12-07, Edison Advanced: "activated Limiter Removal
     on its own monster even though it was already the strongest monster on field by far"). It doubles my Machines' ATK and destroys
     them in the End Phase, which the lookahead never reaches, so it looked free. It's used only when it wins the duel this turn, lets a
     Machine beat a monster it otherwise can't (on my turn), or wins the battle in progress (on theirs). Every level. Guard AI55. */
  if (pr.type === 'idle' || pr.type === 'respond') opts = opts.filter(o => !(/^a:/.test(o.key) && limiterCard(findCard(g, o.u)) && !limiterUseful(g, pr.p)));
  if (pr.type === 'idle' && limiterLethal(g, pr.p)) { const lim = opts.filter(o => /^a:/.test(o.key) && limiterCard(findCard(g, o.u))); if (lim.length) opts = lim; } // take the win
  /* Exodia pieces stay in the hand (a player's report R-1341, 2026-12-07, Edison Tournament Exodia: "Computer keeps playing exodus as a
     normal summon"). The win is all 5 pieces in the hand, so a piece Summoned or Set is a piece lost, and a 200 ATK body is worth
     nothing. While the win is still possible (every piece is in my hand or Deck), a piece is never Normal Summoned, Set or Tribute
     Summoned. Every level. Guard AI56. */
  /* Allure of Darkness (a Discord report, 2026-12-07: the computer played it on turn 1 with no DARK in hand and sent a hand full of
   Traps to the GY; a player on Discord, 2026-12-24: it "blind allures a lot" with no pressure on it): see allureOk. Every level, AI60, AI126. */
  if (pr.type === 'idle' || pr.type === 'respond') opts = opts.filter(o => !/^a:/.test(o.key) || allureOk(g, pr.p, o.u));
  /* A Spell that takes control of a monster isn't spent on a worthless Token (a player's report R-2395, 2026-12-24, Goat Tournament: Snatch Steal
     on a 0 ATK Sheep Token, scored a little over Setting a card). Every level. Guard AI127. */
  if (pr.type === 'idle') opts = opts.filter(o => !(/^a:/.test(o.key) && stealsOnlyTokens(g, pr.p, findCard(g, o.u))));
  if (pr.type === 'idle' && exodiaLive(g, pr.p)) opts = opts.filter(o => !((o.kind === 'ns' || o.kind === 'set' || /^(ns|set):/.test(o.key)) && EXODIA.includes(E().name(findCard(g, o.u) || {}))));
  /* Light- and Shadow-Imprisoning Mirror only when there's something to stop (a Discord report, 2026-12-07, Edison: "it put Goyo in
     defense and then activated Light-Imprisoning Mirror"): a face-up continuous Trap scored a little over a Set one, so it was flipped
     up in Main Phase 2 against a board with no monster of that Attribute, telling the player it's there for nothing. It's activated
     when an opponent's monster of that Attribute is face-up on the field or its effect is on the chain. Every level. Guard AI58. */
  if (pr.type === 'idle' || pr.type === 'respond') opts = opts.filter(o => { if (!/^a:/.test(o.key)) return true; const c = findCard(g, o.u), at = c && mirrorAttr(c);
    return !at || mirrorHasTarget(g, pr.p, at); });
  // Super Rejuvenation with no Dragon discarded or Tributed this turn draws nothing (dragonDraws)
  if (dragonDraws(g, pr.p) === 0) opts = opts.filter(o => { if (!/^a:/.test(o.key)) return true; const c = findCard(g, o.u); return !(c && E().name(c) === 'Super Rejuvenation'); });
  return opts.map(o => [o.key]);
}
const NOATK = /opponent can(?:'t|not) declare an attack this turn/i;
function holdForAttack(c) { if (!c || (c.zone !== 'st' && c.zone !== 'hand')) return false; const d = E().data(c); if (!d) return false;
  const t = d.tx || ''; return (d.k === 'trap' && /no battle damage|cannot be destroyed by battle/i.test(t)) || (d.k === 'spell' && /Sheep Token/i.test(t)); }
// an Equip Spell that only helps the equipped monster fight (gains ATK, piercing), not one that takes control, revives or destroys
function battleEquip(c) { const d = c && E().data(c); if (!d || d.k !== 'spell' || d.sub !== 'Equip') return false; const t = d.tx || '';
  return /gains? \d+ ATK|piercing/i.test(t) && !/take control|Special Summon|destroy (1|one|all|that)|opponent controls/i.test(t); }
// the opponent has a face-up card that stops my monsters from attacking (Swords of Revealing Light, Gravity Bind-style locks)
function attackLocked(g, me) { return g.p[1 - me].st.some(c => c && c.pos !== 'set' && /opponent's monsters cannot (declare an )?attack|monsters cannot (declare an )?attack|Neither player can (declare an )?attack/i.test(cardText(E().data(c)))); }
// a card in my hand that draws each time the opponent Special Summons this turn (Maxx "C")
function drawsOnTheirSummons(c) { return !!c && c.zone === 'hand' && /each time your opponent Special Summons[^.]*draw/i.test(cardText(E().data(c))); }
// a card of theirs on the chain, not negated, whose text Special Summons
function theirSummonOnChain(g, me) { return (g.chain || []).some(L => L.p !== me && L.c && !L.negated && /Special Summon(?!ed|s\b)/i.test(cardText(E().data(L.c)).replace(/(?:cannot|can't|can only) (?:Normal or )?Special Summon/gi, ''))); }
function noAttackTrap(c) { return !!c && (c.zone === 'st' || c.zone === 'hand') && noAttackText(c); }
// one of mine is on the chain, or resolved this turn, and wasn't negated
function noAttackUsed(g, me) { const on = (p, c, neg) => p === me && !neg && c && noAttackText(findCard(g, c.u));
  return (g.chain || []).some(L => on(L.p, L.c, L.negated)) || (g.plays || []).some(r => r.turn === g.turnNo && on(r.p, r.c, r.neg)); }
function noAttackText(c) { const d = c && E().data(c); return !!d && d.k === 'trap' && NOATK.test(cardText(d) + ' ' + (d.tx || '')) && !/destroy|special summon/i.test(d.tx || ''); }
function attackersLeft(g, p) { const done = g.atkd && g.atkd.t === g.turnNo ? g.atkd.u : [], cur = g.aw && g.aw.a ? g.aw.a.u : null;
  return g.p[p].m.filter(c => c && c.pos === 'atk' && !done.includes(c.u) && c.u !== cur).length; }
AI.noAttackTrap = noAttackTrap;
function limiterCard(c) { if (!c || (c.zone !== 'st' && c.zone !== 'hand')) return false; const d = E().data(c); if (!d || d.k !== 'spell') return false;
  const t = (d.tx || ''); return /double the ATK of all Machine/i.test(t) && /End Phase[^.]*destroy/i.test(t); }
function limiterLethal(g, me) { // my turn, their field empty: my Machines that can still attack fall short now and reach lethal doubled
  if (g.tp !== me || (g.phase !== 'main1' && g.phase !== 'battle') || !canBattle(g) || attackLocked(g, me)) return false; const op = 1 - me, done = g.atkd && g.atkd.t === g.turnNo ? g.atkd.u : [];
  if (g.p[op].m.some(Boolean)) return false; const A = c => E().atk(g, c) || 0;
  const ready = g.p[me].m.filter(c => c && c.pos === 'atk' && !done.includes(c.u));
  const mach = ready.filter(c => /Machine/i.test(E().data(c).r || '')), rest = ready.filter(c => !mach.includes(c));
  const now = ready.reduce((s, c) => s + A(c), 0), up = now + mach.reduce((s, c) => s + A(c), 0);
  return mach.length > 0 && now < g.p[op].lp && up >= g.p[op].lp; }
function limiterUseful(g, me) {
  const A = c => E().atk(g, c) || 0, mach = c => c && c.pos === 'atk' && /Machine/i.test(E().data(c).r || ''), op = 1 - me;
  const mine = g.p[me].m.filter(mach); if (!mine.length) return false;
  const need = t => !t ? -1 : t.pos === 'atk' ? A(t) : t.pos === 'def' ? E().def(g, t) || 0 : 1500;
  if (g.tp === me) {
    if (!canBattle(g) || attackLocked(g, me)) return false; // turn 1 has no Battle Phase (a player's report R-3331, 2027-01-01). Guard AI197
    const theirs = g.p[op].m.filter(Boolean);
    if (!theirs.length) return limiterLethal(g, me);
    return mine.some(m => theirs.some(t => { const n = need(t); return A(m) <= n && 2 * A(m) > n; }));
  }
  const w = g.aw; if (!w || !w.a || !w.t) return false; // their turn: only a battle in progress that one of my Machines would lose or tie
  const m = mach(w.t) && w.t.owner === me ? w.t : null; if (!m || w.a.pos !== 'atk') return false;
  const n = A(w.a); return A(m) <= n && 2 * A(m) > n;
}
function allureCard(c) { const d = c && E().data(c); return !!d && d.k === 'spell' && /banish 1 DARK monster from your hand, or, if you don't/i.test(d.tx || ''); }
/* the only monsters this control Spell could take are Tokens under 1000 ATK, and taking one gains nothing: it doesn't clear the way for lethal this
 turn, there's no Metamorphosis in hand for it, and it can't be the Tribute for a monster in hand. A face-down monster counts as a real target
 for a Spell that can take one (Change of Heart). */
function stealsOnlyTokens(g, me, c) { if (!c || c.zone !== 'hand' && c.zone !== 'st' || c.zone === 'st' && c.pos !== 'set') return false; const d = E().data(c); if (!d || d.k !== 'spell') return false;
  const t = d.tx || ''; if (/●/.test(t) || !/your opponent controls/i.test(t) || !/take control of (?:it|the equipped monster|that target|that monster|the selected monster)/i.test(t)) return false;
  const op = g.p[1 - me].m.filter(Boolean), up = op.filter(x => x.pos !== 'set'), P = g.p[me]; if (!up.length) return false;
  if (op.length > up.length && d.sub !== 'Equip' && !/face-up/i.test(t)) return false;
  const A = x => E().atk(g, x) || 0; if (!up.every(x => (E().data(x) || {}).k === 'token' && A(x) < 1000)) return false;
  if (P.hand.some(x => x && E().name(x) === 'Metamorphosis')) return false;
  if (!(g.ns && g.ns[me]) && up.some(x => !/cannot be Tributed/i.test((E().data(x) || {}).tx || '') && E().name(x) !== 'Sheep Token') && P.hand.some(x => { const m = E().data(x) || {}; return m.k !== 'spell' && m.k !== 'trap' && (m.lv || 0) >= 5; })) return false;
  if (g.phase === 'main1' && canBattle(g) && !attackLocked(g, me)) { const mine = P.m.filter(x => x && x.pos === 'atk').map(A).sort((a, b) => b - a), dmg = blocks => mine.slice(0, Math.max(0, mine.length - blocks)).reduce((n, x) => n + x, 0), lp = g.p[1 - me].lp;
    if (dmg(op.length - 1) >= lp && dmg(op.length) < lp) return false; }
  return true; }
/* Allure is played with a DARK monster already in hand to banish. With none, it's a gamble (both new cards are lost unless one is a DARK
 monster): never with other cards in hand to lose, and as the last card only when I'm losing the field: their strongest face-up monster beats
 everything I have, and I have no more than one Set card to answer it, or their face-up monsters could finish me next turn. Otherwise it
 waits for a DARK. Plain draws (Pot of Greed) aren't touched: they cost nothing. */
function allureOk(g, me, u) { const c = findCard(g, u); if (!allureCard(c) || c.zone !== 'hand' && c.zone !== 'st') return true;
  const P = g.p[me], rest = P.hand.filter(x => x && x.u !== c.u);
  if (rest.some(x => { const d = E().data(x); return d && d.k !== 'spell' && d.k !== 'trap' && d.a === 'DARK'; })) return true;
  if (rest.length) return false;
  const A = x => E().atk(g, x) || 0, theirs = g.p[1 - me].m.filter(x => x && x.pos !== 'set').map(A), top = Math.max(0, ...theirs);
  const mine = Math.max(0, ...P.m.filter(Boolean).map(x => x.pos === 'atk' ? A(x) : E().def(g, x) || 0)); if (top <= mine) return false;
  return P.st.filter(x => x && x.pos === 'set' && x.u !== c.u).length <= 1 || !P.m.some(Boolean) && theirs.reduce((s, x) => s + x, 0) >= P.lp; }
const EXODIA = ['Exodia the Forbidden One', 'Right Arm of the Forbidden One', 'Left Arm of the Forbidden One', 'Right Leg of the Forbidden One', 'Left Leg of the Forbidden One'];
function exodiaLive(g, me) { const P = g.p[me], have = new Set([...P.hand, ...P.deck].filter(Boolean).map(c => E().name(c))); return EXODIA.every(n => have.has(n)); }
/* A piece is also the last card given up (a player's report R-2776, 2026-12-28, Goat Tournament: Graceful Charity discarded Left Arm of the Forbidden
 One with seven other cards in the hand). While the win is still possible, one copy of each piece in the hand is kept: a discard, a cost or a banish
 takes every other card first (pieceKeep), and a card that would throw a piece away isn't used (wastesPiece: Card Destruction, Morphing Jar, or a
 cost only a piece can pay, seen by starting it on a copy). Every level. Guard AI168. */
const RANDOM_COST = /you can discard \d+ random cards? from your hand/i;
function handPieces(g, me) { if (!g.p[me].hand.some(c => c && EXODIA.includes(E().name(c))) || !exodiaLive(g, me)) return []; const seen = new Set();
  return g.p[me].hand.filter(c => { const n = c && E().name(c); return n && EXODIA.includes(n) && !seen.has(n) && seen.add(n); }); }
function pieceKeep(g, pr, popts) {
  const ps = handPieces(g, pr.p); if (!ps.length) return null; const tx = pr.text || '', isP = o => ps.some(c => c.u === o.u);
  if (!popts.some(isP) || /reveal|show|shuffle|to (?:your|the) deck|special summon/i.test(tx) || !(pr.hint === 'cost' || /discard|graveyard|\bGY\b|banish|from play/i.test(tx))) return null;
  const rest = popts.filter(o => !isP(o)); return { rest, need: Math.max(0, pr.min - rest.length), pieces: popts.filter(isP) };
}
function wastesPiece(g, me, k) {
  const m = k && /^(a|flip|ns):(\d+)/.exec(k[0]); if (!m) return false; const c = findCard(g, +m[2]); if (!c || c.ctrl !== me && c.owner !== me) return false;
  const ps = handPieces(g, me).filter(x => x !== c); if (!ps.length) return false; const t = cardText(E().data(c) || {});
  if (HANDWIPE.test(t)) return m[1] !== 'ns' && (m[1] === 'flip' || (E().data(c) || {}).k === 'spell' || (E().data(c) || {}).k === 'trap');
  if (m[1] !== 'a') return false; if (RANDOM_COST.test(t)) return true;
  if (!/discard|send|banish|remove|cost/i.test(t)) return false;
  let h; try { h = play(g, me, [k]); const q = h.prompt; if (q && q.type === 'pick' && q.p === me) { const pk = pieceKeep(h, q, q.opts); if (pk) return pk.need > 0; } return !!h.p[me].hand.length && handPieces(h, me).length < ps.length || !h.p[me].hand.length; }
  catch (e) { return false; } finally { if (h) drop(h); }
}
function mirrorAttr(c) { if (c.zone !== 'st' && c.zone !== 'hand') return null; const d = E().data(c); if (!d || d.k !== 'trap') return null;
  const m = (d.tx || '').match(/^Negate all (LIGHT|DARK|EARTH|WATER|FIRE|WIND) monster effects activated on the field/i); return m ? m[1].toUpperCase() : null; }
function mirrorHasTarget(g, me, at) {
  if ((g.chain || []).some(L => L && L.p !== me && L.c && E().data(L.c).a === at && !/spell|trap/.test(E().data(L.c).k))) return true;
  return g.p[1 - me].m.some(c => c && c.pos !== 'set' && E().data(c).a === at && E().data(c).k !== 'normal'); }
/* A low-ATK Flip monster whose Flip effect takes a card from my Graveyard isn't Flip Summoned while no such card is there (a player's report R-2779, 2026-12-28,
 Perfect Circle Tournament: Magician of Faith flipped with no Spell in the Graveyard, left in Attack Position with 300 ATK). It still flips to finish the duel
 or as a Synchro Material. Every level and the Hint. Guard AI170. */
const FLIPGY = /FLIP:\s*(?:You can )?(?:target|select|add|special summon) 1 ([^.;]*?)(?:in|from) your (?:GY|Graveyard)/i;
function emptyFlip(g, me, c) {
  const d = c && c.ctrl === me && E().data(c), A = d ? parseInt(d.atk, 10) || 0 : 0, m = d && isFlipMon(d) && A < FLIP_SET_ATK && FLIPGY.exec(cardText(d)); if (!m) return false;
  const w = m[1], nm = (/"([^"]+)"/.exec(w) || [])[1], kinds = ['spell', 'trap'].filter(k => new RegExp('\\b' + k + '\\b', 'i').test(w)), P = g.p[me];
  if (P.gy.some(x => { const y = x && E().data(x); return y && (!nm || String(y.n).includes(nm)) && (kinds.length ? kinds.includes(y.k) : /\bcard\b/i.test(w) || !/^(?:spell|trap)$/.test(y.k)); })) return false;
  if (!g.p[1 - me].m.some(Boolean) && g.phase === 'main1' && canBattle(g) && P.m.reduce((s, x) => s + (x && x !== c && x.pos === 'atk' ? E().atk(g, x) || 0 : 0), A) >= g.p[1 - me].lp) return false;
  const tuner = x => /tuner/i.test((E().data(x) || {}).ty || '') || /tuner/i.test((E().data(x) || {}).ab || ''), lv = +d.lv || 0;
  return !(P.extra || []).some(s => { const y = E().data(s); return y && /synchro/.test(y.k || '') && [...P.m, ...P.hand].some(x => x && x !== c && (tuner(x) || tuner(c)) && (+(E().data(x) || {}).lv || 0) + lv === +y.lv); });
}
AI.emptyFlip = emptyFlip;
/* The attacks I get back when their Spells and Traps go: my monsters that a face-up card of theirs keeps from attacking (Messenger of Peace, Gravity Bind, Level
 Limit - Area B, Swords of Revealing Light) and that have something to attack. Heavy Storm counted 4 cards against 4 as even and stayed in hand while Messenger of
 Peace held four attackers off a player with 1000 Life Points (a player's report R-2787, 2026-12-28, Edison). Each counts as a card, up to FREED_MAX. Not
 when a lock of mine holds the same monsters: then the lock is my plan. Guard AI171. */
const FREED_MAX = 3;
function holdsBack(g, L, x) {
  if (!L || L.pos === 'set' || L.negated) return false; const t = cardText(E().data(L)), own = L.ctrl === x.ctrl, n = r => { const m = r.exec(t); return m ? +m[1] : null; };
  if (own && /your opponent controls|opponent's monsters/i.test(t)) return false;
  const a = n(/(\d+) or more ATK (?:can't|cannot) (?:declare an )?attack/i), l = n(/Level (\d+) or higher monsters[^.]*(?:(?:can't|cannot) (?:declare an )?attack|to Defense Position)/i);
  return a != null ? (E().atk(g, x) || 0) >= a : l != null ? (E().lv(x) || 0) >= l : /(?:opponent's |^|\. )monsters (?:your opponent controls )?(?:can't|cannot) (?:declare an )?attack\b(?! (?:the|during|if|unless|directly))/i.test(t);
}
function freedAttacks(g, me) {
  if (g.tp !== me || g.phase !== 'main1' || !canBattle(g)) return 0; const S = p => [...g.p[p].st, g.p[p].fz].filter(Boolean), foes = g.p[1 - me].m.filter(Boolean);
  return Math.min(FREED_MAX, g.p[me].m.filter(x => { if (!x || x.pos === 'set' || (x.pos !== 'atk' && x.turnIn === g.turnNo)) return false; const A = E().atk(g, x) || 0;
    return A > 0 && S(1 - me).some(L => holdsBack(g, L, x)) && !S(me).some(L => holdsBack(g, L, x)) && (!foes.length || foes.some(f => f.pos === 'set' ? A >= GOOD_ATK : A > ((f.pos === 'atk' ? E().atk(g, f) : E().def(g, f)) || 0))); }).length);
}
AI.freedAttacks = freedAttacks;
function skillDrainUp(g) { return g.p.some(P => P.st.some(c => c && c.pos !== 'set' && E().name(c) === 'Skill Drain')); }
/* Set, never face-up (2026-11-28, roles): a low-ATK Flip monster (FLIP_SET_ATK) and a wall whose DEF is its point
 (Big Shield Gardna, Marshmallon: under 1200 ATK and more DEF than ATK) are Set when they can be. */
function weakFlip(g, u) {
  const c = findCard(g, u), d = c && E().data(c); if (!d) return false;
  const A = parseInt(d.atk, 10) || 0, Df = parseInt(d.def, 10) || 0;
  if (isFlipMon(d) && A < FLIP_SET_ATK) return true;
  if (learnedSet(d.n) >= LEARN_HARD) return true; // players Set it almost every time (LEARNED)
  // a low-ATK monster that can't be destroyed by battle (Spirit Reaper) is Set unless it can attack directly this turn (a player's report
  // R-1544, Goat, 2026-12-11: face-up it took damage it didn't need to; players Set it 77% of the time). Guard AI93.
  if (A < FLIP_SET_ATK && /cannot be destroyed by battle|is not destroyed as a result of battle/i.test(cardText(d)) && !(g.tp === c.owner && g.phase === 'main1' && canBattle(g) && !g.p[1 - c.owner].m.some(Boolean))) return true;
  return A < FLIP_SET_ATK && Df > A && rolesOf(d.n).has('wall') && !rolesOf(d.n).has('beatstick');
}
// plain draw Spells only: they just draw (a discard or banish cost at most), so seeing the cards first is always free
const DRAW_FIRST = new Set(['Pot of Greed', 'Graceful Charity', 'Upstart Goblin', 'Allure of Darkness', 'Destiny Draw', 'Cards of Consonance', 'Trade-In', 'Pot of Avarice']);
function drawSpell(g, u) { const c = findCard(g, u), d = c && E().data(c); return !!d && d.k === 'spell' && c.zone === 'hand' && DRAW_FIRST.has(d.n); }
/* Cardcar D: Normal Summoned in Main Phase 1, it's Tributed the same turn to draw 2 cards; Set, it never does that (a player's report R-2919,
 2026-12-29: the computer kept Setting it. With a bigger monster across the field, the rule below turned every Normal Summon into a Set).
 Summoned in Main Phase 1; in Main Phase 2 it waits in the hand; Set only when a blocker can be what keeps me alive. Guard AI177. */
function drawsOnSummon(d) { return !!d && /Main Phase 1, if this card was Normal Summoned this turn:[^.]*Tribute this card; draw/i.test(d.tx || ''); }
/* a monster I'd Normal Summon face-up that their face-up monsters outclass (one has more ATK) and that gets nothing from being face-up
 this turn: no attack it wins (Main Phase 2 has none), no summon effect, no Tuner (Synchro material), no face-up-only effect, not a
 floater that wants to be destroyed. Defense or a Set protects it instead (a tester's report, 2026-12-04). */
function outclassed(g, me, u) {
  const c = findCard(g, u), d = c && E().data(c); if (!d) return false;
  const opp = g.p[1 - me].m.filter(Boolean), up = opp.filter(x => x.pos !== 'set'), A = parseInt(d.atk, 10) || 0;
  if (!up.some(x => (E().atk(g, x) || 0) > A)) return false;
  if (g.phase === 'main1' && drawsOnSummon(d)) return false; // AI177
  const t = d.ps && !/^No /.test(d.ps) ? d.ps : d.tx || '';
  // a face-up summon that does something now: a summon trigger, a Tuner with a Synchro to make this turn, a floodgate or negater
  if (/(?:when|if) this card is (?:Normal |Tribute )?(?:or (?:Special |Flip )?)?Summoned|(?:when|if) this card is Normal or Special Summoned/i.test(t)) return false;
  if (/Tuner/.test(d.ab || '') && synchroReach(g, me, d)) return false;
  if (faceUpOnly(g, u)) return false;
  // main1: it can attack something it beats (a face-up monster it outguns, or a Set monster when it has 1600+ ATK)
  // (its own Damage-Step-only boost counts: Jain, Lightsworn Paladin is 2100 attacking a monster; dsBoost)
  if (g.phase === 'main1' && opp.some(x => { const B = A + dsBoost(g, c, x); return x.pos === 'set' ? B >= 1600 : x.pos === 'def' ? (parseInt((E().data(x) || {}).def, 10) || 0) < B : (E().atk(g, x) || 0) < B; })) return false;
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
// my turn, before the Battle Phase, with their field empty: this monster in Attack Position adds what's missing for the win
function flipWins(g, me, c) {
  if (g.tp !== me || g.phase !== 'main1' || g.turnNo === 1 || g.p[1 - me].m.some(Boolean)) return false;
  return g.p[me].m.reduce((s, x) => s + (x && x !== c && x.pos === 'atk' ? E().atk(g, x) || 0 : 0), E().atk(g, c) || 0) >= g.p[1 - me].lp;
}
/* A low-ATK monster that gains by attacking comes out in Attack Position when it can attack an empty field this turn (a player's report R-3084, 2026-12-30, Edison
 Tournament: Test Tiger brought out Gladiator Beast Secutor in Defense against no monsters, so it never fetched two more from the Deck). In saved duels players
 choose Attack there for Secutor 84% of the time, Reaper on the Nightmare 81%, Blackwing - Vayu 83% and Unifrog 91%; Treeborn Frog 5%, which stays in Defense. A
 monster with a high DEF (Gladiator Beast Hoplomus, 0 of 10) stays in Defense too. Every level. Guard AI191. */
const ATTACK_PAYS = /\b(?:if|when|in which) this card (?:successfully )?(?:attacked|attacks|battles|inflicts battle damage)|\bcan attack your opponent(?:'s (?:LP|Life Points))? directly|\battack your opponent's LP directly/i, ATTACK_OUT = ['Blackwing - Vayu the Emblem of Honor'];
function attackPays(g, me, c) {
  if (g.tp !== me || g.phase !== 'main1' || !canBattle(g) || g.p[1 - me].m.some(Boolean)) return false;
  const d = E().data(c), atk = d ? E().atk(g, c) || parseInt(d.atk, 10) || 0 : 0; if (!d || atk <= 0 || isFlipMon(d) || (parseInt(d.def, 10) || 0) >= 1500 || rolesOf(d.n).has('wall')) return false;
  return ATTACK_OUT.includes(d.n) || ATTACK_PAYS.test(d.tx || cardText(d));
}
function lowAtkDefense(g, pr) {
  const n = pr.text.replace(/: which position\?$/, '');
  // on the field already (our engine asks after the summon) or still where it comes from (YGOPro asks before): its ATK either way
  const P = g.p[pr.p], c = [...P.m, ...P.gy, ...P.hand, ...P.ban, ...P.deck, ...P.extra].find(x => x && E().data(x) && E().data(x).n === n);
  /* AI178 (a player's report R-2952, 2026-12-29): Cyber Jar offered face-up Attack or face-down Defense and Des Koala (1100 ATK, a Flip monster) took
   Attack, which wastes its Flip effect. A Flip monster goes face-down here at every level, as it does from the hand, unless its attack this turn can win. */
  if (c && isFlipMon(E().data(c)) && pr.opts.some(o => o.label === 'Face-down Defense Position') && !flipWins(g, pr.p, c)) return 'down';
  if (!c || (E().atk(g, c) || 0) >= LOW_ATK) return false;
  if (attackPays(g, pr.p, c) && pr.opts.some(o => o.label === 'Attack Position')) return 'up';
  return !/\bATK\b/.test(E().data(c).tx || '') || atkOnceOut(g, pr, c) < LOW_ATK;
}
/* AI124 (a player's report, Discord 2026-12-23: Chimeratech Overdragon went to Defense Position with 14400 ATK against 800 LP). The position is
 asked before the Summon, when a monster that sets its own ATK still reads 0 or "?". For a card whose text mentions ATK, play the Summon out in a
 copy and read the ATK it really has. */
let ATK_OUT = false;
function atkOnceOut(g, pr, c) {
  const a = pr.opts.find(o => o.label === 'Attack Position'); if (!a || ATK_OUT) return 0;
  let h = null; const drew = DREW; ATK_OUT = true;
  try { h = play(g, pr.p, [[a.key]]); rollout(h, pr.p, true); const x = h.p[pr.p].m.find(x => x && x.u === c.u); return x ? E().atk(h, x) || 0 : 0; }
  catch (e) { return 0; } finally { ATK_OUT = false; DREW = drew; if (h) drop(h); }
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
/* An effect's discard keeps live cards too (a player's report R-1218, 2026-12-05, Goat Tournament: Graceful Charity drew Pot of Greed
 and the computer discarded it with Reinforcement of the Army). The rule above covered costs only, and a card just drawn wasn't in LIVE
 yet. Now any discard from my hand keeps, while the rest can pay it: a LIVE card, or on my own turn in a Main Phase a draw Spell
 (DRAW_FIRST) or a searching Spell, which are really more cards. */
function liveKeep(g, me, c) {
  if (isLive(c)) return true; if (!c || c.zone !== 'hand' || g.tp !== me || !/^main/.test(g.phase)) return false;
  const d = E().data(c); return !!d && d.k === 'spell' && (d.sub == null || d.sub === 'Normal' || d.sub === 'Quick-Play') && (DRAW_FIRST.has(d.n) || rolesOf(d.n).has('searcher'));
}
const handDiscard = (g, pr) => /discard/i.test(pr.text || '') && pr.opts.every(o => { const c = findCard(g, o.u); return c && c.zone === 'hand' && c.owner === pr.p; });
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
const LEARNED = {"updated":"2026-12-17","edison":{"duels":61099,"players":5944,"summon":{"A Cat of Ill Omen":{"set":0.98,"n":109,"players":19},"Airknight Parshath":{"set":0,"n":37,"players":13},"Alien Ammonite":{"set":0.07,"n":239,"players":55},"Alien Kid":{"set":0,"n":53,"players":11},"Alien Shocktrooper":{"set":0.02,"n":251,"players":65},"Alien Telepath":{"set":0.05,"n":66,"players":29},"Alien Warrior":{"set":0.05,"n":180,"players":55},"Amazoness Swords Woman":{"set":0.06,"n":53,"players":17},"Ancient Gear Beast":{"set":0.01,"n":256,"players":103},"Ancient Gear Engineer":{"set":0.03,"n":35,"players":12},"Ancient Gear Gadjiltron Dragon":{"set":0.01,"n":73,"players":57},"Ancient Gear Golem":{"set":0,"n":39,"players":19},"Ancient Gear Knight":{"set":0.01,"n":118,"players":23},"Ancient Gear Soldier":{"set":0.1,"n":108,"players":46},"Arcane Apprentice":{"set":0.2,"n":203,"players":79},"Archfiend Soldier":{"set":0.03,"n":99,"players":27},"Archlord Kristya":{"set":0,"n":140,"players":69},"Armageddon Knight":{"set":0.01,"n":5736,"players":1141},"Armed Dragon LV3":{"set":0.13,"n":161,"players":42},"Armed Dragon LV5":{"set":0,"n":58,"players":29},"Arsenal Bug":{"set":0.14,"n":37,"players":15},"Assault Beast":{"set":0.02,"n":95,"players":52},"Aurkus, Lightsworn Druid":{"set":0.21,"n":1334,"players":499},"Axe Raider":{"set":0,"n":35,"players":11},"Banisher of the Light":{"set":0.81,"n":162,"players":22},"Banisher of the Radiance":{"set":0.05,"n":398,"players":40},"Batteryman AA":{"set":0.19,"n":139,"players":40},"Batteryman Charger":{"set":0,"n":114,"players":39},"Batteryman Micro-Cell":{"set":0.98,"n":167,"players":40},"Battle Ox":{"set":0.03,"n":34,"players":13},"Bazoo the Soul-Eater":{"set":0.06,"n":88,"players":18},"Beast King Barbaros":{"set":0.04,"n":382,"players":40},"Beiige, Vanguard of Dark World":{"set":0.18,"n":57,"players":18},"Berserk Gorilla":{"set":0.01,"n":132,"players":32},"Beta The Magnet Warrior":{"set":0.14,"n":72,"players":21},"Big Shield Gardna":{"set":0.99,"n":144,"players":43},"Black Salvo":{"set":0.16,"n":110,"players":54},"Black Veloci":{"set":0.07,"n":30,"players":14},"Blackwing - Blizzard the Far North":{"set":0.03,"n":4246,"players":995},"Blackwing - Bora the Spear":{"set":0.03,"n":2231,"players":718},"Blackwing - Elphin the Raven":{"set":0.03,"n":173,"players":31},"Blackwing - Fane the Steel Chain":{"set":0.18,"n":40,"players":17},"Blackwing - Gale the Whirlwind":{"set":0.04,"n":2000,"players":808},"Blackwing - Kalut the Moon Shadow":{"set":0.08,"n":1812,"players":643},"Blackwing - Shura the Blue Flame":{"set":0.02,"n":4924,"players":1096},"Blackwing - Sirocco the Dawn":{"set":0.02,"n":5678,"players":1231},"Blade Knight":{"set":0.04,"n":82,"players":27},"Blast Sphere":{"set":0.96,"n":140,"players":33},"Blazewing Butterfly":{"set":0.06,"n":33,"players":22},"Blizzard Dragon":{"set":0.02,"n":390,"players":144},"Blue Thunder T-45":{"set":0.03,"n":80,"players":47},"Blue-Eyes White Dragon":{"set":0.02,"n":594,"players":273},"Bountiful Artemis":{"set":0.05,"n":109,"players":13},"Breaker the Magical Warrior":{"set":0.01,"n":2034,"players":510},"Brron, Mad King of Dark World":{"set":0.02,"n":59,"players":13},"Buster Blader":{"set":0,"n":38,"players":21},"Caius the Shadow Monarch":{"set":0,"n":7917,"players":1553},"Card Trooper":{"set":0.07,"n":4661,"players":1373},"Celestia, Lightsworn Angel":{"set":0,"n":1436,"players":489},"Chainsaw Insect":{"set":0.02,"n":94,"players":17},"Chiron the Mage":{"set":0.09,"n":33,"players":10},"Cloudian - Acid Cloud":{"set":0.07,"n":61,"players":15},"Cloudian - Altus":{"set":0.04,"n":56,"players":17},"Cloudian - Cirrostratus":{"set":0.03,"n":74,"players":20},"Cloudian - Turbulence":{"set":0.04,"n":46,"players":17},"Codarus":{"set":0.08,"n":104,"players":28},"Consecrated Light":{"set":0.14,"n":184,"players":92},"Copy Plant":{"set":0.24,"n":249,"players":88},"Copycat":{"set":0.04,"n":77,"players":29},"Cross-Sword Beetle":{"set":0.02,"n":49,"players":33},"Crusader of Endymion":{"set":0.02,"n":273,"players":63},"Crystal Beast Amber Mammoth":{"set":0.12,"n":200,"players":65},"Crystal Beast Amethyst Cat":{"set":0.19,"n":111,"players":24},"Crystal Beast Emerald Tortoise":{"set":0.92,"n":78,"players":16},"Crystal Beast Sapphire Pegasus":{"set":0.01,"n":499,"players":105},"Crystal Beast Topaz Tiger":{"set":0.05,"n":304,"players":82},"Crystal Seer":{"set":0.98,"n":197,"players":63},"Cyber Dragon Zwei":{"set":0.05,"n":149,"players":44},"Cyber Dragon":{"set":0.03,"n":772,"players":445},"Cyber Harpie Lady":{"set":0.07,"n":94,"players":20},"Cyber Jar":{"set":1,"n":49,"players":17},"Cyber Valley":{"set":0.09,"n":1398,"players":292},"D.D. Crow":{"set":0.85,"n":168,"players":119},"D.D. Survivor":{"set":0.06,"n":1298,"players":138},"Dandylion":{"set":0.82,"n":1772,"players":568},"Dark Blade":{"set":0.07,"n":45,"players":15},"Dark Dust Spirit":{"set":0.02,"n":114,"players":36},"Dark Grepher":{"set":0.02,"n":4189,"players":876},"Dark Magician Girl":{"set":0,"n":81,"players":35},"Dark Magician":{"set":0,"n":57,"players":31},"Dark Mimic LV1":{"set":0.95,"n":42,"players":12},"Dark Red Enchanter":{"set":0,"n":30,"players":12},"Dark Resonator":{"set":0.22,"n":226,"players":49},"Dark Simorgh":{"set":0,"n":51,"players":28},"Dark Valkyria":{"set":0.03,"n":336,"players":80},"Darklord Nurse Reficule":{"set":0.08,"n":184,"players":17},"Debris Dragon":{"set":0.21,"n":5318,"players":940},"Deep Sea Diva":{"set":0.04,"n":1680,"players":400},"Defender, the Magical Knight":{"set":0.18,"n":273,"players":52},"Dekoichi the Battlechanted Locomotive":{"set":0.94,"n":232,"players":67},"Des Frog":{"set":0.01,"n":226,"players":122},"Des Koala":{"set":0.98,"n":309,"players":91},"Des Lacooda":{"set":0.87,"n":459,"players":159},"Destiny HERO - Dasher":{"set":0,"n":101,"players":36},"Destiny HERO - Defender":{"set":0.95,"n":57,"players":24},"Destiny HERO - Diamond Dude":{"set":0.06,"n":333,"players":68},"Dimensional Alchemist":{"set":0.03,"n":408,"players":126},"Divine Dragon Ragnarok":{"set":0.12,"n":59,"players":16},"Don Zaloog":{"set":0.07,"n":90,"players":15},"Doomcaliber Knight":{"set":0.03,"n":289,"players":103},"Drillroid":{"set":0.14,"n":56,"players":19},"Dunames Dark Witch":{"set":0.04,"n":45,"players":14},"Dupe Frog":{"set":0.83,"n":1569,"players":488},"Ehren, Lightsworn Monk":{"set":0.03,"n":1517,"players":570},"Elemental HERO Bladedge":{"set":0,"n":64,"players":35},"Elemental HERO Captain Gold":{"set":0.07,"n":185,"players":94},"Elemental HERO Clayman":{"set":0.89,"n":244,"players":88},"Elemental HERO Heat":{"set":0.02,"n":134,"players":45},"Elemental HERO Lady Heat":{"set":0.17,"n":63,"players":18},"Elemental HERO Necroshade":{"set":0.2,"n":59,"players":28},"Elemental HERO Neos Alius":{"set":0.02,"n":3083,"players":760},"Elemental HERO Neos":{"set":0,"n":48,"players":25},"Elemental HERO Ocean":{"set":0.07,"n":1970,"players":653},"Elemental HERO Prisma":{"set":0.03,"n":2381,"players":644},"Elemental HERO Sparkman":{"set":0.14,"n":288,"players":94},"Elemental HERO Stratos":{"set":0,"n":4589,"players":1132},"Elemental HERO Voltic":{"set":0.15,"n":188,"players":96},"Elemental HERO Wildheart":{"set":0.13,"n":303,"players":102},"Enraged Battle Ox":{"set":0.04,"n":48,"players":12},"Evil HERO Infernal Gainer":{"set":0.03,"n":30,"players":17},"Evil HERO Malicious Edge":{"set":0,"n":169,"players":74},"Evocator Chevalier":{"set":0,"n":103,"players":50},"Exiled Force":{"set":0.02,"n":95,"players":32},"Field-Commander Rahz":{"set":0.02,"n":50,"players":15},"Flamvell Firedog":{"set":0.03,"n":512,"players":141},"Flamvell Magician":{"set":0.13,"n":363,"players":108},"Flip Flop Frog":{"set":0.84,"n":210,"players":109},"Fortune Lady Dark":{"set":0.02,"n":87,"players":33},"Fortune Lady Light":{"set":0.15,"n":220,"players":50},"Fortune Lady Water":{"set":0.05,"n":150,"players":50},"Fortune Lady Wind":{"set":0.07,"n":142,"players":44},"Freed the Brave Wanderer":{"set":0,"n":45,"players":27},"Frequency Magician":{"set":0.16,"n":44,"players":12},"Garoth, Lightsworn Warrior":{"set":0.03,"n":1417,"players":541},"Gazelle the King of Mythical Beasts":{"set":0.21,"n":42,"players":11},"Gearfried the Iron Knight":{"set":0.02,"n":82,"players":25},"Gemini Elf":{"set":0.03,"n":34,"players":18},"Gene-Warped Warwolf":{"set":0.05,"n":115,"players":26},"Giant Soldier of Stone":{"set":0.85,"n":72,"players":17},"Gigaplant":{"set":0.01,"n":237,"players":77},"Gladiator Beast Andal":{"set":0.05,"n":55,"players":21},"Gladiator Beast Bestiari":{"set":0.17,"n":694,"players":251},"Gladiator Beast Darius":{"set":0.05,"n":1114,"players":323},"Gladiator Beast Equeste":{"set":0.05,"n":753,"players":253},"Gladiator Beast Laquari":{"set":0.02,"n":1332,"players":343},"Gladiator Beast Murmillo":{"set":0.18,"n":514,"players":218},"Gladiator Beast Retiari":{"set":0.1,"n":573,"players":230},"Gladiator Beast Samnite":{"set":0.08,"n":899,"players":309},"Goblin Attack Force":{"set":0.05,"n":129,"players":18},"Goblin Elite Attack Force":{"set":0.07,"n":84,"players":12},"Golem Sentry":{"set":0.9,"n":105,"players":16},"Gorz the Emissary of Darkness":{"set":0.03,"n":437,"players":296},"Gragonith, Lightsworn Dragon":{"set":0,"n":94,"players":28},"Grandmaster of the Six Samurai":{"set":0,"n":37,"players":28},"Gravekeeper's Assailant":{"set":0.08,"n":618,"players":146},"Gravekeeper's Chief":{"set":0,"n":77,"players":13},"Gravekeeper's Commandant":{"set":0.08,"n":504,"players":124},"Gravekeeper's Descendant":{"set":0.06,"n":917,"players":243},"Gravekeeper's Guard":{"set":0.9,"n":271,"players":98},"Gravekeeper's Spear Soldier":{"set":0.04,"n":184,"players":67},"Gravekeeper's Spy":{"set":0.92,"n":1762,"players":387},"Gravekeeper's Visionary":{"set":0.02,"n":95,"players":17},"Green Gadget":{"set":0.02,"n":1229,"players":203},"Guardian Eatos":{"set":0.03,"n":33,"players":18},"Hand of the Six Samurai":{"set":0.03,"n":892,"players":230},"Harpie Lady 1":{"set":0.1,"n":155,"players":25},"Harpie Queen":{"set":0.04,"n":129,"players":24},"Hecatrice":{"set":0.13,"n":120,"players":47},"Herald of Orange Light":{"set":0.2,"n":210,"players":96},"Horus the Black Flame Dragon LV4":{"set":0.09,"n":33,"players":15},"Horus the Black Flame Dragon LV6":{"set":0.03,"n":34,"players":13},"Hunter Dragon":{"set":0.09,"n":77,"players":31},"Hydrogeddon":{"set":0.02,"n":45,"players":17},"Hyper Synchron":{"set":0.09,"n":56,"players":16},"Il Blud":{"set":0.03,"n":40,"players":17},"Indomitable Fighter Lei Lei":{"set":0.04,"n":91,"players":10},"Infernal Dragon":{"set":0.07,"n":61,"players":12},"Injection Fairy Lily":{"set":0.07,"n":116,"players":30},"Insect Knight":{"set":0.09,"n":35,"players":11},"Jain, Lightsworn Paladin":{"set":0.01,"n":2360,"players":695},"Jinzo":{"set":0,"n":1082,"players":389},"Junk Synchron":{"set":0.03,"n":2138,"players":622},"Kaiser Sea Horse":{"set":0.1,"n":132,"players":32},"King Tiger Wanghu":{"set":0.04,"n":219,"players":54},"King's Knight":{"set":0.05,"n":61,"players":24},"Koa'ki Meiru Beetle":{"set":0.13,"n":38,"players":23},"Koa'ki Meiru Crusader":{"set":0.1,"n":58,"players":25},"Koa'ki Meiru Drago":{"set":0.07,"n":1454,"players":511},"Koa'ki Meiru Gravirose":{"set":0.03,"n":78,"players":35},"Koa'ki Meiru Guardian":{"set":0.06,"n":109,"players":41},"Koa'ki Meiru Urnight":{"set":0.04,"n":68,"players":27},"Krebons":{"set":0.04,"n":1663,"players":357},"Kuraz the Light Monarch":{"set":0,"n":102,"players":39},"Kycoo the Ghost Destroyer":{"set":0.03,"n":1020,"players":262},"La Jinn the Mystical Genie of the Lamp":{"set":0.16,"n":43,"players":16},"Left Arm of the Forbidden One":{"set":0.91,"n":128,"players":72},"Left Leg of the Forbidden One":{"set":0.96,"n":140,"players":72},"Light and Darkness Dragon":{"set":0,"n":194,"players":48},"Lonefire Blossom":{"set":0.03,"n":1786,"players":413},"Lord British Space Fighter":{"set":0.03,"n":59,"players":36},"Lord Poison":{"set":0.2,"n":35,"players":18},"Lord of D.":{"set":0.15,"n":185,"players":52},"Lumina, Lightsworn Summoner":{"set":0.02,"n":2238,"players":650},"Luster Dragon":{"set":0.03,"n":379,"players":138},"Lyla, Lightsworn Sorceress":{"set":0.01,"n":4830,"players":996},"Machina Fortress":{"set":0.01,"n":168,"players":112},"Machina Gearframe":{"set":0.01,"n":4445,"players":811},"Magical Exemplar":{"set":0.01,"n":225,"players":29},"Magical Merchant":{"set":0.99,"n":301,"players":53},"Magician of Faith":{"set":0.99,"n":82,"players":24},"Magna Drago":{"set":0.16,"n":102,"players":33},"Man-Eater Bug":{"set":0.98,"n":116,"players":57},"Manju of the Ten Thousand Hands":{"set":0.03,"n":425,"players":89},"Marauding Captain":{"set":0.04,"n":331,"players":64},"Marshmallon":{"set":0.99,"n":536,"players":180},"Mask of Darkness":{"set":0.98,"n":55,"players":17},"Max Warrior":{"set":0.03,"n":31,"players":12},"Mezuki":{"set":0.14,"n":603,"players":236},"Mirage Dragon":{"set":0.06,"n":215,"players":79},"Mist Valley Soldier":{"set":0.02,"n":116,"players":31},"Mobius the Frost Monarch":{"set":0,"n":269,"players":70},"Morphing Jar 2":{"set":0.98,"n":169,"players":30},"Morphing Jar":{"set":0.98,"n":1271,"players":389},"Morphtronic Boomboxen":{"set":0.15,"n":59,"players":37},"Morphtronic Celfon":{"set":0.03,"n":91,"players":39},"Morphtronic Radion":{"set":0.18,"n":97,"players":49},"Morphtronic Remoten":{"set":0.14,"n":71,"players":32},"Morphtronic Scopen":{"set":0.15,"n":86,"players":49},"Mystic Swordsman LV2":{"set":0.05,"n":39,"players":10},"Mythical Beast Cerberus":{"set":0.09,"n":35,"players":12},"Needle Worm":{"set":1,"n":370,"players":42},"Neo-Spacian Air Hummingbird":{"set":0.12,"n":78,"players":27},"Neo-Spacian Aqua Dolphin":{"set":0.15,"n":84,"players":46},"Neo-Spacian Flare Scarab":{"set":0.14,"n":56,"players":23},"Neo-Spacian Grand Mole":{"set":0.07,"n":1180,"players":302},"Night Assailant":{"set":0.99,"n":117,"players":57},"Night's End Sorcerer":{"set":0.19,"n":123,"players":18},"Nimble Momonga":{"set":0.79,"n":159,"players":26},"Ojama Red":{"set":0.05,"n":41,"players":12},"Old Vindictive Magician":{"set":0.97,"n":157,"players":43},"Overdrive Teleporter":{"set":0,"n":65,"players":24},"Oyster Meister":{"set":0.09,"n":45,"players":25},"Paladin of the Cursed Dragon":{"set":0.03,"n":64,"players":13},"Penguin Soldier":{"set":0.97,"n":103,"players":33},"Phantom Skyblaster":{"set":0.08,"n":60,"players":12},"Phantom of Chaos":{"set":0.07,"n":166,"players":38},"Prime Material Dragon":{"set":0.02,"n":260,"players":121},"Proto-Cyber Dragon":{"set":0.15,"n":164,"players":43},"Psychic Commander":{"set":0.04,"n":339,"players":149},"Quickdraw Synchron":{"set":0.08,"n":250,"players":130},"Raiza the Storm Monarch":{"set":0,"n":2435,"players":563},"Red Gadget":{"set":0.04,"n":1157,"players":198},"Red-Eyes Black Dragon":{"set":0,"n":34,"players":24},"Red-Eyes Darkness Metal Dragon":{"set":0.02,"n":290,"players":170},"Red-Eyes Wyvern":{"set":0.07,"n":971,"players":268},"Red-Eyes Zombie Dragon":{"set":0,"n":38,"players":10},"Reflect Bounder":{"set":0.02,"n":50,"players":18},"Rescue Cat":{"set":0.03,"n":1076,"players":360},"Right Arm of the Forbidden One":{"set":0.89,"n":140,"players":78},"Right Leg of the Forbidden One":{"set":0.9,"n":145,"players":83},"Road Synchron":{"set":0.03,"n":30,"players":16},"Rose, Warrior of Revenge":{"set":0.04,"n":135,"players":28},"Ryko, Lightsworn Hunter":{"set":0.99,"n":8173,"players":1429},"Sabersaurus":{"set":0.04,"n":53,"players":17},"Scrap Recycler":{"set":0.05,"n":77,"players":27},"Senju of the Thousand Hands":{"set":0.03,"n":148,"players":22},"Shien's Footsoldier":{"set":0.93,"n":60,"players":17},"Shire, Lightsworn Spirit":{"set":0.12,"n":89,"players":42},"Shutendoji":{"set":0.11,"n":73,"players":13},"Silent Magician LV4":{"set":0.02,"n":58,"players":14},"Silent Swordsman LV3":{"set":0.07,"n":46,"players":15},"Skelengel":{"set":1,"n":55,"players":18},"Skilled Dark Magician":{"set":0.03,"n":273,"players":55},"Snipe Hunter":{"set":0.01,"n":241,"players":96},"Snowman Eater":{"set":0.99,"n":267,"players":122},"Solar Flare Dragon":{"set":0.02,"n":143,"players":21},"Sonic Bird":{"set":0.07,"n":117,"players":19},"Sonic Chick":{"set":0.83,"n":42,"players":15},"Spear Dragon":{"set":0.02,"n":342,"players":149},"Speed Warrior":{"set":0.15,"n":86,"players":31},"Spined Gillman":{"set":0.1,"n":596,"players":208},"Spirit of the Six Samurai":{"set":0.05,"n":550,"players":160},"Stealth Bird":{"set":0.77,"n":173,"players":27},"Stone Statue of the Aztecs":{"set":1,"n":37,"players":15},"Submarineroid":{"set":0.18,"n":49,"players":10},"Summoned Skull (Archfiend)":{"set":0,"n":50,"players":16},"Summoner Monk":{"set":0.16,"n":578,"players":187},"Super-Nimble Mega Hamster":{"set":0.94,"n":2577,"players":775},"Swap Frog":{"set":0.08,"n":2406,"players":536},"Swarm of Scarabs":{"set":0.91,"n":64,"players":13},"Tethys, Goddess of Light":{"set":0,"n":131,"players":55},"The End of Anubis":{"set":0,"n":43,"players":13},"The Lady in Wight":{"set":0.93,"n":43,"players":11},"The Six Samurai - Irou":{"set":0.02,"n":980,"players":251},"The Six Samurai - Kamon":{"set":0.07,"n":360,"players":162},"The Six Samurai - Nisashi":{"set":0.06,"n":144,"players":35},"The Six Samurai - Yaichi":{"set":0.05,"n":914,"players":245},"The Six Samurai - Yariza":{"set":0.13,"n":56,"players":22},"The Six Samurai - Zanji":{"set":0.01,"n":1096,"players":264},"Thestalos the Firestorm Monarch":{"set":0,"n":719,"players":89},"Thunder Dragon":{"set":0.11,"n":45,"players":18},"Thunder King Rai-Oh":{"set":0.02,"n":1371,"players":386},"Toon Gemini Elf":{"set":0.11,"n":75,"players":16},"Tragoedia":{"set":0.03,"n":69,"players":57},"Treeborn Frog":{"set":0.86,"n":1152,"players":439},"Tune Warrior":{"set":0.08,"n":59,"players":26},"Tuned Magician":{"set":0.07,"n":86,"players":41},"Twilight Rose Knight":{"set":0.04,"n":68,"players":10},"Tytannial, Princess of Camellias":{"set":0.01,"n":242,"players":137},"Ultimate Insect LV3":{"set":0.13,"n":31,"players":11},"Unifrog":{"set":0.16,"n":474,"players":264},"V-Tiger Jet":{"set":0.19,"n":36,"players":14},"Vanguard of the Dragon":{"set":0.03,"n":133,"players":22},"Vanity's Fiend":{"set":0,"n":255,"players":85},"Volcanic Rocket":{"set":0.04,"n":190,"players":51},"Volcanic Slicer":{"set":0,"n":46,"players":15},"Vorse Raider":{"set":0.02,"n":82,"players":27},"Vortex Trooper":{"set":0.15,"n":375,"players":68},"Wall of Illusion":{"set":0.93,"n":44,"players":15},"Warm Worm":{"set":0.85,"n":143,"players":15},"Warrior of Atlantis":{"set":0.04,"n":113,"players":36},"White Night Dragon":{"set":0,"n":37,"players":33},"White-Horned Dragon":{"set":0,"n":31,"players":10},"Winged Kuriboh":{"set":0.88,"n":50,"players":22},"Winged Rhynos":{"set":0.04,"n":75,"players":10},"Witch of the Black Rose":{"set":0.03,"n":119,"players":48},"Wroughtweiler":{"set":0.76,"n":76,"players":37},"X-Head Cannon":{"set":0.02,"n":81,"players":31},"X-Saber Airbellum":{"set":0.03,"n":1493,"players":270},"X-Saber Anu Piranha":{"set":0.09,"n":32,"players":15},"X-Saber Galahad":{"set":0.02,"n":265,"players":81},"XX-Saber Fulhelmknight":{"set":0.01,"n":892,"players":137},"XX-Saber Ragigura":{"set":0.17,"n":148,"players":55},"Yellow Gadget":{"set":0.03,"n":975,"players":183},"Z-Metal Tank":{"set":0.15,"n":53,"players":23},"Zaborg the Thunder Monarch":{"set":0,"n":56,"players":18},"Zeradias, Herald of Heaven":{"set":0,"n":32,"players":11},"Zombie Master":{"set":0.02,"n":1108,"players":282}},"respond":{"Accumulated Fortune@activation":{"use":0.87,"n":139,"players":41},"Accumulated Fortune@phase":{"use":0.78,"n":82,"players":33},"Bazoo the Soul-Eater@after-summon":{"use":0.84,"n":43,"players":11},"Black Dragon's Chick@after-summon":{"use":0.9,"n":48,"players":20},"Black Horn of Heaven@after-summon":{"use":0.94,"n":36,"players":20},"Black Whirlwind@activation":{"use":0.92,"n":647,"players":288},"Blackwing - Blizzard the Far North@activation":{"use":0.84,"n":258,"players":148},"Blackwing - Gale the Whirlwind@phase":{"use":0.87,"n":30,"players":28},"Blackwing - Shura the Blue Flame@activation":{"use":0.84,"n":140,"players":111},"Bottomless Trap Hole@after-summon":{"use":0.83,"n":6885,"players":1881},"Card Trooper@after-summon":{"use":0.83,"n":5026,"players":1305},"Card Trooper@phase":{"use":0.89,"n":57,"players":42},"Colossal Fighter@activation":{"use":0.91,"n":151,"players":29},"Crystal Beast Sapphire Pegasus@activation":{"use":0.89,"n":37,"players":20},"Crystal Beast Sapphire Pegasus@after-summon":{"use":1,"n":30,"players":17},"Dark Grepher@phase":{"use":0.8,"n":50,"players":28},"Defense Draw@phase":{"use":0.8,"n":254,"players":67},"Destiny HERO - Plasma@after-summon":{"use":0.89,"n":415,"players":104},"Dimensional Alchemist@after-summon":{"use":0.8,"n":470,"players":122},"Drop Off@phase":{"use":0.96,"n":472,"players":38},"Dupe Frog@activation":{"use":0.95,"n":265,"players":124},"Dupe Frog@phase":{"use":0.94,"n":145,"players":84},"Giant Rat@activation":{"use":0.94,"n":47,"players":21},"Gigaplant@after-summon":{"use":0.86,"n":372,"players":89},"Gladiator Beast Darius@activation":{"use":0.9,"n":115,"players":67},"Gladiator Beast Retiari@activation":{"use":0.87,"n":133,"players":76},"Gorz the Emissary of Darkness@activation":{"use":0.87,"n":82,"players":70},"Gorz the Emissary of Darkness@phase":{"use":0.78,"n":4256,"players":1245},"Goyo Guardian@activation":{"use":0.84,"n":329,"players":226},"Hero Signal@phase":{"use":0.87,"n":107,"players":44},"Injection Fairy Lily@phase":{"use":0.88,"n":235,"players":28},"Jinzo - Returner@activation":{"use":0.95,"n":990,"players":199},"Jinzo - Returner@phase":{"use":0.97,"n":691,"players":199},"Kaibaman@after-summon":{"use":0.92,"n":140,"players":42},"Koa'ki Meiru Urnight@after-summon":{"use":0.84,"n":37,"players":13},"Lonefire Blossom@after-summon":{"use":0.89,"n":2700,"players":400},"Morphtronic Celfon@after-summon":{"use":0.79,"n":124,"players":31},"Morphtronic Scopen@after-summon":{"use":0.84,"n":31,"players":17},"My Body as a Shield@activation":{"use":0.81,"n":324,"players":185},"Mystic Tomato@activation":{"use":0.95,"n":42,"players":28},"Neo-Spacian Air Hummingbird@after-summon":{"use":0.92,"n":88,"players":22},"Overdrive Teleporter@after-summon":{"use":0.98,"n":56,"players":17},"Phantom of Chaos@after-summon":{"use":0.8,"n":161,"players":34},"Phoenixian Cluster Amaryllis@phase":{"use":0.85,"n":84,"players":12},"Power Tool Dragon@after-summon":{"use":0.84,"n":309,"players":60},"Prime Material Dragon@activation":{"use":0.81,"n":306,"players":88},"Pyramid Turtle@activation":{"use":0.97,"n":79,"players":41},"Relinquished@after-summon":{"use":0.87,"n":46,"players":20},"Rescue Cat@after-summon":{"use":0.95,"n":1018,"players":341},"Shutendoji@after-summon":{"use":0.82,"n":72,"players":12},"Starlight Road@activation":{"use":0.93,"n":1351,"players":661},"Test Tiger@after-summon":{"use":0.86,"n":1318,"players":324},"Thought Ruler Archfiend@activation":{"use":0.88,"n":232,"players":136},"Trap Hole@after-summon":{"use":0.84,"n":165,"players":66},"Treeborn Frog@phase":{"use":0.84,"n":4783,"players":460},"Uria, Lord of Searing Flames@after-summon":{"use":0.87,"n":201,"players":80},"Van'Dalgyon the Dark Dragon Lord@phase":{"use":0.89,"n":65,"players":20},"XX-Saber Emmersblade@activation":{"use":0.91,"n":53,"players":21}},"gap":{"summon":{"Gladiator Beast Hoplomus":{"set":0.65,"cpu":1,"n":413,"players":179},"Royal Magical Library":{"set":0.49,"cpu":1,"n":2966,"players":500},"Gellenduo":{"set":0.56,"cpu":0.2,"n":359,"players":76},"Spirit Reaper":{"set":0.7,"cpu":0.28,"n":928,"players":356}},"respond":{"Dark Grepher@after-summon":{"use":0.7,"cpu":0.15,"n":4436,"players":852},"Armory Arm@after-summon":{"use":0.4,"cpu":0.03,"n":801,"players":311},"Six Samurai United@after-summon":{"use":0.23,"cpu":0.8,"n":1394,"players":226},"Destiny HERO - Malicious@after-summon":{"use":0.28,"cpu":0.77,"n":1135,"players":172},"Black Whirlwind@after-summon":{"use":0.59,"cpu":0.12,"n":871,"players":364},"Black Rose Dragon@activation":{"use":0.64,"cpu":0.16,"n":398,"players":180},"Mezuki@after-summon":{"use":0.23,"cpu":0.75,"n":645,"players":148},"Blackwing - Vayu the Emblem of Honor@after-summon":{"use":0.3,"cpu":0.85,"n":2072,"players":559},"Escape from the Dark Dimension@phase":{"use":0.01,"cpu":0.65,"n":4071,"players":48},"Escape from the Dark Dimension@activation":{"use":0.06,"cpu":0.54,"n":642,"players":36},"XX-Saber Gottoms@after-summon":{"use":0.42,"cpu":0,"n":640,"players":120}}},"strong":{"summon":{"Alien Ammonite":{"set":0.03,"n":71,"players":12},"Alien Shocktrooper":{"set":0.01,"n":70,"players":13},"Alien Warrior":{"set":0.03,"n":36,"players":10},"Ancient Gear Beast":{"set":0.02,"n":126,"players":35},"Arcane Apprentice":{"set":0.13,"n":70,"players":16},"Archlord Kristya":{"set":0,"n":92,"players":34},"Armageddon Knight":{"set":0,"n":3340,"players":255},"Assault Beast":{"set":0,"n":38,"players":13},"Aurkus, Lightsworn Druid":{"set":0.2,"n":724,"players":150},"Banisher of the Radiance":{"set":0.04,"n":300,"players":17},"Batteryman AA":{"set":0.14,"n":50,"players":10},"Batteryman Charger":{"set":0,"n":51,"players":11},"Batteryman Micro-Cell":{"set":1,"n":54,"players":8},"Beast King Barbaros":{"set":0.03,"n":261,"players":17},"Black Salvo":{"set":0.11,"n":45,"players":13},"Blackwing - Blizzard the Far North":{"set":0.01,"n":1388,"players":149},"Blackwing - Bora the Spear":{"set":0.02,"n":841,"players":138},"Blackwing - Gale the Whirlwind":{"set":0.03,"n":989,"players":234},"Blackwing - Kalut the Moon Shadow":{"set":0.08,"n":566,"players":127},"Blackwing - Shura the Blue Flame":{"set":0.01,"n":1671,"players":156},"Blackwing - Sirocco the Dawn":{"set":0.02,"n":2511,"players":220},"Blizzard Dragon":{"set":0.01,"n":118,"players":28},"Blue-Eyes White Dragon":{"set":0.03,"n":156,"players":40},"Breaker the Magical Warrior":{"set":0.01,"n":1017,"players":158},"Caius the Shadow Monarch":{"set":0,"n":4401,"players":352},"Card Trooper":{"set":0.04,"n":2418,"players":300},"Celestia, Lightsworn Angel":{"set":0,"n":801,"players":148},"Consecrated Light":{"set":0.07,"n":105,"players":46},"Copy Plant":{"set":0.22,"n":142,"players":35},"Crusader of Endymion":{"set":0.01,"n":128,"players":13},"Crystal Beast Amber Mammoth":{"set":0.18,"n":62,"players":13},"Crystal Beast Ruby Carbuncle":{"set":0.78,"n":63,"players":11},"Crystal Beast Sapphire Pegasus":{"set":0.01,"n":168,"players":15},"Crystal Beast Topaz Tiger":{"set":0.08,"n":97,"players":15},"Crystal Seer":{"set":1,"n":91,"players":13},"Cyber Dragon":{"set":0.02,"n":264,"players":132},"Cyber Valley":{"set":0.01,"n":544,"players":74},"D.D. Assailant":{"set":0.23,"n":150,"players":9},"D.D. Crow":{"set":0.89,"n":80,"players":55},"D.D. Survivor":{"set":0.08,"n":661,"players":33},"Dandylion":{"set":0.81,"n":867,"players":163},"Dark Dust Spirit":{"set":0.02,"n":60,"players":14},"Dark Grepher":{"set":0.01,"n":2634,"players":223},"Dark Simorgh":{"set":0,"n":30,"players":13},"Dark Valkyria":{"set":0.04,"n":203,"players":24},"Debris Dragon":{"set":0.16,"n":2343,"players":160},"Deep Sea Diva":{"set":0.04,"n":851,"players":101},"Defender, the Magical Knight":{"set":0.14,"n":152,"players":12},"Dekoichi the Battlechanted Locomotive":{"set":0.94,"n":105,"players":23},"Des Frog":{"set":0.02,"n":87,"players":31},"Des Koala":{"set":1,"n":106,"players":21},"Des Lacooda":{"set":0.89,"n":142,"players":30},"Destiny HERO - Diamond Dude":{"set":0.09,"n":160,"players":13},"Dimensional Alchemist":{"set":0.02,"n":208,"players":38},"Doomcaliber Knight":{"set":0.02,"n":125,"players":26},"Dupe Frog":{"set":0.85,"n":727,"players":117},"Ehren, Lightsworn Monk":{"set":0.02,"n":754,"players":165},"Elemental HERO Captain Gold":{"set":0.08,"n":52,"players":17},"Elemental HERO Neos Alius":{"set":0.02,"n":1429,"players":148},"Elemental HERO Ocean":{"set":0.04,"n":716,"players":146},"Elemental HERO Prisma":{"set":0.02,"n":893,"players":126},"Elemental HERO Stratos":{"set":0,"n":2225,"players":219},"Elemental HERO Voltic":{"set":0.04,"n":45,"players":15},"Elemental HERO Wildheart":{"set":0.11,"n":90,"players":20},"Evil HERO Malicious Edge":{"set":0,"n":81,"players":28},"Evocator Chevalier":{"set":0,"n":49,"players":12},"Exiled Force":{"set":0,"n":33,"players":8},"Flamvell Firedog":{"set":0,"n":275,"players":37},"Flamvell Magician":{"set":0.17,"n":182,"players":28},"Flip Flop Frog":{"set":0.86,"n":88,"players":32},"Fortune Lady Dark":{"set":0,"n":43,"players":11},"Fortune Lady Light":{"set":0.21,"n":112,"players":13},"Fortune Lady Water":{"set":0.02,"n":63,"players":14},"Fortune Lady Wind":{"set":0.03,"n":58,"players":11},"Garoth, Lightsworn Warrior":{"set":0.03,"n":657,"players":152},"Gigaplant":{"set":0.01,"n":159,"players":31},"Gladiator Beast Bestiari":{"set":0.21,"n":327,"players":72},"Gladiator Beast Darius":{"set":0.04,"n":468,"players":84},"Gladiator Beast Equeste":{"set":0.05,"n":349,"players":72},"Gladiator Beast Laquari":{"set":0.01,"n":562,"players":91},"Gladiator Beast Murmillo":{"set":0.15,"n":224,"players":66},"Gladiator Beast Retiari":{"set":0.08,"n":232,"players":70},"Gladiator Beast Samnite":{"set":0.06,"n":362,"players":79},"Gorz the Emissary of Darkness":{"set":0.05,"n":155,"players":90},"Gragonith, Lightsworn Dragon":{"set":0,"n":47,"players":9},"Gravekeeper's Assailant":{"set":0.09,"n":254,"players":43},"Gravekeeper's Commandant":{"set":0.05,"n":211,"players":42},"Gravekeeper's Descendant":{"set":0.05,"n":373,"players":67},"Gravekeeper's Guard":{"set":0.91,"n":86,"players":25},"Gravekeeper's Spear Soldier":{"set":0.02,"n":51,"players":17},"Gravekeeper's Spy":{"set":0.91,"n":675,"players":92},"Green Gadget":{"set":0.01,"n":653,"players":57},"Hand of the Six Samurai":{"set":0.03,"n":335,"players":43},"Hecatrice":{"set":0.13,"n":68,"players":19},"Herald of Orange Light":{"set":0.18,"n":113,"players":38},"Injection Fairy Lily":{"set":0.06,"n":52,"players":10},"Jain, Lightsworn Paladin":{"set":0.01,"n":1172,"players":173},"Jinzo":{"set":0,"n":479,"players":87},"Junk Synchron":{"set":0.02,"n":910,"players":122},"King Tiger Wanghu":{"set":0.02,"n":147,"players":25},"Koa'ki Meiru Drago":{"set":0.06,"n":512,"players":78},"Koa'ki Meiru Guardian":{"set":0,"n":66,"players":14},"Krebons":{"set":0.02,"n":993,"players":111},"Kycoo the Ghost Destroyer":{"set":0.02,"n":690,"players":118},"Left Leg of the Forbidden One":{"set":0.98,"n":41,"players":17},"Legendary Jujitsu Master":{"set":0.84,"n":70,"players":23},"Light and Darkness Dragon":{"set":0,"n":117,"players":21},"Lonefire Blossom":{"set":0.02,"n":935,"players":117},"Lumina, Lightsworn Summoner":{"set":0.01,"n":1163,"players":169},"Luster Dragon":{"set":0.04,"n":69,"players":24},"Lyla, Lightsworn Sorceress":{"set":0.01,"n":2544,"players":237},"Machina Fortress":{"set":0.01,"n":76,"players":37},"Machina Gearframe":{"set":0,"n":2517,"players":173},"Magical Merchant":{"set":1,"n":246,"players":23},"Magician of Faith":{"set":1,"n":56,"players":8},"Manju of the Ten Thousand Hands":{"set":0.01,"n":188,"players":22},"Marauding Captain":{"set":0,"n":32,"players":10},"Marshmallon":{"set":1,"n":217,"players":51},"Mezuki":{"set":0.15,"n":330,"players":76},"Mirage Dragon":{"set":0.07,"n":73,"players":18},"Mobius the Frost Monarch":{"set":0,"n":183,"players":24},"Morphing Jar":{"set":0.99,"n":634,"players":95},"Necro Gardna":{"set":0.77,"n":1102,"players":243},"Needle Worm":{"set":1,"n":229,"players":12},"Neo-Spacian Grand Mole":{"set":0.03,"n":621,"players":90},"Nettles":{"set":0.21,"n":99,"players":27},"Night Assailant":{"set":0.98,"n":41,"players":11},"Old Vindictive Magician":{"set":0.98,"n":43,"players":9},"Phantom of Chaos":{"set":0.04,"n":95,"players":14},"Prime Material Dragon":{"set":0,"n":115,"players":26},"Psychic Commander":{"set":0.04,"n":135,"players":45},"Quickdraw Synchron":{"set":0.11,"n":110,"players":40},"Raiza the Storm Monarch":{"set":0,"n":1319,"players":138},"Red Gadget":{"set":0.02,"n":594,"players":58},"Red-Eyes Darkness Metal Dragon":{"set":0.02,"n":85,"players":38},"Red-Eyes Wyvern":{"set":0.08,"n":412,"players":54},"Rescue Cat":{"set":0.01,"n":636,"players":113},"Right Arm of the Forbidden One":{"set":0.9,"n":42,"players":15},"Right Leg of the Forbidden One":{"set":0.85,"n":34,"players":13},"Ryko, Lightsworn Hunter":{"set":0.99,"n":4656,"players":320},"Scrap Recycler":{"set":0.06,"n":31,"players":8},"Shire, Lightsworn Spirit":{"set":0.13,"n":45,"players":16},"Snipe Hunter":{"set":0.01,"n":106,"players":28},"Snowman Eater":{"set":0.99,"n":101,"players":28},"Spear Dragon":{"set":0,"n":81,"players":26},"Spined Gillman":{"set":0.08,"n":286,"players":61},"Spirit of the Six Samurai":{"set":0.05,"n":201,"players":33},"Substitoad":{"set":0.14,"n":1420,"players":141},"Summoner Monk":{"set":0.12,"n":386,"players":66},"Super-Nimble Mega Hamster":{"set":0.96,"n":1274,"players":214},"Swap Frog":{"set":0.05,"n":1274,"players":135},"Tethys, Goddess of Light":{"set":0,"n":70,"players":18},"The Six Samurai - Irou":{"set":0.02,"n":301,"players":42},"The Six Samurai - Kamon":{"set":0.05,"n":117,"players":34},"The Six Samurai - Yaichi":{"set":0.04,"n":314,"players":40},"The Six Samurai - Zanji":{"set":0.01,"n":356,"players":45},"Thestalos the Firestorm Monarch":{"set":0,"n":548,"players":42},"Thunder King Rai-Oh":{"set":0.01,"n":577,"players":90},"Treeborn Frog":{"set":0.9,"n":534,"players":126},"Tuned Magician":{"set":0.05,"n":41,"players":12},"Tytannial, Princess of Camellias":{"set":0.01,"n":117,"players":55},"Unifrog":{"set":0.12,"n":185,"players":75},"Vanity's Fiend":{"set":0,"n":194,"players":46},"Volcanic Rocket":{"set":0.04,"n":114,"players":10},"Vortex Trooper":{"set":0.14,"n":256,"players":21},"Witch of the Black Rose":{"set":0.03,"n":74,"players":17},"X-Saber Airbellum":{"set":0.03,"n":950,"players":81},"X-Saber Galahad":{"set":0.02,"n":168,"players":21},"XX-Saber Fulhelmknight":{"set":0.01,"n":626,"players":38},"XX-Saber Ragigura":{"set":0.2,"n":102,"players":19},"Yellow Gadget":{"set":0.01,"n":479,"players":52},"Zombie Master":{"set":0.01,"n":647,"players":86}},"respond":{"Accumulated Fortune@activation":{"use":0.88,"n":59,"players":12},"Allure of Darkness@after-summon":{"use":0.07,"n":56,"players":9},"Arcanite Magician@after-summon":{"use":0.2,"n":40,"players":16},"Assault Mode Activate@phase":{"use":0.07,"n":244,"players":11},"Bad Reaction to Simochi@phase":{"use":0.04,"n":574,"players":8},"Battle Fader@activation":{"use":0.02,"n":45,"players":16},"Beckoning Light@activation":{"use":0.09,"n":707,"players":55},"Beckoning Light@after-summon":{"use":0.03,"n":435,"players":52},"Beckoning Light@attack":{"use":0.04,"n":533,"players":50},"Beckoning Light@phase":{"use":0.01,"n":4667,"players":60},"Black Whirlwind@activation":{"use":0.93,"n":234,"players":74},"Blackwing - Blizzard the Far North@activation":{"use":0.82,"n":114,"players":45},"Blackwing - Gale the Whirlwind@after-summon":{"use":0.78,"n":1151,"players":241},"Blackwing - Kalut the Moon Shadow@phase":{"use":0.14,"n":5412,"players":145},"Blackwing - Shura the Blue Flame@activation":{"use":0.84,"n":45,"players":30},"Blackwing - Sirocco the Dawn@after-summon":{"use":0.17,"n":3112,"players":234},"Blackwing - Sirocco the Dawn@phase":{"use":0.21,"n":34,"players":22},"Book of Eclipse@activation":{"use":0.07,"n":164,"players":8},"Book of Eclipse@after-summon":{"use":0.05,"n":73,"players":8},"Book of Eclipse@phase":{"use":0.01,"n":1365,"players":8},"Book of Moon@activation":{"use":0.09,"n":9327,"players":286},"Book of Moon@after-summon":{"use":0.03,"n":7602,"players":284},"Book of Moon@attack":{"use":0.05,"n":9835,"players":281},"Book of Moon@phase":{"use":0.01,"n":58949,"players":298},"Bottomless Trap Hole@after-summon":{"use":0.84,"n":3314,"players":398},"Brain Control@after-summon":{"use":0.18,"n":91,"players":24},"Breaker the Magical Warrior@after-summon":{"use":0.14,"n":106,"players":47},"Burial from a Different Dimension@activation":{"use":0.02,"n":2582,"players":138},"Burial from a Different Dimension@after-summon":{"use":0.03,"n":1990,"players":141},"Burial from a Different Dimension@attack":{"use":0,"n":3152,"players":129},"Burial from a Different Dimension@phase":{"use":0.01,"n":17065,"players":154},"Call of the Haunted@activation":{"use":0.07,"n":2810,"players":231},"Call of the Haunted@after-summon":{"use":0.05,"n":1728,"players":210},"Call of the Haunted@attack":{"use":0.06,"n":1899,"players":209},"Call of the Haunted@phase":{"use":0.02,"n":20042,"players":250},"Card Trooper@after-summon":{"use":0.87,"n":2584,"players":298},"Card Trooper@phase":{"use":0.88,"n":32,"players":20},"Ceasefire@activation":{"use":0.21,"n":286,"players":24},"Ceasefire@after-summon":{"use":0.09,"n":148,"players":25},"Ceasefire@attack":{"use":0.13,"n":92,"players":16},"Ceasefire@phase":{"use":0.02,"n":2040,"players":31},"Chain Strike@activation":{"use":0.23,"n":355,"players":20},"Colossal Fighter@activation":{"use":0.89,"n":101,"players":12},"Compulsory Evacuation Device@activation":{"use":0.13,"n":5577,"players":261},"Compulsory Evacuation Device@after-summon":{"use":0.1,"n":3459,"players":254},"Compulsory Evacuation Device@attack":{"use":0.07,"n":4320,"players":240},"Compulsory Evacuation Device@phase":{"use":0.01,"n":37095,"players":275},"Copy Plant@after-summon":{"use":0.21,"n":221,"players":35},"Crystal Raigeki@phase":{"use":0.02,"n":1038,"players":8},"D.D. Crow@activation":{"use":0.07,"n":6170,"players":228},"D.D. Crow@after-summon":{"use":0.02,"n":3922,"players":222},"D.D. Crow@attack":{"use":0,"n":5768,"players":228},"D.D. Crow@phase":{"use":0.01,"n":43597,"players":238},"Dark End Dragon@after-summon":{"use":0.75,"n":260,"players":93},"Dark Grepher@phase":{"use":0.85,"n":33,"players":13},"Dark Simorgh@after-summon":{"use":0.23,"n":73,"players":15},"Dark Simorgh@phase":{"use":0.11,"n":96,"players":18},"Dark Valkyria@after-summon":{"use":0.83,"n":94,"players":17},"Deck Devastation Virus@activation":{"use":0.24,"n":1301,"players":105},"Deck Devastation Virus@after-summon":{"use":0.06,"n":946,"players":103},"Deck Devastation Virus@attack":{"use":0.02,"n":1610,"players":97},"Deck Devastation Virus@phase":{"use":0.03,"n":8380,"players":127},"Destiny HERO - Diamond Dude@after-summon":{"use":0.83,"n":151,"players":13},"Destiny HERO - Plasma@after-summon":{"use":0.91,"n":287,"players":38},"Dimension Wall@activation":{"use":0.13,"n":31,"players":13},"Dimensional Alchemist@after-summon":{"use":0.84,"n":256,"players":41},"Dimensional Prison@activation":{"use":0.06,"n":416,"players":170},"Divine Wrath@phase":{"use":0.06,"n":31,"players":9},"Drastic Drop Off@activation":{"use":0.24,"n":33,"players":11},"Drill Warrior@after-summon":{"use":0.2,"n":814,"players":58},"Drop Off@phase":{"use":0.98,"n":373,"players":17},"Dupe Frog@activation":{"use":0.96,"n":151,"players":54},"Dupe Frog@phase":{"use":0.96,"n":91,"players":40},"Dust Tornado@activation":{"use":0.18,"n":826,"players":128},"Dust Tornado@after-summon":{"use":0.15,"n":255,"players":80},"Dust Tornado@attack":{"use":0.06,"n":255,"players":65},"Dust Tornado@phase":{"use":0.08,"n":4429,"players":146},"Elemental HERO Captain Gold@after-summon":{"use":0.08,"n":38,"players":8},"Elemental HERO Captain Gold@phase":{"use":0.1,"n":126,"players":21},"Emergency Teleport@activation":{"use":0.06,"n":870,"players":87},"Emergency Teleport@after-summon":{"use":0.1,"n":570,"players":85},"Emergency Teleport@attack":{"use":0.02,"n":634,"players":67},"Emergency Teleport@phase":{"use":0.01,"n":6121,"players":104},"Enemy Controller@activation":{"use":0.07,"n":1320,"players":91},"Enemy Controller@after-summon":{"use":0.16,"n":1029,"players":92},"Enemy Controller@attack":{"use":0.11,"n":635,"players":68},"Enemy Controller@phase":{"use":0.02,"n":7268,"players":103},"Escape from the Dark Dimension@activation":{"use":0.04,"n":536,"players":15},"Escape from the Dark Dimension@after-summon":{"use":0.01,"n":248,"players":12},"Escape from the Dark Dimension@attack":{"use":0.07,"n":369,"players":13},"Escape from the Dark Dimension@phase":{"use":0.01,"n":3428,"players":17},"Fiend Comedian@activation":{"use":0.2,"n":235,"players":47},"Fiend Comedian@after-summon":{"use":0.07,"n":160,"players":37},"Fiend Comedian@attack":{"use":0.04,"n":145,"players":29},"Fiend Comedian@phase":{"use":0.03,"n":1693,"players":57},"Fiendish Chain@activation":{"use":0.09,"n":2362,"players":64},"Fiendish Chain@after-summon":{"use":0.04,"n":1428,"players":57},"Fiendish Chain@attack":{"use":0.05,"n":1719,"players":56},"Fiendish Chain@phase":{"use":0.01,"n":14730,"players":64},"Fishborg Blaster@after-summon":{"use":0.24,"n":702,"players":45},"Foolish Burial@after-summon":{"use":0.18,"n":45,"players":9},"Forbidden Chalice@activation":{"use":0.04,"n":584,"players":32},"Forbidden Chalice@after-summon":{"use":0.02,"n":428,"players":33},"Forbidden Chalice@attack":{"use":0.04,"n":696,"players":30},"Forbidden Chalice@phase":{"use":0.01,"n":5501,"players":37},"Gallis the Star Beast@phase":{"use":0.01,"n":79,"players":17},"Gateway of the Six@after-summon":{"use":0.21,"n":1135,"players":42},"Gemini Spark@after-summon":{"use":0.11,"n":645,"players":47},"Gemini Spark@attack":{"use":0.03,"n":862,"players":45},"Gemini Spark@phase":{"use":0.02,"n":3448,"players":48},"Giant Rat@activation":{"use":0.95,"n":37,"players":13},"Gigaplant@after-summon":{"use":0.88,"n":230,"players":33},"Gladiator Beast Darius@activation":{"use":0.9,"n":61,"players":28},"Gladiator Beast Equeste@after-summon":{"use":0.77,"n":30,"players":21},"Gladiator Beast Murmillo@phase":{"use":0.76,"n":180,"players":54},"Gladiator Beast Retiari@activation":{"use":0.86,"n":77,"players":36},"Gladiator Beast War Chariot@activation":{"use":0.24,"n":1206,"players":75},"Gladiator Beast War Chariot@phase":{"use":0.06,"n":107,"players":32},"Gorz the Emissary of Darkness@activation":{"use":0.81,"n":42,"players":36},"Gorz the Emissary of Darkness@phase":{"use":0.78,"n":2441,"players":361},"Gottoms' Emergency Call@activation":{"use":0.22,"n":388,"players":27},"Gottoms' Emergency Call@attack":{"use":0.08,"n":199,"players":20},"Gottoms' Emergency Call@phase":{"use":0.05,"n":2155,"players":26},"Goyo Guardian@activation":{"use":0.83,"n":183,"players":106},"Gravekeeper's Commandant@after-summon":{"use":0.04,"n":169,"players":29},"Gravekeeper's Commandant@phase":{"use":0.03,"n":449,"players":35},"Gravity Bind@activation":{"use":0.05,"n":479,"players":30},"Gravity Bind@after-summon":{"use":0.03,"n":287,"players":30},"Gravity Bind@attack":{"use":0.06,"n":310,"players":22},"Gravity Bind@phase":{"use":0.02,"n":3369,"players":36},"Hand Destruction@activation":{"use":0.03,"n":658,"players":54},"Hand Destruction@after-summon":{"use":0.03,"n":142,"players":36},"Hand Destruction@attack":{"use":0.03,"n":70,"players":17},"Hand Destruction@phase":{"use":0.03,"n":2357,"players":61},"Hand of the Six Samurai@after-summon":{"use":0.12,"n":500,"players":38},"Heavy Storm@after-summon":{"use":0.06,"n":136,"players":22},"Hecatrice@after-summon":{"use":0.04,"n":171,"players":19},"Hecatrice@phase":{"use":0.02,"n":238,"players":21},"Hero Blast@activation":{"use":0.16,"n":257,"players":27},"Hero Blast@after-summon":{"use":0.19,"n":133,"players":22},"Hero Blast@attack":{"use":0.05,"n":187,"players":21},"Hero Blast@phase":{"use":0.03,"n":1742,"players":28},"Honest@activation":{"use":0.19,"n":257,"players":113},"Honest@after-summon":{"use":0.04,"n":736,"players":152},"Honest@phase":{"use":0.2,"n":6341,"players":233},"Icarus Attack@activation":{"use":0.18,"n":2637,"players":153},"Icarus Attack@after-summon":{"use":0.11,"n":1756,"players":149},"Icarus Attack@attack":{"use":0.07,"n":2436,"players":134},"Icarus Attack@phase":{"use":0.03,"n":15603,"players":170},"Imperial Custom@activation":{"use":0.1,"n":304,"players":10},"Imperial Custom@phase":{"use":0.02,"n":1722,"players":10},"Imperial Iron Wall@activation":{"use":0.07,"n":177,"players":17},"Imperial Iron Wall@after-summon":{"use":0.05,"n":117,"players":13},"Imperial Iron Wall@attack":{"use":0.01,"n":175,"players":12},"Imperial Iron Wall@phase":{"use":0.02,"n":1286,"players":21},"Injection Fairy Lily@phase":{"use":0.91,"n":137,"players":9},"Interdimensional Matter Transporter@activation":{"use":0.11,"n":129,"players":13},"Interdimensional Matter Transporter@after-summon":{"use":0.04,"n":78,"players":11},"Interdimensional Matter Transporter@attack":{"use":0.03,"n":150,"players":9},"Interdimensional Matter Transporter@phase":{"use":0.01,"n":954,"players":13},"Jar of Greed@after-summon":{"use":0.12,"n":274,"players":54},"Jar of Greed@attack":{"use":0.06,"n":224,"players":42},"Jar of Greed@phase":{"use":0.05,"n":4659,"players":80},"Jinzo - Returner@activation":{"use":0.95,"n":654,"players":75},"Jinzo - Returner@phase":{"use":0.98,"n":449,"players":77},"Just Desserts@activation":{"use":0.2,"n":511,"players":29},"Just Desserts@after-summon":{"use":0.12,"n":232,"players":26},"Just Desserts@attack":{"use":0.03,"n":147,"players":19},"Just Desserts@phase":{"use":0.02,"n":3800,"players":29},"Karma Cut@activation":{"use":0.16,"n":281,"players":30},"Karma Cut@after-summon":{"use":0.21,"n":232,"players":30},"Karma Cut@attack":{"use":0.13,"n":162,"players":24},"Karma Cut@phase":{"use":0.02,"n":1492,"players":31},"King of the Swamp@after-summon":{"use":0.01,"n":77,"players":12},"King of the Swamp@phase":{"use":0.05,"n":227,"players":13},"Legacy of Yata-Garasu@after-summon":{"use":0.11,"n":787,"players":134},"Legacy of Yata-Garasu@attack":{"use":0.06,"n":745,"players":112},"Legacy of Yata-Garasu@phase":{"use":0.05,"n":12821,"players":194},"Light-Imprisoning Mirror@activation":{"use":0.16,"n":62,"players":17},"Light-Imprisoning Mirror@after-summon":{"use":0.04,"n":53,"players":12},"Light-Imprisoning Mirror@attack":{"use":0.04,"n":80,"players":12},"Light-Imprisoning Mirror@phase":{"use":0.01,"n":772,"players":20},"Limit Reverse@activation":{"use":0.05,"n":208,"players":20},"Limit Reverse@after-summon":{"use":0.06,"n":110,"players":19},"Limit Reverse@attack":{"use":0.04,"n":127,"players":19},"Limit Reverse@phase":{"use":0.02,"n":1521,"players":22},"Limiter Removal@activation":{"use":0.01,"n":1296,"players":113},"Limiter Removal@after-summon":{"use":0.05,"n":1020,"players":115},"Limiter Removal@attack":{"use":0.1,"n":1903,"players":111},"Limiter Removal@phase":{"use":0.01,"n":8298,"players":123},"Lonefire Blossom@after-summon":{"use":0.9,"n":1521,"players":115},"Lumina, Lightsworn Summoner@after-summon":{"use":0.78,"n":1139,"players":163},"Machina Gearframe@after-summon":{"use":0.14,"n":1395,"players":154},"Macro Cosmos@activation":{"use":0.22,"n":599,"players":32},"Macro Cosmos@after-summon":{"use":0.16,"n":322,"players":28},"Macro Cosmos@attack":{"use":0.04,"n":379,"players":26},"Macro Cosmos@phase":{"use":0.04,"n":5246,"players":33},"Magic Cylinder@activation":{"use":0.04,"n":50,"players":25},"Magic Cylinder@phase":{"use":0.19,"n":52,"players":23},"Magical Dimension@activation":{"use":0.15,"n":131,"players":8},"Magical Dimension@after-summon":{"use":0.11,"n":102,"players":8},"Magical Dimension@attack":{"use":0.05,"n":133,"players":8},"Magical Dimension@phase":{"use":0.01,"n":858,"players":9},"Mask of Restrict@activation":{"use":0.23,"n":86,"players":25},"Mask of Restrict@after-summon":{"use":0.14,"n":50,"players":15},"Mask of Restrict@attack":{"use":0,"n":49,"players":10},"Mask of Restrict@phase":{"use":0.08,"n":562,"players":36},"Metal Reflect Slime@activation":{"use":0.06,"n":338,"players":14},"Metal Reflect Slime@after-summon":{"use":0.02,"n":172,"players":14},"Metal Reflect Slime@attack":{"use":0.17,"n":167,"players":12},"Metal Reflect Slime@phase":{"use":0.02,"n":2128,"players":18},"Mezuki@after-summon":{"use":0.23,"n":386,"players":56},"Mind Control@after-summon":{"use":0.21,"n":33,"players":9},"Mind Crush@activation":{"use":0.1,"n":121,"players":24},"Mind Crush@after-summon":{"use":0.04,"n":51,"players":16},"Mind Crush@attack":{"use":0,"n":96,"players":17},"Mind Crush@phase":{"use":0.08,"n":1009,"players":30},"Miracle Fertilizer@after-summon":{"use":0.17,"n":47,"players":9},"Mirror Force@activation":{"use":0.08,"n":285,"players":159},"Mirror Wall@activation":{"use":0,"n":84,"players":8},"Mirror Wall@after-summon":{"use":0,"n":72,"players":8},"Mirror Wall@attack":{"use":0.16,"n":128,"players":8},"Mirror Wall@phase":{"use":0.01,"n":1224,"players":8},"Monster Reincarnation@after-summon":{"use":0.04,"n":67,"players":8},"My Body as a Shield@activation":{"use":0.83,"n":164,"players":67},"Mystical Space Typhoon@activation":{"use":0.06,"n":7597,"players":448},"Mystical Space Typhoon@after-summon":{"use":0.03,"n":3859,"players":398},"Mystical Space Typhoon@attack":{"use":0.01,"n":5646,"players":375},"Mystical Space Typhoon@phase":{"use":0.04,"n":47317,"players":474},"Necro Gardna@activation":{"use":0.02,"n":5596,"players":290},"Necro Gardna@after-summon":{"use":0.04,"n":3275,"players":279},"Necro Gardna@phase":{"use":0.01,"n":42933,"players":314},"Nightmare Wheel@activation":{"use":0.1,"n":297,"players":17},"Nightmare Wheel@after-summon":{"use":0.08,"n":164,"players":15},"Nightmare Wheel@attack":{"use":0.22,"n":123,"players":14},"Nightmare Wheel@phase":{"use":0.03,"n":1796,"players":17},"Offerings to the Doomed@activation":{"use":0.04,"n":142,"players":8},"Offerings to the Doomed@phase":{"use":0.01,"n":1340,"players":8},"Ojama Trio@after-summon":{"use":0.17,"n":30,"players":11},"Ojama Trio@phase":{"use":0.05,"n":441,"players":22},"Phantom of Chaos@after-summon":{"use":0.78,"n":90,"players":12},"Phoenix Wing Wind Blast@activation":{"use":0.12,"n":874,"players":75},"Phoenix Wing Wind Blast@after-summon":{"use":0.08,"n":523,"players":73},"Phoenix Wing Wind Blast@attack":{"use":0.1,"n":456,"players":60},"Phoenix Wing Wind Blast@phase":{"use":0.03,"n":6178,"players":85},"Plaguespreader Zombie@after-summon":{"use":0.15,"n":5800,"players":351},"Plaguespreader Zombie@phase":{"use":0.12,"n":42,"players":23},"Pot of Avarice@after-summon":{"use":0.11,"n":93,"players":9},"Power Tool Dragon@after-summon":{"use":0.84,"n":232,"players":29},"Prime Material Dragon@activation":{"use":0.84,"n":185,"players":28},"Pyramid Turtle@activation":{"use":1,"n":41,"players":19},"Quickdraw Synchron@after-summon":{"use":0.13,"n":708,"players":68},"Quickdraw Synchron@phase":{"use":0.05,"n":1210,"players":76},"Quillbolt Hedgehog@after-summon":{"use":0.76,"n":34,"players":10},"Raigeki Break@activation":{"use":0.16,"n":1533,"players":107},"Raigeki Break@after-summon":{"use":0.12,"n":761,"players":92},"Raigeki Break@attack":{"use":0.13,"n":859,"players":88},"Raigeki Break@phase":{"use":0.03,"n":10803,"players":122},"Reckless Greed@activation":{"use":0.19,"n":4071,"players":136},"Reckless Greed@after-summon":{"use":0.02,"n":1810,"players":123},"Reckless Greed@attack":{"use":0.06,"n":1797,"players":119},"Reckless Greed@phase":{"use":0.04,"n":26485,"players":154},"Red-Eyes Darkness Metal Dragon@after-summon":{"use":0.79,"n":2211,"players":102},"Red-Eyes Wyvern@phase":{"use":0.8,"n":282,"players":33},"Reinforce Truth@phase":{"use":0.07,"n":250,"players":8},"Reload@phase":{"use":0.02,"n":272,"players":13},"Rescue Cat@after-summon":{"use":0.94,"n":621,"players":113},"Return from the Different Dimension@activation":{"use":0.02,"n":2341,"players":151},"Return from the Different Dimension@after-summon":{"use":0.02,"n":1309,"players":138},"Return from the Different Dimension@attack":{"use":0.03,"n":1907,"players":148},"Return from the Different Dimension@phase":{"use":0.01,"n":17287,"players":168},"Rite of Spirit@activation":{"use":0.16,"n":193,"players":11},"Rite of Spirit@after-summon":{"use":0.11,"n":82,"players":12},"Rite of Spirit@phase":{"use":0.04,"n":1097,"players":13},"Royal Decree@activation":{"use":0.11,"n":971,"players":82},"Royal Decree@after-summon":{"use":0.04,"n":595,"players":81},"Royal Decree@attack":{"use":0.01,"n":829,"players":72},"Royal Decree@phase":{"use":0.02,"n":7704,"players":98},"Royal Oppression@activation":{"use":0.24,"n":2511,"players":239},"Royal Oppression@after-summon":{"use":0.2,"n":1646,"players":221},"Royal Oppression@attack":{"use":0.01,"n":1809,"players":118},"Royal Oppression@phase":{"use":0.01,"n":15473,"players":224},"Scapegoat@activation":{"use":0.15,"n":621,"players":58},"Scapegoat@after-summon":{"use":0.05,"n":224,"players":44},"Scapegoat@attack":{"use":0.17,"n":300,"players":46},"Scapegoat@phase":{"use":0.02,"n":5995,"players":72},"Scrap-Iron Scarecrow@activation":{"use":0.04,"n":75,"players":21},"Secret Barrel@after-summon":{"use":0.06,"n":158,"players":16},"Secret Barrel@attack":{"use":0.03,"n":117,"players":13},"Secret Barrel@phase":{"use":0.05,"n":2813,"players":23},"Seven Tools of the Bandit@phase":{"use":0.14,"n":56,"players":28},"Shadow-Imprisoning Mirror@after-summon":{"use":0.16,"n":38,"players":12},"Shadow-Imprisoning Mirror@attack":{"use":0.03,"n":40,"players":10},"Shadow-Imprisoning Mirror@phase":{"use":0.02,"n":582,"players":17},"Shrink@activation":{"use":0.03,"n":586,"players":29},"Shrink@after-summon":{"use":0.02,"n":458,"players":30},"Shrink@attack":{"use":0.05,"n":713,"players":29},"Shrink@phase":{"use":0.01,"n":5222,"players":31},"Six Samurai United@after-summon":{"use":0.17,"n":523,"players":41},"Skill Drain@activation":{"use":0.15,"n":994,"players":50},"Skill Drain@after-summon":{"use":0.07,"n":581,"players":40},"Skill Drain@attack":{"use":0.03,"n":649,"players":41},"Skill Drain@phase":{"use":0.01,"n":7386,"players":57},"Solemn Judgment@activation":{"use":0.19,"n":7840,"players":404},"Solemn Judgment@after-summon":{"use":0.15,"n":8764,"players":400},"Solemn Judgment@negate-summon":{"use":0.12,"n":229,"players":25},"Solemn Judgment@phase":{"use":0.05,"n":1066,"players":258},"Spiritual Water Art - Aoi@activation":{"use":0.23,"n":260,"players":56},"Spiritual Water Art - Aoi@after-summon":{"use":0.12,"n":115,"players":49},"Spiritual Water Art - Aoi@attack":{"use":0.08,"n":119,"players":37},"Spiritual Water Art - Aoi@phase":{"use":0.24,"n":2274,"players":94},"Starlight Road@activation":{"use":0.95,"n":625,"players":196},"Summoner Monk@after-summon":{"use":0.09,"n":34,"players":18},"Super Rejuvenation@activation":{"use":0.1,"n":4662,"players":94},"Super Rejuvenation@after-summon":{"use":0.06,"n":1375,"players":84},"Super Rejuvenation@attack":{"use":0.02,"n":1274,"players":52},"Super Rejuvenation@phase":{"use":0.04,"n":15955,"players":105},"Swap Frog@after-summon":{"use":0.11,"n":867,"players":129},"Telekinetic Power Well@activation":{"use":0.05,"n":194,"players":24},"Telekinetic Power Well@after-summon":{"use":0.11,"n":197,"players":26},"Telekinetic Power Well@attack":{"use":0.02,"n":147,"players":17},"Telekinetic Power Well@phase":{"use":0.03,"n":1074,"players":25},"Test Tiger@after-summon":{"use":0.87,"n":620,"players":82},"The Dark Creator@after-summon":{"use":0.75,"n":69,"players":14},"The Six Samurai - Kamon@after-summon":{"use":0.13,"n":145,"players":28},"The Transmigration Prophecy@activation":{"use":0.16,"n":296,"players":48},"The Transmigration Prophecy@after-summon":{"use":0.03,"n":183,"players":40},"The Transmigration Prophecy@attack":{"use":0.02,"n":268,"players":46},"The Transmigration Prophecy@phase":{"use":0.02,"n":2130,"players":61},"Thought Ruler Archfiend@activation":{"use":0.87,"n":131,"players":64},"Threatening Roar@activation":{"use":0.19,"n":2309,"players":169},"Threatening Roar@after-summon":{"use":0.14,"n":1109,"players":162},"Threatening Roar@attack":{"use":0.17,"n":532,"players":121},"Threatening Roar@phase":{"use":0.04,"n":14777,"players":182},"Thunder Dragon@phase":{"use":0.05,"n":42,"players":8},"Torrential Tribute@activation":{"use":0.2,"n":4286,"players":397},"Torrential Tribute@after-summon":{"use":0.21,"n":6473,"players":412},"Torrential Tribute@phase":{"use":0.22,"n":1063,"players":262},"Tragoedia@after-summon":{"use":0.1,"n":606,"players":125},"Trap Dustshoot@attack":{"use":0.11,"n":61,"players":27},"Trap Hole@after-summon":{"use":0.84,"n":69,"players":18},"Trap Stun@activation":{"use":0.11,"n":6053,"players":225},"Trap Stun@after-summon":{"use":0.01,"n":3522,"players":210},"Trap Stun@attack":{"use":0,"n":5173,"players":213},"Trap Stun@phase":{"use":0,"n":41870,"players":235},"Treacherous Trap Hole@activation":{"use":0.15,"n":79,"players":19},"Treacherous Trap Hole@after-summon":{"use":0.14,"n":78,"players":25},"Treacherous Trap Hole@attack":{"use":0.09,"n":65,"players":16},"Treacherous Trap Hole@phase":{"use":0.04,"n":644,"players":28},"Treeborn Frog@phase":{"use":0.85,"n":3035,"players":143},"Tytannial, Princess of Camellias@phase":{"use":0.02,"n":91,"players":39},"Ultimate Offering@activation":{"use":0.04,"n":537,"players":23},"Ultimate Offering@after-summon":{"use":0.05,"n":253,"players":22},"Ultimate Offering@attack":{"use":0.05,"n":259,"players":20},"Ultimate Offering@phase":{"use":0.01,"n":2488,"players":26},"Uria, Lord of Searing Flames@after-summon":{"use":0.95,"n":41,"players":8},"Waboku@activation":{"use":0.08,"n":1191,"players":85},"Waboku@after-summon":{"use":0.03,"n":708,"players":81},"Waboku@attack":{"use":0.13,"n":848,"players":77},"Waboku@phase":{"use":0.01,"n":8208,"players":90},"Wall of Revealing Light@activation":{"use":0.03,"n":153,"players":13},"Wall of Revealing Light@after-summon":{"use":0.08,"n":87,"players":10},"Wall of Revealing Light@phase":{"use":0.02,"n":936,"players":13},"XX-Saber Emmersblade@activation":{"use":0.9,"n":39,"players":11},"Zoma the Spirit@activation":{"use":0.09,"n":412,"players":20},"Zoma the Spirit@after-summon":{"use":0.09,"n":203,"players":18},"Zoma the Spirit@attack":{"use":0.15,"n":170,"players":14},"Zoma the Spirit@phase":{"use":0.03,"n":2476,"players":21}}}},"goat":{"duels":86618,"players":10205,"summon":{"4-Starred Ladybug of Doom":{"set":0.97,"n":639,"players":133},"7 Colored Fish":{"set":0.08,"n":355,"players":75},"A Cat of Ill Omen":{"set":0.99,"n":177,"players":48},"Absorbing Kid from the Sky":{"set":0.19,"n":101,"players":28},"Abyss Soldier":{"set":0.02,"n":1760,"players":529},"Air Eater":{"set":0.03,"n":73,"players":48},"Airknight Parshath":{"set":0.01,"n":2201,"players":979},"Alligator's Sword":{"set":0.16,"n":184,"players":126},"Amazoness Archer":{"set":0.16,"n":363,"players":191},"Amazoness Chain Master":{"set":0.15,"n":201,"players":57},"Amazoness Fighter":{"set":0.1,"n":220,"players":69},"Amazoness Paladin":{"set":0.06,"n":202,"players":56},"Amazoness Swords Woman":{"set":0.08,"n":627,"players":147},"Amphibian Beast":{"set":0,"n":144,"players":77},"Amphibious Bugroth MK-3":{"set":0.08,"n":260,"players":61},"An Owl of Luck":{"set":0.89,"n":38,"players":20},"Ancient Elf":{"set":0.13,"n":38,"players":26},"Ancient Gear Beast":{"set":0.01,"n":78,"players":24},"Ancient Gear Golem":{"set":0.01,"n":138,"players":34},"Ancient Gear Soldier":{"set":0.15,"n":89,"players":33},"Apprentice Magician":{"set":0.8,"n":1107,"players":195},"Aqua Madoor":{"set":0.89,"n":683,"players":266},"Archfiend Soldier":{"set":0.05,"n":1061,"players":180},"Archfiend of Gilfer":{"set":0.1,"n":101,"players":49},"Armed Dragon LV3":{"set":0.12,"n":849,"players":198},"Armed Dragon LV5":{"set":0.01,"n":342,"players":120},"Armed Ninja":{"set":0.95,"n":119,"players":29},"Armed Samurai - Ben Kei":{"set":0.11,"n":979,"players":230},"Armor Exe":{"set":0.1,"n":51,"players":22},"Armored Lizard":{"set":0.13,"n":233,"players":128},"Armored Zombie":{"set":0.13,"n":337,"players":193},"Arsenal Bug":{"set":0.16,"n":73,"players":18},"Asura Priest":{"set":0.08,"n":10341,"players":2368},"Axe Raider":{"set":0.06,"n":582,"players":246},"B. Dragon Jungle King":{"set":0.02,"n":111,"players":76},"Balloon Lizard":{"set":0.86,"n":76,"players":29},"Banisher of the Light":{"set":0.9,"n":275,"players":60},"Barrel Dragon":{"set":0,"n":212,"players":113},"Battle Footballer":{"set":0.93,"n":216,"players":54},"Battle Ox":{"set":0.05,"n":742,"players":349},"Battle Steer":{"set":0.02,"n":41,"players":36},"Bazoo the Soul-Eater":{"set":0.03,"n":1041,"players":360},"Berserk Gorilla":{"set":0.02,"n":2880,"players":801},"Beta The Magnet Warrior":{"set":0.12,"n":475,"players":187},"Big Eye":{"set":0.95,"n":275,"players":47},"Big Shield Gardna":{"set":0.99,"n":3706,"players":1094},"Birdface":{"set":0.22,"n":158,"players":46},"Blackland Fire Dragon":{"set":0.1,"n":493,"players":255},"Blade Knight":{"set":0.03,"n":7741,"players":1882},"Bladefly":{"set":0.22,"n":60,"players":20},"Blast Sphere":{"set":0.88,"n":222,"players":158},"Blazing Inpachi":{"set":0.1,"n":149,"players":42},"Blindly Loyal Goblin":{"set":0.07,"n":165,"players":29},"Blowback Dragon":{"set":0.01,"n":1182,"players":473},"Blue-Eyes White Dragon":{"set":0.01,"n":1062,"players":428},"Blue-Winged Crown":{"set":0.09,"n":278,"players":169},"Bokoichi the Freightening Car":{"set":0.8,"n":30,"players":11},"Bowganian":{"set":0.16,"n":192,"players":56},"Brain Jacker":{"set":0.97,"n":115,"players":27},"Breaker the Magical Warrior":{"set":0.01,"n":16145,"players":4608},"Bubonic Vermin":{"set":0.92,"n":146,"players":31},"Buster Blader":{"set":0,"n":318,"players":179},"Byser Shock":{"set":0.13,"n":32,"players":26},"Cannon Soldier":{"set":0.13,"n":595,"players":266},"Castle of Dark Illusions":{"set":0.93,"n":499,"players":166},"Cave Dragon":{"set":0.05,"n":74,"players":37},"Celtic Guardian":{"set":0.16,"n":646,"players":345},"Ceremonial Bell":{"set":0.98,"n":46,"players":20},"Chaos Command Magician":{"set":0.01,"n":287,"players":74},"Chaos Necromancer":{"set":0.16,"n":134,"players":40},"Charcoal Inpachi":{"set":0.99,"n":183,"players":44},"Chiron the Mage":{"set":0.05,"n":220,"players":68},"Clown Zombie":{"set":0.13,"n":120,"players":86},"Cobra Jar":{"set":0.98,"n":55,"players":11},"Cocoon of Evolution":{"set":0.97,"n":291,"players":143},"Copycat":{"set":0.14,"n":340,"players":206},"Crawling Dragon":{"set":0.05,"n":37,"players":28},"Cure Mermaid":{"set":0.07,"n":192,"players":48},"Curse of Dragon":{"set":0.02,"n":372,"players":243},"Cyber Harpie Lady":{"set":0.06,"n":505,"players":85},"Cyber Jar":{"set":0.98,"n":6988,"players":1939},"Cyber Raider":{"set":0.18,"n":241,"players":134},"Cyber-Stein":{"set":0.15,"n":2551,"players":810},"D.D. Assailant":{"set":0.14,"n":3205,"players":765},"D.D. Survivor":{"set":0.03,"n":463,"players":196},"D.D. Trainer":{"set":0.95,"n":87,"players":18},"D.D. Warrior Lady":{"set":0.21,"n":9328,"players":3129},"Dancing Fairy":{"set":0.14,"n":100,"players":26},"Dark Blade":{"set":0.08,"n":592,"players":118},"Dark Driceratops":{"set":0,"n":48,"players":18},"Dark Dust Spirit":{"set":0,"n":82,"players":17},"Dark Elf":{"set":0.06,"n":338,"players":77},"Dark Jeroid":{"set":0.17,"n":129,"players":33},"Dark Magician Girl":{"set":0.01,"n":1042,"players":390},"Dark Magician of Chaos":{"set":0,"n":1101,"players":554},"Dark Magician":{"set":0.01,"n":1010,"players":493},"Dark Mimic LV1":{"set":0.91,"n":3503,"players":1652},"Dark Mimic LV3":{"set":0.8,"n":442,"players":96},"Dark Ruler Ha Des":{"set":0,"n":170,"players":49},"Dark Scorpion - Cliff the Trap Remover":{"set":0.14,"n":126,"players":34},"Dark Zebra":{"set":0.06,"n":104,"players":65},"Dark-Eyes Illusionist":{"set":0.91,"n":228,"players":143},"Darkfire Soldier #1":{"set":0.04,"n":73,"players":25},"Darkfire Soldier #2":{"set":0.1,"n":40,"players":16},"Darklord Marie":{"set":0.18,"n":56,"players":24},"Deepsea Warrior":{"set":0.22,"n":50,"players":16},"Dekoichi the Battlechanted Locomotive":{"set":0.83,"n":11135,"players":2929},"Des Koala":{"set":0.97,"n":7915,"players":1478},"Des Lacooda":{"set":0.89,"n":560,"players":82},"Des Volstgalph":{"set":0,"n":82,"players":41},"Des Wombat":{"set":0.08,"n":486,"players":161},"Despair from the Dark":{"set":0.03,"n":137,"players":72},"Destroyer Golem":{"set":0.15,"n":183,"players":115},"Dice Jar":{"set":0.95,"n":83,"players":28},"Don Zaloog":{"set":0.12,"n":4067,"players":1273},"Double Coston":{"set":0.16,"n":656,"players":116},"Dragon Piper":{"set":0.93,"n":243,"players":150},"Dragon Seeker":{"set":0.07,"n":59,"players":42},"Dragon Zombie":{"set":0.09,"n":551,"players":270},"Dream Clown":{"set":0.14,"n":493,"players":228},"Drillago":{"set":0.05,"n":316,"players":155},"Dunames Dark Witch":{"set":0.02,"n":209,"players":122},"Dungeon Worm":{"set":0.05,"n":41,"players":27},"Earthbound Spirit":{"set":0.94,"n":35,"players":12},"Element Dragon":{"set":0.13,"n":139,"players":55},"Elemental HERO Clayman":{"set":0.89,"n":313,"players":98},"Elemental HERO Sparkman":{"set":0.07,"n":208,"players":70},"Enraged Battle Ox":{"set":0.04,"n":391,"players":86},"Exiled Force":{"set":0.06,"n":5436,"players":1784},"Fairy's Gift":{"set":0.19,"n":245,"players":153},"Fear from the Dark":{"set":0.16,"n":140,"players":37},"Fiber Jar":{"set":0.93,"n":88,"players":26},"Firewing Pegasus":{"set":0,"n":32,"players":27},"Flame Cerebrus":{"set":0.03,"n":61,"players":46},"Flying Elephant":{"set":0.04,"n":269,"players":163},"Flying Kamakiri #2":{"set":0.1,"n":154,"players":85},"Freed the Brave Wanderer":{"set":0.05,"n":387,"players":159},"Freed the Matchless General":{"set":0,"n":75,"players":19},"Fusilier Dragon, the Dual-Mode Beast":{"set":0.16,"n":1510,"players":321},"Gagagigo":{"set":0.03,"n":308,"players":55},"Gaia Soul the Combustible Collective":{"set":0.12,"n":66,"players":17},"Gaia The Fierce Knight":{"set":0.01,"n":126,"players":99},"Gale Lizard":{"set":0.85,"n":71,"players":24},"Garoozis":{"set":0.03,"n":58,"players":41},"Gazelle the King of Mythical Beasts":{"set":0.15,"n":210,"players":132},"Gear Golem the Moving Fortress":{"set":0.93,"n":682,"players":260},"Gearfried the Iron Knight":{"set":0.04,"n":2784,"players":687},"Gemini Elf":{"set":0.03,"n":1528,"players":241},"Getsu Fuhma":{"set":0.15,"n":55,"players":19},"Giant Orc":{"set":0.02,"n":628,"players":96},"Giant Red Seasnake":{"set":0.04,"n":161,"players":33},"Giant Soldier of Stone":{"set":0.84,"n":848,"players":177},"Giga Gagagigo":{"set":0,"n":193,"players":44},"Goblin Attack Force":{"set":0.02,"n":3464,"players":935},"Golem Sentry":{"set":0.86,"n":943,"players":338},"Granadora":{"set":0.05,"n":105,"players":28},"Grand Tiki Elder":{"set":0.16,"n":216,"players":129},"Granmarg the Rock Monarch":{"set":0,"n":350,"players":183},"Gravekeeper's Assailant":{"set":0.13,"n":458,"players":184},"Gravekeeper's Chief":{"set":0,"n":133,"players":39},"Gravekeeper's Curse":{"set":0.19,"n":110,"players":27},"Gravekeeper's Guard":{"set":0.94,"n":714,"players":128},"Gravekeeper's Spear Soldier":{"set":0.08,"n":527,"players":218},"Gravekeeper's Spy":{"set":0.91,"n":9296,"players":2185},"Gray Wing":{"set":0.16,"n":37,"players":13},"Great Angus":{"set":0.14,"n":43,"players":14},"Great Maju Garzett":{"set":0,"n":174,"players":45},"Great White":{"set":0.08,"n":320,"players":143},"Greenkappa":{"set":0.97,"n":61,"players":19},"Ground Attacker Bugroth":{"set":0.15,"n":158,"players":99},"Guardian Angel Joan":{"set":0,"n":73,"players":26},"Guardian Statue":{"set":0.92,"n":48,"players":13},"Gyaku-Gire Panda":{"set":0.17,"n":1562,"players":425},"Hand of Nephthys":{"set":0.14,"n":268,"players":33},"Hane-Hane":{"set":0.97,"n":232,"players":67},"Harpie Lady 1":{"set":0.05,"n":228,"players":55},"Harpie Lady 2":{"set":0.14,"n":73,"players":33},"Harpie's Pet Dragon":{"set":0.05,"n":73,"players":49},"Helpoemer":{"set":0.1,"n":77,"players":30},"Hiro's Shadow Scout":{"set":0.98,"n":66,"players":21},"Homunculus the Alchemic Being":{"set":0.08,"n":88,"players":27},"Horus the Black Flame Dragon LV4":{"set":0.03,"n":820,"players":170},"Horus the Black Flame Dragon LV6":{"set":0.01,"n":997,"players":319},"Hoshiningen":{"set":0.18,"n":115,"players":14},"Humanoid Slime":{"set":0.95,"n":417,"players":173},"Hysteric Fairy":{"set":0.05,"n":207,"players":31},"Injection Fairy Lily":{"set":0.11,"n":2757,"players":1095},"Insect Knight":{"set":0.04,"n":446,"players":88},"Insect Queen":{"set":0.13,"n":32,"players":22},"Iron Blacksmith Kotetsu":{"set":0.94,"n":1003,"players":294},"Island Turtle":{"set":0.86,"n":97,"players":28},"Jigen Bakudan":{"set":0.92,"n":99,"players":75},"Jinzo #7":{"set":0.16,"n":165,"players":32},"Jinzo":{"set":0,"n":4637,"players":1472},"Jirai Gumo":{"set":0.03,"n":660,"players":258},"Jowls of Dark Demise":{"set":0.96,"n":52,"players":18},"Judge Man":{"set":0.01,"n":146,"players":112},"Kaiser Glider":{"set":0.01,"n":363,"players":150},"Kaiser Sea Horse":{"set":0.08,"n":960,"players":175},"Kazejin":{"set":0.03,"n":126,"players":89},"King Tiger Wanghu":{"set":0.04,"n":1102,"players":458},"King of Yamimakai":{"set":0.01,"n":85,"players":63},"Kiseitai":{"set":0.96,"n":282,"players":147},"Koumori Dragon":{"set":0.14,"n":809,"players":370},"Kycoo the Ghost Destroyer":{"set":0.03,"n":10513,"players":2812},"La Jinn the Mystical Genie of the Lamp":{"set":0.05,"n":927,"players":279},"Labyrinth Wall":{"set":0.8,"n":64,"players":24},"Lava Battleguard":{"set":0.18,"n":60,"players":44},"Left Arm of the Forbidden One":{"set":0.78,"n":234,"players":132},"Left Leg of the Forbidden One":{"set":0.83,"n":259,"players":149},"Legendary Jujitsu Master":{"set":0.85,"n":66,"players":18},"Lekunga":{"set":0.07,"n":147,"players":97},"Levia-Dragon - Daedalus":{"set":0,"n":183,"players":58},"Little Chimera":{"set":0.07,"n":127,"players":22},"Luster Dragon #2":{"set":0.03,"n":66,"players":38},"Luster Dragon":{"set":0.05,"n":2671,"players":374},"Machine King":{"set":0.02,"n":103,"players":64},"Mad Dog of Darkness":{"set":0.04,"n":421,"players":91},"Magical Marionette":{"set":0.05,"n":439,"players":247},"Magical Merchant":{"set":0.92,"n":2501,"players":1107},"Magician of Faith":{"set":0.96,"n":17378,"players":4158},"Maha Vailo":{"set":0.12,"n":991,"players":302},"Maiden of the Aqua":{"set":0.84,"n":98,"players":29},"Man-Eater Bug":{"set":0.99,"n":2430,"players":585},"Manju of the Ten Thousand Hands":{"set":0.05,"n":2036,"players":570},"Manticore of Darkness":{"set":0.03,"n":78,"players":15},"Marauding Captain":{"set":0.05,"n":1111,"players":185},"Mask of Darkness":{"set":0.96,"n":925,"players":332},"Master Kyonshee":{"set":0.08,"n":51,"players":24},"Mataza the Zapper":{"set":0.06,"n":1584,"players":470},"Mechanicalchaser":{"set":0.04,"n":491,"players":203},"Medusa Worm":{"set":0.86,"n":187,"players":29},"Mefist the Infernal General":{"set":0.04,"n":57,"players":13},"Mermaid Knight":{"set":0.1,"n":290,"players":60},"Millennium Golem":{"set":0.14,"n":86,"players":68},"Millennium Scorpion":{"set":0,"n":46,"players":15},"Millennium Shield":{"set":0.8,"n":153,"players":46},"Mine Golem":{"set":0.94,"n":101,"players":27},"Mirage Dragon":{"set":0.06,"n":1032,"players":207},"Mobius the Frost Monarch":{"set":0,"n":1616,"players":533},"Monster Tamer":{"set":0.03,"n":38,"players":27},"Monstrous Bird":{"set":0.03,"n":59,"players":37},"Morphing Jar #2":{"set":0.98,"n":433,"players":93},"Morphing Jar":{"set":0.98,"n":5206,"players":1688},"Mudora":{"set":0.17,"n":202,"players":68},"Mystic Swordsman LV2":{"set":0.12,"n":2504,"players":949},"Mystical Elf":{"set":0.94,"n":967,"players":219},"Needle Worm":{"set":1,"n":844,"players":112},"Neo Bug":{"set":0.12,"n":90,"players":23},"Neo the Magic Swordsman":{"set":0.1,"n":317,"players":78},"Night Assailant":{"set":0.97,"n":4979,"players":1587},"Nightmare Penguin":{"set":0.89,"n":396,"players":147},"Nimble Momonga":{"set":0.82,"n":1480,"players":274},"Ninja Grandmaster Sasuke":{"set":0.03,"n":2934,"players":1172},"Nobleman-Eater Bug":{"set":0.84,"n":56,"players":18},"Obnoxious Celtic Guard":{"set":0.25,"n":489,"players":138},"Old Vindictive Magician":{"set":0.98,"n":1141,"players":243},"Oppressed People":{"set":0.97,"n":66,"players":22},"Opticlops":{"set":0.17,"n":69,"players":31},"Orca Mega-Fortress of Darkness":{"set":0.06,"n":72,"players":19},"Panther Warrior":{"set":0.06,"n":86,"players":58},"Parasite Paracide":{"set":0.97,"n":36,"players":15},"Parrot Dragon":{"set":0.04,"n":102,"players":76},"Penguin Soldier":{"set":0.97,"n":1493,"players":357},"Peten the Dark Clown":{"set":0.84,"n":503,"players":141},"Petit Dragon":{"set":0.8,"n":131,"players":88},"Pitch-Black Warwolf":{"set":0.06,"n":140,"players":39},"Poison Mummy":{"set":0.97,"n":182,"players":45},"Prevent Rat":{"set":0.88,"n":90,"players":15},"Prickle Fairy":{"set":0.89,"n":44,"players":16},"Princess of Tsurugi":{"set":0.94,"n":97,"players":37},"Protector of the Throne":{"set":0.82,"n":244,"players":155},"Pumpking the King of Ghosts":{"set":0.13,"n":80,"players":49},"Raging Flame Sprite":{"set":0.07,"n":511,"players":72},"Red-Eyes Black Dragon":{"set":0.01,"n":365,"players":236},"Reflect Bounder":{"set":0.02,"n":1420,"players":499},"Regenerating Mummy":{"set":0.07,"n":609,"players":204},"Rescue Cat":{"set":0.09,"n":807,"players":143},"Right Arm of the Forbidden One":{"set":0.87,"n":216,"players":126},"Right Leg of the Forbidden One":{"set":0.86,"n":233,"players":142},"Rocket Warrior":{"set":0.1,"n":251,"players":122},"Rogue Doll":{"set":0.13,"n":373,"players":199},"Rude Kaiser":{"set":0.04,"n":55,"players":48},"Ryu Kokki":{"set":0.03,"n":1026,"players":443},"Ryu-Kishin Powered":{"set":0.06,"n":276,"players":172},"Ryu-Ran":{"set":0.16,"n":45,"players":34},"Sacred Crane":{"set":0.14,"n":2203,"players":620},"Sacred Phoenix of Nephthys":{"set":0,"n":48,"players":26},"Sanga of the Thunder":{"set":0.01,"n":76,"players":49},"Sasuke Samurai #4":{"set":0.07,"n":138,"players":83},"Sasuke Samurai":{"set":0.13,"n":76,"players":25},"Sea King Dragon":{"set":0.08,"n":63,"players":49},"Sea Serpent Warrior of Darkness":{"set":0.04,"n":140,"players":37},"Seiyaryu":{"set":0,"n":30,"players":23},"Senju of the Thousand Hands":{"set":0.08,"n":405,"players":144},"Servant of Catabolism":{"set":0.07,"n":46,"players":10},"Shadow Ghoul":{"set":0.03,"n":191,"players":106},"Silent Magician LV4":{"set":0.06,"n":540,"players":124},"Silent Swordsman LV3":{"set":0.08,"n":347,"players":97},"Silent Swordsman LV5":{"set":0.01,"n":131,"players":63},"Skelengel":{"set":0.97,"n":223,"players":139},"Skilled Dark Magician":{"set":0.04,"n":5194,"players":1231},"Skilled White Magician":{"set":0.15,"n":3111,"players":1192},"Skull Archfiend of Lightning":{"set":0,"n":45,"players":16},"Skull-Mark Ladybug":{"set":0.88,"n":298,"players":145},"Sky Scout":{"set":0.07,"n":235,"players":48},"Solar Flare Dragon":{"set":0.03,"n":1144,"players":208},"Sonic Bird":{"set":0.06,"n":143,"players":38},"Sonic Duck":{"set":0.07,"n":91,"players":25},"Soul Tiger":{"set":0.99,"n":120,"players":43},"Spear Cretin":{"set":0.98,"n":216,"players":57},"Spear Dragon":{"set":0.04,"n":762,"players":210},"Spell Canceller":{"set":0.03,"n":33,"players":22},"Spirit of the Harp":{"set":0.98,"n":91,"players":23},"Star Boy":{"set":0.18,"n":102,"players":30},"Stealth Bird":{"set":0.95,"n":5059,"players":912},"Stone Statue of the Aztecs":{"set":0.99,"n":619,"players":203},"Strike Ninja":{"set":0.06,"n":51,"players":17},"Suijin":{"set":0.03,"n":101,"players":70},"Summoned Skull":{"set":0,"n":1663,"players":558},"Summoner of Illusions":{"set":0.97,"n":34,"players":14},"Supply":{"set":0.86,"n":43,"players":10},"Swamp Battleguard":{"set":0.03,"n":62,"players":44},"Swarm of Locusts":{"set":0.82,"n":226,"players":42},"Swarm of Scarabs":{"set":0.86,"n":294,"players":53},"Swift Gaia the Fierce Knight":{"set":0.03,"n":77,"players":42},"Swordstalker":{"set":0.01,"n":154,"players":119},"Terrorking Salmon":{"set":0.01,"n":93,"players":23},"The Agent of Creation - Venus":{"set":0.03,"n":163,"players":20},"The Bistro Butcher":{"set":0,"n":54,"players":22},"The Creator Incarnate":{"set":0.1,"n":73,"players":24},"The Creator":{"set":0.08,"n":49,"players":22},"The Dragon Dwelling in the Cave":{"set":0.85,"n":401,"players":87},"The Earl of Demise":{"set":0.02,"n":64,"players":43},"The Fiend Megacyber":{"set":0.03,"n":220,"players":105},"The Forgiving Maiden":{"set":0.97,"n":79,"players":27},"The Legendary Fisherman":{"set":0.01,"n":213,"players":73},"The Light - Hex-Sealed Fusion":{"set":0.96,"n":53,"players":12},"The Snake Hair":{"set":0.17,"n":322,"players":194},"The Thing in the Crater":{"set":0.79,"n":89,"players":21},"The Trojan Horse":{"set":0.12,"n":78,"players":26},"The Unfriendly Amazon":{"set":0.14,"n":119,"players":50},"The Unhappy Maiden":{"set":0.98,"n":126,"players":24},"The Wicked Worm Beast":{"set":0.2,"n":351,"players":77},"Thestalos the Firestorm Monarch":{"set":0,"n":278,"players":68},"Thousand-Eyes Idol":{"set":0.86,"n":121,"players":71},"Thunder Dragon":{"set":0.06,"n":3613,"players":1470},"Thunder Nyan Nyan":{"set":0.07,"n":54,"players":15},"Tiger Axe":{"set":0.16,"n":163,"players":114},"Toon Cannon Soldier":{"set":0.18,"n":416,"players":159},"Toon Gemini Elf":{"set":0.05,"n":397,"players":70},"Toon Goblin Attack Force":{"set":0.04,"n":254,"players":59},"Total Defense Shogun":{"set":0.15,"n":75,"players":27},"Trap Master":{"set":0.96,"n":154,"players":47},"Tribe-Infecting Virus":{"set":0.02,"n":6694,"players":2092},"Twin-Headed Fire Dragon":{"set":0,"n":71,"players":54},"Two-Headed King Rex":{"set":0.05,"n":234,"players":131},"Tyrant Dragon":{"set":0.03,"n":63,"players":30},"Ultimate Baseball Kid":{"set":0.14,"n":286,"players":47},"Ultimate Insect LV3":{"set":0.06,"n":106,"players":26},"Ultimate Insect LV5":{"set":0,"n":37,"players":17},"Vampire Lady":{"set":0.16,"n":245,"players":39},"Vampire Lord":{"set":0.02,"n":1105,"players":469},"Vorse Raider":{"set":0.01,"n":237,"players":135},"Wall of Illusion":{"set":0.92,"n":992,"players":294},"Warrior Dai Grepher":{"set":0.12,"n":68,"players":32},"Warrior of Zera":{"set":0.14,"n":65,"players":17},"White Magician Pikeru":{"set":0.19,"n":32,"players":19},"White Ninja":{"set":0.82,"n":67,"players":15},"Winged Dragon, Guardian of the Fortress #1":{"set":0.18,"n":79,"players":45},"Winged Kuriboh":{"set":0.86,"n":262,"players":78},"X-Head Cannon":{"set":0.06,"n":641,"players":150},"Y-Dragon Head":{"set":0.15,"n":438,"players":124},"Yata-Garasu":{"set":0.01,"n":324,"players":32},"Yomi Ship":{"set":0.78,"n":242,"players":60},"Z-Metal Tank":{"set":0.15,"n":393,"players":108},"Zaborg the Thunder Monarch":{"set":0.01,"n":2041,"players":625},"Zoa":{"set":0.02,"n":55,"players":39},"Zolga":{"set":0.15,"n":502,"players":201},"Zombyra the Dark":{"set":0.01,"n":1420,"players":532}},"respond":{"Barrel Behind the Door@activation":{"use":0.78,"n":32,"players":15},"Black Dragon's Chick@after-summon":{"use":0.84,"n":149,"players":62},"Bottomless Trap Hole@activation":{"use":0.78,"n":640,"players":319},"Bottomless Trap Hole@after-summon":{"use":0.83,"n":1465,"players":494},"Card of Safe Return@activation":{"use":0.99,"n":78,"players":16},"Coffin Seller@after-summon":{"use":0.81,"n":36,"players":18},"Cyber-Stein@after-summon":{"use":0.87,"n":2479,"players":774},"Don Zaloog@activation":{"use":0.89,"n":44,"players":23},"Drop Off@phase":{"use":0.87,"n":881,"players":78},"Giant Rat@activation":{"use":0.95,"n":98,"players":68},"Hand of Nephthys@after-summon":{"use":0.85,"n":248,"players":32},"Heart of the Underdog@activation":{"use":0.99,"n":293,"players":26},"Heart of the Underdog@phase":{"use":0.94,"n":266,"players":27},"Injection Fairy Lily@phase":{"use":0.85,"n":4894,"players":1136},"Judgment of Anubis@activation":{"use":0.84,"n":114,"players":56},"Kaibaman@after-summon":{"use":0.92,"n":590,"players":140},"King Dragun@after-summon":{"use":0.82,"n":381,"players":85},"Mother Grizzly@activation":{"use":0.94,"n":33,"players":24},"Mystic Tomato@activation":{"use":0.92,"n":145,"players":102},"Nutrient Z@phase":{"use":0.98,"n":48,"players":20},"Relinquished@after-summon":{"use":0.87,"n":925,"players":333},"Rescue Cat@after-summon":{"use":0.89,"n":985,"players":123},"Shining Angel@activation":{"use":0.92,"n":102,"players":56},"The Agent of Creation - Venus@after-summon":{"use":0.83,"n":296,"players":15},"The Creator Incarnate@after-summon":{"use":0.8,"n":30,"players":14},"Thousand-Eyes Restrict@after-summon":{"use":0.84,"n":6399,"players":2063},"Trap Hole@after-summon":{"use":0.8,"n":1234,"players":307},"Trap Hole@phase":{"use":0.83,"n":168,"players":72},"Trap Jammer@activation":{"use":0.84,"n":117,"players":47},"UFO Turtle@activation":{"use":1,"n":41,"players":20}},"gap":{"summon":{"Jowgen the Spiritualist":{"set":0.47,"cpu":0,"n":477,"players":202},"Goblin Zombie":{"set":0.31,"cpu":0.66,"n":157,"players":108},"Hayabusa Knight":{"set":0.23,"cpu":0.66,"n":279,"players":129},"White Magical Hat":{"set":0.23,"cpu":0.59,"n":419,"players":182},"Frenzied Panda":{"set":0.27,"cpu":0.65,"n":157,"players":71}},"respond":{"Exiled Force@after-summon":{"use":0.69,"cpu":0.23,"n":5680,"players":1634},"Skilled Dark Magician@after-summon":{"use":0.46,"cpu":0.03,"n":344,"players":201},"Bazoo the Soul-Eater@phase":{"use":0.14,"cpu":0.55,"n":570,"players":218},"Thousand-Eyes Restrict@phase":{"use":0.24,"cpu":0.84,"n":1003,"players":555},"Royal Magical Library@phase":{"use":0.13,"cpu":0.67,"n":3481,"players":245},"Shadow Spell@after-summon":{"use":0.16,"cpu":0.59,"n":855,"players":230},"Reckless Greed@phase":{"use":0.04,"cpu":0.4,"n":10675,"players":288},"Kunai with Chain@attack":{"use":0.13,"cpu":0.54,"n":1564,"players":272},"Shadow Spell@phase":{"use":0.02,"cpu":0.5,"n":12321,"players":309},"Skilled White Magician@after-summon":{"use":0.4,"cpu":0,"n":202,"players":147},"Cyber-Stein@phase":{"use":0.25,"cpu":0.63,"n":282,"players":148},"Premature Burial@after-summon":{"use":0.16,"cpu":0.74,"n":161,"players":47},"Snatch Steal@after-summon":{"use":0.09,"cpu":0.54,"n":194,"players":67}}},"strong":{"summon":{"4-Starred Ladybug of Doom":{"set":1,"n":75,"players":10},"7 Colored Fish":{"set":0.07,"n":120,"players":9},"A Cat of Ill Omen":{"set":1,"n":34,"players":9},"Abyss Soldier":{"set":0.02,"n":770,"players":115},"Airknight Parshath":{"set":0.01,"n":775,"players":167},"Amazoness Archer":{"set":0.19,"n":75,"players":37},"Amazoness Swords Woman":{"set":0.05,"n":84,"players":12},"Amphibian Beast":{"set":0,"n":46,"players":12},"Amphibious Bugroth MK-3":{"set":0.09,"n":67,"players":8},"Apprentice Magician":{"set":0.86,"n":413,"players":39},"Aqua Madoor":{"set":0.81,"n":139,"players":34},"Archfiend Soldier":{"set":0.03,"n":300,"players":26},"Armed Dragon LV3":{"set":0.07,"n":184,"players":14},"Armed Dragon LV5":{"set":0.02,"n":63,"players":13},"Armed Samurai - Ben Kei":{"set":0.14,"n":410,"players":61},"Armored Lizard":{"set":0.09,"n":56,"players":20},"Armored Zombie":{"set":0.15,"n":71,"players":27},"Asura Priest":{"set":0.06,"n":2516,"players":253},"Axe Raider":{"set":0.01,"n":87,"players":25},"Balloon Lizard":{"set":0.93,"n":30,"players":8},"Battle Footballer":{"set":0.88,"n":59,"players":9},"Battle Ox":{"set":0.01,"n":112,"players":42},"Bazoo the Soul-Eater":{"set":0.02,"n":496,"players":86},"Berserk Gorilla":{"set":0.02,"n":1079,"players":161},"Beta The Magnet Warrior":{"set":0.13,"n":38,"players":17},"Big Shield Gardna":{"set":0.99,"n":906,"players":160},"Blackland Fire Dragon":{"set":0.08,"n":59,"players":27},"Blade Knight":{"set":0.03,"n":3118,"players":278},"Blast Sphere":{"set":0.89,"n":38,"players":21},"Blazing Inpachi":{"set":0.14,"n":35,"players":8},"Blowback Dragon":{"set":0.01,"n":505,"players":104},"Blue-Eyes White Dragon":{"set":0,"n":175,"players":38},"Blue-Winged Crown":{"set":0.09,"n":47,"players":19},"Breaker the Magical Warrior":{"set":0.01,"n":5674,"players":465},"Cannon Soldier":{"set":0.1,"n":217,"players":51},"Castle of Dark Illusions":{"set":0.96,"n":126,"players":21},"Celtic Guardian":{"set":0.07,"n":81,"players":34},"Chaos Command Magician":{"set":0.02,"n":83,"players":11},"Chiron the Mage":{"set":0.05,"n":39,"players":11},"Cocoon of Evolution":{"set":0.97,"n":66,"players":19},"Copycat":{"set":0.14,"n":65,"players":29},"Cure Mermaid":{"set":0.02,"n":65,"players":9},"Curse of Dragon":{"set":0.02,"n":43,"players":27},"Cyber Jar":{"set":0.98,"n":2543,"players":307},"Cyber Raider":{"set":0.02,"n":43,"players":19},"Cyber-Stein":{"set":0.15,"n":947,"players":148},"D.D. Assailant":{"set":0.14,"n":1586,"players":183},"D.D. Survivor":{"set":0.03,"n":176,"players":50},"D.D. Warrior Lady":{"set":0.21,"n":3452,"players":382},"Dark Blade":{"set":0.08,"n":76,"players":8},"Dark Elf":{"set":0,"n":53,"players":9},"Dark Magician Girl":{"set":0.01,"n":126,"players":28},"Dark Magician of Chaos":{"set":0.01,"n":362,"players":122},"Dark Magician":{"set":0.02,"n":162,"players":39},"Dark Mimic LV1":{"set":0.93,"n":636,"players":161},"Dark Mimic LV3":{"set":0.79,"n":62,"players":11},"Dark Ruler Ha Des":{"set":0,"n":35,"players":9},"Dark Scorpion - Cliff the Trap Remover":{"set":0.12,"n":51,"players":12},"Dark-Eyes Illusionist":{"set":1,"n":33,"players":19},"Dekoichi the Battlechanted Locomotive":{"set":0.9,"n":3613,"players":311},"Des Koala":{"set":0.98,"n":3076,"players":230},"Des Lacooda":{"set":0.93,"n":306,"players":14},"Des Wombat":{"set":0.06,"n":250,"players":49},"Despair from the Dark":{"set":0.05,"n":43,"players":14},"Don Zaloog":{"set":0.13,"n":1821,"players":225},"Double Coston":{"set":0.17,"n":224,"players":12},"Dragon Piper":{"set":0.97,"n":37,"players":20},"Dragon Zombie":{"set":0.06,"n":77,"players":43},"Dream Clown":{"set":0.08,"n":100,"players":35},"Drillago":{"set":0.02,"n":56,"players":22},"Dunames Dark Witch":{"set":0.02,"n":42,"players":23},"Enraged Battle Ox":{"set":0.02,"n":59,"players":15},"Exiled Force":{"set":0.03,"n":2411,"players":307},"Fairy's Gift":{"set":0.08,"n":38,"players":18},"Feral Imp":{"set":0.18,"n":44,"players":22},"Flying Elephant":{"set":0.02,"n":66,"players":22},"Flying Kamakiri #2":{"set":0.11,"n":35,"players":18},"Freed the Brave Wanderer":{"set":0.03,"n":146,"players":41},"Fusilier Dragon, the Dual-Mode Beast":{"set":0.12,"n":716,"players":67},"Gagagigo":{"set":0.02,"n":125,"players":17},"Gazelle the King of Mythical Beasts":{"set":0.14,"n":35,"players":16},"Gear Golem the Moving Fortress":{"set":0.93,"n":143,"players":41},"Gearfried the Iron Knight":{"set":0.03,"n":881,"players":103},"Gemini Elf":{"set":0.01,"n":411,"players":22},"Giant Orc":{"set":0.03,"n":261,"players":23},"Giga Gagagigo":{"set":0,"n":65,"players":8},"Goblin Attack Force":{"set":0.02,"n":1294,"players":165},"Golem Sentry":{"set":0.87,"n":292,"players":74},"Grand Tiki Elder":{"set":0.14,"n":42,"players":20},"Granmarg the Rock Monarch":{"set":0,"n":126,"players":45},"Gravekeeper's Assailant":{"set":0.12,"n":83,"players":33},"Gravekeeper's Guard":{"set":0.92,"n":226,"players":23},"Gravekeeper's Spear Soldier":{"set":0.03,"n":100,"players":36},"Gravekeeper's Spy":{"set":0.92,"n":3773,"players":291},"Great White":{"set":0.05,"n":105,"players":27},"Gyaku-Gire Panda":{"set":0.18,"n":693,"players":110},"Hand of Nephthys":{"set":0.11,"n":198,"players":17},"Hayabusa Knight":{"set":0.13,"n":48,"players":19},"Horus the Black Flame Dragon LV4":{"set":0.05,"n":220,"players":19},"Horus the Black Flame Dragon LV6":{"set":0.01,"n":370,"players":64},"Humanoid Slime":{"set":0.95,"n":63,"players":23},"Hysteric Fairy":{"set":0.01,"n":79,"players":8},"Injection Fairy Lily":{"set":0.06,"n":948,"players":214},"Insect Knight":{"set":0.01,"n":123,"players":12},"Iron Blacksmith Kotetsu":{"set":0.97,"n":401,"players":66},"Jinzo":{"set":0,"n":1720,"players":273},"Jirai Gumo":{"set":0.02,"n":326,"players":63},"Kaiser Glider":{"set":0,"n":57,"players":25},"Kaiser Sea Horse":{"set":0.07,"n":130,"players":18},"Kazejin":{"set":0.03,"n":38,"players":18},"King Tiger Wanghu":{"set":0.03,"n":395,"players":92},"Kiseitai":{"set":0.98,"n":41,"players":26},"Koumori Dragon":{"set":0.17,"n":163,"players":44},"Kycoo the Ghost Destroyer":{"set":0.02,"n":4060,"players":365},"La Jinn the Mystical Genie of the Lamp":{"set":0.03,"n":300,"players":36},"Left Arm of the Forbidden One":{"set":0.87,"n":52,"players":20},"Left Leg of the Forbidden One":{"set":0.85,"n":41,"players":15},"Legendary Jujitsu Master":{"set":0.83,"n":48,"players":9},"Lekunga":{"set":0.06,"n":31,"players":18},"Levia-Dragon - Daedalus":{"set":0,"n":78,"players":16},"Lord of D.":{"set":0.19,"n":134,"players":22},"Luster Dragon":{"set":0.04,"n":736,"players":41},"Mad Dog of Darkness":{"set":0.05,"n":93,"players":16},"Magical Marionette":{"set":0,"n":117,"players":48},"Magical Merchant":{"set":0.97,"n":689,"players":143},"Magician of Faith":{"set":0.97,"n":6282,"players":424},"Maha Vailo":{"set":0.15,"n":151,"players":32},"Man-Eater Bug":{"set":0.99,"n":566,"players":67},"Manju of the Ten Thousand Hands":{"set":0.02,"n":577,"players":80},"Marauding Captain":{"set":0.05,"n":437,"players":30},"Mask of Darkness":{"set":0.95,"n":282,"players":64},"Mataza the Zapper":{"set":0.05,"n":669,"players":113},"Mechanicalchaser":{"set":0.03,"n":99,"players":29},"Mermaid Knight":{"set":0.06,"n":141,"players":14},"Mirage Dragon":{"set":0.03,"n":307,"players":28},"Mobius the Frost Monarch":{"set":0,"n":757,"players":151},"Morphing Jar #2":{"set":0.96,"n":140,"players":16},"Morphing Jar":{"set":0.98,"n":1877,"players":269},"Mudora":{"set":0.11,"n":94,"players":10},"Mystic Swordsman LV2":{"set":0.09,"n":1043,"players":176},"Mystical Elf":{"set":0.88,"n":132,"players":17},"Needle Worm":{"set":0.99,"n":96,"players":10},"Neo the Magic Swordsman":{"set":0.1,"n":81,"players":10},"Night Assailant":{"set":0.99,"n":1863,"players":264},"Nightmare Penguin":{"set":0.89,"n":148,"players":36},"Nimble Momonga":{"set":0.79,"n":481,"players":54},"Ninja Grandmaster Sasuke":{"set":0.02,"n":1076,"players":198},"Obnoxious Celtic Guard":{"set":0.24,"n":76,"players":9},"Old Vindictive Magician":{"set":0.98,"n":269,"players":35},"Penguin Soldier":{"set":0.97,"n":465,"players":64},"Peten the Dark Clown":{"set":0.84,"n":188,"players":35},"Pitch-Black Warwolf":{"set":0.04,"n":53,"players":10},"Protector of the Throne":{"set":0.81,"n":62,"players":30},"Raging Flame Sprite":{"set":0.08,"n":159,"players":13},"Red-Eyes Black Dragon":{"set":0.02,"n":63,"players":25},"Reflect Bounder":{"set":0.02,"n":501,"players":93},"Regenerating Mummy":{"set":0.04,"n":187,"players":44},"Rescue Cat":{"set":0.04,"n":531,"players":34},"Revival Jam":{"set":0.25,"n":158,"players":41},"Right Arm of the Forbidden One":{"set":0.9,"n":48,"players":20},"Right Leg of the Forbidden One":{"set":0.86,"n":44,"players":20},"Rocket Warrior":{"set":0.05,"n":39,"players":17},"Rogue Doll":{"set":0.14,"n":77,"players":34},"Roulette Barrel":{"set":0.79,"n":341,"players":97},"Ryu Kokki":{"set":0.02,"n":319,"players":81},"Ryu-Kishin Powered":{"set":0,"n":40,"players":23},"Sacred Crane":{"set":0.13,"n":768,"players":98},"Sasuke Samurai #4":{"set":0.03,"n":36,"players":26},"Sasuke Samurai":{"set":0.08,"n":49,"players":8},"Sea Serpent Warrior of Darkness":{"set":0,"n":55,"players":8},"Senju of the Thousand Hands":{"set":0.06,"n":124,"players":29},"Shadow Ghoul":{"set":0.03,"n":32,"players":13},"Silent Swordsman LV3":{"set":0.02,"n":43,"players":8},"Silver Fang":{"set":0.18,"n":49,"players":18},"Skelengel":{"set":1,"n":39,"players":17},"Skilled Dark Magician":{"set":0.03,"n":1277,"players":172},"Skilled White Magician":{"set":0.17,"n":539,"players":116},"Skull-Mark Ladybug":{"set":0.97,"n":30,"players":19},"Slate Warrior":{"set":0.2,"n":410,"players":56},"Solar Flare Dragon":{"set":0.03,"n":428,"players":35},"Spear Cretin":{"set":0.99,"n":69,"players":8},"Spear Dragon":{"set":0.01,"n":166,"players":25},"Stealth Bird":{"set":0.97,"n":2105,"players":141},"Stone Statue of the Aztecs":{"set":1,"n":232,"players":38},"Summoned Skull":{"set":0,"n":430,"players":63},"Swarm of Locusts":{"set":0.81,"n":73,"players":8},"Swarm of Scarabs":{"set":0.87,"n":94,"players":9},"Swift Gaia the Fierce Knight":{"set":0,"n":33,"players":14},"Terrorking Salmon":{"set":0.02,"n":58,"players":9},"The Fiend Megacyber":{"set":0,"n":85,"players":28},"The Legendary Fisherman":{"set":0.03,"n":73,"players":15},"The Snake Hair":{"set":0.07,"n":73,"players":33},"The Wicked Worm Beast":{"set":0.16,"n":215,"players":14},"Thestalos the Firestorm Monarch":{"set":0,"n":127,"players":19},"Thunder Dragon":{"set":0.05,"n":1136,"players":214},"Toon Cannon Soldier":{"set":0.14,"n":108,"players":33},"Toon Gemini Elf":{"set":0.03,"n":100,"players":11},"Toon Goblin Attack Force":{"set":0.04,"n":68,"players":11},"Tribe-Infecting Virus":{"set":0.01,"n":2944,"players":353},"Tsukuyomi":{"set":0.18,"n":3187,"players":279},"Two-Headed King Rex":{"set":0.04,"n":50,"players":21},"Vampire Lord":{"set":0,"n":349,"players":93},"Vorse Raider":{"set":0,"n":57,"players":21},"Wall of Illusion":{"set":0.93,"n":254,"players":47},"White Magical Hat":{"set":0.18,"n":165,"players":27},"X-Head Cannon":{"set":0.08,"n":114,"players":14},"Y-Dragon Head":{"set":0.04,"n":45,"players":12},"Yata-Garasu":{"set":0,"n":208,"players":12},"Z-Metal Tank":{"set":0.14,"n":35,"players":10},"Zaborg the Thunder Monarch":{"set":0,"n":943,"players":149},"Zolga":{"set":0.1,"n":52,"players":24},"Zombyra the Dark":{"set":0.01,"n":568,"players":116}},"respond":{"Abyss Soldier@phase":{"use":0.07,"n":180,"players":63},"Acid Trap Hole@phase":{"use":0.07,"n":362,"players":12},"Amazoness Archer@after-summon":{"use":0.18,"n":98,"players":37},"Amazoness Archer@phase":{"use":0.05,"n":76,"players":26},"Anti-Magic Arrows@phase":{"use":0.04,"n":181,"players":17},"Armed Dragon LV5@after-summon":{"use":0.23,"n":74,"players":11},"Armed Dragon LV5@phase":{"use":0.22,"n":65,"players":11},"Backup Soldier@activation":{"use":0.12,"n":139,"players":9},"Backup Soldier@phase":{"use":0.02,"n":802,"players":16},"Barrel Dragon@after-summon":{"use":0.81,"n":36,"players":11},"Bazoo the Soul-Eater@phase":{"use":0.17,"n":259,"players":70},"Black Dragon's Chick@after-summon":{"use":0.88,"n":33,"players":8},"Black Luster Soldier - Envoy of the Beginning@after-summon":{"use":0.21,"n":5156,"players":430},"Black Luster Soldier - Envoy of the Beginning@phase":{"use":0.05,"n":2291,"players":348},"Blast with Chain@activation":{"use":0.11,"n":570,"players":14},"Blast with Chain@after-summon":{"use":0.12,"n":309,"players":15},"Blast with Chain@attack":{"use":0.05,"n":591,"players":14},"Blast with Chain@phase":{"use":0.02,"n":4877,"players":15},"Blowback Dragon@after-summon":{"use":0.81,"n":959,"players":139},"Blowback Dragon@phase":{"use":0.14,"n":318,"players":72},"Book of Moon@activation":{"use":0.11,"n":15107,"players":397},"Book of Moon@after-summon":{"use":0.06,"n":7901,"players":387},"Book of Moon@attack":{"use":0.04,"n":13508,"players":376},"Book of Moon@phase":{"use":0.01,"n":103163,"players":409},"Bottomless Trap Hole@activation":{"use":0.81,"n":159,"players":64},"Bottomless Trap Hole@after-summon":{"use":0.84,"n":393,"players":93},"Breaker the Magical Warrior@after-summon":{"use":0.14,"n":849,"players":274},"Breaker the Magical Warrior@phase":{"use":0.16,"n":4574,"players":457},"Call of the Haunted@activation":{"use":0.08,"n":6881,"players":352},"Call of the Haunted@after-summon":{"use":0.07,"n":3166,"players":325},"Call of the Haunted@attack":{"use":0.07,"n":4672,"players":315},"Call of the Haunted@phase":{"use":0.02,"n":54558,"players":393},"Cannon Soldier@after-summon":{"use":0.16,"n":447,"players":52},"Cannon Soldier@phase":{"use":0.05,"n":430,"players":48},"Ceasefire@activation":{"use":0.18,"n":2876,"players":190},"Ceasefire@after-summon":{"use":0.14,"n":987,"players":147},"Ceasefire@attack":{"use":0.06,"n":957,"players":120},"Ceasefire@phase":{"use":0.02,"n":19239,"players":210},"Chaos Sorcerer@phase":{"use":0.05,"n":2929,"players":325},"Compulsory Evacuation Device@activation":{"use":0.16,"n":2159,"players":117},"Compulsory Evacuation Device@after-summon":{"use":0.12,"n":1065,"players":98},"Compulsory Evacuation Device@attack":{"use":0.04,"n":1796,"players":93},"Compulsory Evacuation Device@phase":{"use":0.01,"n":17343,"players":128},"Creature Swap@after-summon":{"use":0.16,"n":76,"players":9},"Crush Card Virus@phase":{"use":0.03,"n":160,"players":9},"Cyber-Stein@after-summon":{"use":0.85,"n":1007,"players":151},"Cyber-Stein@phase":{"use":0.23,"n":122,"players":47},"Dark Magician of Chaos@activation":{"use":0.75,"n":64,"players":37},"Dark Master - Zorc@phase":{"use":0.04,"n":54,"players":18},"Dark Mimic LV1@phase":{"use":0.2,"n":60,"players":32},"Des Lacooda@after-summon":{"use":0.19,"n":42,"players":10},"Des Lacooda@phase":{"use":0.11,"n":865,"players":9},"Desert Sunlight@activation":{"use":0.13,"n":1118,"players":101},"Desert Sunlight@after-summon":{"use":0.07,"n":326,"players":74},"Desert Sunlight@attack":{"use":0.05,"n":425,"players":63},"Desert Sunlight@phase":{"use":0.02,"n":7424,"players":112},"Dragon Capture Jar@activation":{"use":0.07,"n":30,"players":9},"Dragon Capture Jar@phase":{"use":0,"n":527,"players":9},"Dragon's Rage@activation":{"use":0.06,"n":133,"players":10},"Dragon's Rage@after-summon":{"use":0.07,"n":74,"players":11},"Dragon's Rage@attack":{"use":0.02,"n":83,"players":10},"Dragon's Rage@phase":{"use":0.03,"n":1082,"players":13},"Draining Shield@phase":{"use":0.18,"n":38,"players":11},"Drop Off@phase":{"use":0.85,"n":565,"players":27},"Dust Tornado@activation":{"use":0.23,"n":3862,"players":310},"Dust Tornado@after-summon":{"use":0.21,"n":959,"players":204},"Dust Tornado@attack":{"use":0.06,"n":1027,"players":176},"Dust Tornado@phase":{"use":0.07,"n":19792,"players":317},"Emergency Provisions@activation":{"use":0.13,"n":85,"players":17},"Emergency Provisions@after-summon":{"use":0,"n":38,"players":14},"Emergency Provisions@attack":{"use":0.02,"n":49,"players":12},"Emergency Provisions@phase":{"use":0.01,"n":519,"players":20},"Enemy Controller@activation":{"use":0.09,"n":1764,"players":140},"Enemy Controller@after-summon":{"use":0.06,"n":1096,"players":122},"Enemy Controller@attack":{"use":0.08,"n":1222,"players":107},"Enemy Controller@phase":{"use":0.01,"n":11570,"players":148},"Energy Drain@activation":{"use":0.12,"n":84,"players":13},"Energy Drain@after-summon":{"use":0.02,"n":42,"players":16},"Energy Drain@attack":{"use":0.1,"n":49,"players":10},"Energy Drain@phase":{"use":0.02,"n":669,"players":18},"Exiled Force@phase":{"use":0.23,"n":374,"players":159},"Fairy Box@activation":{"use":0.03,"n":306,"players":28},"Fairy Box@after-summon":{"use":0.07,"n":160,"players":28},"Fairy Box@attack":{"use":0.08,"n":242,"players":25},"Fairy Box@phase":{"use":0.01,"n":2815,"players":35},"Final Attack Orders@activation":{"use":0.14,"n":174,"players":10},"Final Attack Orders@attack":{"use":0.07,"n":100,"players":8},"Final Attack Orders@phase":{"use":0.01,"n":1355,"players":10},"Gatling Dragon@phase":{"use":0.03,"n":134,"players":36},"Gear Golem the Moving Fortress@after-summon":{"use":0.14,"n":113,"players":28},"Gear Golem the Moving Fortress@phase":{"use":0.02,"n":95,"players":20},"Giant Rat@activation":{"use":0.95,"n":37,"players":21},"Giant Trunade@after-summon":{"use":0.08,"n":85,"players":14},"Gift of The Mystical Elf@activation":{"use":0.13,"n":46,"players":14},"Gift of The Mystical Elf@attack":{"use":0.1,"n":63,"players":14},"Gift of The Mystical Elf@phase":{"use":0.03,"n":878,"players":23},"Golem Sentry@after-summon":{"use":0.2,"n":124,"players":50},"Golem Sentry@phase":{"use":0.1,"n":458,"players":74},"Gorgon's Eye@activation":{"use":0.09,"n":54,"players":10},"Gorgon's Eye@after-summon":{"use":0.06,"n":52,"players":10},"Gorgon's Eye@attack":{"use":0.01,"n":94,"players":9},"Gorgon's Eye@phase":{"use":0.01,"n":770,"players":13},"Graceful Charity@after-summon":{"use":0.13,"n":71,"players":19},"Graceful Dice@activation":{"use":0.04,"n":105,"players":24},"Graceful Dice@after-summon":{"use":0.06,"n":132,"players":28},"Graceful Dice@attack":{"use":0.06,"n":191,"players":26},"Graceful Dice@phase":{"use":0.01,"n":1513,"players":30},"Gravity Bind@activation":{"use":0.08,"n":4954,"players":169},"Gravity Bind@after-summon":{"use":0.11,"n":1426,"players":139},"Gravity Bind@attack":{"use":0.12,"n":1322,"players":123},"Gravity Bind@phase":{"use":0.02,"n":33002,"players":176},"Hand of Nephthys@after-summon":{"use":0.84,"n":186,"players":16},"Heavy Storm@after-summon":{"use":0,"n":111,"players":23},"Horn of Heaven@after-summon":{"use":0.21,"n":47,"players":13},"Horus the Black Flame Dragon LV6@phase":{"use":0.76,"n":50,"players":21},"Horus the Black Flame Dragon LV8@phase":{"use":0.11,"n":45,"players":17},"Imperial Order@phase":{"use":0,"n":411,"players":8},"Injection Fairy Lily@phase":{"use":0.88,"n":2050,"players":237},"Jar of Greed@after-summon":{"use":0.24,"n":1204,"players":191},"Jar of Greed@attack":{"use":0.07,"n":1127,"players":150},"Jar of Greed@phase":{"use":0.07,"n":25453,"players":287},"Jowgen the Spiritualist@phase":{"use":0.02,"n":42,"players":15},"Just Desserts@activation":{"use":0.23,"n":2663,"players":154},"Just Desserts@after-summon":{"use":0.24,"n":980,"players":136},"Just Desserts@attack":{"use":0.07,"n":677,"players":102},"Just Desserts@phase":{"use":0.04,"n":17873,"players":168},"Kaibaman@after-summon":{"use":0.94,"n":161,"players":9},"King Dragun@after-summon":{"use":0.82,"n":212,"players":16},"King Dragun@phase":{"use":0.13,"n":53,"players":10},"Kunai with Chain@activation":{"use":0.05,"n":295,"players":38},"Kunai with Chain@after-summon":{"use":0.06,"n":260,"players":40},"Kunai with Chain@attack":{"use":0.1,"n":502,"players":39},"Kunai with Chain@phase":{"use":0.01,"n":3559,"players":45},"Light of Intervention@attack":{"use":0,"n":30,"players":11},"Light of Intervention@phase":{"use":0.06,"n":557,"players":30},"Lightforce Sword@phase":{"use":0.11,"n":273,"players":24},"Limiter Removal@activation":{"use":0.07,"n":1048,"players":40},"Limiter Removal@after-summon":{"use":0.06,"n":1186,"players":40},"Limiter Removal@attack":{"use":0.06,"n":938,"players":36},"Limiter Removal@phase":{"use":0.01,"n":4088,"players":39},"Mage Power@after-summon":{"use":0.21,"n":82,"players":10},"Magic Cylinder@activation":{"use":0.11,"n":108,"players":78},"Magic Jammer@phase":{"use":0,"n":144,"players":29},"Magical Hats@phase":{"use":0.08,"n":439,"players":38},"Magical Marionette@after-summon":{"use":0.1,"n":68,"players":22},"Magical Marionette@phase":{"use":0.1,"n":183,"players":39},"Magician's Circle@attack":{"use":0.82,"n":66,"players":9},"Mask of Restrict@activation":{"use":0.03,"n":62,"players":8},"Mask of Restrict@phase":{"use":0.05,"n":576,"players":10},"Mask of Weakness@attack":{"use":0.14,"n":252,"players":29},"Mask of Weakness@phase":{"use":0.02,"n":236,"players":24},"Metalmorph@activation":{"use":0.04,"n":319,"players":34},"Metalmorph@after-summon":{"use":0.1,"n":248,"players":31},"Metalmorph@attack":{"use":0.07,"n":272,"players":29},"Metalmorph@phase":{"use":0.01,"n":3299,"players":36},"Metamorphosis@after-summon":{"use":0.09,"n":91,"players":10},"Mind Crush@activation":{"use":0.05,"n":198,"players":23},"Mind Crush@after-summon":{"use":0.05,"n":62,"players":18},"Mind Crush@attack":{"use":0.02,"n":121,"players":18},"Mind Crush@phase":{"use":0.04,"n":1253,"players":28},"Mirror Force@activation":{"use":0.06,"n":238,"players":144},"Mirror Wall@activation":{"use":0.03,"n":953,"players":72},"Mirror Wall@after-summon":{"use":0.03,"n":567,"players":71},"Mirror Wall@attack":{"use":0.09,"n":1049,"players":68},"Mirror Wall@phase":{"use":0,"n":9430,"players":81},"Monster Recovery@activation":{"use":0.11,"n":63,"players":13},"Monster Recovery@after-summon":{"use":0.08,"n":90,"players":16},"Monster Recovery@attack":{"use":0.02,"n":158,"players":13},"Monster Recovery@phase":{"use":0.01,"n":852,"players":19},"Multiple Destruction@phase":{"use":0.07,"n":350,"players":20},"Mystic Tomato@activation":{"use":0.87,"n":69,"players":41},"Mystical Space Typhoon@activation":{"use":0.09,"n":9933,"players":447},"Mystical Space Typhoon@after-summon":{"use":0.05,"n":3652,"players":390},"Mystical Space Typhoon@attack":{"use":0.01,"n":6448,"players":379},"Mystical Space Typhoon@phase":{"use":0.03,"n":61937,"players":470},"Mystik Wok@activation":{"use":0.15,"n":470,"players":25},"Mystik Wok@after-summon":{"use":0.02,"n":451,"players":23},"Mystik Wok@attack":{"use":0.02,"n":597,"players":23},"Mystik Wok@phase":{"use":0.01,"n":2830,"players":29},"Negate Attack@activation":{"use":0.11,"n":61,"players":14},"Nightmare Wheel@activation":{"use":0.16,"n":4001,"players":198},"Nightmare Wheel@after-summon":{"use":0.24,"n":1613,"players":180},"Nightmare Wheel@attack":{"use":0.16,"n":1150,"players":139},"Nightmare Wheel@phase":{"use":0.04,"n":26181,"players":201},"Nobleman of Crossout@after-summon":{"use":0.05,"n":55,"players":17},"Ojama Trio@attack":{"use":0.05,"n":231,"players":53},"Ojama Trio@phase":{"use":0.08,"n":6381,"players":160},"Phoenix Wing Wind Blast@activation":{"use":0.13,"n":1397,"players":88},"Phoenix Wing Wind Blast@after-summon":{"use":0.12,"n":652,"players":73},"Phoenix Wing Wind Blast@attack":{"use":0.06,"n":803,"players":71},"Phoenix Wing Wind Blast@phase":{"use":0.02,"n":9582,"players":99},"Poison of the Old Man@activation":{"use":0.14,"n":167,"players":10},"Poison of the Old Man@phase":{"use":0.08,"n":952,"players":11},"Premature Burial@after-summon":{"use":0.12,"n":99,"players":20},"Raigeki Break@activation":{"use":0.15,"n":5221,"players":256},"Raigeki Break@after-summon":{"use":0.15,"n":2337,"players":230},"Raigeki Break@attack":{"use":0.05,"n":3136,"players":213},"Raigeki Break@phase":{"use":0.02,"n":39246,"players":275},"Reckless Greed@activation":{"use":0.11,"n":734,"players":63},"Reckless Greed@after-summon":{"use":0.03,"n":212,"players":47},"Reckless Greed@attack":{"use":0.02,"n":255,"players":42},"Reckless Greed@phase":{"use":0.03,"n":4886,"players":80},"Reinforcement of the Army@after-summon":{"use":0.05,"n":37,"players":9},"Relinquished@after-summon":{"use":0.91,"n":231,"players":47},"Relinquished@phase":{"use":0.14,"n":37,"players":19},"Reload@activation":{"use":0.03,"n":1820,"players":96},"Reload@after-summon":{"use":0.04,"n":470,"players":77},"Reload@attack":{"use":0.01,"n":173,"players":45},"Reload@phase":{"use":0.02,"n":5861,"players":115},"Rescue Cat@after-summon":{"use":0.89,"n":711,"players":32},"Return from the Different Dimension@activation":{"use":0.03,"n":483,"players":52},"Return from the Different Dimension@after-summon":{"use":0.03,"n":184,"players":45},"Return from the Different Dimension@attack":{"use":0.05,"n":397,"players":43},"Return from the Different Dimension@phase":{"use":0.01,"n":3790,"players":61},"Ring of Destruction@activation":{"use":0.16,"n":13257,"players":457},"Ring of Destruction@after-summon":{"use":0.19,"n":6462,"players":444},"Ring of Destruction@attack":{"use":0.06,"n":8795,"players":428},"Ring of Destruction@phase":{"use":0.02,"n":89932,"players":469},"Rite of Spirit@phase":{"use":0.01,"n":578,"players":8},"Robbin' Goblin@activation":{"use":0.13,"n":372,"players":32},"Robbin' Goblin@after-summon":{"use":0.1,"n":200,"players":19},"Robbin' Goblin@attack":{"use":0.09,"n":159,"players":15},"Robbin' Goblin@phase":{"use":0.02,"n":2913,"players":42},"Roulette Barrel@phase":{"use":0.22,"n":186,"players":50},"Royal Decree@activation":{"use":0.13,"n":3401,"players":184},"Royal Decree@after-summon":{"use":0.05,"n":1810,"players":162},"Royal Decree@attack":{"use":0.01,"n":2921,"players":153},"Royal Decree@phase":{"use":0.02,"n":27225,"players":197},"Royal Magical Library@phase":{"use":0.09,"n":1072,"players":53},"Rush Recklessly@activation":{"use":0.04,"n":516,"players":62},"Rush Recklessly@after-summon":{"use":0.07,"n":487,"players":67},"Rush Recklessly@attack":{"use":0.07,"n":699,"players":61},"Rush Recklessly@phase":{"use":0.01,"n":4905,"players":72},"Ryu Senshi@activation":{"use":0.78,"n":49,"players":16},"Sakuretsu Armor@activation":{"use":0.07,"n":204,"players":112},"Scapegoat@activation":{"use":0.12,"n":9454,"players":345},"Scapegoat@after-summon":{"use":0.11,"n":2058,"players":274},"Scapegoat@phase":{"use":0.02,"n":78958,"players":367},"Secret Barrel@after-summon":{"use":0.18,"n":545,"players":103},"Secret Barrel@attack":{"use":0.03,"n":493,"players":66},"Secret Barrel@phase":{"use":0.09,"n":11287,"players":166},"Self-Destruct Button@phase":{"use":0.04,"n":185,"players":10},"Serial Spell@activation":{"use":0.14,"n":445,"players":38},"Serial Spell@phase":{"use":0.05,"n":130,"players":22},"Seven Tools of the Bandit@phase":{"use":0.02,"n":83,"players":21},"Shadow Spell@activation":{"use":0.06,"n":218,"players":27},"Shadow Spell@after-summon":{"use":0.12,"n":174,"players":34},"Shadow Spell@attack":{"use":0.19,"n":169,"players":22},"Shadow Spell@phase":{"use":0.02,"n":2097,"players":37},"Shining Angel@activation":{"use":0.93,"n":60,"players":25},"Shrink@activation":{"use":0.03,"n":158,"players":26},"Shrink@after-summon":{"use":0.08,"n":158,"players":29},"Shrink@attack":{"use":0.04,"n":318,"players":27},"Shrink@phase":{"use":0,"n":1680,"players":34},"Skill Drain@activation":{"use":0.11,"n":802,"players":64},"Skill Drain@after-summon":{"use":0.06,"n":342,"players":57},"Skill Drain@attack":{"use":0.02,"n":510,"players":51},"Skill Drain@phase":{"use":0.01,"n":6396,"players":70},"Skilled Dark Magician@phase":{"use":0.08,"n":254,"players":71},"Skilled White Magician@after-summon":{"use":0.21,"n":34,"players":19},"Skilled White Magician@phase":{"use":0.1,"n":136,"players":44},"Skull Dice@activation":{"use":0.09,"n":151,"players":28},"Skull Dice@after-summon":{"use":0.12,"n":113,"players":30},"Skull Dice@attack":{"use":0.21,"n":125,"players":30},"Skull Dice@phase":{"use":0.01,"n":1399,"players":35},"Skull Invitation@phase":{"use":0.06,"n":275,"players":17},"Snatch Steal@after-summon":{"use":0.03,"n":104,"players":23},"Solemn Judgment@activation":{"use":0.2,"n":14166,"players":349},"Solemn Judgment@after-summon":{"use":0.13,"n":11010,"players":336},"Solemn Judgment@negate-summon":{"use":0.13,"n":271,"players":20},"Solemn Judgment@phase":{"use":0.02,"n":2074,"players":235},"Solemn Wishes@phase":{"use":0.14,"n":649,"players":15},"Spellbinding Circle@activation":{"use":0.05,"n":283,"players":41},"Spellbinding Circle@after-summon":{"use":0.16,"n":217,"players":38},"Spellbinding Circle@attack":{"use":0.06,"n":262,"players":37},"Spellbinding Circle@phase":{"use":0.01,"n":2937,"players":47},"Swords of Revealing Light@after-summon":{"use":0.1,"n":42,"players":11},"The Big March of Animals@phase":{"use":0.05,"n":87,"players":8},"Thousand-Eyes Restrict@after-summon":{"use":0.89,"n":2130,"players":264},"Threatening Roar@activation":{"use":0.16,"n":594,"players":30},"Threatening Roar@after-summon":{"use":0.21,"n":136,"players":22},"Threatening Roar@attack":{"use":0.11,"n":89,"players":13},"Threatening Roar@phase":{"use":0.02,"n":3921,"players":32},"Thunder Dragon@after-summon":{"use":0.05,"n":135,"players":14},"Time Seal@after-summon":{"use":0.21,"n":149,"players":28},"Time Seal@attack":{"use":0.07,"n":163,"players":24},"Time Seal@phase":{"use":0.07,"n":3203,"players":51},"Toon Cannon Soldier@phase":{"use":0.12,"n":449,"players":33},"Tornado Wall@activation":{"use":0.2,"n":93,"players":10},"Tornado Wall@after-summon":{"use":0.23,"n":48,"players":10},"Tornado Wall@phase":{"use":0.04,"n":677,"players":11},"Torrential Tribute@activation":{"use":0.25,"n":3582,"players":381},"Torrential Tribute@after-summon":{"use":0.25,"n":6582,"players":427},"Torrential Tribute@phase":{"use":0.22,"n":1141,"players":240},"Trap Dustshoot@attack":{"use":0.07,"n":84,"players":29},"Trap Hole@activation":{"use":0.78,"n":175,"players":33},"Trap Hole@after-summon":{"use":0.78,"n":321,"players":32},"Trap Hole@phase":{"use":0.94,"n":47,"players":14},"Tribe-Infecting Virus@phase":{"use":0.05,"n":3845,"players":367},"Ultimate Offering@phase":{"use":0.06,"n":305,"players":9},"Waboku@activation":{"use":0.1,"n":1039,"players":26},"Waboku@after-summon":{"use":0.07,"n":412,"players":25},"Waboku@attack":{"use":0.08,"n":525,"players":24},"Waboku@phase":{"use":0.01,"n":7814,"players":30},"Wall of Revealing Light@activation":{"use":0.05,"n":594,"players":32},"Wall of Revealing Light@after-summon":{"use":0.13,"n":162,"players":29},"Wall of Revealing Light@attack":{"use":0.12,"n":180,"players":25},"Wall of Revealing Light@phase":{"use":0.02,"n":3704,"players":35},"Windstorm of Etaqua@phase":{"use":0.02,"n":442,"players":8},"Xing Zhen Hu@activation":{"use":0.02,"n":45,"players":9},"Xing Zhen Hu@phase":{"use":0.04,"n":511,"players":17}}}}};
// LEARNED:END
/* How often players use a card at each moment (2026-12-28, Zack: "flag the biggest gaps and discrepancies from how the computer plays versus how players play").
 The LEARNED habits count every chance to respond, so a card players save for one moment looked unused, and activations and Special Summons on my own turn
 had no habit at all. PULL is measured instead: the computer is put in players' own turns, its score for the card is compared with its best other play, and
 the number here is what brings its use of that card at that moment to the players' share. It replaces the habit. Keys: a (activate), sp (Special Summon) or
 flip, ns (Normal Summon), set or setst (Set a monster, or a Spell or Trap), the card, and the moment (sitOf). Written by tools/pulls.mjs; never edit the block by hand. Guard AI169. */
// PULL:BEGIN
const PULL = {"edison":{"a|Allure of Darkness|Ie":750,"a|Beckoning Light|Tphase:draw":-1500,"a|Brionac, Dragon of the Ice Barrier|Msummon":30,"a|Card Trooper|Io":786,"a|Chaos Sorcerer|Msummon":48,"a|Charge of the Light Brigade|Ie":22,"a|Compulsory Evacuation Device|Tattack":-1500,"a|Deck Devastation Virus|Msummon":-1378,"a|Destiny HERO - Malicious|Ie":-962,"a|Destiny HERO - Malicious|Io":-1013,"a|Emergency Teleport|Mphase:main":-1386,"a|Enemy Controller|Tact":-1131,"a|Future Fusion|Ie":405,"a|Future Fusion|Io":986,"a|Geartown|Ie":-938,"a|Honest|Ie":404,"a|Icarus Attack|Tsummon":-1500,"a|Legacy of Yata-Garasu|Tact":-748,"a|Lyla, Lightsworn Sorceress|Ie":62,"a|Lyla, Lightsworn Sorceress|Msummon":125,"a|Monster Reincarnation|Ie":-1125,"a|Monster Reincarnation|Io":-1125,"a|Mystical Space Typhoon|Tphase:end":51,"a|Necro Gardna|Tact":-1500,"a|Necro Gardna|Tsummon":-1500,"a|Phoenix Wing Wind Blast|Tphase:draw":-1500,"a|Raigeki Break|Tact":-1500,"a|Raigeki Break|Tphase:draw":-1500,"a|Raigeki Break|Tsummon":-1500,"a|Reckless Greed|Tact":-1500,"a|Reckless Greed|Tphase:draw":-1500,"a|Salvage|Ie":-585,"a|Skyscraper|Ie":-750,"a|Spiritual Water Art - Aoi|Tphase:draw":474,"a|Stardust Dragon|Tact":1312,"a|Substitoad|Msummon":30,"a|Threatening Roar|Tact":-1500,"a|Threatening Roar|Tsummon":-966,"a|Trade-In|Ie":1500,"a|Trade-In|Io":1312,"a|Tragoedia|Ie":-240,"a|Tragoedia|Io":-448,"sp|Blackwing - Bora the Spear|Io":1375,"sp|Chaos Sorcerer|Ie":-704,"sp|Gladiator Beast Gyzarus|Ie":1500,"sp|Gladiator Beast Gyzarus|Io":1313,"sp|Gladiator Beast Heraklinos|Ie":1286,"sp|Test Tiger|Ie":-226},"goat":{"a|Abyss Soldier|Msummon":36,"a|Cold Wave|Ie":427,"a|Compulsory Evacuation Device|Tsummon":-1239,"a|Delinquent Duo|Ie":350,"a|Jar of Greed|Tact":-553,"a|Jar of Greed|Tphase:draw":-750,"a|Just Desserts|Io":-698,"a|Metamorphosis|Ie":-825,"a|Mirror Wall|Tphase:draw":-1050,"a|Monster Reincarnation|Ie":-1007,"a|Phoenix Wing Wind Blast|Io":-634,"a|Phoenix Wing Wind Blast|Tact":-1104,"a|Phoenix Wing Wind Blast|Tphase:draw":-1240,"a|Phoenix Wing Wind Blast|Tsummon":-1370,"a|Raigeki Break|Tsummon":-1500,"a|Reload|Mphase:main":-1154,"a|Ring of Destruction|Tsummon":-1500,"a|Royal Decree|Ie":-1004,"a|Royal Decree|Io":-970,"a|Secret Barrel|Io":-588,"a|Stamping Destruction|Io":60,"a|Stealth Bird|Mphase:main":-562,"a|United We Stand|Io":-576,"flip|Cyber Jar|Io":484,"flip|Golem Sentry|Io":306,"flip|Mystic Tomato|Io":-176,"flip|Needle Worm|Io":457,"flip|Nimble Momonga|Io":-334,"flip|Sangan|Ie":-304,"flip|Sangan|Io":-423,"flip|Sinister Serpent|Ie":-439,"flip|Sinister Serpent|Io":-192,"flip|Spirit Reaper|Io":-688,"flip|Stealth Bird|Io":95,"ns|Breaker the Magical Warrior|Ie":-104,"ns|Tribe-Infecting Virus|Ie":-537,"setst|Torrential Tribute|Ie":-20}};
// PULL:END
const PULL_KIND = { attack: 'attack', 'negate-summon': 'neg', 'after-summon': 'summon', activation: 'act', phase: 'phase' };
// the moment: Io / Ie, my free action with or without a monster of theirs on the field; M or T (my turn or theirs) and the kind of response window
function sitOf(g, me, pr) { if (pr.type === 'idle') return 'I' + (g.p[1 - me].m.some(Boolean) ? 'o' : 'e'); if (pr.type !== 'respond') return '';
  const w = PULL_KIND[windowKind(pr.text)]; return (g.tp === me ? 'M' : 'T') + w + (w === 'phase' ? ':' + (/^main|battle/.test(g.phase) ? 'main' : g.phase) : ''); }
function pullOf(g, me, k) { const m = /^(a|sp|flip|ns|set|setst):(\d+)/.exec(k[0]), P = m && PULL[playFmt()]; if (!P) return null;
  const c = findCard(g, +m[2]), v = c && P[m[1] + '|' + E().name(c) + '|' + sitOf(g, me, g.prompt)]; return v == null ? null : v; }
AI.sitOf = sitOf; AI.pulls = () => PULL;
const LEARN_W = 400, LEARN_HARD = 0.9, LEARN_FACEUP = 0.1;
function windowKind(t) { t = (t || '').replace(/\. [^?]* can activate (?:now|from your Graveyard)\./, '.'); /* a waiting effect's name isn't what happened (R-2487) */ return /attacking/.test(t) ? 'attack' : /Negate it\?/.test(t) ? 'negate-summon' : /summon/i.test(t) ? 'after-summon' : /was activated/.test(t) ? 'activation' : 'phase'; }
/* each format's brain learns only from its own players' duels (brain split step 2, 2026-12-01): LEARNED.edison, LEARNED.goat. An older
 mixed block (summon/respond at the top) still reads, for every format */
const NO_LEARNED = { summon: {}, respond: {} };
const learnedOf = () => { const f = playFmt(); return LEARNED[f] || (LEARNED.summon ? LEARNED : NO_LEARNED); };
AI.windowKind = windowKind; AI.learned = () => learnedOf();
function learnedSet(n) { const L = learnedOf(), x = L.summon[n] || L.gap && L.gap.summon[n]; return x ? x.set : -1; }   // gap: a softer pull where players split but the computer plays far from them (nightly sweep, 2026-12-13)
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
/* Royal Oppression against a Graveyard effect that can come back (a Discord report, 2026-12-11, Edison: "Sim activates Royal Oppression
 effect against Vayu effect until it no longer can"). A Summon made by a resolving effect can't be negated, so Oppression can only negate
 the effect, and Blackwing - Vayu stays in the Graveyard to try again next turn: each 800 LP buys one turn, not the card. So it counts the
 next payment too, and stops paying once that would leave it under OPP_FLOOR. Stay alive (mustDo) still negates a Summon that would
 lose the duel, except Vayu's (R-1880). Every level: a card rule. */
const OPP_FLOOR = 3000;
function oppressionLoop(g, me) {
  const L = g.chain && g.chain[g.chain.length - 1]; if (!L || L.p === me || !L.c || L.c.zone !== 'gy') return 0;
  // Vayu: never, whatever the Life Points (the same player, 2026-12-13: "Vayu can just activate again")
  if (E().name(L.c) === 'Blackwing - Vayu the Emblem of Honor') return -20000;
  const after = g.p[me].lp - 800; return after < OPP_FLOOR ? -20000 : -440;
}
/* Cards the computer barely used (from players' duels, 2026-12-28):
   - Heavy Storm with no attacker of mine: R2c holds it back for 1 Set card, but once it takes 2 or more cards more than it costs me, players use it on
     78 to 90% of those turns and the computer on 25%.
   - Gold Sarcophagus: the lookahead counted the banished card as gone, so it was used on 10% of turns against players' 86%, and any card was fetched. The
     card it brings back counts now, and GOLD is what players fetch, by how often they take it when it's in the Deck.
   - Dust Tornado and Ojama Trio: a habit counted over every chance in a turn reads as "never". Players wait for one moment: the opponent's End Phase for
     Dust Tornado (39% of End Phases, under 7% in their Main Phases), their Draw Phase for Ojama Trio (33%). There, playing it costs nothing
     that waiting would keep, so its worth on the field is given back. Dust Tornado waits for a card Set that very turn, with 1 or 2 cards there
     (59 to 66%, against 8 to 15% on older Sets), and takes that card, which can't answer. Ojama Trio goes sooner with a burn Trap behind it (64%, against 39%).
     Guard AI164. */
const GOLD = { 'Necroface': 0.78, 'Judgment Dragon': 0.7, 'Future Fusion': 0.6, 'Lonefire Blossom': 0.47, 'Obelisk the Tormentor': 0.46, 'Exodia the Forbidden One': 0.45, 'Alien Ammonite': 0.4,
  'Fortune Lady Light': 0.26, 'Rescue Cat': 0.25, 'Archlord Kristya': 0.24, 'Skill Drain': 0.24, 'XX-Saber Faultroll': 0.22, 'Miracle Fusion': 0.21, 'Black Whirlwind': 0.2, 'Dark Armed Dragon': 0.18, "Dragon's Mirror": 0.16 };
function goldWorth(g, c) { const n = E().name(c); return Math.max(GOLD[n] ? 1500 + 1500 * GOLD[n] : 0, Math.min(cardValue(g, c), 1500)); }
function goldPick(g, me) { let b = null, v = 0; for (const c of g.p[me].deck) { const w = goldWorth(g, c); if (w > v) { v = w; b = c; } } return b && { c: b, v }; }
function stormGain(g, me, c) { return massST(c) === 'all' && g.phase === 'main1' ? stCount(g, 1 - me) - stCount(g, me, c) + freedAttacks(g, me) : 0; }
const STORM_GO = 500, MOMENT_GO = 700, OJAMA_BURN = ['Just Desserts', 'Secret Barrel'];
const MOMENT = { 'Dust Tornado': 'end', 'Ojama Trio': 'draw' };
function freshSets(g, me) { return g.tp === me ? [] : g.p[1 - me].st.filter(c => c && c.pos === 'set' && c.turnIn === g.turnNo); }
function atMoment(g, me, c) { const n = c && E().name(c); if (!c || g.tp === me || c.zone !== 'st' || MOMENT[n] !== g.phase) return 0;
  if (n === 'Dust Tornado') return stCount(g, 1 - me) <= 2 && freshSets(g, me).length ? MOMENT_GO : 0;
  return MOMENT_GO + ([...g.p[me].st, ...g.p[me].hand].some(x => x && OJAMA_BURN.includes(E().name(x))) ? 600 : 0); }
/* Cards the computer spent too early (from players' duels, 2026-12-28, Goat): it used Snatch Steal on 80% of the turns it could, players on 44%; Premature
   Burial 86% against 37%. What players wait for is the target:
   - Snatch Steal: a face-up monster with 1500+ ATK that beats my best one (57 to 76%); on weaker or matched ones they hold it (11 to 36%).
   - Premature Burial: a 2000+ ATK monster in the Graveyard (51 to 58%), or a 1500+ one that beats their best when nothing of mine does (53%); else 20 to 36%.
   Holding is a cost and not a ban, so a play that wins the duel still goes ahead. Guard AI165. */
const HOLD_COST = 1500, topAtk = (g, cs) => cs.reduce((m, c) => Math.max(m, E().atk(g, c) || 0), 0);
/* Spells and Traps the computer Set too often (from players' duels, 2026-12-28): it Set about 90% of what it could in Edison whatever was already there. Players
   Set the first Mirror Force on 67% of turns and hold the next one more often than not, since Heavy Storm takes them all; Mystical Space Typhoon they keep in the
   hand. SET_HOLD (tools/opening_sets.mjs) lists each card by how many are already on the field. Not held when their monsters could finish me next turn. Guard AI166. */
const SET_HOLD_COST = 700;
function holdSet(g, me, c) { const n = c && E().name(c), h = (SET_HOLD[goat() ? 'goat' : 'edison'] || {})[n]; if (!h || c.zone !== 'hand' || !h.includes(String(Math.min(3, g.p[me].st.filter(Boolean).length)))) return false;
  if (n === 'Mystical Space Typhoon' && g.p[1 - me].st.some(x => x && x.pos === 'set') && !g.p[me].m.some(x => x && x.pos === 'atk' && (E().atk(g, x) || 0) >= GOOD_ATK)) return false; // R2c (Zack): no attacker, Set it and wait
  return g.p[1 - me].m.reduce((t, x) => t + (x && x.pos !== 'set' ? E().atk(g, x) || 0 : 0), 0) < g.p[me].lp; }
function tooEarly(g, me, c) { const n = c && E().name(c); if (n !== 'Snatch Steal' && n !== 'Premature Burial') return false;
  const up = p => g.p[p].m.filter(x => x && x.pos !== 'set'), mine = topAtk(g, up(me).filter(x => x.pos === 'atk')), theirs = topAtk(g, up(1 - me));
  if (n === 'Snatch Steal') return theirs < 1500 || theirs <= mine;
  const best = Math.max(0, ...g.p[me].gy.filter(x => { const d = x && E().data(x); return d && d.k !== 'spell' && d.k !== 'trap'; }).map(x => parseInt(E().data(x).atk, 10) || 0));
  return best < 2000 && !(best >= 1500 && best > theirs && mine <= theirs); }
function principleBias(g, me, k) {
  const pr = g.prompt, [a, b] = k[0].split(':');
  if (a === 'setst' && pr.type === 'idle' && holdSet(g, me, findCard(g, +b))) return -SET_HOLD_COST;
  if (a === 'a' && pr.type === 'idle' && g.tp === me && (g.phase === 'main1' || g.phase === 'main2')) { const c = findCard(g, +b);
    if (c && E().name(c) === 'Gold Sarcophagus') { const t = goldPick(g, me); return t ? t.v * HANDKEEP : 0; }
    if (c && c.zone === 'hand' && stormGain(g, me, c) >= 2) return STORM_GO;
    if (tooEarly(g, me, c)) return -HOLD_COST; }
  if (a === 'a' && pr.type === 'respond') { const c = findCard(g, +b), v = atMoment(g, me, c); if (v) return v;
    if (c && g.tp !== me && c.zone === 'st' && MOMENT[E().name(c)] && /standby|main|end/.test(g.phase) && windowKind(pr.text) === 'phase') return -MOMENT_GO; } // not its moment: players use it there 3 to 15% of the time
  // with a Set open it costs more: a face-up 1000 ATK monster with nothing to do is only a target, a Set one is a wall
  if (a === 'ns' && pr.type === 'idle' && wastedSummon(g, me, +b)) return -SUMMON_FX_COST * (pr.opts.some(o => o.kind === 'set' && o.u === +b) ? 2 : 1);
  if (a !== 'a') return 0;
  { const c = findCard(g, +b); if (c && E().name(c) === 'Super Rejuvenation') { const n = dragonDraws(g, me); if (n) return 700 * n; } }
  const c = findCard(g, +b); if (!c) return 0; const d = E().data(c) || {}, R = rolesOf(d.n);
  if (pr.type === 'idle' && g.tp === me && d.k === 'spell' && pr.opts.some(o => o.kind === 'ns' || o.kind === 'set') && OPTION_ROLES.some(r => R.has(r))) return R.has('draw') ? 600 : 200; // a draw shows new cards before the summon is chosen
  // a draw Spell on my own turn is played, summon or not (2026-12-01: with only Trade-In and a Blue-Eyes it can't summon, Intermediate ended
  // its turn): the drawn cards are imagined in the lookahead and score low and unsteady, so the draw gets its card's worth here
  if (pr.type === 'idle' && g.tp === me && (g.phase === 'main1' || g.phase === 'main2') && d.k === 'spell' && R.has('draw')) return 600;
  if (pr.type === 'respond' && d.n === 'Royal Oppression') { const v = oppressionLoop(g, me); if (v) return v; }
  /* Test Tiger is played for its tag-out: Tribute it to shuffle a Gladiator Beast back and bring one from the Deck as if a Gladiator
   Beast summoned it (Darius into another, Bestiari's pop). The quick board count scores 2 cards for 2 and keeps the 300 DEF wall
   instead (a player's report R-1861, 2026-12-16, Edison Tournament: "does not use this card effectively"). Every player tags out. Guard AI100. */
  if (d.n === 'Test Tiger' && c.zone === 'm' && c.ctrl === me && g.p[me].deck.some(x => /^Gladiator Beast /.test(E().name(x)))) return 1000;
  if (pr.type === 'respond' && g.tp !== me && d.k === 'trap') {
    const w = windowKind(pr.text);
    if (R.has('hand_disruption')) return 400;
  }
  return 0;
}
/* strong: 1 (a level setting; 2026-12-05, Edison Tournament): where players rated 1250+ in this format agree 75%+ (LEARNED.<fmt>.strong,
 written by the nightly sweep), that pattern replaces the all-player one, weighted by the setting (strong: 1.5 = 1.5x). Strong players
 hold Reckless Greed, Necro Gardna and Call of the Haunted for the right window and Set Dandylion; the computer did the opposite. */
const strongOf = (kind, n) => { const S = learnedOf().strong; return S && S[kind] ? S[kind][n] : null; };
function learnedBias(g, me, k, L) {
  if (L && L.noHabit || g.prompt.type === 'respond' && k[0][0] === 'a' && atMoment(g, me, findCard(g, +k[0].split(':')[1]))) return 0; // chainOrLose: how often players use a card says nothing once the card is about to be destroyed
  { const v = pullOf(g, me, k); if (v != null) return v; }
  const pr = g.prompt, [a, b] = k[0].split(':'), sw = L && L.strong ? L.strong : 0;
  const tilt = s => LEARN_W * (2 * s - 1); // +W at 100%, 0 at 50%, -W at 0%
  if (pr.type === 'idle' && (a === 'set' || a === 'ns')) {
    const c = findCard(g, +b), here = c ? laterShare(g, me, E().data(c).n) : 0; // what players do in this very situation comes before the card's overall habit
    if (here && pr.opts.some(o => o.u === +b && o.kind === (a === 'set' ? 'ns' : 'set'))) return 0; // laterSet does it
    const st = sw && c ? strongOf('summon', E().data(c).n) : null;
    if (st) { if (!pr.opts.some(o => o.u === +b && o.kind === (a === 'set' ? 'ns' : 'set'))) return 0; return sw * Math.min(0, a === 'set' ? tilt(st.set) : -tilt(st.set)); }
    const s = c ? learnedSet(E().data(c).n) : -1; if (s < 0) return 0;
    if (!pr.opts.some(o => o.u === +b && o.kind === (a === 'set' ? 'ns' : 'set'))) return 0; // only when both were open
    // only the less popular of the two loses ground (2026-12-01): a bonus on the popular one also lifted it over every other play
    // (a face-up Breaker went ahead of Graceful Charity, against the draw-first principle)
    return Math.min(0, a === 'set' ? tilt(s) : -tilt(s));
  }
  if (pr.type === 'respond' && a === 'a') {
    if (g.tp !== me && windowKind(pr.text) === 'attack' && (findCard(g, +b) ? E().name(findCard(g, +b)) : '') === 'Book of Moon') return 0; // the habit counts every small attack; per turn players use it on 32 to 40% (AI165)
    const c = findCard(g, +b), key = c && E().data(c).n + '@' + windowKind(pr.text), st = sw && key ? strongOf('respond', key) : null;
    if (st) return sw * tilt(st.use);
    const Lf = learnedOf(), x = c && (Lf.respond[key] || Lf.gap && Lf.gap.respond[key]);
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
AI.setTimeCap = ms => { TIME_CAP = ms > 0 ? ms : Infinity; };
AI._fieldOnly = fieldOnly; // tests only
AI._levels = LEVELS; // the level settings, for the strength tests in build/
/* Per-format changes to a level. Edison's Advanced keeps its first settings (a full move of lookahead), which already sat
 well between Intermediate and Tournament there; Goat's Advanced looks deeper only on its best few plays. */
/* Edison's Tournament re-checks its best 3 plays one move deeper, not 6 (2026-11-27): scoring every line at the end of
 the turn made each line dearer, and 3 kept the thinking time within about 1.5x of before while it still won more. */
/* New levels on trial (brain split step 6, 2026-12-01): 'new-<level>' plays the format brain's newLevels[<level>] (keys it leaves out
 come from the old level of that name). Tests and the ladder tool use these names; players only ever see the four in AI.LEVELS. */
const levelOf = name => {
  if (typeof name === 'string' && name.includes('+')) { const [base, ...kv] = name.split('+'); return { ...levelOf(base), ...Object.fromEntries(kv.map(x => { const [k, v] = x.split('='); return [k, isNaN(+v) ? v : +v]; })) }; } // tests: a level with settings on top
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
  /* a Token I gave them (Ojama Trio) counts on their field at 15%, like a monster on loan, since the core lists me as its owner. So an attack on
   a Sheep Token looked better than one on an Ojama Token, which also deals 300 damage (a player's report R-2357, 2026-12-23, Goat Tournament).
   An attack that destroys such a Token gets the rest of its worth. The board's own value stays, so playing Ojama Trio isn't scored any lower. Guard AI125. */
  if (tu !== 'd') { const t = findCard(g, +tu); if (t && t.pos !== 'set' && t.owner === me && (E().data(t) || {}).k === 'token' && E().atk(g, a) > (t.pos === 'atk' ? E().atk(g, t) : E().def(g, t))) b += cardValue(g, t, true) * 0.85; }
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
  for (const P of g.p) { for (const c of P.gy) add(c); for (const c of [...P.ban, ...P.m, ...P.st, P.fz]) if (c && c.pos !== 'set') add(c); }
  return n;
}
const LIMITS = {};
function cardLimit(name) {
  const k = (E().format ? E().format() : 'edison') + ':' + name; if (k in LIMITS) return LIMITS[k];
  let b = 3; const id = trapId(name); if (id != null) { const d = E().data({ id }); if (d && d.b in LIMIT) b = LIMIT[d.b]; }
  return (LIMITS[k] = b);
}
function readGuess(g, me, TG, top) {
  const B = brainOf(E().format ? E().format() : 'edison'), seen = theirSeen(g, me), out = new Map();
  for (const [n, w] of (TG && TG.cards) || []) out.set(n, (out.get(n) || 0) + w);
  for (const d of B.deckTraps || []) if ((d.sig || []).some(n => seen.has(n))) for (const [n, w] of d.cards) out.set(n, (out.get(n) || 0) + w);
  let before = 0, after = 0; const cards = [];
  const gone = []; for (const [n, w] of out) { const max = cardLimit(n); before += w; if (!max) continue; const left = Math.max(0, max - (seen.get(n) || 0)); if (!left) gone.push(n); const w2 = w * left / max; after += w2; if (w2 > 0) cards.push([n, w2]); }
  const q = TG ? TG.q : 0.3;
  const share = before ? Math.min(1, after / before) : 1;
  // only the 5 likeliest Traps are played out (each guess is a line per checked play); the rest stay in q's share (2026-12-02: Goat's
  // 8-Trap list left no allowance for any check at all, so Jinzo first and Black Luster Soldier first tied, rubric G-SEQ-1)
  cards.sort((a, b) => b[1] - a[1]); cards.length = Math.min(cards.length, top || 5); // guessTop: Edison's 6th guess is Starlight Road (2026-12-05)
  return cards.length ? { q: q * share, cards, share, gone } : { q: 0, cards: [], share: 0, gone };
}
/* Score every candidate the way level L sees it (no slips, no noise). Guesses at hidden cards: the first guess always;
 more guesses (samples) only for a line that drew or searched, the only lines where my Deck order changes the result. */
const STEAL = /take control/i;
// my card on the chain, still choosing its target, takes control of it: Snatch Steal's question says "to equip", not "take control" (R-2845)
const stealing = (g, pr) => { const L = (g.chain || [])[(g.chain || []).length - 1]; return STEAL.test(pr.text || '') || /to equip/i.test(pr.text || '') && !!L && L.p === pr.p && !!L.c && STEAL.test(cardText(E().data(L.c))); };
const GYBANISH = /banish 1 card from your opponent's (?:GY|Graveyard)|target 1 card in your opponent's (?:GY|Graveyard); banish|remove from play 1 card in your opponent's Graveyard/i;
function pointlessGyBanish(g, me, c) {
  if (!c || c.zone !== 'hand') return false; const d = E().data(c); if (!d || !GYBANISH.test(cardText(d))) return false;
  const GV = brainOf(brainKey()).gyValue || {};
  if (g.p[1 - me].gy.some(x => { const e = E().data(x); if (!e) return false; const R = rolesOf(e.n); return GV[e.n] || R.has('gy_effect') || R.has('recursion') || R.has('boss') || CHAOS.has(e.n); })) return false;
  const F = (brainOf(brainKey()).gyFuel || {}).users || []; return !g.p[me].hand.some(x => F.includes(E().data(x).n));
}
/* Book of Moon and Enemy Controller at a pointless moment (Discord reports, 2026-12-06: Goat, "activate it at a random time, without
 any advantage"; Edison Frogs, Enemy Controller "regardless of its usefulness"). The lookahead scores their face-down monster at a flat
 hidden value and stops at my next free action, so flipping or switching their monster looked like a gain at any moment, though they
 just switch it back next turn. These are used only when the switch does something now: on their turn, in answer to an attack, a summon,
 an effect of theirs or at the start of their Battle Phase; on my turn, in Main Phase 1 or the Battle Phase when a monster of mine can
 then attack over it (Enemy Controller: or take it). Every level and the Hint. */
const FLIPDOWN = /(?:target|select) 1 face-up monster(?:[^.]*(?:to|into) face-down Defense Position|; Set it)/i, SWITCHPOS = /change that target's battle position/i;
function idleHandTrap(c) { const d = c && c.zone === 'hand' && E().data(c); return !!d && d.k !== 'spell' && d.k !== 'trap' && rolesOf(d.n).has('hand_trap') && (+d.atk || 0) <= 1000; }
/* Press an open field (Zack, 2026-12-07, watching Intermediate: the player had one face-down monster and no backrow, and the computer
 switched Sangan and its other monster to Defense and passed; "should attack with sangan". His picks: a monster that pays off when it
 dies attacks if the computer can afford it, other monsters attack when they survive a flip (1500+ ATK), and passive turns are not an
 Intermediate mistake). When their field is only face-down monsters and they have no Spells or Traps, these attackers attack at every
 level: floaters and searchers with a Graveyard effect (Sangan, Witch, Mystic Tomato) when my LP stays above PRESS_LP after the worst
 bounce-back from a 2000 DEF wall, and any other face-up Attack Position monster with PRESS_ATK or more. With no monsters and
 no Spells or Traps on their side, every Attack Position monster attacks (free damage). */
const PRESS_ATK = 1500, PRESS_WALL = 2000, PRESS_LP = 1000;
function pressAttackers(g, me) {
  const op = 1 - me, theirs = g.p[op].m.filter(Boolean);
  if (theirs.some(c => c.pos !== 'set') || stCount(g, op) > 0) return [];
  const done = g.atkd && g.atkd.t === g.turnNo ? g.atkd.u : [], lp = g.p[me].lp;
  return g.p[me].m.filter(c => { if (!c || c.pos !== 'atk' || done.includes(c.u)) return false; if (!theirs.length) return true; /* an open field: free damage */ const a = E().atk(g, c) || 0, R = rolesOf(E().data(c).n);
    if (theirs.every(t => known(t) && (E().def(g, t) || 0) > a)) return false; // nothing here but Set monsters it knows it can't beat (AI176)
    const dies = R.has('floater') || (R.has('searcher') && R.has('gy_effect'));
    return dies ? lp - Math.max(0, PRESS_WALL - a) > PRESS_LP : a >= PRESS_ATK; });
}
AI.pressAttackers = pressAttackers;
/* Lethal with a position switch (a player's report, Discord 2026-12-08: "have the sim calculate how much attack is needed for lethal, it
 had a necro gardna that it randomly put in defense, and had it left it in attack it would have killed me"). Gorz beat Thestalos and
 Honest attacked directly for 1400 of the player's 1700 LP; Necro Gardna's 600 was the rest, but it sat in Defense Position and the
 switch to Attack was struck as pointless because Necro beat nothing on their field. paperLethal counts the damage on paper: their
 monsters are each beaten by the weakest attacker that can (a face-down one needs 1800 ATK, as greedyBattle attacks one), battle
 damage from their Attack Position monsters counts, and every attacker left over attacks directly. switchLethal: switching my face-up
 Defense Position monsters to Attack makes lethal that isn't there without them; checked by playing the switches and the battle out.
 Every player makes that switch (must-do, every level; guard AI66). */
/* The Shadow Realm's Sanctuary rule (cfg.ward, 2026-12-26): the first battle damage each player takes is 0. While the other player's is
 still to come, the smallest hit goes first, at every level, and a win on paper counts without that hit. The computer opened with its
 biggest monster and wasted it: 900 and 3000 ATK against 3000 Life Points never won. Duels without the rule are unchanged. Guard AI142. */
const WARD = new WeakMap();
function wardLeft(g, p) { if (!g.cfg || !g.cfg.ward || !E().wardLeft) return false;
  const n = g.history ? g.history.length : -1; let c = WARD.get(g); if (!c || c.n !== n) WARD.set(g, c = { n, v: [] });
  return c.v[p] != null ? c.v[p] : (c.v[p] = E().wardLeft(g, p)); }
const wardCut = (g, p, hits) => { const h = hits.filter(x => x > 0); return h.length && wardLeft(g, p) ? Math.min(...h) : 0; };   // what the rule takes off these hits
function hitOf(g, o) { const a = findCard(g, o.u), t = o.t == null ? null : findCard(g, o.t), v = a ? E().atk(g, a) || 0 : 0; return !t ? v : t.pos === 'atk' ? v - (E().atk(g, t) || 0) : 0; }
function wardFirst(g, me, pick) {   // the same attack, made by the monster that wastes the least
  const pr = g.prompt; if (!pick || !g.cfg || !g.cfg.ward || pr.type !== 'idle' || g.tp !== me || g.phase !== 'battle' || !/^atk:/.test(pick[0])) return pick;
  const o0 = pr.opts.find(o => o.key === pick[0]); if (!o0 || hitOf(g, o0) <= 0 || !wardLeft(g, 1 - me)) return pick;
  const low = pr.opts.filter(o => o.kind === 'atk' && o.t === o0.t && hitOf(g, o) > 0).sort((a, b) => hitOf(g, a) - hitOf(g, b))[0];
  return low && hitOf(g, low) < hitOf(g, o0) ? [low.key] : pick;
}
function paperLethal(g, me, extra) {
  const op = 1 - me, done = g.atkd && g.atkd.t === g.turnNo ? g.atkd.u : [];
  const att = g.p[me].m.filter(c => c && !done.includes(c.u) && (c.pos === 'atk' || (extra && extra.includes(c)))).map(c => E().atk(g, c) || 0).sort((a, b) => a - b);
  const tg = g.p[op].m.filter(Boolean).map(t => t.pos === 'set' ? { v: known(t) ? E().def(g, t) || 0 : 1799, d: false } : t.pos === 'atk' ? { v: E().atk(g, t) || 0, d: true } : { v: E().def(g, t) || 0, d: false }).sort((a, b) => b.v - a.v);
  let dmg = 0; const hits = [];
  for (const t of tg) { const i = att.findIndex(a => a > t.v); if (i < 0) return false; const a = att.splice(i, 1)[0]; if (t.d) { dmg += a - t.v; hits.push(a - t.v); } }
  const all = dmg + att.reduce((x, a) => x + a, 0); return all >= g.p[op].lp && all - wardCut(g, op, hits.length ? hits : att) >= g.p[op].lp;
}
function switchOpts(g, me) { const pr = g.prompt; if (!pr || pr.type !== 'idle' || pr.p !== me) return [];
  return (pr.opts || []).filter(o => /^pos:/.test(o.key) && /Attack/.test(o.label || '')).map(o => [o, findCard(g, o.u)]).filter(([, c]) => c && c.ctrl === me && c.pos === 'def'); }
function lethalBattle(h, me) { // play my Battle Phase the paper way: biggest direct attack first, else the weakest attacker that beats their strongest monster
  for (let n = 0; n < 14 && h.prompt && h.winner == null && h.prompt.p === me && h.prompt.type === 'idle' && h.tp === me; n++) {
    const pr = h.prompt;
    if (h.phase === 'main1') { const sw = switchOpts(h, me)[0]; if (sw) { E().act(h, [sw[0].key]); rollout(h, me, true); continue; } if (!pr.opts.some(o => o.key === 'bp')) break; E().act(h, ['bp']); rollout(h, me, true); continue; }
    if (h.phase !== 'battle') break;
    const at = pr.opts.filter(o => o.kind === 'atk'); let best = null;
    const dir = at.filter(o => o.t == null).sort((a, b) => (E().atk(h, findCard(h, b.u)) || 0) - (E().atk(h, findCard(h, a.u)) || 0))[0];
    if (dir) best = dir.key;
    else { const val = t => t.pos === 'set' ? (known(t) ? E().def(h, t) || 0 : 1799) : t.pos === 'atk' ? E().atk(h, t) || 0 : E().def(h, t) || 0;
      const kills = at.filter(o => o.t != null).map(o => [o, E().atk(h, findCard(h, o.u)) || 0, val(findCard(h, o.t))]).filter(x => x[1] > x[2]).sort((a, b) => b[2] - a[2] || a[1] - b[1]);
      if (kills.length) best = kills[0][0].key; }
    E().act(h, best ? wardFirst(h, me, [best]) : ['endbp']); rollout(h, me, true);
  }
  return h.winner === me || h.p[1 - me].lp <= 0;
}
function switchLethal(g, me, cands) {
  if (g.tp !== me || g.phase !== 'main1' || !canBattle(g)) return null;
  const sw = switchOpts(g, me).filter(([o]) => cands.some(k => k[0] === o.key)); if (!sw.length) return null;
  if (paperLethal(g, me, []) || !paperLethal(g, me, sw.map(x => x[1]))) return null;
  sw.sort((a, b) => (E().atk(g, b[1]) || 0) - (E().atk(g, a[1]) || 0));
  let h; try { h = play(g, me, [[sw[0][0].key]]); rollout(h, me, true); const ok = lethalBattle(h, me); drop(h); return ok ? [sw[0][0].key] : null; } catch (e) { if (h) drop(h); return null; }
}
/* Free attacks (a player's report, Discord 2026-12-08: "sometimes the sim doesnt attack my monsters, I get that attacking my treeborn may
 not be worth it, but I feel like it should"). With no Spells or Traps on their side, a face-up monster that my Attack Position monster
 beats in battle is attacked, at every level: the most valuable one, by the weakest attacker that beats it. Not a monster that can't be
 destroyed by battle or that punishes being attacked (Marshmallon, Spirit Reaper). Guard AI67. */
const NOFREE = /cannot be destroyed by battle|is not destroyed as a result of battle|is attacked|when this card is targeted for an attack|battle damage .{0,40}is inflicted to (?:its|the) (?:controller|attacker)/i;
// R-1985. Forced battle choices bypass scored ties. Use only public positions.
function attackChoice(g, opts) {
  const first = opts[0];
  if (!(g.yv >= 11) || !first || first.t == null) return first;
  const blind = opts.filter(o => {
    const t = findCard(g, o.t);
    return o.u === first.u && t && t.pos === 'set' && !known(t);
  });
  return blind.length > 1 && blind.includes(first) ? blind[Math.floor(Math.random()*blind.length)] : first;
}
function clearsDefense(a, t) {
  if (!a || !t || a.negated) return false;
  const n = E().name(a);
  return t.pos === 'def' && n === 'Ninja Grandmaster Sasuke' ||
    t.pos === 'set' && /^Mystic Swordsman LV[246]$/.test(n);
}
// R-2173. An exposed Gigantes isn't a free removal if destroying it
// wipes our protection. Only use visible cards and our own back row.
function costlyGigantes(g, me, t) {
  if (!t || t.pos !== 'def' || t.negated || g.p[me].lp>2000 || E().name(t) !== 'Gigantes' ||
      playFmt() !== 'goat' || stCount(g, 1-me) || stCount(g, me) < 2) return false;
  const mine=g.p[me];
  return mine.st.some(c=>c && c.pos==='set' && E().data(c).k==='trap') &&
    !g.p.some(p=>p.st.some(c=>c && c.pos!=='set' && !c.negated &&
      ['Macro Cosmos','Dimensional Fissure'].includes(E().name(c)))) && !paperLethal(g,me);
}
/* Cyber Valley (a player's report R-2228, 2026-12-22, Edison Tournament: the computer had 3 big attackers against a lone Cyber Valley for turns
 and never attacked, then lost). It answers an attack by leaving, drawing 1 and ending the Battle Phase, so the scoring called the attack a
 loss. Left alone it stalls every turn, or draws 2, so a player attacks it: last, once nothing else is worth attacking, with the biggest
 attacker in case the effect isn't used. Only their Set cards can punish that, so a face-up card (Call of the Haunted there) doesn't hold it
 back; into Set cards it follows R2b: unless behind. Set monsters are left to the scoring. Guard AI102. */
function valleyAttack(g, me) { // [attacker, Cyber Valley] or null
  const op = 1 - me, a = c => E().atk(g, c) || 0; if (g.tp !== me || !canBattle(g) || !g.p[op].m.some(t => t && t.pos !== 'set' && !t.negated && E().name(t) === 'Cyber Valley')) return null;
  if (g.p[op].st.some(c => c && c.pos === 'set') && behind(g, me)) return null;
  const done = g.atkd && g.atkd.t === g.turnNo ? g.atkd.u : [], mine = g.p[me].m.filter(c => c && c.pos === 'atk' && !done.includes(c.u) && a(c) > 0).sort((x, y) => a(y) - a(x));
  const theirs = g.p[op].m.filter(Boolean), valley = t => t.pos !== 'set' && E().name(t) === 'Cyber Valley';
  if (!mine.length || theirs.some(t => !valley(t) && (t.pos === 'set' || a(mine[0]) > (t.pos === 'atk' ? a(t) : E().def(g, t) || 0)))) return null;
  return [mine[0], theirs.find(valley)];
}
/* A monster that keeps what it destroys (Goyo Guardian) gets the best monster it can take, and a weaker attacker clears the rest (a player's
 report R-2458, 2026-12-24, Edison Tournament: Vayu destroyed Treeborn Frog and Goyo Guardian a Fluff Token). Only when as many of their
 monsters still fall. A Token can't be taken. fs: the free attacks, as [option, attacker, target]. Guard AI137. */
const TAKES = /destroy(?:s|ed) (?:an opponent's|a) monster by battle[^.]*[:,]\s*you can Special Summon that monster/i;
function takerAttack(g, me, fs, val) {
  if (!g.p[me].m.some(c => !c)) return null;
  const atk = c => E().atk(g, c) || 0, uniq = a => [...new Set(a)], as = uniq(fs.map(x => x[1])), ts = uniq(fs.map(x => x[2]));
  const falls = (A, T) => { const a = A.map(atk).sort((x, y) => x - y); let n = 0; for (const v of T.map(val).sort((x, y) => x - y)) { while (a.length && a[0] <= v) a.shift(); if (!a.length) break; a.shift(); n++; } return n; };
  const all = falls(as, ts), takes = fs.filter(([, a, t]) => !a.negated && E().data(t).k !== 'token' && TAKES.test(cardText(E().data(a)))).sort((x, y) => cardValue(g, y[2], true) - cardValue(g, x[2], true));
  return takes.find(([, a, t]) => 1 + falls(as.filter(x => x !== a), ts.filter(x => x !== t)) >= all) || null;
}
/* A monster that takes its attacker with it (D.D. Warrior Lady, Neo-Spacian Grand Mole, HTS Psyhemuth): attacking it with something worth more
 is a trade, not a free attack, so the lookahead decides (R-2823, guard AI172). */
const TAKESBACK = /battles? (?:with )?(?:an?|your) (?:opponent's )?monster[^.]*?you can (?:banish|return|remove)\b/i;
const badTrade = (g, a, t) => !t.negated && t.pos !== 'set' && TAKESBACK.test(cardText(E().data(t))) && cardValue(g, a, true) > cardValue(g, t, true);
AI.badTrade = badTrade;
function freeAttack(g, me, cands) {
  const op = 1 - me, pr = g.prompt; if (g.tp !== me || g.phase !== 'battle' || stCount(g, op) > 0) return null;
  const val = t => t.pos === 'atk' ? E().atk(g, t) || 0 : E().def(g, t) || 0;
  if (g.yv >= 11) {
    const clear = attackChoice(g, pr.opts.filter(o => o.kind === 'atk' && o.t != null &&
      cands.some(k => k[0] === o.key) && clearsDefense(findCard(g,o.u),findCard(g,o.t))));
    if (clear) return [clear.key];
  }
  const fs = (pr.opts || []).filter(o => o.kind === 'atk' && o.t != null && cands.some(k => k[0] === o.key)).map(o => [o, findCard(g, o.u), findCard(g, o.t)])
    .filter(([, a, t]) => a && t && t.pos !== 'set' && a.pos === 'atk' && (E().atk(g, a) || 0) > val(t) && !costlyGigantes(g,me,t) && !NOFREE.test(cardText(E().data(t))) && !badTrade(g, a, t)), take = takerAttack(g, me, fs, val); if (take) return [take[0].key];
  const k = fs.sort((x, y) => cardValue(g, y[2], true) - cardValue(g, x[2], true) || (E().atk(g, x[1]) || 0) - (E().atk(g, y[1]) || 0))[0];
  return k ? [k[0].key] : null;
}
// in Main Phase 1, a free attack waiting on the board takes the computer to the Battle Phase (the lookahead scored ending the turn 2 above it:
// a Treeborn Frog that comes back is worth nothing to it)
/* Habits (auditor's build plan Part C, Zack 2026-12-10: "yes"): five things no good player does, found in players' saved duels (notes/sessions/
 auditor/FINDINGS.md, finding 4). Only for a level with habits: 1 (Advanced and Tournament). Guards AI87 to AI91.
 1. No Battle Phase without an attack: it enters only when, looking into the Battle Phase, an attack beats ending it (8 to 11% of its
    entries had no attack; players 1 to 2%).
 2. No position change for a tie: a change needs a real gain (POS_MARGIN) (3 times as many as players).
 3. Set Spells and Traps after battle (its own setting, setAfter: Edison only until the auditor counts Goat): a card Set now can't be used
    this turn anyway, so when it will really battle (battleWorth), battle first and Set in Main Phase 2 (Edison top players 66%, computer 21%).
 4. Summon before battle: a summon scored about as well as the Battle Phase goes first, so the new monster can attack too (Goat: 13% of
    its summons after battle, players 4%).
 5. Exact ties go the way players order plays (habitRank): draws and searches, then summons, then attacks, then Sets (Traps before Spells). */
const POS_MARGIN = 15, SUMMON_FIRST = 60;
function habitRank(g, k) {
  const [a, b] = String(k[0]).split(':'), c = b != null ? findCard(g, +b) : null, d = c && E().data(c);
  if (a === 'a' && d && /draw \d* ?cards?|add (?:1|one|up to \w+)[^.]*from your Deck to your hand/i.test(cardText(d))) return 5;
  if (['ns', 'sp', 'set', 'flip'].includes(a)) return 4;
  if (a === 'atk') return 3;
  if (a === 'setst') return d && d.k === 'trap' ? 2 : /Quick-Play/i.test(d && (d.sub || '') || '') ? 0.5 : 1;
  return 0;
}
// a look into the Battle Phase (rule 1): does an attack score better than ending it?
function battleWorth(g, me, L) {
  let h; try {
    h = E().clone(g); hide(h, me); E().act(h, ['bp']);
    for (let i = 0; i < 12 && h.prompt && !(h.prompt.type === 'idle' && h.prompt.p === me); i++) E().act(h, [h.prompt.type === 'respond' ? 'pass' : defaultAnswer(h, h.prompt)[0]]);
    if (!h.prompt || h.prompt.type !== 'idle' || h.phase !== 'battle') return true; // can't tell: leave it to the scores
    // every Battle Phase play counts, not only attacks: a card that only works there is a reason to enter (auditor, 2026-12-10)
    const cs = candidates(h, h.prompt).filter(k => !/^atk:/.test(k[0]) || !throwAway(h, me, k));
    if (!cs.some(k => k[0] !== 'endbp')) return false;
    const keep = SINFO; let sc; try { sc = scoreAll(h, me, { ...L, beam: 0, trapSamples: 0 }, cs); } finally { SINFO = keep; } // the reasons shown stay the real decision's
    const end = sc.find(x => x.k[0] === 'endbp'), atk = Math.max(...sc.filter(x => x.k[0] !== 'endbp').map(x => x.v));
    return !end || atk > end.v;
  } catch (e) { return true; } finally { if (h) drop(h); }
}
function canStillAttack(g, me) { return canBattle(g) && g.p[me].m.some(c => c && c.pos === 'atk'); } // Main Phase 1: nothing has attacked yet
function habits(g, me, L, best, scored) {
  const pr = g.prompt; if (!L.habits || !best || pr.type !== 'idle' || pr.p !== me || g.tp !== me || g.phase !== 'main1') return best;
  const V = k => { const s = scored.find(x => x.k[0] === k); return s ? s.v : -Infinity; }, has = k => scored.some(x => x.k[0] === k);
  if (!has('bp') || !canBattle(g)) return best;
  const order = scored.slice().sort((a, b) => b.v - a.v);
  // 3: a Spell or Trap Set before battle waits until Main Phase 2 when there's an attack to make
  if (L.setAfter && /^setst:/.test(best[0]) && canStillAttack(g, me) && V('bp') >= V('end') - 2 && battleWorth(g, me, L)) {
    // an effect worth as much as the Set, and more than going straight to battle, comes before the attacks: Karakuri Shogun turned a 3000 ATK monster to Defense Position
    // after the Battle Phase, when it could have destroyed it (a player's report R-3131, 2026-12-31, REDU). Guard in tests/ai-hat.mjs
    const fx = order.find(x => /^a:/.test(x.k[0]) && x.v >= order[0].v - 1 && x.v >= V('bp') + 60); return fx ? fx.k : ['bp']; }
  if (best[0] === 'bp') {
    // 4: a summon about as good as battling goes first, so the new monster can attack too
    const sum = order.find(x => /^(ns|sp):/.test(x.k[0]));
    if (sum && sum.v >= V('bp') - SUMMON_FIRST) return sum.k;
    // 1: no Battle Phase without an attack (a free attack on board is always worth it: AI67)
    if (!freeOnBoard(g, me) && !battleWorth(g, me, L)) { const alt = order.find(x => x.k[0] !== 'bp'); if (alt) return alt.k; }
  }
  return best;
}
function freeOnBoard(g, me) {
  if (g.tp === me && valleyAttack(g, me)) return true; // AI102
  const op = 1 - me; if (g.tp !== me || !canBattle(g) || stCount(g, op) > 0) return false;
  const val = t => t.pos === 'atk' ? E().atk(g, t) || 0 : E().def(g, t) || 0;
  if (g.yv >= 11 && g.p[me].m.some(a => a && a.pos === 'atk' && g.p[op].m.some(t => clearsDefense(a,t)))) return true;
  const ts = g.p[op].m.filter(t => t && t.pos !== 'set' && !costlyGigantes(g,me,t) && !NOFREE.test(cardText(E().data(t))));
  return g.p[me].m.some(a => a && a.pos === 'atk' && ts.some(t => (E().atk(g, a) || 0) > val(t) && !badTrade(g, a, t)));
}
// in the Battle Phase, attacks that are lethal on paper are played in the order that wins (biggest direct attack first, else clear the
// way with the weakest attacker that beats their strongest monster), checked by playing the battle out; every level (guard AI66)
function battleLethal(g, me, cands) {
  const pr = g.prompt; if (g.tp !== me || g.phase !== 'battle' || !pr || pr.type !== 'idle' || !paperLethal(g, me, [])) return null;
  let h; try { h = play(g, me, []); const ok = lethalBattle(h, me);
    drop(h); h = null; if (!ok) return null;
    // replay the first step lethalBattle takes from this position
    const at = pr.opts.filter(o => o.kind === 'atk' && cands.some(k => k[0] === o.key)); if (!at.length) return null;
    const dir = at.filter(o => o.t == null).sort((a, b) => (E().atk(g, findCard(g, b.u)) || 0) - (E().atk(g, findCard(g, a.u)) || 0))[0];
    if (dir) return [dir.key];
    const val = t => t.pos === 'set' ? (known(t) ? E().def(g, t) || 0 : 1799) : t.pos === 'atk' ? E().atk(g, t) || 0 : E().def(g, t) || 0;
    const kills = at.filter(o => o.t != null).map(o => [o, E().atk(g, findCard(g, o.u)) || 0, val(findCard(g, o.t))]).filter(x => x[1] > x[2]).sort((a, b) => b[2] - a[2] || a[1] - b[1]);
    return kills.length ? [kills[0][0].key] : null; } catch (e) { if (h) drop(h); return null; }
}
AI.battleLethal = battleLethal;
// in Main Phase 1, a board that is already lethal on paper goes straight to the Battle Phase (checked by playing it out), so no slip
// can undo it (Intermediate once switched its Cyber Dragon to Defense after the Necro Gardna switch; guard AI66)
function goLethal(g, me, cands) {
  const pr = g.prompt; if (g.tp !== me || g.phase !== 'main1' || !pr || pr.type !== 'idle' || !canBattle(g) || !cands.some(k => k[0] === 'bp') || !paperLethal(g, me, [])) return null;
  let h; try { h = play(g, me, []); const ok = lethalBattle(h, me); drop(h); return ok ? ['bp'] : null; } catch (e) { if (h) drop(h); return null; }
}
AI.goLethal = goLethal;
/* A win that needs a card first (a player's report R-2670, 2026-12-26, Edison Tournament: Treeborn Frog as the Tribute, Enemy Controller takes their only
 monster, Elemental HERO Neos Alius, and 9200 damage was there; it Set a card instead). In Main Phase 1, with none of their cards Set and enough ATK
 around to win, up to three plays (activate, Special Summon, Normal Summon, Flip) with their choices are tried on a copy, fewest first, and the Battle
 Phase is played out to be sure. The whole plan is kept, so the Tribute and the target are the ones that win. Never a line that draws or searches.
 Advanced and Tournament (`combo`): finding these is a high-level play. Guard AI147. */
const PLANS = new WeakMap(), COMBO_NODES = 140;
const planFits = (pr, st) => pr.type === st.t && st.k.every(x => pr.opts.some(o => o.key === x));
function comboWin(g, me, L) {
  const pr = g.prompt; if (!L.combo || !pr || pr.p !== me || g.tp !== me) return null;
  const old = PLANS.get(g); if (old && old.turn === g.turnNo) { if (old.steps.length && planFits(pr, old.steps[0])) return old.steps.shift().k; if (pr.type !== 'respond') PLANS.delete(g); }
  if (pr.type !== 'idle' || g.phase !== 'main1' || !canBattle(g)) return null; const op = 1 - me;
  if (g.p[op].st.some(c => c && c.pos === 'set' && !known(c))) return null;
  const atk = c => c ? E().atk(g, c) || 0 : 0, top = a => Math.max(0, ...a), hand = g.p[me].hand.map(c => +(E().data(c) || {}).atk || 0).sort((a, b) => b - a);
  const mine = g.p[me].m.reduce((x, c) => x + atk(c), 0), reach = mine + (hand[0] || 0) + (hand[1] || 0) + top(g.p[op].m.map(atk)) + top(g.p[me].gy.map(c => +(E().data(c) || {}).atk || 0)) + 1000;
  if (reach < g.p[op].lp) return null;
  if (goLethal(g, me, [['bp']])) return null;   // already won on board
  let left = COMBO_NODES; const drew0 = DREW;
  const settle = h => { for (let n = 0; n < 40 && h.prompt && h.winner == null; n++) { const q = h.prompt; if (q.type === 'idle' && q.p === me) return; if (q.p === me && q.type !== 'respond') return;
    E().act(h, q.type === 'respond' ? ['pass'] : q.type === 'yesno' ? theirYesNo(h, me) : defaultAnswer(h, q)); } };
  const wins = h => { if (h.winner === me) return true; if (h.winner != null || !h.prompt || h.tp !== me || h.phase !== 'main1' || !canBattle(h) || !paperLethal(h, me, [])) return false; const c = E().clone(h); try { return lethalBattle(c, me); } finally { drop(c); } };
  const seek = (h, d, steps) => { if (left <= 0 || Date.now() >= DEADLINE || !h.prompt || h.prompt.p !== me) return null; const q = h.prompt, free = q.type === 'idle'; if (free && !d) return null;
    const ks = free ? q.opts.filter(o => /^(a|sp|ns|flip):/.test(o.key)).map(o => [o.key]).sort((x, y) => (x[0][0] === 'n') - (y[0][0] === 'n')) : candidates(h, q).slice(0, 6), next = [];
    for (const k of ks) { if (left-- <= 0) break; let c; try { c = E().clone(h); DREW = false; E().act(c, k); settle(c); if (DREW || c.winner === op) { drop(c); continue; } const st = [...steps, { t: q.type, k }];
        if ((!c.prompt || c.prompt.type === 'idle') && wins(c)) { drop(c); return st; } next.push([c, st]); } catch (e) { if (c) drop(c); } }
    let hit = null; for (const [c, st] of next) { if (!hit) hit = seek(c, free ? d - 1 : d, st); drop(c); } return hit; };
  let plan = null, h0 = null;
  try { for (let d = 1; d <= 3 && !plan && left > 0; d++) { h0 = play(g, me, []); plan = seek(h0, d, []); drop(h0); h0 = null; } } catch (e) { if (h0) drop(h0); } finally { DREW = drew0; }
  if (!plan) return null; const first = plan.shift().k; PLANS.set(g, { turn: g.turnNo, steps: plan }); return first;
}
AI.comboWin = (g, me) => comboWin(g, me, { combo: 1 });

AI.paperLethal = paperLethal; AI.switchLethal = switchLethal; AI.freeAttack = freeAttack; AI.freeOnBoard = freeOnBoard;
/* Round 2 of Zack's basic-plays interview (2026-12-07, notes/sessions/game-engine/basic-plays.md). Every level.
 R2a Recruiters stay walls: Mystic Tomato, Giant Rat and the like never attack into a face-up monster that destroys them just to
     recruit ("No, hold it as a wall").
 R2b Into backrow: their field is face-down monsters plus Set Spells/Traps, I have a 1500+ ATK monster: "usually attack, but if low
     on life points/low card advantage can place in attack and pass". It attacks when my LP is above BEHIND_LP and I hold at least
     as many cards as they do (hand plus field); otherwise it stays in Attack Position (no switch to Defense) and doesn't attack.
 R2c Mystical Space Typhoon / Heavy Storm against their Set cards: "can play in m1 if has a good monster for an attack, but if
     theres no monster can set it and wait". In Main Phase 1 with a ready 1500+ ATK attacker it is played; with no attacker it is
     not played from the hand (Typhoon may be Set).
 R2d Not overextending: 2+ face-up attackers against an empty field and no lethal: "depends if i have backrow - if yes dont risk
     can hold, if not max damage". With my own Set Spells/Traps, no third monster; with none, the biggest Level 4 or lower goes
     out before battle. */
const BEHIND_LP = 2000, GOOD_ATK = 1500, STKILL = ['Mystical Space Typhoon', 'Heavy Storm'];
function cardCount(g, p) { const P = g.p[p]; return P.hand.length + P.m.filter(Boolean).length + stCount(g, p); }
function behind(g, me) { return g.p[me].lp <= BEHIND_LP || cardCount(g, me) < cardCount(g, 1 - me); }
function recruiter(c) { const R = c && rolesOf(E().data(c).n); return !!R && R.has('battle_recruiter'); }
function intoBackrow(g, me) { const op = 1 - me, theirs = g.p[op].m.filter(Boolean);
  return theirs.length > 0 && theirs.every(c => c.pos === 'set') && g.p[op].st.some(c => c && c.pos === 'set'); }
/* R2b holds the strong attackers back while behind, but it left the weak ones and held back even a battle it knew it would win (a player's report R-3212,
 2026-12-31, Goat Tournament: it turned Jinzo face-down with Book of Moon, then attacked it with Sangan first, with Asura Priest waiting). A Set monster it has
 seen and beats is attacked, and a weaker monster with no battle effect or recruiting waits with the strong ones. Every level and the Hint. Guard AI194. */
function beatsSet(g, o) { const t = o.t != null && findCard(g, o.t), a = findCard(g, o.u); if (!t || !a) return false;
  return clearsDefense(a, t) || known(t) && !NOFREE.test(cardText(E().data(t))) && (E().atk(g, a) || 0) > (E().def(g, t) || 0); }
function plainWeak(g, o) { const a = findCard(g, o.u), d = a && E().data(a); return !!d && !recruiter(a) && !BATTLEFX.test(cardText(d) + ' ' + (d.tx || '')); }
function trapNegator(g, me) { return g.p[me].m.some(c => c && c.pos !== 'set' && /Trap Cards?(?:, and their effects on the field,)? cannot be activated|negate (?:the effects of )?all Trap/i.test(cardText(E().data(c)) + ' ' + (E().data(c).tx || ''))); } // Jinzo: their Set Traps can't hurt
function canBattle(g) { return g.turnNo > 1 || !!(g.cfg && g.cfg.board); } // no attacks on the first turn (a preset board can)
function stKill(c) { return !!c && c.zone === 'hand' && STKILL.includes(E().name(c)); }
/* Lethal on board, checked for real (a player's report R-1345, 2026-12-07, Goat: the computer's own Thousand-Eyes Restrict
 stopped its other monsters from attacking, Dekoichi's 1400 still counted as lethal against 300 LP, so every turn it went
 straight to battle, found no attack and never played Book of Moon on its own Restrict). On my turn the sum only counts when
 the Battle Phase really offers those direct attacks: in Main Phase 1 it plays the Battle Phase forward on a copy. */
function rawLethal(g, me) {
  if (g.p[1 - me].m.some(Boolean)) return false; const done = g.atkd && g.atkd.t === g.turnNo ? g.atkd.u : [];
  const hits = g.p[me].m.filter(c => c && c.pos === 'atk' && !done.includes(c.u)).map(c => E().atk(g, c) || 0), all = hits.reduce((s, x) => s + x, 0);
  return all >= g.p[1 - me].lp && all - wardCut(g, 1 - me, hits) >= g.p[1 - me].lp;
}
function directDmg(h, me) { // my Battle Phase idle: the most direct attacks can deal (each attacker once), or null when not there
  const p = h.prompt; if (!p || p.p !== me || p.type !== 'idle' || h.phase !== 'battle') return null;
  const seen = new Set(), hits = []; for (const o of p.opts) if (o.kind === 'atk' && o.t == null && !seen.has(o.u)) { seen.add(o.u); hits.push(E().atk(h, findCard(h, o.u)) || 0); }
  return hits.reduce((s, x) => s + x, 0) - wardCut(h, 1 - me, hits);
}
/* Necro Gardna in their Graveyard (R-2718, 2026-12-27): each one can stop an attack, and a player stops the strongest. The win only counts when
 the rest is still enough; until then my other plays come first (another attacker). In the Battle Phase I attack all the same. Guard AI159. */
function gardnaCut(g, me) {
  const n = g.p[1 - me].gy.filter(c => c && E().name(c) === 'Necro Gardna').length; if (!n) return 0;
  return g.p[me].m.filter(c => c && c.pos === 'atk').map(c => E().atk(g, c) || 0).sort((a, b) => b - a).slice(0, n).reduce((s, a) => s + a, 0);
}
const LETHAL_SEEN = new WeakMap();
function lethalOnBoard(g, me) {
  if (!rawLethal(g, me)) return false;
  if (g.tp !== me) return true;
  const n = g.history ? g.history.length : -1, hit = LETHAL_SEEN.get(g); if (hit && hit.n === n && hit.me === me) return hit.v;
  let v = true;
  if (g.phase === 'battle') { const d = directDmg(g, me); if (d != null) v = d >= g.p[1 - me].lp; }
  else if (g.phase === 'main1' && g.prompt && g.prompt.p === me && g.prompt.type === 'idle' && g.prompt.opts.some(o => o.key === 'bp')) {
    try { const h = play(g, me, [['bp']]); rollout(h, me, true); const d = directDmg(h, me); drop(h); if (d != null) v = d - gardnaCut(g, me) >= g.p[1 - me].lp; } catch (e) {} }
  LETHAL_SEEN.set(g, { n, me, v }); return v;
}
/* Unlock the win (R-1345): their monster field is empty and my face-up Attack Position monsters are lethal on paper, but something
 stops the attacks (my own Thousand-Eyes Restrict, a lock). Try each Main Phase play, its targets and yes/no answers included, and
 make the one that leaves real lethal for the Battle Phase (Book of Moon on my own Restrict). Every player takes the win. */
let UNLOCK = null; // the targets and answers of the unlocking play, followed in the prompts right after it (every level)
function unlockNext(g, me) { const pr = g.prompt, u = UNLOCK; if (!u || u.me !== me || u.turn !== g.turnNo || !u.keys.length) return null;
  const k = u.keys[0]; if (!(pr.type === 'yesno' ? /^[yn]$/.test(k[0]) : pr.opts && pr.opts.some(o => o.key === k[0]))) { UNLOCK = null; return null; }
  u.keys.shift(); return k; }
function unlockWin(g, me, cands) {
  const lp = g.p[1 - me].lp; if (g.p[1 - me].m.some(Boolean)) return null;
  if (g.p[me].m.reduce((s, c) => s + (c && c.pos !== 'set' ? E().atk(g, c) || 0 : 0), 0) < lp) return null;
  const end = Date.now() + 1500; let path = [];
  const reach = (h, depth) => { // play my picks/choices forward (a few levels), true when my next free action is Main Phase 1 with real lethal
    for (let n = 0; n < 40 && h.prompt && Date.now() < end; n++) {
      const p = h.prompt; if (h.winner === me) return true; if (h.winner != null) return false;
      if (p.type === 'idle') return p.p === me && h.tp === me && h.phase === 'main1' && lethalOnBoard(h, me);
      if (p.p === me && (p.type === 'pick' || p.type === 'choose' || p.type === 'yesno') && depth < 3) {
        const keys = p.type === 'yesno' ? [['y'], ['n']] : p.type === 'choose' ? p.opts.map(o => [o.key]) : p.max === 1 ? p.opts.map(o => [o.key]) : [defaultAnswer(h, p)];
        for (const k of keys.slice(0, 10)) { let x; try { x = E().clone(h); E().act(x, k); const ok = reach(x, depth + 1); drop(x); if (ok) { path.unshift(k); return true; } } catch (e) { if (x) drop(x); } }
        return false; }
      E().act(h, defaultAnswer(h, p));
    }
    return false; };
  for (const k of cands) { if (k[0] === 'bp' || k[0] === 'end' || /^(?:setst|set):/.test(k[0])) continue;
    let h; path = []; try { h = play(g, me, [k]); const ok = reach(h, 0); drop(h); if (ok) { UNLOCK = { turn: g.turnNo, me, keys: path }; return k; } } catch (e) { if (h) drop(h); }
    if (Date.now() > end) break; }
  return null;
}
/* A card that negates a monster's effects (Fiendish Chain, Breakthrough Skill), every level and the Hint:
   - never when none of their face-up Effect Monsters can be negated: it could only hit my own (a player's report R-2710, 2026-12-27, HAT: Fiendish Chain on
     the computer's own Ghostrick Alucard). Guard AI152.
   - one that lasts only this turn, in my own turn with nothing of theirs to answer: only on a monster that one of my attackers then destroys, or one that
     could answer my plays (a player's report R-2706, 2026-12-27, HAT: Breakthrough Skill on Mecha Phantom Beast Dracossack, then no attack on it). Guard AI153.
   - one that stays on the field (Fiendish Chain), in my own turn with nothing of theirs to answer: it waits for their turn, unless one of their monsters
     could answer my plays or holds me back (LOCKS). And its target is never my own monster while they have one (a player's report R-2747, 2026-12-27, REDU
     Tournament: all three targets scored the same, and it took its own Machina Gearframe). Guard AI163. */
const NEGATES = /target(?:ing)? 1 (?:face-up )?Effect Monster (?:on the field|your opponent controls)[^]*negate/i, THISTURN = /until the end of this turn/i, ANSWERS = /Quick Effect|either player's turn|opponent's turn|negate/i,
  LOCKS = /Quick Effect|either player's turn|opponent's turn|negate (?:the|that) (?:activation|summon|attack)|(?:opponent|neither player|players?) (?:cannot|can't|can)\b|cannot be (?:destroyed|targeted)|unaffected/i;
function negateTheirs(g, pr, opts) {
  const L = g.chain && g.chain[g.chain.length - 1], d = L && L.p === pr.p && L.c && E().data(L.c); if (!d || !/^(spell|trap)$/.test(d.k) || !NEGATES.test(cardText(d))) return null;
  const keep = opts.filter(o => { const c = o.u != null && findCard(g, o.u); return c && c.ctrl !== pr.p; }); return keep.length >= pr.min && keep.length < opts.length ? keep : null;
}
function pointlessNegate(g, me, c) {
  const d = c && E().data(c); if (!d || !/^(spell|trap)$/.test(d.k)) return false; const t = cardText(d); if (!NEGATES.test(t)) return false;
  const theirs = g.p[1 - me].m.filter(x => { const y = x && E().data(x); return y && x.pos !== 'set' && !x.negated && y.k !== 'token' && /Effect/.test(y.ab || ''); });
  if (!theirs.length) return true;
  if (g.tp !== me || (g.chain && g.chain.length && g.chain[g.chain.length - 1].p !== me)) return false;
  if (!THISTURN.test(t)) return !theirs.some(x => LOCKS.test(cardText(E().data(x))));
  if (theirs.some(x => ANSWERS.test(cardText(E().data(x))))) return false;
  if (g.phase !== 'main1' && g.phase !== 'battle') return true;
  const done = g.atkd && g.atkd.t === g.turnNo ? g.atkd.u : [], mine = g.p[me].m.filter(x => x && x.pos === 'atk' && !done.includes(x.u)).map(x => E().atk(g, x) || 0);
  return !theirs.some(x => mine.some(a => a > ((x.pos === 'atk' ? E().atk(g, x) : E().def(g, x)) || 0)));
}
/* Artifact Sanctum waits (a player's report R-2704, 2026-12-27, HAT Tournament: used in the Draw Phase against an empty field, so Artifact Moralltach had nothing to
 destroy). It stops my own Battle Phase, so it's for their turn: once they have a face-up card, in their Battle or End Phase, or in answer to a card of theirs. Guard AI154. */
function earlySanctum(g, me, c) {
  if (!c || E().data(c).n !== 'Artifact Sanctum' || (g.chain && g.chain.length && g.chain[g.chain.length - 1].p !== me)) return false;
  return g.tp === me || !(g.phase === 'battle' || g.phase === 'end' || [...g.p[1 - me].m, ...g.p[1 - me].st].some(x => x && x.pos !== 'set'));
}
// played from the hand in battle, not Summoned, while there's another monster to Summon or one on the field (R-2708: Honest and Bujingi Crane over Bujin Yamato). Guard AI155
const HANDCARD = new Set(['Honest', 'Bujingi Crane']);
/* Plays whose worth comes after the lookahead stops, as strong online players make them (saved duels, 2026-12-27):
   - Reinforcement of the Army or E - Emergency Call with Elemental HERO Stratos in the Deck: players rated 1500+ take it 79% of the time and Neos Alius 4%
     (R-2703). Bujin Yamato the same way in its deck (R-2708). Only while I have none in hand or on the field, and not one used already. Guard AI156.
   - Swap Frog's return: they use it in 52% of the turns they can, since it's Special Summoned again for another card from the Deck (R-2669). Guard AI157. */
/*  - What it returns, and the extra Frog after it (the same player, 2026-12-27; 6,802 returns by players in saved Edison duels): with a Monarch on the
     field they return that 83% of the time, to use it again, else Swap Frog itself. With nothing else on the field they then Summon the extra Frog 21% of the
     time (the computer: 94%), about 40% with another monster out. So it stays in the hand on an empty field, unless their attackers could finish me. The same goes for discarding
     a card to Special Summon Swap Frog again (players 19%, the computer 36%). Guard AI160. */
const STARTER = new Set(['Elemental HERO Stratos', 'Bujin Yamato']), STARTER_W = 700, SWAPBACK_W = 350, REUSE_W = 900, BACKSELF_W = 450, EXTRAFROG_W = 1200;
const REUSE = /(?:when|if) this card is Tribute Summoned/i;
const swapReturn = (g, me) => (g.plays || []).some(p => p.turn === g.turnNo && p.p === me && !p.neg && p.c && p.c.n === 'Swap Frog' && p.phase && /^main/.test(p.phase) && !(p.ctx && p.ctx.kind === 'summon'));
function extraFrog(g, me, k) { // an extra Normal Summon from Swap Frog's return that only leaves a lone Frog on the field
  const m = String(k[0]).match(/^(?:ns|set|sp):(\d+)/); if (!m || g.p[me].m.some(Boolean) || !swapReturn(g, me)) return 0;
  const c = findCard(g, +m[1]); if (!c || !/\bfrog\b/i.test(E().name(c))) return 0;
  return g.p[1 - me].m.reduce((s, x) => s + (x && x.pos === 'atk' ? E().atk(g, x) || 0 : 0), 0) >= g.p[me].lp ? 0 : -EXTRAFROG_W;
}
function returnPick(g, me, c) { // what Swap Frog returns
  const pr = g.prompt, L = g.chain && g.chain[g.chain.length - 1]; if (!c || c.zone !== 'm' || c.ctrl !== me || g.tp !== me) return 0;
  const src = L ? L.c : g.lastAct && findCard(g, g.lastAct.u); if (!src || E().name(src) !== 'Swap Frog' || (L && L.p !== me)) return 0;
  if (c.owner === me && c.pos !== 'set' && REUSE.test(cardText(E().data(c)))) return REUSE_W;
  return E().name(c) === 'Swap Frog' && !pr.opts.some(o => o.u !== c.u && REUSE.test(cardText(E().data(findCard(g, o.u)) || {}))) ? BACKSELF_W : 0;
}
/* Nobleman of Crossout before the attack (a player's report R-2740, 2026-12-27, Perfect Circle Tournament: it attacked a Set Gravekeeper's Spy with
 Nobleman in hand, 9053 against 8933). A push, not a must: in Main Phase 1, with an attacker of mine ready to run into their Set monster that I
 can't see and none of my own monsters face-down for it to hit. Guard AI162. */
const NOBLEMAN_W = 450;
const noblemanFirst = (g, me) => g.phase === 'main1' && g.prompt.opts.some(o => o.key === 'bp') && !g.p[me].m.some(c => c && c.pos === 'set')
  && g.p[1 - me].m.some(c => c && c.pos === 'set' && !known(c)) && g.p[me].m.some(c => c && c.pos === 'atk' && E().atk(g, c) > 0);
function followUp(g, me, k) {
  const pr = g.prompt, key = String(k[0]);
  if (pr.type === 'idle' && g.tp === me && /^(?:ns|set|sp):/.test(key)) return extraFrog(g, me, k);
  if (pr.type === 'pick' && pr.max === 1 && /^u\d/.test(key)) { const c = findCard(g, +key.slice(1)), n = c && E().name(c); if (c && c.zone === 'm') return returnPick(g, me, c);
    return n && STARTER.has(n) && c.owner === me && c.zone === 'deck' && ![...g.p[me].hand, ...g.p[me].m, ...g.p[me].gy].some(x => x && E().name(x) === n) ? STARTER_W : 0; }
  if (pr.type === 'idle' && g.tp === me && /^a:/.test(key) && !(g.phase === 'main1' && pr.opts.some(o => o.key === 'bp') && !g.p[1 - me].m.some(Boolean))) { const c = findCard(g, +key.split(':')[1]);
    if (c && c.zone === 'm' && E().name(c) === 'Swap Frog') return SWAPBACK_W;
    if (c && E().name(c) === 'Nobleman of Crossout' && noblemanFirst(g, me)) return NOBLEMAN_W; }
  return 0;
}
function pointlessSwitch(g, me, c) {
  if (!c || (c.zone !== 'hand' && c.zone !== 'st')) return false; const d = E().data(c); if (!d || (d.k !== 'spell' && d.k !== 'trap')) return false;
  const t = cardText(d), flip = FLIPDOWN.test(t), ec = SWITCHPOS.test(t); if (!flip && !ec) return false;
  if (g.chain && g.chain.length && g.chain[g.chain.length - 1].p !== me) return false;
  const pr = g.prompt, w = pr.type === 'respond' ? windowKind(pr.text) : 'idle';
  /* on their turn a position change (Enemy Controller) waits for the Battle Phase: in the Main Phase, after a summon, they still have every other attacker and can
   switch an older monster back (a player's report R-2705, 2026-12-27, Edison Tournament: used in Main Phase 1, then a win by attacks it could have stopped).
   Turning a monster face-down (Book of Moon) keeps that window: it stops effects and Synchro Summons. Guard AI150. */
  if (g.tp !== me) return !(w === 'attack' || (w === 'after-summon' && !(ec && !flip)) || w === 'activation' || w === 'negate-summon' || g.phase === 'battle');
  if (g.phase !== 'main1' && g.phase !== 'battle') return true;
  const theirs = g.p[1 - me].m.filter(x => x && x.pos !== 'set');
  // R-1345: flipping my own lock (Thousand-Eyes Restrict) face-down can open lethal; unlockWin decides that
  if (flip && g.phase === 'main1' && !g.p[1 - me].m.some(Boolean) && g.p[me].m.reduce((s, x) => s + (x && x.pos !== 'set' ? E().atk(g, x) || 0 : 0), 0) >= g.p[1 - me].lp && !lethalOnBoard(g, me)) return false;
  if (!theirs.length) return true;
  const done = g.atkd && g.atkd.t === g.turnNo ? g.atkd.u : [];
  const mine = g.p[me].m.filter(x => x && x.pos === 'atk' && !done.includes(x.u));
  if (ec) return !(mine.length || (g.phase === 'main1' && g.p[me].m.some(Boolean)));
  return !theirs.some(x => mine.some(m => (E().atk(g, m) || 0) > (E().def(g, x) || 0)));
}
AI.pointlessSwitch = pointlessSwitch; AI.pointlessNegate = pointlessNegate; AI.earlySanctum = earlySanctum; AI.lethalOnBoard = lethalOnBoard; AI.unlockWin = unlockWin;
// 'all' for Heavy Storm-style cards that hit both sides, 'theirs' for Harpie's Feather Duster-style ones; a card in hand or my Set one
const MASSST_ALL = /destroy all (?:spells?\/traps?|spell and trap cards) on the field/i, MASSST_THEIRS = /destroy all (?:spells?\/traps?|spell and trap cards) your opponent controls/i;
function massST(c) {
  if (!c || (c.zone !== 'hand' && c.zone !== 'st')) return null; const d = E().data(c); if (!d || d.k !== 'spell' && d.k !== 'trap') return null;
  const t = cardText(d) + ' ' + (d.tx || ''); return MASSST_ALL.test(t) ? 'all' : MASSST_THEIRS.test(t) ? 'theirs' : null;
}
function stCount(g, p, skip) { const P = g.p[p]; return P.st.filter(c => c && c !== skip).length + (P.fz && P.fz !== skip ? 1 : 0); }
function pointlessMassST(g, me, c) { const k = massST(c); if (!k) return false; const t = stCount(g, 1 - me); return !t || (k === 'all' && stCount(g, me, c) >= t + freedAttacks(g, me)); }
AI.pointlessMassST = pointlessMassST;
/* Clear their Spells and Traps first, then Set or pay (a player's report R-3104, 2026-12-31, Goat Tournament). Two misplays the lookahead can't see, since it
 scores one play at a time:
 - It Set a card, then used Breaker the Magical Warrior's effect: the player chained the targeted Mystical Space Typhoon to destroy the card just Set. When such
   an effect is worth using now, my own Sets wait until it has resolved (clearFirst).
 - Giant Trunade returned its own Toon World, and it paid 1000 LP for it again. Trunade is held while it would take back my own Continuous or Field card that I
   paid LP for, unless an attack opens up and I didn't pay this very turn, or the attack wins (paidBack). With both in hand, Trunade goes first.
 Every level and the Hint. Guard AI192. */
const BOUNCE_ALL = /return all (?:spells?\/traps?|spells? and traps?|spell and trap cards) on the field to the/i, PAID_ON = /activate (?:this card )?by paying \d+/i;
const bouncer = c => { const d = c && (c.zone === 'hand' || c.zone === 'st') && E().data(c); return !!d && d.k === 'spell' && BOUNCE_ALL.test(cardText(d) + ' ' + (d.tx || '')); };
const paidCard = c => { const d = c && E().data(c); return !!d && (d.k === 'spell' || d.k === 'trap') && /^(?:Continuous|Field)$/.test(d.sub || '') && PAID_ON.test(d.tx || cardText(d)); };
const freeSpells = g => g.p.some(P => P.st.some(c => c && c.pos !== 'set' && !c.negated && E().name(c) === 'Spell Economics'));
function paidBack(g, me, c) {
  if (g.tp !== me || !bouncer(c)) return false;
  const paid = [...g.p[me].st, g.p[me].fz].filter(x => x && x !== c && x.pos !== 'set' && paidCard(x) && !(E().data(x).k === 'spell' && freeSpells(g))); if (!paid.length) return false;
  const hit = g.phase === 'main1' && canBattle(g) ? g.p[me].m.reduce((n, x) => n + (x && x.pos === 'atk' && !(x.turnIn === g.turnNo && /cannot attack (?:during )?the turn it is/i.test((E().data(x) || {}).tx || '')) ? E().atk(g, x) || 0 : 0), 0) : 0;
  return !hit || paid.some(x => x.turnIn === g.turnNo) && !(hit >= g.p[1 - me].lp && !g.p[1 - me].m.some(Boolean));
}
function clearFirst(g, me, scored, L) {
  if (g.tp !== me || !/^main/.test(g.phase) || !g.p[1 - me].st.some(x => x && x.pos === 'set')) return;
  const end = scored.find(s => s.k[0] === 'end'), at = s => findCard(g, +s.k[0].split(':')[1]); if (!end) return;
  const clears = scored.filter(s => { if (!/^a:/.test(s.k[0]) || !(s.v > end.v)) return false; const c = at(s), d = c && E().data(c); if (!d || c.ctrl !== me) return false;
    return bouncer(c) || rolesOf(d.n).has('spot_backrow') && !/discard|you control/i.test(d.tx || ''); });
  for (const s of scored) { const set = /^setst:/.test(s.k[0]), c = (set || /^a:/.test(s.k[0])) && at(s); if (!c || c.zone !== 'hand') continue;
    for (const x of clears) { const y = at(x); if (y !== c && (set || bouncer(y) && paidCard(c))) s.v = Math.min(s.v, x.v - (L.noise || 0) - 1); } }
}
const BATTLEFX = /battle|attacks|attacked|piercing/i;
function weakestFirst(g, me, opts) {
  const atk = opts.filter(o => o.kind === 'atk' && o.u != null); if (atk.length < 2) return opts;
  const A = c => E().atk(g, c) || 0, plain = c => { const d = E().data(c); return !!d && !BATTLEFX.test(cardText(d) + ' ' + (d.tx || '')); };
  const byT = new Map(); for (const o of atk) { const t = o.t == null ? 'd' : o.t; if (!byT.has(t)) byT.set(t, []); byT.get(t).push(o); }
  const drop = new Set();
  for (const [t, list] of byT) {
    let need = -1; if (t !== 'd') { const tc = findCard(g, t); if (!tc || tc.pos === 'set') continue; need = tc.pos === 'atk' ? A(tc) : E().def(g, tc) || 0; }
    const win = list.map(o => ({ o, c: findCard(g, o.u) })).filter(x => x.c && plain(x.c) && A(x.c) > need); if (win.length < 2) continue;
    const lo = Math.min(...win.map(x => A(x.c))); for (const x of win) if (A(x.c) > lo) drop.add(x.o.key);
  }
  return drop.size ? opts.filter(o => !drop.has(o.key)) : opts;
}
AI.weakestFirst = weakestFirst;
function stealPick(g, pr, me) { return pr.type === 'pick' && pr.p === me && stealing(g, pr) && pr.opts.length > 1 && pr.opts.every(o => { const c = findCard(g, o.u); return c && c.zone === 'm' && c.ctrl !== me; }); }
function scoreAll(g, me, L, cands) {
  REPEAT = repeaters(g); EVAL_ME = me; KNOW = L.know != null ? L.know : 1; TRAPRISK = L.trapRisk != null ? L.trapRisk : 1; SETRISK = L.setRisk || 0; SETCAP = L.setCap || 0; HANDKEEP = L.handKeep != null ? +L.handKeep : 0.8; CARDPLUS = L.cardPlus != null ? +L.cardPlus : L.strong ? 1 : 0; FITW = L.fitW || 0; FITP = L.fitParts ? Object.fromEntries(L.fitParts.map(k => [k, 1])) : null; DMGSTEP = !!L.dmgStep; OPPVIS = !!L.oppVis; OPPNEST = false; QUIESCE = !!L.quiesce; EXPOSE = L.expose || 0;
  const pr = g.prompt; const w2 = L.width2 || L.width;
  /* a monster I take control of (Mind Control, Snatch Steal, Creature Swap...) is worth what I do with it this turn: its effect (Chaos
   Sorcerer's banish) comes at my next free action, which a pick scored at depth 0 never reached, so both targets tied (a player's
   report R-1217, 2026-12-05, Goat Tournament: Mind Control took Breaker over Chaos Sorcerer). A steal pick looks one free action on. */
  // the same for my own monster's position in Main Phase 1 with the Battle Phase still to come: its effect (Brionac clearing their field) comes
  // at my next free action, so a Defense Position summon looked safe and left nothing to attack with (a player's report R-1244, 2026-12-05)
  const posMine = pr.type === 'choose' && pr.p === me && g.tp === me && g.phase === 'main1' && /which position\?$/.test(pr.text || '');
  /* the same for a monster I Special Summon by picking it (Instant Fusion's Fusion, a recruit from the Deck): what it's for comes at my next
   free action, so at depth 0 every choice tied (a player's report R-1417, 2026-12-09, Edison Advanced: Instant Fusion took Elemental HERO
   Mariner over Darkfire Dragon, the Dragon that Red-Eyes Darkness Metal Dragon in hand needed). A summon pick looks one free action on. */
  const ssPick = pr.type === 'pick' && pr.p === me && g.tp === me && /Special Summon/i.test(pr.text || '') && pr.opts.length > 1 && pr.opts.every(o => { const c = findCard(g, o.u); return c && c.owner === me && c.zone !== 'm' && c.zone !== 'st'; });
  /* and for the question right after a card of mine resolves in my own Main Phase ("Activate a card or effect?", nothing on the chain): passing
   leads to my next free action, so at depth 0 a win waiting there was never seen (a player's report R-2407, 2026-12-24, Goat Tournament: with the
   player at 400 LP, Black Luster Soldier banished a monster instead of attacking for the win). Guard AI128. */
  const openMine = pr.type === 'respond' && pr.p === me && g.tp === me && (g.phase === 'main1' || g.phase === 'main2') && !(g.chain || []).length;
  const steal = stealPick(g, pr, me), depth = pr.type === 'idle' ? L.depth : steal || posMine || ssPick || openMine ? Math.max(1, L.depth || 0) : 0;
  const score = (k, d) => {
    const seed0 = HIDE_SEED; DREW = false;
    let v = sim(g, me, k, d, [], L.width, w2), n = 1;
    if (DREW) for (let i = 1; i < L.samples; i++) { HIDE_SEED = (seed0 + i * 7919) >>> 0; v += sim(g, me, k, d, [], L.width, w2); n++; }
    HIDE_SEED = seed0; return v / n;
  };
  const TG0 = brainOf(E().format ? E().format() : 'edison').trapGuess, BR = brainOf(E().format ? E().format() : 'edison'), RG = L.readSets && (BR.setGuess || TG0 || BR.deckTraps) ? readGuess(g, me, BR.setGuess || TG0, L.guessTop) : null, TGm = RG ? (RG.cards.length ? RG : null) : TG0, TM = !!(L.trapSamples && TGm && g.p[1 - me].st.some(c => c && c.pos === 'set'));
  // the board's Set-card worry (setRisk, Goat's terms) eases as their likely Traps run out: never below 40%, since other Traps exist (readSets)
  SETSHARE = RG ? 0.4 + 0.6 * RG.share : 1;
  /* Fixed thinking (2026-12-01): with `work` set, a decision plays at most `work` lines in its first pass and extra checks, and
   stops looking deeper at twice that, so the same position always gets the same answer on any device and in every test run
   (a time limit made rubric scores swing from run to run). The time budget stays only as a safety net for slow phones. */
  const t0 = Date.now(), w0 = WORK, work = L.work || 0, budget = L.budget || Infinity;
  DEADLINE = t0 + Math.min(budget * 2, TIME_CAP); WORK_END = work ? w0 + work * 3 : Infinity;
  const used = () => work ? WORK - w0 : Date.now() - t0, cap = work || budget;
  const room = cost => { const ok = used() + cost <= cap && (!work || Date.now() - t0 < Math.min(budget, TIME_CAP / 2)); if (!ok) WSTAT.roomNo++; return ok; }; // room left for an extra check of the best few
  const rate = d => cands.map(k => {
    let v = score(k, d) + attackBias(g, me, k, L.careful, TM);
    if (k[0] === 'pass') v += 5; // break ties toward keeping cards
    if (steal) { const c = findCard(g, +String(k[0]).slice(1)); if (c) v += cardValue(g, c, true) * 0.001; } // a tie goes to the better monster
    v += followUp(g, me, k);
    v += lookPick(g, me, k); // a look at their hand takes their best card, not the blank stand-in the lookahead discards
    if (L.habits && /^pos:/.test(k[0])) v -= POS_MARGIN; // habit 2: a position change needs a real gain
    if (pointlessAttackPos(g, me, k)) v -= 10; // a switch to Attack Position that does nothing (R-1044): just under the same line otherwise
    if (k[0] === 'end' || k[0] === 'endbp') v += 2;
    return { k, v };
  });
  let scored = rate(depth), RD = depth;
  /* Time ran out partway through a question that looks one free action on (steal, posMine, ssPick, openMine): the first options were looked
   at that far and the rest weren't, so they can't be compared (a player's report R-2571, 2026-12-25, HAT Tournament on a slow phone: Maxx "C"
   got 2603 with the next action in it, passing got 2329 without, 3925 with it). Then every option is scored without the extra step, unless one
   already wins the duel. Guard AI141. */
  if (depth && pr.type !== 'idle' && scored.length > 1 && (Date.now() >= DEADLINE || WORK >= WORK_END) && !scored.some(s => s.v >= WIN_SEEN)) { scored = rate(0); RD = 0; }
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
      // every level with the Set-card check since 2026-12-05 (a player's report R-1254, Goat Tournament): the check only lowers a play, so an
      // unchecked switch of Goblin Attack Force to 0-DEF Defense Position beat Ending the turn, which had been checked
      for (let extraN = 0; extraN < 3; extraN++) { const top = scored.reduce((a, b) => (b.v > a.v ? b : a)); if (top.trapped) break; check(top); }
    }
  }
  SINFO = { b: nBeam && pr.type === 'idle' && scored.length > 1 ? Math.min(nBeam, scored.length) : 0, t: TRAPS_CHECKED, tg: TRAPS_CHECKED ? (TG.cards || []).map(c => c[0]) : [], gone: RG ? RG.gone : [], n: WORK - w0, ms: Date.now() - t0, cut: Date.now() >= DEADLINE || WORK >= WORK_END, d: RD };
  if (L.budget) { const ms = Date.now() - t0; WSTAT.n++; WSTAT.work += WORK - w0; WSTAT.ms += ms; if (Date.now() >= DEADLINE || WORK >= WORK_END) WSTAT.cut++; if (WSTAT.log) WSTAT.log.push([L.budget, WORK - w0, ms]); }
  DEADLINE = Infinity; WORK_END = Infinity;
  for (const s of scored) { const h = learnedBias(g, me, s.k, L); if (AI.watch) s.habit = pr.type === 'respond' || pullOf(g, me, s.k) != null ? h : 0; s.v += h + principleBias(g, me, s.k); }
  // summon before battle (Discord 2026-12-08: Breaker the Magical Warrior's Normal Summon scored the same as going to battle, the battle went
  // first and Breaker was summoned in Main Phase 2, so it never attacked): a Normal Summon that scores within 15 of the Battle Phase goes first (AI67)
  if (pr.type === 'idle' && g.tp === me && g.phase === 'main1') { const bp = scored.find(s => s.k[0] === 'bp'); if (bp) for (const s of scored) if (/^ns:/.test(s.k[0]) && s.v >= bp.v - 15) s.v = Math.max(s.v, bp.v + 10); } // what players do in this kind of spot (LEARNED), and timing principles
  if (pr.type === 'idle' && g.tp === me) laterSet(g, me, scored, L);
  if (pr.type === 'idle') clearFirst(g, me, scored, L);
  // revive late (principleBias): on their turn before the End Phase and outside an attack, the same revive is still on offer later, so
  // reviving now never scores above waiting (the lookahead can't see that later window, so passing looked like giving the monster up)
  if (pr.type === 'respond' && g.tp !== me && g.phase !== 'end' && windowKind(pr.text) !== 'attack') {
    const ps = scored.find(s => s.k[0] === 'pass');
    if (ps) for (const s of scored) { const [a, b] = s.k[0].split(':'); if (a !== 'a') continue; const c = findCard(g, +b), d = c && E().data(c);
      if (d && d.k === 'trap' && rolesOf(d.n).has('revival') && c.zone === 'st') s.v = Math.min(s.v, ps.v - 300);
      // Book of Moon waits for the attack: players use it on 32 to 40% of attacks and 10 to 16% of Summons; the computer did 20% and 44 to 80% (AI165)
      if (d && d.n === 'Book of Moon' && (g.phase === 'main1' && (windowKind(pr.text) === 'after-summon' || windowKind(pr.text) === 'activation' && !g.p[me].m.some(Boolean)) || g.phase === 'battle' && / to Battle Phase/.test(pr.text || ''))) s.v = Math.min(s.v, ps.v - 300); }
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
  try { const h = play(g, me, [k]); rollout(h, me, true); if (theirAttacks(g, h, me)) greedyBattle(h, 1 - me); drop(h); return h.winner === 1 - me || h.winner === -1 || h.p[me].lp <= 0; } catch (e) { return false; }
}
const FREEREVIVE_NAMES = ['Treeborn Frog'], FREEREVIVE = new RegExp('^(?:' + FREEREVIVE_NAMES.join('|') + '): Special Summon\\?');
/* the free revive only dies again: a face-up King Tiger Wanghu destroys every monster with 1000 or less ATK that is summoned, or a revived
 copy was already destroyed this turn (a player's report R-1480, 2026-12-10, Edison: two Treeborn Frogs came back into the player's
 Wanghu 10+ times in one Standby Phase and the duel looked frozen). Then it stays in the GY. Guard AI82. */
function reviveDoomed(g, me) {
  if (g.p.some(P => P.m.some(x => x && x.pos !== 'set' && !x.negated && E().name(x) === 'King Tiger Wanghu'))) return true;
  const log = g.log || []; let i = log.length - 1; while (i >= 0 && !/^— Turn /.test(log[i])) i--;
  /* ...or its effect was already negated this turn (a player's report R-1483, 2026-12-10, Edison: Revived Ruler Ha Des negated the Frog
   it had destroyed, the revive was offered again and again and the duel froze), or it was tried 3 times this turn (two Frogs try twice) */
  let tries = 0; for (let j = i + 1; j < log.length; j++) { if (FREEREVIVE_NAMES.some(n => log[j] === n + ' was destroyed.' || log[j].startsWith(n + "'s effect was negated") || log[j].startsWith(n + "'s activation was negated"))) return true;
    if (FREEREVIVE_NAMES.some(n => log[j].endsWith('activated ' + n + "'s effect."))) tries++; }
  return tries >= 3;
}
function freeReviveDoomed(g, me, k) {
  const pr = g.prompt; if (!k || g.tp !== me || g.phase !== 'standby') return false;
  if (pr.type === 'yesno' && k[0] === 'y' && FREEREVIVE.test(pr.text || '')) return reviveDoomed(g, me);
  if (!/^a:/.test(k[0])) return false; const c = findCard(g, +k[0].split(':')[1]);
  return !!(c && g.p[me].gy.includes(c) && FREEREVIVE_NAMES.includes(E().name(c)) && reviveDoomed(g, me));
}
/* the same card's effect, over and over in one turn: two Manticore of Darkness bring each other back without end, and with Card of Safe
 Return the computer drew 21 cards, stopped drawing and still kept going, so its turn never finished (a player's report, 2026-12-21, Goat).
 From the 7th time in a turn it says no. Only for effects it may decline that ask again by themselves. Guard AI120. And already on the third time when the
 last two were negated: Sinister Serpent negated in the Graveyard, in a duel saved before rules revision 26 (R-2849, tests/rev26-negated-gy.mjs). */
const LOOP_MAX = 6;
function loopedOut(g, me, name) {
  const log = g.log || [], who = (g.names && g.names[me]) || (g.cfg && g.cfg.names && g.cfg.names[me]) || ''; let n = 0;
  const say = `${who} activated ${name}'s effect.`, no = `${name}'s effect was negated.`; if (log.length > 3 && log.slice(-4).join('|') === [say, no, say, no].join('|')) return true;
  for (let i = log.length - 1; i >= 0 && !/^— Turn /.test(log[i]); i--) if (log[i] === `${who} activated ${name}'s effect.`) n++;
  return n >= LOOP_MAX;
}
/* A free search is always taken (a player's report, 2026-12-24, Tengu: a T.G. monster destroyed that turn offered its End Phase search and the
 computer said no. Its scores said yes every time; the lower levels' random slip or missed response said no, and with two T.G. monsters one pass lost
 both). Every player takes a card that costs nothing. It's played out on a copy first: a search counts only when my hand grows from my Deck and I
 keep my LP, field, Graveyard and the rest of my hand. A cost, a discard, a restriction, a search in place of the draw or a Deck about to run out is left
 to the scores. Guard AI134. */
const FREE_DECK = 5;
function freeSearch(g, me, cands) {
  const pr = g.prompt, P = g.p[me]; if ((pr.type !== 'yesno' && !(pr.type === 'respond' && pr.tstep && !pr.evw)) || P.deck.length <= FREE_DECK) return null;
  const all = Q => [...Q.m, ...Q.st].filter(Boolean).map(c => c.u), mine = g.p.map(all), hand = P.hand.map(c => c.u), gy = P.gy.map(c => c.u), lp = P.lp, n = g.chain.length;
  const text = pr.type === 'yesno' ? (/^(?:Activate (.+)'s effect\?|(.+?): .*)$/.exec(pr.text || '') || []).slice(1).find(Boolean) : null;
  if (pr.type === 'yesno' && !text) return null;
  for (const k of cands) { if (!/^(?:y$|a:)/.test(k[0])) continue;
    const src = k[0] === 'y' ? null : findCard(g, +k[0].split(':')[1]), d = src ? E().data(src) : [...P.gy, ...P.m, ...P.st, ...P.hand, ...(P.ban || [])].filter(c => c && E().name(c) === text).map(c => E().data(c))[0];
    const tx = d ? cardText(d) : ''; if (!/\badd\b.{1,120}?from your Deck.{0,40}?to your hand/i.test(tx) || /you (?:cannot|can't|can only) (?:Normal|Special|Summon|conduct|activate|enter)|instead of conducting|to your hand,? then |only use 1 "/i.test(tx)) continue;
    let h; const drew = DREW;
    try { h = play(g, me, [k]);
      for (let i = 0; i < 12 && h.winner == null && h.prompt && h.p[me].hand.length <= hand.length; i++) { const q = h.prompt;
        if (q.type === 'respond' && q.opts.some(o => o.key === 'pass') && h.chain.length > n) E().act(h, ['pass']);
        else if (q.p === me && q.type === 'pick') E().act(h, defaultAnswer(h, q)); else break; }
      const H = h.p[me], now = h.p.map(all);
      if (h.winner == null && H.hand.length > hand.length && H.lp >= lp && hand.every(u => H.hand.some(c => c.u === u))
        && gy.every(u => H.gy.some(c => c.u === u) || H.hand.some(c => c.u === u)) && mine[me].every(u => now[me].includes(u))) return k;
    } catch (e) {} finally { if (h) drop(h); DREW = drew; } }
  return null;
}
/* A free revive is always taken (a player's report, 2026-12-27, REDU: Lightpulsar Dragon left the field and Darkflare Dragon stayed in the Graveyard
 because the other side had something bigger). The scores said yes on every board but one, an exact tie when the duel already looked lost; the lower
 levels' random slips said no as well. Only for a monster that leaves the field or goes to the Graveyard and revives with no cost and no restriction, and only when, played
 out on a copy, I end with a monster more and keep my LP, hand, field and the rest of my Graveyard. Guard AI161. */
const REVIVES = /\b(?:sent|destroyed|leaves the field)\b[^:.;]*: You can target 1 [^.;]* in your (?:GY|Graveyard)[^.;]*; Special Summon (?:that|it)\b/i;
function freeRevive(g, me, cands) {
  const pr = g.prompt, P = g.p[me]; if (pr.type !== 'yesno' && !(pr.type === 'respond' && pr.tstep && !pr.evw)) return null;
  const all = Q => [...Q.m, ...Q.st].filter(Boolean).map(c => c.u), mine = all(P), hand = P.hand.map(c => c.u), gy = P.gy.map(c => c.u), lp = P.lp, n = g.chain.length;
  const text = pr.type === 'yesno' ? (/^(?:Activate (.+)'s effect\?|(.+?): .*)$/.exec(pr.text || '') || []).slice(1).find(Boolean) : null;
  for (const k of cands) { if (!/^(?:y$|a:)/.test(k[0])) continue;
    const src = k[0] === 'y' ? [...P.gy, ...(P.ban || [])].find(c => c && E().name(c) === text) : findCard(g, +k[0].split(':')[1]), d = src && src.zone !== 'hand' && E().data(src);
    const tx = d ? cardText(d) : ''; if (!REVIVES.test(tx) || /you cannot (?:Normal|Special) Summon/i.test(tx)) continue;
    let h; const drew = DREW;
    try { h = play(g, me, [k]); const up = () => h.p[me].m.filter(c => c && gy.includes(c.u)).length;
      for (let i = 0; i < 12 && h.winner == null && h.prompt; i++) { const q = h.prompt; if (up() && h.chain.length <= n) break;
        if (q.type === 'respond' && q.opts.some(o => o.key === 'pass') && h.chain.length > n) E().act(h, ['pass']);
        else if (q.p === me && (q.type === 'pick' || q.type === 'choose')) E().act(h, defaultAnswer(h, q)); else break; }
      const H = h.p[me], now = all(H);
      if (h.winner == null && up() === 1 && H.lp >= lp && hand.every(u => H.hand.some(c => c.u === u)) && mine.every(u => now.includes(u))
        && gy.filter(u => !H.gy.some(c => c.u === u)).length === 1) return k;
    } catch (e) {} finally { if (h) drop(h); DREW = drew; } }
  return null;
}
function mustDo(g, me, cands, L) {
  const pr = g.prompt; if (pr.p !== me) return null;
  if (pr.type === 'yesno') { const m = /^Activate (.+)'s effect\?$/.exec(pr.text || '') || /^(.+): [^:]+\?$/.exec(pr.text || '');   // "Sinister Serpent: Return to hand?" (R-2849)
    if (m && loopedOut(g, me, m[1])) { MUSTWHY = 'free'; return ['n']; } }
  if (g.tp === me && g.phase === 'standby' && (pr.type === 'yesno' || pr.type === 'respond') && cands.some(k => freeReviveDoomed(g, me, k))) { MUSTWHY = 'free'; return pr.type === 'yesno' ? ['n'] : ['pass']; }
  /* a free revive from the GY in my Standby Phase (Treeborn Frog: no cost, nothing lost) is always taken while a Monster Zone is open
   (Zack's queue, 2026-12-08: "Sim isnt consistently reborning treeborn frog on standby"; Advanced and Tournament passed it 6 of 6 times
   with a monster already out). Every player takes it: free Tribute fodder, a blocker, a body for a Synchro. Guard AI68. */
  if (g.tp === me && g.phase === 'standby' && g.p[me].m.some(c => !c) && (FREEREVIVE.test(pr.type === 'yesno' ? pr.text || '' : '') )) { MUSTWHY = 'free'; return ['y']; }
  if (g.tp === me && g.phase === 'standby' && (pr.type === 'respond' || pr.type === 'idle') && g.p[me].m.some(c => !c)) {
    const k = cands.find(k => { if (!/^a:/.test(k[0])) return false; const c = findCard(g, +k[0].split(':')[1]); return c && g.p[me].gy.includes(c) && FREEREVIVE_NAMES.includes(E().name(c)) && !freeReviveDoomed(g, me, k); });
    if (k) { MUSTWHY = 'free'; return k; } }
  // a card they added to their hand in the open is hit with Mind Crush at the first chance, and named when declaring (I-1357; guard AI65)
  if (pr.type === 'pick' && pr.declare) { const kn = knownHandNames(g, 1 - me), o = kn.length && pr.opts.find(x => kn.includes(x.label)); if (o) { MUSTWHY = 'crush'; return [o.key]; } }
  if ((pr.type === 'respond' || pr.type === 'idle') && knownHandNames(g, 1 - me).length) {
    const k = cands.find(k => /^a:/.test(k[0]) && crushCard(findCard(g, +k[0].split(':')[1]))); if (k) { MUSTWHY = 'crush'; return k; } }
  if (pr.type === 'respond' || pr.type === 'yesno') {
    const no = pr.type === 'respond' ? 'pass' : 'n'; if (!cands.some(k => k[0] !== no)) return null;
    const threat = g.p[1 - me].m.reduce((s, c) => s + (c ? E().atk(g, c) || 0 : 0), 0) + MUST_BURN;
    if (g.p[me].lp <= threat && losesAfter(g, me, [no])) {
      // The simulated pass also passes on all future attacks. Keep a
      // single Sakuretsu for the larger direct hit if the first is safe.
      if (pr.type === 'respond' && g.aw && !g.aw.t && !g.p[me].m.some(Boolean) &&
          cands.length === 2 && cands.some(k => /^a:/.test(k[0]) && E().data(findCard(g,+k[0].split(':')[1]))?.n === 'Sakuretsu Armor')) {
        const save = saveForBigger(g, me, cands);
        if (save) { MUSTWHY = 'save'; return save; }
      }
      /* Royal Oppression against Vayu is never an out: Vayu stays in the Graveyard and activates again, so each 800 LP only moves the loss
       closer (a player's report R-1880, 2026-12-16, Edison Tournament: it paid twice to stay alive and the payments put it in range of the
       2300 attack that ended the duel). Guard AI91. */
      const outs = cands.filter(k => k[0] !== no && !oppressVayu(g, me, k) && !losesAfter(g, me, k));
      MUSTWHY = 'alive'; if (!outs.length) { const fr = freeRevive(g, me, cands); if (fr) MUSTWHY = 'free'; return fr; } // lost on the board either way: still take the free monster (AI161)
      if (outs.length === 1) return outs[0];
      const sc = scoreAll(g, me, { ...L, budget: 300, work: L.work ? Math.round(L.work / 4) : 0 }, outs); sc.sort((a, b) => b.v - a.v); return sc[0].k;
    }
    if (pr.type === 'respond') { const c = chainOrLose(g, me, cands, L); if (c) { MUSTWHY = 'chain'; return c; } }
    const fs = freeSearch(g, me, cands); if (fs) { MUSTWHY = 'free'; return fs; } // AI134
    const fr = freeRevive(g, me, cands); if (fr) { MUSTWHY = 'free'; return fr; } // AI161
    if (pr.type === 'respond') { const s = saveForBigger(g, me, cands); if (s) { MUSTWHY = 'save'; return s; } }
  }
  if ((pr.type === 'pick' || pr.type === 'choose' || pr.type === 'yesno') && UNLOCK) { const k = unlockNext(g, me); if (k) { MUSTWHY = 'win'; return k; } } // AI59: the unlocking play's target
  if (pr.type === 'pick') { const k = saveAimed(g, me); if (k) { MUSTWHY = 'save'; return k; } } // AI173
  if (pr.type === 'choose') { const k = wallPay(g, me); if (k) { MUSTWHY = 'cost'; return k; } }
  if (pr.type === 'idle' && g.tp === me && g.phase === 'main1' && lethalOnBoard(g, me) && cands.some(k => k[0] === 'bp')) { MUSTWHY = 'win'; return ['bp']; } // lethal on board: go to battle (AI48)
  if (pr.type === 'idle' && g.tp === me && g.phase === 'main1' && cands.some(k => k[0] === 'bp')) { const k = unlockWin(g, me, cands); if (k) { MUSTWHY = 'win'; return k; } } // AI59
  if (pr.type === 'idle' && g.tp === me && g.phase === 'main1') { const k = switchLethal(g, me, cands); if (k) { MUSTWHY = 'win'; return k; } } // AI66: switch to Attack for lethal
  if (pr.type === 'idle' && g.tp === me && g.phase === 'main1') { const k = goLethal(g, me, cands); if (k) { MUSTWHY = 'win'; return k; } } // AI66: lethal on board, go to battle
  if (pr.type === 'idle' && g.tp === me && g.phase === 'main1' && canBattle(g) && !trapNegator(g, me) && g.p[1 - me].st.some(c => c && c.pos === 'set')
    && g.p[me].m.some(c => c && c.pos === 'atk' && (E().atk(g, c) || 0) >= GOOD_ATK)) { // R2c: clear the Set card, then attack
    const k = cands.find(k => /^a:/.test(k[0]) && stKill(findCard(g, +k[0].split(':')[1])) && !(massST(findCard(g, +k[0].split(':')[1])) && pointlessMassST(g, me, findCard(g, +k[0].split(':')[1]))));
    if (k) { MUSTWHY = 'clear'; return k; } }
  if (pr.type === 'idle' && g.tp === me && g.phase === 'main1' && !g.p[1 - me].m.some(Boolean) && !lethalOnBoard(g, me)
    && g.p[me].m.filter(c => c && c.pos === 'atk').length >= 2 && !g.p[me].st.some(c => c && c.pos === 'set') && g.p[me].m.some(c => !c)) { // R2d: max damage
    const ns = cands.map(k => [k, findCard(g, +((k[0].match(/^ns:(\d+)/) || [])[1]))]).filter(([k, c]) => c && /^ns:/.test(k[0]) && (parseInt(E().data(c).lv, 10) || 0) <= 4 && !idleHandTrap(c))
      .sort((a, b) => (E().atk(g, b[1]) || 0) - (E().atk(g, a[1]) || 0));
    if (ns.length && (E().atk(g, ns[0][1]) || 0) >= 1000) { MUSTWHY = 'press'; return ns[0][0]; } }
  if (pr.type === 'idle' && g.tp === me && g.phase === 'battle') { const s = sanity(g, me, ['endbp']); if (s && s[0].startsWith('atk:')) { MUSTWHY = 'win'; return s; } }
  if (pr.type === 'idle' && g.tp === me && g.phase === 'battle') { const pa = pressAttackers(g, me).sort((a, b) => (E().atk(g, b) || 0) - (E().atk(g, a) || 0)); // AI61
    for (const c of pa) { const o = attackChoice(g, pr.opts.filter(o => o.kind === 'atk' && o.u === c.u && cands.some(k => k[0] === o.key) && !throwAway(g, me, [o.key]))); if (o) { MUSTWHY = 'press'; return [o.key]; } } }
  if (pr.type === 'idle' && g.tp === me && g.phase === 'battle') { const k = battleLethal(g, me, cands); if (k) { MUSTWHY = 'win'; return k; } } // AI66: lethal attacks in the winning order
  if (pr.type === 'idle' && g.tp === me && g.phase === 'battle') { const k = freeAttack(g, me, cands); if (k) { MUSTWHY = 'press'; return k; } } // AI67: free attacks
  if (pr.type === 'idle' && g.tp === me && g.phase === 'battle' && valleyAttack(g, me)) { // AI102: attack a Cyber Valley that's in the way
    const at = pr.opts.filter(o => o.kind === 'atk' && o.t != null && cands.some(k => k[0] === o.key) && E().name(findCard(g, o.t)) === 'Cyber Valley').sort((a, b) => (E().atk(g, findCard(g, b.u)) || 0) - (E().atk(g, findCard(g, a.u)) || 0));
    if (at.length) { MUSTWHY = 'press'; return [at[0].key]; } }
  if (pr.type === 'idle' && g.tp === me && g.phase === 'battle' && intoBackrow(g, me) && !behind(g, me)) { // R2b: usually attack
    const o = pr.opts.filter(o => o.kind === 'atk' && o.t != null && cands.some(k => k[0] === o.key) && !throwAway(g, me, [o.key])).map(o => [o, findCard(g, o.u)])
      .filter(([, c]) => c && (E().atk(g, c) || 0) >= GOOD_ATK).sort((a, b) => (E().atk(g, b[1]) || 0) - (E().atk(g, a[1]) || 0))[0];
    if (o) { MUSTWHY = 'press'; return [o[0].key]; } }
  if (pr.type === 'idle') { const k = stopClock(g, me, cands, L); if (k) { MUSTWHY = 'clock'; return k; } }
  if (pr.type === 'pick' && pr.p === me && pr.max === 1 && /banish/.test(pr.text || '') && g.p[me].st.some(c => c && c.pos !== 'set' && E().name(c) === 'Gold Sarcophagus')) { // what Gold Sarcophagus fetches (AI164)
    const t = goldPick(g, me), o = t && pr.opts.find(o => o.u === t.c.u); if (o) { MUSTWHY = 'look'; return [o.key]; } }
  if (pr.type === 'pick' && pr.max === 1 && pr.hint === 'bad') { // and the removal's target is the clock
    const o = pr.opts.find(o => { const c = findCard(g, o.u); return c && c.zone === 'st' && c.ctrl !== me && c.pos !== 'set' && counterBurn(g, c, g.p[me].lp) >= 2500; });
    if (o) { MUSTWHY = 'clock'; return [o.key]; } }
  if (pr.type === 'pick' && pr.p === me && pr.max === 1 && g.phase === 'end' && g.p[me].st.some(c => c && c.pos !== 'set' && E().name(c) === 'Dust Tornado')) { // Dust Tornado takes the card Set this turn (AI164)
    const fr = freshSets(g, me), o = pr.opts.find(o => fr.some(c => c.u === o.u)); if (o) { MUSTWHY = 'look'; return [o.key]; } }
  /* 5. A card I pick from their hand after looking at it (Spiritual Water Art - Aoi, Mind Crush, Confiscation) is their best one: the
   lookahead swaps their hand for blank stand-ins, so every card tied and Aoi sent a plain monster over Mirror Force (2026-12-05, a
   Discord suggestion about the Frog Monarch computer). Every player takes the best card they saw. */
  if (pr.type === 'pick' && pr.p === me && pr.min <= 1 && pr.max === 1 && pr.opts.length > 1) {
    const cs = pr.opts.map(o => [o, findCard(g, o.u)]);
    if (cs.every(([, c]) => c && c.zone === 'hand' && c.owner !== me)) { cs.sort((a, b) => cardValue(g, b[1]) - cardValue(g, a[1])); MUSTWHY = 'look'; return [cs[0][0].key]; } }
  return null;
}
/* Look and discard (2026-12-05, a Discord suggestion: the Frog Monarch computer never used Spiritual Water Art - Aoi). The lookahead
 swaps their hand for blank stand-ins, each worth a flat 750, so an effect that looks at their hand and sends a card from it (Aoi,
 Confiscation) only ever took a blank card. After looking you take their best one, worth about a card more (LOOK_PICK), when they hold
 at least 2 cards to choose from. In their Draw or Standby Phase it is worth LOOK_EARLY more: the lookahead never plays their turn,
 so waiting looked free, but by their Main Phase the best card in their hand has been played. */
const LOOKHAND = /look at (?:your opponent's|their) hand[^.]*(?:send|discard)/i, LOOK_PICK = 600, LOOK_EARLY = 400;
function lookPick(g, me, keys) {
  const k = String(keys[0]); if (!/^a:/.test(k) || g.p[1 - me].hand.length < 2) return 0;
  const c = findCard(g, +k.split(':')[1]); if (!c || !LOOKHAND.test(cardText(E().data(c)))) return 0;
  return LOOK_PICK + (g.tp !== me && (g.phase === 'draw' || g.phase === 'standby') ? LOOK_EARLY : 0);
}
/* 4. Stop the clock (2026-12-05, a Discord report, Goat Advanced, Lockdown Burn): a face-up card of theirs that will deal lethal burn
 damage in their next Main Phase (Wave-Motion Cannon, counterBurn) is removed now when one of my plays removes it, the best-scored such
 play. Every player does it; Advanced's slips had left the Cannon standing. */
function stopClock(g, me, cands, L) {
  const lp = g.p[me].lp, clocks = g.p[1 - me].st.filter(c => c && c.pos !== 'set' && counterBurn(g, c, lp) >= 2500); if (!clocks.length) return null;
  const outs = cands.filter(k => /^a:/.test(k[0])).filter(k => { try { const h = play(g, me, [k]); rollout(h, me, true); const ok = clocks.every(c => { const x = findCard(h, c.u); return !x || x.zone !== 'st'; }); drop(h); return ok; } catch (e) { return false; } });
  if (!outs.length) return null; if (outs.length === 1) return outs[0];
  const sc = scoreAll(g, me, { ...L, budget: 300, work: L.work ? Math.round(L.work / 4) : 0 }, outs); sc.sort((a, b) => b.v - a.v); return sc[0].k;
}
/* Save a one-target attack Trap for the bigger attacker (a Discord report, 2026-12-06, Edison: the computer used Dimensional Prison on
 the first attacker every time). Dimensional Prison, Sakuretsu Armor, Magic Cylinder and the like answer one attacker, and the lookahead
 stops at the next free action, so it never saw the bigger monster still to attack. Every option but passing must be such a Trap, a
 monster of theirs that hasn't attacked this turn must have 500+ more ATK, every attack still to come together can't take my last
 Life Points, and this attack can't destroy a monster of mine worth keeping. */
const ONEATK = /declares an attack/i, ONEATK_T = /(?:that|the) attacking monster/i, ONEATK_ALL = /all (?:Attack Position )?monsters/i;
function saveForBigger(g, me, cands) {
  const pr = g.prompt; if (windowKind(pr.text) !== 'attack' || g.tp === me || !g.aw || !g.aw.a || g.aw.a.ctrl === me || !cands.some(k => k[0] === 'pass')) return null;
  const acts = cands.filter(k => k[0] !== 'pass'); if (!acts.length) return null;
  const ok = acts.every(k => { const c = /^a:/.test(k[0]) && findCard(g, +k[0].split(':')[1]); const t = c && cardText(E().data(c)); return c && c.zone === 'st' && c.ctrl === me && ONEATK.test(t) && ONEATK_T.test(t) && !ONEATK_ALL.test(t); });
  if (!ok) return null;
  const a = g.aw.a, A = E().atk(g, a) || 0, done = g.atkd && g.atkd.t === g.turnNo ? g.atkd.u : [a.u];
  const left = g.p[1 - me].m.filter(c => c && c !== a && c.pos === 'atk' && !done.includes(c.u));
  if (!left.some(c => (E().atk(g, c) || 0) >= A + 500)) return null;
  const incoming = A + left.reduce((s, c) => s + (E().atk(g, c) || 0), 0);
  // R-2002. Against direct attacks, reserve Sakuretsu if stopping the
  // largest visible hit leaves us with more LP and we can take the rest.
  if (g.p[me].lp <= incoming) {
    const lp = g.p[me].lp;
    if (g.aw.t || g.p[me].m.some(Boolean) || lp <= A ||
        !acts.every(k => E().data(findCard(g, +k[0].split(':')[1])).n === 'Sakuretsu Armor') ||
        !left.some(c => incoming - E().atk(g, c) < lp)) return null;
  }
  const t = g.aw.t; if (t && t.ctrl === me) { const lost = t.pos === 'atk' ? A > (E().atk(g, t) || 0) : A > (E().def(g, t) || 0); if (lost && cardValue(g, t, true) > 600) return null; }
  return ['pass'];
}
/* Wall of Revealing Light's payment (a player's report R-1291, 2026-12-06: the computer chose to pay all its Life Points, which the core
 never charged): pay just enough to stop their strongest face-up monster, the smallest offered amount at or above its ATK, keeping at
 least 2000 Life Points when it can; with nothing to stop, the least. The lookahead never plays their attacks, so it saw no reason to
 pay more than 1000. */
function wallPay(g, me) {
  const pr = g.prompt, L = g.chain[g.chain.length - 1]; if (!/number/i.test(pr.text || '') || !L || !L.c || L.p !== me || E().data(L.c).n !== 'Wall of Revealing Light') return null;
  const amt = pr.opts.map(o => ({ o, n: +o.label })).filter(x => x.n > 0).sort((a, b) => a.n - b.n); if (!amt.length) return null;
  const top = g.p[1 - me].m.reduce((m, c) => c && c.pos !== 'set' ? Math.max(m, E().atk(g, c) || 0) : m, 0), lp = g.p[me].lp;
  const fit = amt.find(x => x.n >= top && lp - x.n >= 2000) || amt.filter(x => lp - x.n >= 2000).pop() || amt[0];
  return [fit.o.key];
}
/* The monster their effect is about to take, saved by the card I chained (a player's report R-2840, 2026-12-28, Goat Tournament): Chaos Sorcerer
 targeted Tribe-Infecting Virus, the computer chained Book of Moon and turned Chaos Sorcerer face-down, which stops nothing. When choosing my own
 targeted monster keeps it on the field and the other choices lose it, it is the target. Tokens aren't worth it. Guard AI173. */
function saveAimed(g, me) {
  const pr = g.prompt; if (pr.type !== 'pick' || pr.p !== me || pr.max !== 1 || pr.opts.length < 2 || g.tp === me && g.phase === 'battle') return null;
  const stays = (k, u) => { let h; try { h = play(g, me, [[k]]); rollout(h, me, true); const x = findCard(h, u); return !!x && x.zone === 'm' && x.ctrl === me; } catch (e) { return null; } finally { if (h) drop(h); } };
  for (const c of aimedAt(g, me).filter(c => !/ Token$/.test(E().name(c))).sort((a, b) => cardValue(g, b) - cardValue(g, a))) { const o = pr.opts.find(o => o.u === c.u), x = pr.opts.find(o => o.u !== c.u); if (o && stays(o.key, c.u) && stays(x.key, c.u) === false) return [o.key]; }
  return null;
}
function chainOrLose(g, me, cands, L) {
  const mineSet = cands.filter(k => k[0].startsWith('a:')).map(k => ({ k, c: findCard(g, +k[0].split(':')[1]) }))
    .filter(x => x.c && x.c.zone === 'st' && x.c.pos === 'set' && x.c.ctrl === me);
  if (!mineSet.length) return null;
  let h; try { h = play(g, me, [['pass']]); rollout(h, me, true); } catch (e) { return null; }
  // an ATK boost that ends this turn (Rush Recklessly) only helps a face-up monster of mine: with none, its only target is theirs, so
  // it's never used just to save it (a player's report R-1216, 2026-12-05, Goat Tournament: its own Heavy Storm was about to destroy
  // the Set Rush Recklessly, and it boosted the player's Sangan, which only cut its Berserk Gorilla's damage by 700)
  const mineUp = g.p[me].m.some(c => c && c.pos !== 'set');
  const doomed = mineSet.filter(x => { const c = findCard(h, x.c.u); return !(c && c.zone === 'st' && c.pos === 'set') && (mineUp || !tempBoostOnly(x.c)); });
  if (!doomed.length) return null;
  const back = doomed.find(x => returnWorth(g, me, x.c)); if (back) return back.k; // AI63
  // (noHabit: a player's report R-2466, 2026-12-24, Edison Tournament: Heavy Storm on the Set Threatening Roar. Players activate it at only 19%
  // of those windows, almost all with nothing about to destroy it, and that habit took 372 points off chaining it)
  const sc = scoreAll(g, me, { ...L, noHabit: 1, budget: 300, work: L.work ? Math.round(L.work / 4) : 0 }, [['pass'], ...doomed.map(x => x.k)]); sc.sort((a, b) => b.v - a.v);
  // the card is gone either way, so near ties go to using it: the score is read at the next free action, before a later phase, so a card
  // whose worth comes later (Threatening Roar stops this turn's attacks) looked as good as losing it (a player's report R-1154, 2026-12-04:
  // Tournament passed Roar to Heavy Storm at 4845 to 4840, then took the attacks). Passing still wins when it is clearly better.
  const pass = sc.find(s => s.k[0] === 'pass'), best = sc.find(s => s.k[0] !== 'pass');
  return best && best.v >= pass.v - CHAIN_TIE ? best.k : null;
}
const CHAIN_TIE = 300; // Zack (2026-12-07): chain a card that's about to be destroyed "almost always", unless it would clearly hurt
/* Return from the Different Dimension about to be destroyed on the opponent's turn (a Discord report, 2026-12-07, Edison: the
 computer let Heavy Storm destroy its Set Return with Goyo Guardian and two more banished, then faced 4200 ATK with an empty field).
 The lookahead stops before their attacks, so it saw only half the Life Points paid and the monsters banished again in the End
 Phase, never the attacks they block. Chained before their Battle Phase is over when the returning monsters are worth the payment
 (their ATK adds up to half my Life Points or more) or their attackers would otherwise deal lethal. Every level and the Hint. */
function returnCard(c) { const d = c && E().data(c); return !!d && d.k === 'trap' && /Special Summon as many of your banished monsters/i.test(d.tx || ''); }
function returnWorth(g, me, c) {
  if (!returnCard(c) || g.tp === me || !['draw', 'standby', 'main1', 'battle'].includes(g.phase)) return false;
  const back = g.p[me].ban.filter(x => { const d = x && E().data(x); return d && x.pos !== 'set' && d.k !== 'spell' && d.k !== 'trap'; });
  if (!back.length) return false;
  const free = g.p[me].m.filter(x => !x).length, atk = back.map(x => parseInt(E().data(x).atk, 10) || 0).sort((a, b) => b - a).slice(0, free).reduce((s, a) => s + a, 0);
  const incoming = g.p[1 - me].m.reduce((s, x) => s + (x && x.pos === 'atk' ? E().atk(g, x) || 0 : 0), 0);
  return atk >= g.p[me].lp / 2 || (incoming >= g.p[me].lp && !g.p[me].m.some(Boolean));
}
AI.mustDo = (g, me, level = 'tournament') => { setupUnknown(); const c = candidates(g, g.prompt); return c.length > 1 ? mustDo(g, me, c, levelOf(level)) : null; };
/* One decision path (2026-11-30, Zack: the Hint has to keep up as the computer gets smarter). prepare() and finish() are shared by
 AI.decide (the computer's own move, with its level's slips and noise in between) and AI.best (the strongest move with none: the
 Hint, the review). Every must-do play, candidate rule and last check lives in them, so a new rule reaches the computer and the
 Hint at once. Keep new rules out of decide's middle part, which holds only the deliberate mistakes. */
function prepare(g, me, L) {
  setupUnknown(); HIDE_SEED = Math.floor(Math.random() * 2 ** 31); remember(g, me); noteLive(g, me);
  const pr = g.prompt, cands = candidates(g, pr);
  // An optional selection with no targets still needs an answer. Never
  // sample a random move from an empty array on the beginner levels.
  if (!cands.length) cands.push(defaultAnswer(g, pr));
  if (['idle', 'respond'].includes(pr.type) && cands.length > 1) {
    for (let i = cands.length - 1; i >= 0 && cands.length > 1; i--)
      if (ownChaosBanish(g, me, cands[i], pr.type)) cands.splice(i, 1);
  }
  // R-2086. Serpent is optional and can prompt repeatedly in the same Standby Phase.
  if (pr.type === 'yesno' && /^Sinister Serpent: Return to hand/.test(pr.text || '') &&
      pr.opts.some(o => o.key === 'n') && g.p.some(P => P.m.some(c =>
        c && c.pos !== 'set' && !c.negated && E().name(c) === 'The End of Anubis')))
    return { cands: [['n']], fixed: ['n'], must: true };
  // Public information only. Filter before forced plays and random slips.
  if (pr.type === 'idle' && cands.some(k => /^(end|mp2|bp|endbp)$/.test(k[0]))) {
    for (let i = cands.length - 1; i >= 0; i--) {
      const key = cands[i][0];
      // Don't weaken a borrowed attacker to set up a back-row wipe
      // we intend to avoid. Keep defensive switches against real threats.
      if (key.startsWith('pos:') && g.phase==='main1' && g.p[me].lp<=2000) {
        const c=findCard(g,+key.split(':')[1]), foes=g.p[1-me].m.filter(Boolean);
        if (c && c.owner!==me && c.pos==='atk' && E().atk(g,c)>E().def(g,c) &&
            foes.length===1 && costlyGigantes(g,me,foes[0])) {
          cands.splice(i,1);
          continue;
        }
      }
      // R-2075. Sheep cannot pay for a Tribute Set. Don't trade a live boss
      // for a Thunder Dragon when there is no other tribute.
      if (/^(?:set|ns):/.test(key) && g.p[me].hand.some(c => c.u === +key.split(':')[1] && E().name(c) === 'Thunder Dragon')) {
        const bodies = g.p[me].m.filter(c => c && E().name(c) !== 'Sheep Token');
        if (bodies.length && bodies.every(c => c.pos !== 'set' && !c.negated && E().atk(g,c) >= 2400)) {
          cands.splice(i, 1);
          continue;
        }
      }
      if (key.startsWith('a:')) {
        const c = findCard(g, +key.split(':')[1]);
        // R-2171. Opening with one strong Set monster, don't spend a
        // second card for a weaker effectless Fusion. Preserve other lines.
        if (g.turnNo === 1 && c && E().name(c) === 'Metamorphosis' && E().format() === 'goat') {
          const bodies = g.p[me].m.filter(Boolean);
          if (bodies.length === 1 && bodies[0].pos === 'set') {
            const d = E().data(bodies[0]);
            const targets = g.p[me].extra.map(x => E().data(x)).filter(f => +f.lv === +d.lv);
            if (targets.length && targets.every(f => f.ab === 'Fusion' && +f.atk < +d.atk && +f.def < +d.def)) {
              cands.splice(i, 1);
              continue;
            }
          }
        }
        // Jinzo - Returner revives only until the End Phase. Save the OTK
        // on the opening turn, when a Battle Phase isn't legal.
        if (g.turnNo === 1 && c && E().name(c) === 'Future Fusion' &&
            g.p[me].deck.some(x => E().name(x) === 'Jinzo - Returner') &&
            g.p[me].deck.some(x => E().name(x) === 'Jinzo')) {
          cands.splice(i, 1);
          continue;
        }
        if (c && (c.zone === 'hand' || (c.zone === 'st' && c.pos === 'set')) &&
            E().data(c).n === 'Messenger of Peace' && g.p.some(P => P.st.some(x =>
              x && x.pos !== 'set' && !x.negated && E().data(x).n === 'Messenger of Peace'))) cands.splice(i, 1);
      } else if (key.startsWith('atk:')) {
        const [, u, v] = key.split(':');
        const t = v && findCard(g, +v);
        if (costlyGigantes(g,me,t)) {
          const attacker=findCard(g,+u);
          if (attacker && E().atk(g,attacker)>E().def(g,t) && !clearsDefense(attacker,t)) {
            cands.splice(i,1);
            continue;
          }
        }
        if (!t || t.pos !== 'atk' || t.negated || g.p[1-me].lp <= 2000 || E().data(t).n !== 'Injection Fairy Lily') continue;
        const a = findCard(g, +u);
        if (a && (E().name(a) === "Rose Token" || E().atk(g, t) + 3000 - E().atk(g, a) >= g.p[me].lp) &&
            E().atk(g, a) < E().atk(g, t) + 3000) cands.splice(i, 1);
      }
    }
  }
  if (cands.length === 1) return { cands, fixed: cands[0] };
  if (L.combo) { const win = comboWin(g, me, L); if (win) { MUSTWHY = 'win'; return { cands, fixed: win, must: true }; } }
  const must = mustDo(g, me, cands, L); if (must) return { cands, fixed: must, must: true }; // every level, before any slip (Must-do plays)
  if (pr.type === 'pick' && pr.opts.some(o => { const c = findCard(g, o.u); return c && c.zone === 'deck' && c.owner !== me; })) return { cands, fixed: defaultAnswer(g, pr) };
  return { cands, fixed: null };
}
/* The opening turn (a player's report R-2403, 2026-12-24, Goat Tournament: turn 1, Toon Cannon Soldier face-up in Attack Position, nothing Set). There
 is no attack to make on turn 1, so a monster under GOOD_ATK is Set instead of Summoned face-up when nothing protects it (no Set card, no Trap or
 Quick-Play Spell to Set) and it has no use this turn: no effect of its Summon, no effect of its own worth using now, no Special Summon it opens. A monster
 players Summon face-up LEARN_FACEUP of the time or more stays face-up. Every level and the Hint. Guard AI130. */
/* Small monsters players Set on their first turn, with the share of players who do (tools/opening_sets.mjs writes the block). They Set them just as often with
 a Trap or a Set card beside them (2026-12-28: Mystic Tomato at Tournament went face-up 87 times of 87), so nothing else on the field changes it: at 90% or
 more it is always Set, under that unless it has a use this turn. Perfect Circle reads Goat's list, the later formats Edison's. Guard AI161. */
// OPENING:BEGIN
const OPENING = {"edison":{"Apprentice Magician":0.73,"Banisher of the Light":0.86,"Batteryman Micro-Cell":1,"Big Shield Gardna":1,"Blackwing - Mistral the Silver Shield":0.87,"Blackwing - Vayu the Emblem of Honor":0.85,"Blast Sphere":1,"Command Knight":0.7,"Crystal Seer":0.99,"D.D. Scout Plane":0.92,"Dandylion":0.98,"Dekoichi the Battlechanted Locomotive":0.99,"Des Koala":0.99,"Des Lacooda":0.96,"Dupe Frog":0.98,"Elemental HERO Clayman":0.96,"Elemental HERO Woodsman":0.95,"Fishborg Blaster":0.9,"Flamvell Guard":0.86,"Flip Flop Frog":0.93,"Flying Kamakiri 1":0.85,"Fortress Warrior":0.92,"Giant Germ":0.93,"Giant Rat":0.86,"Gladiator Beast Hoplomus":0.97,"Goblin Zombie":0.81,"Gravekeeper's Guard":1,"Gravekeeper's Spy":1,"Honest":0.86,"Jinzo - Returner":0.86,"Legendary Jujitsu Master":0.98,"Level Eater":1,"Machina Peacekeeper":0.9,"Magical Merchant":1,"Man-Eater Bug":1,"Marshmallon":0.99,"Masked Dragon":0.75,"Mind Protector":0.83,"Morphing Jar":1,"Mother Grizzly":0.7,"Mystic Tomato":0.71,"Necro Gardna":0.98,"Needle Worm":1,"Nimble Momonga":1,"Nova Summoner":0.68,"Ojama Blue":0.98,"Old Vindictive Magician":1,"Plaguespreader Zombie":0.96,"Pyramid Turtle":0.94,"Quillbolt Hedgehog":0.92,"Ryko, Lightsworn Hunter":1,"Sangan":0.92,"Snowman Eater":0.99,"Spirit Reaper":0.99,"Stealth Bird":0.73,"Super-Nimble Mega Hamster":0.99,"The White Stone of Legend":0.8,"Totem Dragon":0.76,"Treeborn Frog":0.95,"UFO Turtle":0.86,"Volcanic Shell":0.84,"Warm Worm":1,"Warrior Lady of the Wasteland":0.88,"Witch of the Black Forest":0.66,"XX-Saber Emmersblade":0.8},"goat":{"4-Starred Ladybug of Doom":1,"A Cat of Ill Omen":0.97,"Alpha The Magnet Warrior":0.74,"Apprentice Magician":0.95,"Aqua Madoor":0.98,"Banisher of the Light":0.96,"Battle Footballer":1,"Beaver Warrior":0.85,"Big Eye":1,"Big Shield Gardna":1,"Blast Sphere":1,"Bubonic Vermin":0.95,"Castle of Dark Illusions":1,"Charcoal Inpachi":1,"Cipher Soldier":0.76,"Cocoon of Evolution":1,"Command Knight":0.75,"Crass Clown":0.88,"Cyber Jar":1,"Dark Mimic LV1":0.98,"Dark Mimic LV3":0.92,"Dark-Eyes Illusionist":1,"Dekoichi the Battlechanted Locomotive":0.96,"Des Koala":1,"Des Lacooda":0.96,"Dragon Piper":1,"Elemental HERO Clayman":0.98,"Feral Imp":0.61,"Gear Golem the Moving Fortress":1,"Giant Germ":0.88,"Giant Rat":0.62,"Giant Soldier of Stone":0.99,"Golem Sentry":0.98,"Gravekeeper's Guard":1,"Gravekeeper's Spy":0.99,"Gyaku-Gire Panda":0.65,"Hane-Hane":1,"Hiro's Shadow Scout":1,"Humanoid Slime":0.99,"Iron Blacksmith Kotetsu":0.98,"Jellyfish":0.97,"Kiseitai":0.98,"Legendary Jujitsu Master":0.98,"Magical Merchant":0.99,"Magician of Faith":0.98,"Man-Eater Bug":1,"Mask of Darkness":1,"Medusa Worm":1,"Milus Radiant":0.91,"Morphing Jar":1,"Morphing Jar #2":1,"Mystic Tomato":0.62,"Mystical Elf":0.99,"Needle Worm":1,"Newdoria":0.77,"Night Assailant":0.99,"Nightmare Penguin":0.99,"Nimble Momonga":0.94,"Old Vindictive Magician":1,"One-Eyed Shield Dragon":0.84,"Penguin Soldier":0.99,"Peten the Dark Clown":0.97,"Pinch Hopper":0.72,"Poison Mummy":1,"Protector of the Throne":1,"Pyramid Turtle":0.7,"Roulette Barrel":0.99,"Royal Magical Library":0.69,"Sangan":0.73,"Sinister Serpent":0.92,"Skelengel":1,"Skull-Mark Ladybug":0.98,"Soul Tiger":1,"Spirit Reaper":0.95,"Stealth Bird":0.98,"Stone Statue of the Aztecs":1,"Swarm of Locusts":1,"Swarm of Scarabs":0.96,"The Dark - Hex-Sealed Fusion":0.88,"The Dragon Dwelling in the Cave":1,"The Forgiving Maiden":1,"The Gross Ghost of Fled Dreams":0.89,"Troop Dragon":0.83,"Tsukuyomi":0.93,"UFO Turtle":0.71,"Wall of Illusion":1,"Witch of the Black Forest":0.88,"Yomi Ship":0.99}};
const LATER_SET = {"edison":{"e0":{"Batteryman Micro-Cell":1,"Blackwing - Mistral the Silver Shield":0.78,"Crystal Seer":0.97,"D.D. Crow":0.89,"Dandylion":0.85,"Dekoichi the Battlechanted Locomotive":0.85,"Des Lacooda":0.86,"Dupe Frog":0.93,"Flamvell Guard":0.69,"Gravekeeper's Guard":0.82,"Gravekeeper's Spy":0.93,"Marshmallon":1,"Morphing Jar":0.98,"Necro Gardna":0.69,"Ojama Blue":0.77,"Plaguespreader Zombie":0.69,"Ryko, Lightsworn Hunter":1,"Snowman Eater":1,"Super-Nimble Mega Hamster":0.97,"Treeborn Frog":0.9,"Volcanic Shell":0.89},"e1":{"Batteryman Micro-Cell":0.97,"Big Shield Gardna":0.91,"Crystal Seer":0.97,"Dekoichi the Battlechanted Locomotive":0.82,"Des Lacooda":0.65,"Dupe Frog":0.64,"Gravekeeper's Guard":0.72,"Gravekeeper's Spy":0.74,"Man-Eater Bug":0.97,"Marshmallon":1,"Morphing Jar":0.96,"Needle Worm":1,"Night Assailant":1,"Old Vindictive Magician":0.87,"Penguin Soldier":0.97,"Ryko, Lightsworn Hunter":0.96,"Snowman Eater":0.94,"Stealth Bird":0.79,"Super-Nimble Mega Hamster":0.81,"Treeborn Frog":0.63},"o0":{"A Cat of Ill Omen":1,"Apprentice Magician":0.79,"Aqua Madoor":1,"Arcana Force 0 - The Fool":0.97,"Banisher of the Light":0.82,"Barrier Statue of the Inferno":0.66,"Batteryman Micro-Cell":1,"Battle Fader":0.75,"Big Shield Gardna":1,"Blackwing - Mistral the Silver Shield":0.73,"Blackwing - Vayu the Emblem of Honor":0.71,"Blast Sphere":0.97,"Chamberlain of the Six Samurai":0.89,"Cross Porter":0.66,"Crystal Beast Emerald Tortoise":0.97,"Crystal Beast Ruby Carbuncle":0.84,"Crystal Seer":0.97,"Cyber Jar":1,"D.D. Crow":0.94,"D.D. Scout Plane":0.8,"D.D. Warrior":0.72,"Dandylion":0.94,"Dekoichi the Battlechanted Locomotive":0.97,"Des Koala":0.99,"Des Lacooda":0.95,"Destiny HERO - Defender":0.98,"Djinn Releaser of Rituals":0.85,"Dupe Frog":0.96,"Elemental HERO Clayman":0.96,"Elemental HERO Woodsman":0.86,"Evil HERO Infernal Prodigy":0.83,"Exodia the Forbidden One":0.81,"Fishborg Blaster":0.88,"Flamvell Guard":0.73,"Flip Flop Frog":0.94,"Fortress Warrior":0.81,"Fossil Dyna Pachycephalo":0.79,"Gear Golem the Moving Fortress":0.97,"Giant Germ":0.82,"Giant Rat":0.6,"Giant Soldier of Stone":0.97,"Gladiator Beast Hoplomus":0.77,"Golem Sentry":0.98,"Grave Squirmer":1,"Gravekeeper's Guard":0.98,"Gravekeeper's Priestess":0.76,"Gravekeeper's Spy":0.97,"Helios - The Primordial Sun":0.88,"Herald of Orange Light":0.63,"Honest":0.68,"Howling Insect":0.69,"Jade Knight":0.72,"Jenis, Lightsworn Mender":0.89,"Jinzo - Returner":0.63,"King of the Swamp":0.8,"Left Arm of the Forbidden One":0.93,"Left Leg of the Forbidden One":0.96,"Legendary Jujitsu Master":0.89,"Level Eater":0.82,"Machina Peacekeeper":0.86,"Magical Merchant":0.99,"Magician of Faith":1,"Majestic Dragon":0.84,"Man-Eater Bug":0.98,"Marshmallon":1,"Mecha Bunny":0.98,"Mind Protector":0.76,"Morphing Jar":0.99,"Morphing Jar 2":1,"Morphtronic Boarden":0.63,"Mother Grizzly":0.61,"Necro Gardna":0.91,"Necroface":0.7,"Needle Worm":1,"Night Assailant":0.99,"Nimble Momonga":0.9,"Ojama Blue":0.69,"Ojama Green":0.63,"Old Vindictive Magician":0.97,"Penguin Soldier":0.99,"Plaguespreader Zombie":0.87,"Pyramid Turtle":0.7,"Quillbolt Hedgehog":0.84,"Right Arm of the Forbidden One":0.92,"Right Leg of the Forbidden One":0.94,"Ryko, Lightsworn Hunter":0.99,"Sangan":0.78,"Shield Wing":0.97,"Shien's Footsoldier":0.95,"Skelengel":1,"Snowman Eater":0.99,"Spirit Reaper":0.97,"Stealth Bird":0.86,"Stone Statue of the Aztecs":1,"Super-Nimble Mega Hamster":0.98,"Test Tiger":0.62,"The White Stone of Legend":0.73,"Totem Dragon":0.7,"Treeborn Frog":0.92,"Troop Dragon":0.93,"Tuningware":0.85,"UFO Turtle":0.65,"Volcanic Scattershot":1,"Volcanic Shell":0.83,"Wall of Illusion":0.93,"Warm Worm":0.95,"Winged Kuriboh":0.9,"Wroughtweiler":0.83},"o1":{"A Cat of Ill Omen":0.96,"Aqua Madoor":0.97,"Banisher of the Light":0.82,"Batteryman Micro-Cell":0.98,"Big Shield Gardna":0.94,"Blast Sphere":0.96,"Crystal Beast Emerald Tortoise":0.76,"Crystal Beast Ruby Carbuncle":0.7,"Crystal Seer":0.98,"Cyber Jar":1,"D.D. Crow":0.63,"Dandylion":0.68,"Dekoichi the Battlechanted Locomotive":0.92,"Des Koala":0.97,"Des Lacooda":0.91,"Destiny HERO - Defender":0.86,"Djinn Releaser of Rituals":0.7,"Dupe Frog":0.72,"Elemental HERO Clayman":0.87,"Elemental HERO Woodsman":0.64,"Exodia the Forbidden One":0.69,"Flip Flop Frog":0.81,"Gear Golem the Moving Fortress":0.88,"Giant Germ":0.7,"Giant Soldier of Stone":0.76,"Golem Sentry":0.87,"Gravekeeper's Guard":0.86,"Gravekeeper's Spy":0.86,"Hane-Hane":0.95,"Left Arm of the Forbidden One":0.82,"Left Leg of the Forbidden One":0.87,"Magical Merchant":0.95,"Magician of Faith":0.98,"Man-Eater Bug":0.97,"Marshmallon":0.99,"Mind Protector":0.6,"Morphing Jar":0.98,"Morphing Jar 2":0.98,"Necro Gardna":0.68,"Needle Worm":1,"Night Assailant":0.97,"Nimble Momonga":0.73,"Old Vindictive Magician":0.99,"Penguin Soldier":0.99,"Right Arm of the Forbidden One":0.86,"Right Leg of the Forbidden One":0.91,"Ryko, Lightsworn Hunter":0.97,"Shield Wing":0.83,"Skelengel":0.97,"Snowman Eater":0.99,"Sonic Chick":0.65,"Stealth Bird":0.84,"Stone Statue of the Aztecs":1,"Super-Nimble Mega Hamster":0.89,"Swarm of Scarabs":0.9,"Treeborn Frog":0.8,"Troop Dragon":0.71,"Wall of Illusion":0.93,"Warm Worm":0.86,"Wroughtweiler":0.67},"m2":{"Blackwing - Mistral the Silver Shield":0.86,"Blackwing - Vayu the Emblem of Honor":0.92,"Crystal Seer":1,"Dandylion":0.97,"Dekoichi the Battlechanted Locomotive":0.97,"Des Lacooda":0.99,"Dupe Frog":0.86,"Evil HERO Infernal Prodigy":0.92,"Flamvell Guard":0.83,"Flip Flop Frog":0.93,"Fossil Dyna Pachycephalo":0.6,"Giant Rat":0.89,"Gladiator Beast Hoplomus":0.96,"Gladiator Beast Secutor":0.61,"Goblin Zombie":0.88,"Gravekeeper's Guard":1,"Gravekeeper's Spy":1,"Honest":0.95,"Jinzo - Returner":0.92,"Legendary Jujitsu Master":1,"Magical Merchant":1,"Marshmallon":1,"Morphing Jar":1,"Necro Gardna":0.97,"Plaguespreader Zombie":0.69,"Pyramid Turtle":0.96,"Ryko, Lightsworn Hunter":1,"Sangan":0.96,"Shining Angel":0.76,"Snowman Eater":1,"Spirit Reaper":0.95,"Super-Nimble Mega Hamster":1,"The White Stone of Legend":0.8,"Treeborn Frog":0.96,"Volcanic Shell":0.92,"XX-Saber Emmersblade":0.7}},"goat":{"e0":{"4-Starred Ladybug of Doom":0.98,"Apprentice Magician":0.79,"Aqua Madoor":0.74,"Banisher of the Light":0.9,"Big Shield Gardna":0.98,"Cyber Jar":0.96,"Dark Mimic LV1":0.95,"Dark Mimic LV3":0.66,"Dekoichi the Battlechanted Locomotive":0.76,"Des Koala":0.94,"Des Lacooda":0.85,"Elemental HERO Clayman":0.82,"Gear Golem the Moving Fortress":0.93,"Giant Soldier of Stone":0.79,"Golem Sentry":0.71,"Gravekeeper's Guard":0.86,"Gravekeeper's Spy":0.86,"Hane-Hane":0.93,"Iron Blacksmith Kotetsu":0.92,"Magical Merchant":0.92,"Magician of Faith":0.97,"Man-Eater Bug":0.96,"Mask of Darkness":0.96,"Morphing Jar":0.95,"Morphing Jar #2":0.99,"Mystical Elf":0.87,"Needle Worm":0.99,"Night Assailant":0.98,"Nightmare Penguin":0.83,"Old Vindictive Magician":1,"Penguin Soldier":0.96,"Peten the Dark Clown":0.67,"Roulette Barrel":0.73,"Royal Magical Library":0.74,"Sinister Serpent":0.63,"Stealth Bird":0.85,"Stone Statue of the Aztecs":1,"Swarm of Locusts":0.84,"Swarm of Scarabs":0.77,"The Dragon Dwelling in the Cave":0.63,"Tsukuyomi":0.62,"Wall of Illusion":0.81,"Yomi Ship":0.73},"e1":{"4-Starred Ladybug of Doom":0.82,"A Cat of Ill Omen":0.96,"Banisher of the Light":0.75,"Big Shield Gardna":0.95,"Castle of Dark Illusions":0.78,"Cyber Jar":0.85,"Dark Mimic LV1":0.9,"Dekoichi the Battlechanted Locomotive":0.66,"Des Koala":0.88,"Gear Golem the Moving Fortress":0.77,"Golem Sentry":0.64,"Gravekeeper's Guard":0.74,"Gravekeeper's Spy":0.7,"Hane-Hane":0.89,"Humanoid Slime":0.76,"Iron Blacksmith Kotetsu":0.86,"Magical Merchant":0.89,"Magician of Faith":0.95,"Man-Eater Bug":0.95,"Mask of Darkness":0.87,"Morphing Jar":0.93,"Morphing Jar #2":0.94,"Mystical Elf":0.85,"Needle Worm":0.99,"Night Assailant":0.91,"Nightmare Penguin":0.71,"Old Vindictive Magician":0.93,"Penguin Soldier":0.9,"Royal Magical Library":0.77,"Stealth Bird":0.83,"Stone Statue of the Aztecs":0.93,"Wall of Illusion":0.6},"o0":{"4-Starred Ladybug of Doom":0.99,"8-Claws Scorpion":0.6,"A Cat of Ill Omen":0.99,"Alpha The Magnet Warrior":0.63,"Amazoness Blowpiper":0.71,"Apprentice Magician":0.9,"Aqua Madoor":0.94,"Armaill":0.8,"Armed Ninja":0.96,"Balloon Lizard":0.97,"Banisher of the Light":0.91,"Battle Footballer":0.97,"Beaver Warrior":0.68,"Big Eye":0.93,"Big Insect":0.83,"Big Shield Gardna":0.99,"Blast Sphere":0.88,"Brain Jacker":0.96,"Bubonic Vermin":0.97,"Burning Algae":0.91,"Castle of Dark Illusions":0.96,"Ceremonial Bell":0.95,"Charcoal Inpachi":0.99,"Cockroach Knight":0.7,"Cocoon of Evolution":0.94,"Crass Clown":0.74,"Cyber Jar":0.99,"D.D. Trainer":0.93,"Dark Mimic LV1":0.9,"Dark Mimic LV3":0.86,"Dark Scorpion - Meanae the Thorn":0.88,"Dark-Eyes Illusionist":0.9,"Dekoichi the Battlechanted Locomotive":0.88,"Des Koala":0.98,"Des Lacooda":0.94,"Desrook Archfiend":0.7,"Dice Jar":0.97,"Dragon Piper":0.94,"Elemental HERO Clayman":0.97,"Exodia the Forbidden One":0.72,"Fiber Jar":0.99,"Flame Manipulator":0.74,"Gale Lizard":0.88,"Gear Golem the Moving Fortress":0.96,"Giant Germ":0.82,"Giant Soldier of Stone":0.9,"Goddess with the Third Eye":0.61,"Gokibore":0.75,"Golem Sentry":0.92,"Gravekeeper's Guard":0.97,"Gravekeeper's Spy":0.97,"Gravekeeper's Watcher":0.66,"Greenkappa":1,"Griffore":0.74,"Guardian of the Labyrinth":0.65,"Hand of Nephthys":0.66,"Hane-Hane":0.98,"Hiro's Shadow Scout":0.99,"Humanoid Slime":0.96,"Iron Blacksmith Kotetsu":0.94,"Island Turtle":0.93,"Jellyfish":0.76,"Jigen Bakudan":0.94,"Jowls of Dark Demise":0.94,"King of the Swamp":0.88,"Kiseitai":0.98,"Kuriboh":0.78,"Lady of Faith":0.76,"Left Arm of the Forbidden One":0.82,"Left Leg of the Forbidden One":0.82,"Legendary Jujitsu Master":0.94,"Magical Merchant":0.91,"Magician of Faith":0.94,"Maiden of the Aqua":0.95,"Mammoth Graveyard":0.6,"Man-Eater Bug":0.99,"Masaki the Legendary Swordsman":0.62,"Mask of Darkness":0.97,"Medusa Worm":0.93,"Milus Radiant":0.75,"Mine Golem":0.98,"Morphing Jar":0.99,"Morphing Jar #2":0.99,"Mystic Horseman":0.61,"Mystical Elf":0.97,"Mystical Shine Ball":0.76,"Needle Worm":0.99,"Newdoria":0.62,"Night Assailant":0.98,"Nightmare Penguin":0.95,"Nimble Momonga":0.87,"Ojama Green":0.97,"Old Vindictive Magician":0.98,"One-Eyed Shield Dragon":0.89,"Oppressed People":0.98,"Penguin Knight":0.83,"Penguin Soldier":0.98,"Peten the Dark Clown":0.93,"Petit Dragon":0.95,"Pinch Hopper":0.69,"Pitch-Dark Dragon":0.61,"Poison Mummy":0.99,"Prevent Rat":1,"Prickle Fairy":1,"Princess of Tsurugi":0.97,"Protector of the Sanctuary":0.93,"Protector of the Throne":0.94,"Right Arm of the Forbidden One":0.83,"Right Leg of the Forbidden One":0.8,"Roulette Barrel":0.84,"Royal Magical Library":0.7,"Sangan":0.68,"Serpentine Princess":0.82,"Sinister Serpent":0.75,"Skelengel":0.97,"Skull Servant":0.9,"Skull-Mark Ladybug":0.94,"Soul Tiger":0.99,"Soul-Absorbing Bone Tower":0.6,"Spear Cretin":0.99,"Spirit Reaper":0.93,"Spirit of the Harp":0.98,"Stealth Bird":0.95,"Stone Statue of the Aztecs":0.99,"Swarm of Locusts":0.9,"Swarm of Scarabs":0.95,"The Dark - Hex-Sealed Fusion":0.75,"The Dragon Dwelling in the Cave":0.93,"The Forgiving Maiden":0.97,"The Gross Ghost of Fled Dreams":0.83,"The Light - Hex-Sealed Fusion":0.98,"The Portrait's Secret":0.87,"The Thing in the Crater":0.85,"The Unhappy Maiden":0.97,"Thousand-Eyes Idol":0.87,"Three-Headed Geedo":0.73,"Toon Alligator":0.85,"Toon Masked Sorcerer":0.6,"Trap Master":0.96,"Troop Dragon":0.84,"Wall of Illusion":0.97,"Winged Kuriboh":0.85,"Witch of the Black Forest":0.73,"Yomi Ship":0.87},"o1":{"4-Starred Ladybug of Doom":0.97,"A Cat of Ill Omen":0.98,"Apprentice Magician":0.7,"Aqua Madoor":0.87,"Armaill":0.65,"Armed Ninja":0.87,"Balloon Lizard":0.63,"Banisher of the Light":0.88,"Battle Footballer":0.92,"Big Eye":0.93,"Big Shield Gardna":0.98,"Blast Sphere":0.8,"Brain Jacker":0.95,"Bubonic Vermin":0.89,"Burning Algae":0.75,"Castle of Dark Illusions":0.89,"Ceremonial Bell":0.87,"Charcoal Inpachi":0.97,"Cobra Jar":1,"Cocoon of Evolution":0.97,"Crass Clown":0.61,"Crimson Ninja":0.97,"Cyber Jar":0.97,"D.D. Trainer":0.98,"Dark Mimic LV1":0.93,"Dark Mimic LV3":0.77,"Dark Scorpion - Meanae the Thorn":0.61,"Dark-Eyes Illusionist":0.89,"Dekoichi the Battlechanted Locomotive":0.83,"Des Koala":0.98,"Des Lacooda":0.92,"Dice Jar":0.98,"Dragon Piper":0.9,"Earthbound Spirit":0.93,"Electric Snake":0.6,"Elemental HERO Clayman":0.83,"Fiber Jar":0.97,"Gale Lizard":0.8,"Gear Golem the Moving Fortress":0.87,"Giant Germ":0.71,"Giant Soldier of Stone":0.76,"Golem Sentry":0.9,"Gravekeeper's Guard":0.93,"Gravekeeper's Spy":0.86,"Greenkappa":0.97,"Hane-Hane":0.99,"Hiro's Shadow Scout":0.99,"Humanoid Slime":0.93,"Iron Blacksmith Kotetsu":0.94,"Island Turtle":0.83,"Jigen Bakudan":0.92,"Jowls of Dark Demise":0.96,"Keldo":0.65,"King of the Swamp":0.63,"Kiseitai":0.99,"Kuriboh":0.74,"Left Arm of the Forbidden One":0.77,"Left Leg of the Forbidden One":0.81,"Legendary Jujitsu Master":0.7,"M-Warrior #2":0.63,"Magical Merchant":0.93,"Magical Plant Mandragola":0.91,"Magician of Faith":0.97,"Maiden of the Aqua":0.71,"Man-Eater Bug":0.99,"Mask of Darkness":0.96,"Medusa Worm":0.94,"Mine Golem":0.91,"Morphing Jar":0.98,"Morphing Jar #2":0.98,"Mystical Elf":0.93,"Mystical Shine Ball":0.64,"Needle Worm":1,"Night Assailant":0.97,"Nightmare Penguin":0.85,"Nimble Momonga":0.77,"Ojama Green":0.87,"Old Vindictive Magician":0.99,"One-Eyed Shield Dragon":0.71,"Oppressed People":0.98,"Parasite Paracide":0.98,"Penguin Knight":0.71,"Penguin Soldier":0.99,"Peten the Dark Clown":0.79,"Petit Dragon":0.79,"Poison Mummy":0.96,"Prevent Rat":0.83,"Princess of Tsurugi":0.96,"Protector of the Sanctuary":0.72,"Protector of the Throne":0.76,"Right Arm of the Forbidden One":0.82,"Right Leg of the Forbidden One":0.84,"Roulette Barrel":0.61,"Royal Magical Library":0.71,"Serpentine Princess":0.69,"Sinister Serpent":0.7,"Skelengel":0.95,"Skull Servant":0.78,"Skull-Mark Ladybug":0.88,"Soul Tiger":0.97,"Spear Cretin":0.99,"Spirit Reaper":0.71,"Spirit of the Harp":0.94,"Stealth Bird":0.96,"Stone Statue of the Aztecs":0.99,"Summoner of Illusions":1,"Swarm of Locusts":0.88,"Swarm of Scarabs":0.93,"The Dragon Dwelling in the Cave":0.81,"The Forgiving Maiden":0.96,"The Light - Hex-Sealed Fusion":0.77,"The Unhappy Maiden":1,"Thousand-Eyes Idol":0.85,"Toon Alligator":0.67,"Trap Master":0.95,"Troop Dragon":0.62,"Wall of Illusion":0.86,"Winged Kuriboh":0.85,"Yomi Ship":0.67},"m2":{"Apprentice Magician":0.94,"Big Shield Gardna":1,"Cyber Jar":0.99,"Cyber-Stein":0.67,"Dark Mimic LV1":0.98,"Dekoichi the Battlechanted Locomotive":0.97,"Des Koala":0.99,"Des Lacooda":0.95,"Don Zaloog":0.62,"Giant Germ":0.81,"Giant Rat":0.68,"Golem Sentry":0.97,"Gravekeeper's Guard":1,"Gravekeeper's Spy":0.99,"Gyaku-Gire Panda":0.6,"Iron Blacksmith Kotetsu":0.98,"Magical Merchant":0.98,"Magician of Faith":0.99,"Man-Eater Bug":1,"Mask of Darkness":0.99,"Morphing Jar":1,"Mystic Swordsman LV2":0.6,"Mystic Tomato":0.71,"Newdoria":0.82,"Night Assailant":0.99,"Nightmare Penguin":1,"Nimble Momonga":0.94,"Old Vindictive Magician":1,"Penguin Soldier":1,"Peten the Dark Clown":1,"Pyramid Turtle":0.76,"Roulette Barrel":0.94,"Royal Magical Library":0.91,"Sangan":0.79,"Shining Angel":0.65,"Sinister Serpent":0.93,"Spirit Reaper":0.96,"Stealth Bird":1,"Swarm of Locusts":1,"Swarm of Scarabs":1,"Wall of Illusion":1}}};
const SET_HOLD = {"edison":{"A Feather of the Phoenix":"01","A Legendary Ocean":"01","A Wingbeat of Giant Dragon":"0","Advanced Ritual Art":"01","Against the Wind":"0123","Allure of Darkness":"0123","Ancient City - Rainbow Ruins":"013","Ancient Gear Castle":"0","Ancient Rules":"01","Axe of Despair (Archfiend)":"012","Battery Charger":"01","Big Bang Shot":"0","Black Garden":"01","Black Illusion Ritual":"01","Black Luster Ritual":"0","Black Pendant":"0","Black Whirlwind":"0123","Blaze Accelerator":"012","Book of Life":"0123","Book of Taiyou":"0123","Brain Control":"0123","Brain Research Lab":"0","Broken Bamboo Sword":"0","Burden of the Mighty":"01","Burial from a Different Dimension":"0123","Burst Stream of Destruction":"01","Call of the Mummy":"0","Card Destruction":"0123","Card Trader":"0","Cards of Consonance":"0123","Change of Heart":"01","Charge of the Light Brigade":"012","Cold Wave":"0123","Contract with the Abyss":"01","Convert Contact":"01","Cost Down":"0","Creature Swap":"0123","Crystal Abundance":"0123","Crystal Beacon":"0123","Crystal Blessing":"0123","Crystal Promise":"03","Crystal Release":"013","Crystal Tree":"0","Cunning of the Six Samurai":"0","Cup of Ace":"0","Cyberdark Impact!":"0","D.D. Dynamite":"0123","D.D.R. - Different Dimension Reincarnation":"0123","Dark Calling":"012","Dark Core":"0","Dark Eruption":"0","Dark Factory of Mass Production":"01","Dark Fusion":"0","Dark Hole":"0","Dark Magic Attack":"01","Dark Magic Curtain":"0","Dark World Dealings":"0123","Dark World Lightning":"0","De-Fusion":"0","Destiny Draw":"01","Different Dimension Capsule":"0","Dimensional Fissure":"0123","Divine Sword - Phoenix Blade":"0","Double Summon":"0123","Dragged Down into the Grave":"0","Dragon's Mirror":"012","E - Emergency Call":"0123","Emergency Teleport":"0123","End of the World":"0","Enemy Controller":"0123","Fake Hero":"0","Fiend's Sanctuary":"0","Fifth Hope":"0","Fissure":"0123","Foolish Burial":"0123","Fortune's Future":"012","Fusion Gate":"012","Fusion Recovery":"012","Fusion Sage":"0","Future Fusion":"0123","Future Visions":"012","Gaia Power":"0","Gateway of the Six":"0123","Geartown":"0123","Gemini Spark":"0123","Giant Trunade":"0123","Gladiator Beast's Battle Archfiend Shield":"0","Gladiator Beast's Battle Gladius":"0","Gladiator Beast's Battle Halberd":"02","Gladiator Beast's Battle Manica":"0","Gladiator Beast's Respite":"012","Gladiator Proving Ground":"012","Gold Sarcophagus":"0123","Golden Bamboo Sword":"0","Graceful Charity":"0","Gravekeeper's Servant":"013","Gravekeeper's Stele":"0123","HERO's Bond":"0","Hammer Shot":"0","Hand Destruction":"0123","Harpie's Feather Duster":"01","Harpies' Hunting Ground":"0","Heavy Storm":"0123","Hidden Armory":"012","Indomitable Gladiator Beast":"0","Inferno Reckless Summon":"0","Instant Fusion":"0123","Iron Core of Koa'ki Meiru":"01","Jurassic World":"0","Level Limit - Area B":"0123","Level Up!":"0","Lightning Vortex":"0123","Lightsworn Sabre":"012","Limiter Removal":"0123","Machina Armored Unit":"0","Machine Duplication":"012","Mage Power":"0123","Magic Planter":"0123","Magical Citadel of Endymion":"01","Magical Dimension":"012","Magical Mallet":"0123","Magical Stone Excavation":"0123","Mark of the Rose":"012","Mausoleum of the Emperor":"0123","Megamorph":"01","Messenger of Peace":"0123","Mind Control":"0123","Mind Crush":"0","Miracle Fertilizer":"012","Miracle Fusion":"0123","Monster Gate":"0","Monster Reborn":"012","Monster Reincarnation":"0123","Moray of Greed":"0123","My Body as a Shield":"0123","Mystic Plasma Zone":"0","Mystical Space Typhoon":"0123","Necrovalley":"0123","Neo Space":"0","Nightmare's Steelcage":"0123","Nobleman of Crossout":"0123","Nobleman of Extermination":"0","O - Oversoul":"01","Ojama Country":"01","Ojama Delta Hurricane!!":"0","Ojamagic":"01","One for One":"0123","Overload Fusion":"012","Polymerization":"0123","Pot of Avarice":"0123","Pot of Greed":"012","Power Bond":"012","Premature Burial":"0","Preparation of Rites":"01","Prohibition":"03","R - Righteous Justice":"01","Raigeki":"012","Raptor Wing Strike":"012","Rare Value":"0123","Realm of Light":"0","Reasoning":"0","Reinforcement of the Army":"0123","Rekindling":"012","Reload":"012","Return from the Different Dimension":"0123","Royal Tribute":"0123","Sage's Stone":"0","Salvage":"012","Secret Village of the Spellcasters":"0","Short Circuit":"01","Silent Doom":"0","Six Samurai United":"0123","Skyscraper":"0123","Smashing Ground":"0123","Solar Recharge":"012","Solidarity":"0123","Soul Absorption":"0","Soul Exchange":"0123","Soul Release":"0123","Soul Taker":"01","Spell Power Grasp":"01","Stamping Destruction":"01","Summoner's Art":"012","Super Polymerization":"01","Super Rejuvenation":"0123","Super Solar Nutrient":"012","Supervise":"0123","Swallow's Nest":"0","Swing of Memories":"0","Swords of Revealing Light":"0123","Symbols of Duty":"0","Telekinetic Power Well":"01","Terraforming":"0123","The Flute of Summoning Dragon":"01","The Sanctuary in the Sky":"0","The Shallow Grave":"012","The Warrior Returning Alive":"0123","Thousand Knives":"0","Toon Table of Contents":"012","Toon World":"0","Trade-In":"0123","Tribute to the Doomed":"0","United We Stand":"0123","Upstart Goblin":"0123","Valhalla, Hall of the Fallen":"0123","Wave-Motion Cannon":"0","Zombie World":"0123","Assault Mode Activate":"12","Beckoning Light":"1","Book of Moon":"123","Forbidden Chalice":"123","Imperial Iron Wall":"123","Macro Cosmos":"123","Rush Recklessly":"123","Scapegoat":"123","Shrink":"123","Spiritual Water Art - Aoi":"1","Deck Devastation Virus":"23","Escape from the Dark Dimension":"23","Gravity Bind":"23","Needle Ceiling":"23","Royal Decree":"2","Royal Oppression":"23","Skill Drain":"23","Torrential Tribute":"23","Treacherous Trap Hole":"2","Waboku":"23","Code A Ancient Ruins":"3","Dimension Wall":"3","Dimensional Prison":"3","Draining Shield":"3","Gottoms' Emergency Call":"3","Hero Blast":"3","Horn of Heaven":"3","Icarus Attack":"3","Imperial Custom":"3","Interdimensional Matter Transporter":"3","Limit Reverse":"3","Mask of Restrict":"3","Mirror Force":"3","Negate Attack":"3","Pole Position":"3","Sakuretsu Armor":"3","Scrap-Iron Scarecrow":"3","Threatening Roar":"3","Trap Stun":"3","Wall of Revealing Light":"3","Widespread Ruin":"3"},"goat":{"7 Completed":"013","A Deal with Dark Ruler":"0","A Feather of the Phoenix":"0123","A Legendary Ocean":"0123","A Wingbeat of Giant Dragon":"0","Amazoness Spellcaster":"01","Amplifier":"012","Anti-Magic Arrows":"012","Archfiend's Oath":"0123","Autonomous Action Unit":"0","Axe of Despair":"0123","Back to Square One":"012","Backup Soldier":"0123","Bait Doll":"0","Banner of Courage":"0","Big Bang Shot":"0123","Big Wave Small Wave":"01","Black Illusion Ritual":"0123","Black Luster Ritual":"0123","Black Magic Ritual":"01","Black Pendant":"0123","Block Attack":"0123","Blue Medicine":"0","Book of Life":"0123","Book of Secret Arts":"0123","Book of Taiyou":"0123","Brain Control":"0123","Breath of Light":"0","Burning Land":"0123","Burst Stream of Destruction":"0123","Call of the Mummy":"0123","Card Destruction":"0123","Card of Safe Return":"0123","Card of Sanctity":"0123","Cemetary Bomb":"0","Cestus of Dagla":"01","Chain Energy":"0123","Change of Heart":"0123","Chorus of Sanctuary":"01","Chosen One":"01","Cold Wave":"0123","Contract with Exodia":"0123","Contract with the Dark Master":"012","Convulsion of Nature":"0123","Cost Down":"0123","Creature Swap":"0123","Curse of the Masked Beast":"012","Cyber Shield":"0","D.D. Designator":"01","Dark Core":"01","Dark Factory of Mass Production":"0123","Dark Hole":"0123","Dark Magic Attack":"0123","Dark Magic Curtain":"012","Dark Room of Nightmare":"01","Dark Snake Syndrome":"0","De-Fusion":"01","De-Spell":"0123","Dedication through Light and Darkness":"0123","Delinquent Duo":"0123","Dian Keto the Cure Master":"0123","Different Dimension Capsule":"013","Diffusion Wave-Motion":"01","Dimension Fusion":"0123","Double Spell":"0","Dragged Down into the Grave":"0","Dragon Capture Jar":"01","Dragon Nails":"0123","Dragon Treasure":"01","Dragon's Gunfire":"0","Dragonic Attack":"0","Earthquake":"0","Ectoplasmer":"012","Ekibyo Drakmord":"0123","Elegant Egotist":"012","Elf's Light":"012","Emblem of Dragon Destroyer":"01","Emergency Provisions":"0123","Exchange of the Spirit":"01","Exchange":"01","Fairy Meteor Crush":"012","Final Countdown":"0","Final Flame":"0","Fissure":"0123","Foolish Burial":"01","Fusion Gate":"012","Fusion Sage":"0","Fusion Sword Murasame Blade":"012","Fusion Weapon":"0","Gaia Power":"01","Giant Trunade":"0123","Graceful Charity":"0123","Graceful Dice":"0123","Gravekeeper's Servant":"0123","Gravity Axe - Grarl":"01","Hammer Shot":"0123","Harpie's Feather Duster":"0123","Harpies' Hunting Ground":"01","Heart of the Underdog":"0123","Heavy Storm":"0123","Hinotama":"01","Horn of the Unicorn":"0123","Inferno Fire Blast":"01","Insect Barrier":"0","Insect Imitation":"0","Invigoration":"01","Jam Defender":"0","Knight's Title":"0","Laser Cannon Armor":"01","Last Will":"0123","Legendary Sword":"0","Level Limit - Area B":"0123","Level Up!":"0123","Lightning Blade":"0123","Lightning Vortex":"0123","Limiter Removal":"0123","Luminous Spark":"0","Machine Conversion Factory":"01","Mage Power":"0123","Magic Formula":"01","Magic Reflector":"0123","Magical Labyrinth":"0","Malevolent Nuzzler":"012","Mask of Brutality":"0123","Mask of Dispel":"012","Mask of the Accursed":"0123","Mass Driver":"01","Megamorph":"0123","Messenger of Peace":"0123","Metamorphosis":"0123","Meteor of Destruction":"012","Mind Control":"0123","Molten Destruction":"01","Monster Gate":"0123","Monster Reborn":"0123","Monster Recovery":"0123","Monster Reincarnation":"0123","Mooyan Curry":"0","Mountain":"0","Multiply":"0","Mystic Box":"0123","Mystic Plasma Zone":"01","Mystical Space Typhoon":"0123","Mystik Wok":"01","Necrovalley":"0123","Nightmare's Steelcage":"012","Nobleman of Crossout":"0123","Nobleman of Extermination":"012","Ookazi":"0","Opti-Camouflage Armor":"0","Painful Choice":"0","Pandemonium":"0","Poison of the Old Man":"0","Polymerization":"0123","Pot of Greed":"0123","Premature Burial":"0123","Primal Seed":"0","Raigeki":"0123","Rain of Mercy":"03","Re-Fusion":"0","Reasoning":"0123","Red Medicine":"0","Reinforcement of the Army":"0123","Release Restraint":"01","Reload":"0123","Remove Trap":"0123","Return from the Different Dimension":"0123","Return of the Doomed":"01","Reversal Quiz":"013","Ring of Defense":"0","Riryoku":"0123","Rising Air Current":"0","Royal Tribute":"0","Rush Recklessly":"0123","Sage's Stone":"0123","Salamandra":"0123","Salvage":"012","Serial Spell":"01","Shield & Sword":"0123","Shinato's Ark":"012","Shine Palace":"01","Shrink":"01","Silent Doom":"012","Silver Bow and Arrow":"01","Smashing Ground":"0123","Smoke Grenade of the Thief":"0123","Snatch Steal":"0123","Sogen":"0","Soul Exchange":"0123","Soul Release":"0123","Spell Absorption":"0","Spell Economics":"01","Spell Reproduction":"0123","Stamping Destruction":"0123","Stop Defense":"01","Stray Lambs":"0","Stumbling":"0123","Sword of Dark Destruction":"0","Sword of Deep-Seated":"01","Swords of Concealing Light":"0","Swords of Revealing Light":"0123","Terraforming":"0123","The A. Forces":"0","The Big March of Animals":"0","The Dark Door":"0123","The Flute of Summoning Dragon":"0123","The Sanctuary in the Sky":"0","The Shallow Grave":"0123","The Warrior Returning Alive":"0123","Thousand Knives":"0123","Token Thanksgiving":"0","Toll":"0","Toon Table of Contents":"0123","Toon World":"0123","Tremendous Fire":"01","Triangle Ecstasy Spark":"0","Tribute to the Doomed":"0123","Umi":"01","Umiiruka":"0","United We Stand":"0123","Upstart Goblin":"0123","Vengeful Bog Spirit":"0","Wasteland":"0","Wave-Motion Cannon":"0123","White Dragon Ritual":"012","Wicked-Breaking Flamberge - Baou":"0","Wild Nature's Release":"0","Yami":"0","Book of Moon":"123","Deck Devastation Virus":"1","Desert Sunlight":"123","Enemy Controller":"123","Fairy Box":"123","Gravity Bind":"123","Horn of Heaven":"1","Last Turn":"13","Mask of Restrict":"1","Metalmorph":"13","Mind Crush":"1","Multiple Destruction":"1","My Body as a Shield":"123","Royal Decree":"123","Scapegoat":"123","Self-Destruct Button":"123","Skill Drain":"123","Tornado Wall":"12","Ultimate Offering":"1","Dragon's Rage":"23","Light of Intervention":"23","Magical Hats":"23","Mirror Force":"23","Mirror Wall":"23","Spellbinding Circle":"23","Threatening Roar":"23","Torrential Tribute":"23","Waboku":"23","Wall of Revealing Light":"23","Bad Reaction to Simochi":"3","Bottomless Trap Hole":"3","Call of the Haunted":"3","Ceasefire":"3","Curse of Royal":"3","Draining Shield":"3","Enchanted Javelin":"3","Fake Trap":"3","Judgment of Anubis":"3","Kunai with Chain":"3","Magic Cylinder":"3","Magic Jammer":"3","Needle Ceiling":"3","Negate Attack":"3","Ojama Trio":"3","Phoenix Wing Wind Blast":"3","Robbin' Goblin":"3","Sakuretsu Armor":"3","Seven Tools of the Bandit":"3","Shadow Spell":"3","Solemn Judgment":"3","Spell Shield Type-8":"3","The Eye of Truth":"3","Trap Jammer":"3","Widespread Ruin":"3"}};
// OPENING:END
/* the same after turn 1, for the situation the player on turn is in: 0 when players don't mostly Set it there (2026-12-28: Sinister Serpent onto two empty
 fields, players Set it 62%, the computer 0 times of 66). Guard AI162. */
const shownTurn = g => g.turnNo + (g.turnAdd || 0); // a Practice duel can start on turn 5: the engine still counts from 1
function laterShare(g, me, n) {
  if (shownTurn(g) < 2 || g.tp !== me) return 0; const f = playFmt(), L = LATER_SET[f] || LATER_SET[f === 'pc' ? 'goat' : 'edison'] || {};
  return (L[g.phase === 'main2' ? 'm2' : (g.p[1 - me].m.some(Boolean) ? 'o' : 'e') + (g.p[me].m.some(Boolean) ? 1 : 0)] || {})[n] || 0;
}
/* where players mostly Set it, the Set takes the Summon's place in the order; a Summon worth clearly more than the Set (it wins, or opens a play) stays as
 it is. Lowering the Summon alone let the turn end with an empty field and the monster still in the hand. */
/* the direct attacks win once this monster joins them: it's never Set then. The lookahead marks that Summon down for a Set card, so its score alone
 doesn't protect the win */
function swingWins(g, me, c) {
  if (g.phase !== 'main1' || !canBattle(g) || g.p[1 - me].m.some(Boolean)) return false;
  return g.p[me].m.reduce((t, x) => t + (x && x.pos !== 'set' && !x.attacked ? E().atk(g, x) || 0 : 0), parseInt(E().data(c).atk, 10) || 0) >= g.p[1 - me].lp;
}
const LATER_PULL = 150; // with it, the real turns replayed on 2026-12-28 came out near the players' share
function laterSet(g, me, scored, L) {
  for (const s of scored) { const m = /^ns:(\d+)$/.exec(s.k[0]), t = m && scored.find(x => x.k[0] === 'set:' + m[1]); if (!t || t.v >= s.v) continue;
    const c = findCard(g, +m[1]), w = c ? laterShare(g, me, E().data(c).n) : 0, pull = (L && L.strong || 1) * (LATER_PULL + LEARN_W * (2 * w - 1));
    if (c && swingWins(g, me, c)) continue;
    if (w && s.v - t.v <= pull) { t.v = s.v; s.v -= pull; } }
}
const openingShare = n => { const f = playFmt(); return (OPENING[f] || OPENING[f === 'pc' ? 'goat' : 'edison'] || {})[n] || 0; };
function openingSet(g, me, pick) {
  const pr = g.prompt, m = pick && /^ns:(\d+)$/.exec(pick[0]); if (!m || pr.type !== 'idle' || g.tp !== me || shownTurn(g) !== 1) return pick;
  const u = +m[1], c = findCard(g, u), d = c && E().data(c), P = g.p[me]; if (!d || !pr.opts.some(o => o.key === 'set:' + u) || (parseInt(d.atk, 10) || 0) >= GOOD_ATK) return pick;
  if (swingWins(g, me, c)) return pick; // a practice board can attack on turn 1
  const share = P.m.some(Boolean) ? 0 : openingShare(d.n); if (share >= LEARN_HARD) return ['set:' + u];
  if (!share) {
  const ls = learnedSet(d.n); if (ls >= 0 && ls <= LEARN_FACEUP || P.m.some(Boolean) || P.st.some(x => x && x.pos === 'set')) return pick;
  if (P.hand.some(x => { const y = E().data(x) || {}; return y.k === 'trap' || y.k === 'spell' && y.sub === 'Quick-Play'; })) return pick;
  if (/when (?:this card|you) [^.:]*Summon/i.test(cardText(d)) && !/cannot attack[^.]*Summon/i.test(cardText(d).match(/[^.]*when (?:this card|you) [^.:]*Summon[^.]*/i)[0])) return pick;
  }
  const had = new Set(pr.opts.map(o => o.key)); let h; const drew = DREW;
  try { h = play(g, me, [pick]);
    for (let i = 0; i < 8 && h.winner == null && h.prompt; i++) { const q = h.prompt;
      const own = q.p === me ? q.opts.filter(o => /^a:/.test(o.key) && o.u === u) : [];
      if (own.length) { const v0 = evaluate(h, me); for (const o of own) { let x; try { x = play(h, me, [[o.key]]); rollout(x, me, true); if (evaluate(x, me) > v0) return pick; } finally { if (x) drop(x); } } }
      if (q.type === 'idle') return q.p === me && q.opts.some(o => /^sp:/.test(o.key) && !had.has(o.key)) ? pick : ['set:' + u];
      if (q.type !== 'respond') return pick; E().act(h, ['pass']); }
    return pick;
  } catch (e) { return pick; } finally { if (h) drop(h); DREW = drew; }
}
/* A weak monster never ends my turn in Attack Position when it could switch (a player's report R-2406, 2026-12-24, Goat Tournament: a 0 ATK Sheep
 Token it got from Creature Swap stayed in Attack Position; the switch scored 2 points under ending the turn, since the lookahead stops before
 their attack). Every level and the Hint, like a monster Summoned under LOW_ATK. Not a monster whose own text needs Attack Position. Guard AI129. */
function weakToDefense(g, me, pick) {
  const pr = g.prompt; if (!pick || pick[0] !== 'end' || pr.type !== 'idle' || g.tp !== me) return pick;
  const o = (pr.opts || []).filter(o => /^pos:/.test(o.key) && /Defense/.test(o.label || '')).map(o => [o, findCard(g, o.u)])
    .filter(([, c]) => c && c.ctrl === me && c.pos === 'atk' && (E().atk(g, c) || 0) < LOW_ATK && !/Attack Position/i.test((E().data(c) || {}).tx || ''))
    .sort((a, b) => E().atk(g, a[1]) - E().atk(g, b[1]))[0];
  return o ? [o[0].key] : pick;
}
function finish(g, me, L, best) { if (L.sanity) best = sanity(g, me, best);
  if (best && best[0] === 'end' && g.phase === 'main1' && g.prompt.type === 'idle' && g.prompt.opts.some(o => o.key === 'bp') && valleyAttack(g, me)) best = ['bp']; // AI102: never end the turn past it
  best = openingSet(g, me, weakToDefense(g, me, best));
  best = weakFirst(g, me, sweepFirst(g, me, growFirst(g, me, millFirst(g, me, best)))); return best || defaultAnswer(g, g.prompt); }
/* A Continuous or Field Spell in my hand that gains from a Summon (Six Samurai United, Gateway of the Six, Shien's Dojo: a counter each time;
 Black Whirlwind: a search) is played before the Summon it counts (a player's report R-2897, 2026-12-29, Tengu Tournament: it Summoned two Six
 Samurai, then played Six Samurai United with no counters on it). The lookahead scores one play at a time, so it never saw what the later
 Summons would add. Read from the card's own text, for a monster it names. A Field Spell only while I have none. Every level and the Hint. Guard AI175. */
const GROWS = /(?:^|[.] )(?:Each time|When) an? (?:"([^"]+)"|([A-Z][\w-]*))? ?monster(?:\(s\))? is ((?:Normal |Special |or )*)Summoned[^.]*?(?:place \d+ [^.]*Counters? on this card|you can add 1 )/i;
function growsOn(d, m, kind) {
  if (!d || !m || d.k !== 'spell' || !/^(?:Continuous|Field)$/.test(d.sub || '')) return false;
  const t = GROWS.exec(cardText(d)) || GROWS.exec(d.tx || ''); if (!t) return false;
  return (!t[1] || m.n.includes(t[1])) && (!t[2] || m.r === t[2]) && (!t[3] || t[3].includes(kind));
}
function growFirst(g, me, pick) {
  const pr = g.prompt, k = pick && /^(ns|sp|syn|xyz):(\d+)/.exec(pick[0]); if (!k || pr.type !== 'idle' || g.tp !== me) return pick;
  const s = findCard(g, +k[2]), m = s && E().data(s); if (!m) return pick;
  const o = pr.opts.find(o => { if (!/^a:/.test(o.key) || o.u == null) return false; const c = findCard(g, o.u), d = c && c.zone === 'hand' && E().data(c);
    return !!d && growsOn(d, m, k[1] === 'ns' ? 'Normal' : 'Special') && !(d.sub === 'Field' && g.p[me].fz) && !negatedAct(g, me, [o.key]) && !dupFieldCard(g, me, [o.key]); });
  return o ? [o.key] : pick;
}
/* A free effect that sends cards from my Deck to the Graveyard (Raiden, Hand of the Lightsworn) is used before a Synchro or Xyz Summon, which may take
 that monster as material (a Discord report, 2026-12-27, HAT: with Garoth and Raiden out it Synchro Summoned right away). A card in the Graveyard is
 worth little to the lookahead, so using it first looked no better. Only with cards to spare in the Deck. Every level and the Hint. Guard AI151. */
const FREEMILL = /(?:^|[.] )(?:During your Main Phase|Once per turn): You can send the top (?:\d+ )?cards? of your Deck to the G/i, MILL_KEEP = 12;
function millFirst(g, me, pick) {
  const pr = g.prompt; if (!pick || pr.type !== 'idle' || g.tp !== me || !/^(?:syn|xyz|sp):/.test(pick[0]) || g.p[me].deck.length < MILL_KEEP) return pick;
  const s = findCard(g, +pick[0].split(':')[1]); if (!s || !g.p[me].extra.includes(s)) return pick;
  const o = pr.opts.find(o => { if (!/^a:/.test(o.key)) return false; const c = findCard(g, o.u); return c && c.zone === 'm' && c.ctrl === me && !c.negated && FREEMILL.test(cardText(E().data(c))); });
  return o ? [o.key] : pick;
}
/* Direct attacks go weakest first while the opponent holds cards (a Discord report, 2026-12-10: the computer swung its strongest monster
 first, which brought out Gorz the Emissary of Darkness with a token as strong as that hit, and the rest couldn't get through; weaker first,
 it would have won). A hand trap (Gorz, Battle Fader, Swift Scarecrow) then meets the smallest hit and the strong attackers are still to
 come. One attack that wins on its own goes first, the smallest such. Every level; only the order of the direct attacks changes. Guard AI81. */
/* A monster whose attack on a Defense Position monster destroys all of them (Red Dragon Archfiend) attacks first (a Discord report,
 2026-12-11, Edison: "Sim chooses to attack with another monster against a board of defense position monsters even though, attacking
 first with RDA would mean destroying all the opponent's board"). The lookahead plays one attack at a time, so it never saw that the
 others then attack directly. With 2+ Defense Position monsters on their side and the computer about to attack, the sweeper goes first,
 into a Defense Position monster it beats if there is one. Every level; only the order changes. */
const SWEEP_ATK = /if this card attacks an? (opponent's )?Defense Position monster[\s\S]{0,80}destroy all/i;
function sweepFirst(g, me, pick) {
  const pr = g.prompt; if (!pick || pr.type !== 'idle' || g.tp !== me || g.phase !== 'battle' || !/^atk:/.test(pick[0])) return pick;
  const isDef = c => c && (c.pos === 'def' || c.pos === 'set'); if (g.p[1 - me].m.filter(isDef).length < 2) return pick;
  const sw = pr.opts.filter(o => o.kind === 'atk' && o.t != null && isDef(findCard(g, o.t)) && SWEEP_ATK.test(cardText(E().data(findCard(g, o.u)) || {})));
  if (!sw.length || sw.some(o => o.key === pick[0])) return pick;
  const beats = o => { const a = findCard(g, o.u), t = findCard(g, o.t); return t.pos === 'set' && !known(t) ? 0 : (E().atk(g, a) || 0) > (E().def ? E().def(g, t) : +E().data(t).def || 0) ? 2 : 0; };
  return [sw.slice().sort((x, y) => beats(y) - beats(x))[0].key];
}
function weakFirst(g, me, pick) {
  if (pick && g.cfg && g.cfg.ward && g.phase === 'battle' && /^atk:/.test(pick[0]) && wardLeft(g, 1 - me)) return wardFirst(g, me, pick);   // AI142
  const pr = g.prompt; if (!pick || pr.type !== 'idle' || g.tp !== me || g.phase !== 'battle' || !/^atk:/.test(pick[0])) return pick;
  const o0 = pr.opts.find(o => o.key === pick[0]); if (!o0 || o0.t != null) return pick;
  const opp = g.p[1 - me]; if (!opp.hand.length) return pick;
  const direct = pr.opts.filter(o => o.kind === 'atk' && o.t == null).map(o => ({ o, a: E().atk(g, findCard(g, o.u)) || 0 }));
  if (direct.length < 2) return pick;
  const lethal = direct.filter(x => x.a >= opp.lp).sort((x, y) => x.a - y.a);
  const want = lethal.length ? lethal[0] : direct.slice().sort((x, y) => x.a - y.a)[0];
  const cur = direct.find(x => x.o.key === pick[0]); return cur && cur.a === want.a ? pick : [want.o.key];
}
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
  if (paperLethal(g, me, switchOpts(g, me).map(x => x[1]))) return false;   // the switch is part of lethal (Discord 2026-12-08, Necro Gardna; AI66)
  return !opp.some(t => t.pos === 'set' ? A >= 1800 : A > (t.pos === 'atk' ? E().atk(g, t) : E().def(g, t)));
}
/* An effect of my face-up monster while its effects are negated (a player's report R-1418, 2026-12-09, Edison Advanced: under the player's
 Skill Drain, Dark Armed Dragon banished Armageddon Knight from the Graveyard and its effect was negated). The cost is paid and nothing
 happens, which the lookahead saw, but only by the 15 points of the banished card, inside Advanced's wobble. The engine marks such a
 monster c.negated (YGOPro's disabled status), so the activation is struck off at every level, slips included. */
/* A target my own open chain already aims at, when another copy of the same card is free (a player's report R-1908, 2026-12-16, Edison:
 three Jinzo - Returner effects chained after Future Fusion all targeted the same Jinzo, so only one was summoned; the copies tie in the
 score and the first was taken each time). Guard AI101. */
function dupTarget(g, me, k, cands) {
  const pr = g.prompt; if (!pr || pr.type !== 'pick' || !k || k.length !== 1 || !/^u\d+$/.test(k[0]) || !g.chain || !g.chain.length) return false;
  const taken = new Set(); for (const L of g.chain) if (L.p === me) for (const c of L.t || []) if (c) taken.add(c.u);
  const u = +k[0].slice(1); if (!taken.has(u)) return false; const c = findCard(g, u); if (!c) return false; const n = E().name(c);
  return cands.some(o => o.length === 1 && /^u\d+$/.test(o[0]) && !taken.has(+o[0].slice(1)) && (x => x && E().name(x) === n)(findCard(g, +o[0].slice(1))));
}
// Royal Oppression on Vayu's effect: Vayu stays in the Graveyard and activates again, so the 800 LP buys nothing (R-1880; guard AI91)
function oppressVayu(g, me, k) {
  const m = k && /^a:(\d+)/.exec(k[0]); if (!m) return false; const c = findCard(g, +m[1]); if (!c || E().name(c) !== 'Royal Oppression') return false;
  const T = g.chain && g.chain[g.chain.length - 1];
  return !!(T && T.p !== me && T.c && T.c.zone === 'gy' && E().name(T.c) === 'Blackwing - Vayu the Emblem of Honor');
}
function negatedAct(g, me, k) {
  if (oppressVayu(g, me, k)) return true;
  const m = k && /^a:(\d+)/.exec(k[0]); if (!m) return false; const c = findCard(g, +m[1]);
  if (c && c.zone === 'm' && c.ctrl === me && c.pos !== 'set' && c.negated) return true;
  /* my Trap while a face-up Royal Decree negates every other Trap on the field (Zack, 2026-12-09: the computer activated Sakuretsu Armor
   under his Royal Decree): the card is spent and its effect is negated. Guard AI78. */
  if (c && c.ctrl === me && c.zone === 'st' && (E().data(c) || {}).k === 'trap' && E().name(c) !== 'Royal Decree'
    && g.p.some(P => P.st.some(x => x && x !== c && x.pos !== 'set' && !x.negated && E().name(x) === 'Royal Decree'))) return true;
  /* activating my Spell Card (from the hand, or a Set one) while their face-up Horus the Black Flame Dragon LV8 can negate it and destroy
   it, any number of times (a player's report R-1584, 2026-12-12, Goat Tournament: the computer played 3 Spells into LV8). A face-up
   Spell's own effect isn't an activation, so it stays. Guard AI97. */
  return !!(c && c.ctrl === me && (E().data(c) || {}).k === 'spell' && (c.zone === 'hand' || c.zone === 'st' && c.pos === 'set')
    && g.p[1 - me].m.some(x => x && x.pos !== 'set' && !x.negated && E().name(x) === 'Horus the Black Flame Dragon LV8'));
}
/* A card that discards my whole hand (Card Destruction) while another card in that hand can still be played for a plus (a draw or a
 hand-disruption Spell: Pot of Greed, Delinquent Duo, Graceful Charity...). Those go first, then the hand is wiped (a player's idea I-1474,
 2026-12-09, Goat Tournament: Card Destruction at the start of the duel discarded its own Pot of Greed and Delinquent Duo). Guard AI80. */
const HANDWIPE = /discard (?:their|your) entire hand|discard as many cards as possible from their hands/i;
function wipeFirst(g, me, k) {
  const m = k && /^a:(\d+)/.exec(k[0]); if (!m) return false; const c = findCard(g, +m[1]);
  if (!c || c.zone !== 'hand' || c.ctrl !== me || !HANDWIPE.test(cardText(E().data(c) || {}))) return false;
  return (g.prompt.opts || []).some(o => /^a:/.test(o.key) && o.u !== c.u && (() => { const x = findCard(g, o.u); if (!x || x.zone !== 'hand' || (E().data(x) || {}).k !== 'spell' || HANDWIPE.test(cardText(E().data(x) || {}))) return false;
    const r = rolesOf(E().name(x)); return r.has('draw') || r.has('hand_disruption'); })());
}
/* A Flip Summon whose mandatory flip effect turns a face-up monster face-down, when the only face-up monster would be itself (Zack,
 2026-12-09: the computer kept Flip Summoning Tsukuyomi, which then turned itself face-down, turn after turn, with no attack). It ends
 where it started and gives up the turn's attack, so the Flip Summon is struck off at every level. Guard AI79.
 The Normal Summon too since 2026-12-28 (a player's report R-2773, Goat Tournament: two Tsukuyomi turned themselves face-down against three Sheep Tokens, which
 can't be turned face-down). With nothing of theirs to turn, players Set it on 80% of turns; they Summon it for a monster of their own that gains from it
 (OWN_TURN): a Flip monster to use again, a Chaos monster whose effect is used up, Sinister Serpent or Spirit Reaper to keep safe. The target is never
 Tsukuyomi itself while there is a better one (turnPick). Guard AI167. */
const OWN_TURN = ['Thousand-Eyes Restrict', 'Black Luster Soldier - Envoy of the Beginning', 'Chaos Sorcerer', 'Breaker the Magical Warrior', 'Sinister Serpent', 'Spirit Reaper', 'Lava Golem'];
const TURNS_ONE = /flipped face-up[^.]*?: Target 1 face-up monster on the field; change that target to face-down/i;
function turnTargets(g, me, c) { const ok = x => x && x !== c && x.pos !== 'set' && E().data(x).k !== 'token';
  return { theirs: g.p[1 - me].m.filter(ok), mine: g.p[me].m.filter(x => ok(x) && (isFlipMon(E().data(x)) || OWN_TURN.includes(E().name(x)))), other: g.p[me].m.filter(ok) }; }
/* Tsukuyomi Summoned onto my empty field only to turn a monster it can't beat face-down: it goes back to the hand and leaves the field empty (a player's report
 R-3078, 2026-12-30, Goat Tournament: Skilled Dark Magician, with Golem Sentry and Sacred Crane in the hand). With another monster to play, players do this on 12% of
 those turns (58 of 474). Still played when its DEF is low enough to attack, against Jinzo and Thousand-Eyes Restrict, with Nobleman of Crossout to follow, with a
 Special Summon open, or as the only monster. Guard AI190. */
function emptyTurn(g, me, c, tx, theirs) {
  if (!/returns? (?:this card )?to the (?:owner's )?hand/i.test(tx) && !/\bSpirit\b/.test((E().data(c) || {}).ab || '')) return false;
  if (g.p[me].m.some(Boolean) || theirs.some(x => ['Jinzo', 'Thousand-Eyes Restrict'].includes(E().name(x)))) return false;
  const atk = E().atk(g, c) || parseInt((E().data(c) || {}).atk, 10) || 0; if (canBattle(g) && theirs.some(x => E().def(g, x) < atk)) return false;
  if ([...g.p[me].hand, ...g.p[me].st].some(x => x && E().name(x) === 'Nobleman of Crossout')) return false;
  const o = g.prompt.opts || []; return !o.some(x => /^sp:/.test(x.key)) && o.some(x => /^(?:ns|set):/.test(x.key) && x.u !== c.u && E().name(findCard(g, x.u) || c) !== E().name(c));
}
function selfFlipBack(g, me, k) {
  if (k && /^u\d+$/.test(k[0])) return turnPick(g, me) === k[0];
  const m = k && /^(flip|ns):(\d+)/.exec(k[0]); if (!m) return false; const c = findCard(g, +m[2]); if (!c) return false;
  const tx = cardText(E().data(c) || {}); if (!TURNS_ONE.test(tx) || (m[1] === 'ns' && !/Normal Summoned/i.test(tx))) return false;
  const t = turnTargets(g, me, c); if (m[1] === 'ns' && t.theirs.length && !t.mine.length && emptyTurn(g, me, c, tx, t.theirs)) return true;
  if (t.theirs.length || t.mine.length) return false;
  return !(t.other.length && !g.p[1 - me].m.some(Boolean) && canBattle(g) && (E().atk(g, c) || parseInt(E().data(c).atk, 10) || 0) >= g.p[1 - me].lp); // its own attack wins: another monster of mine takes the effect
}
function turnPick(g, me) { const pr = g.prompt; if (pr.type !== 'pick' || pr.p !== me || pr.max !== 1 || pr.opts.length < 2 || pr.text !== 'Choose a face-up card') return null;
  const cs = pr.opts.map(o => findCard(g, o.u)), c = cs.find(x => x && x.zone === 'm' && x.ctrl === me && TURNS_ONE.test(cardText(E().data(x) || {}))); if (!c) return null;
  const t = turnTargets(g, me, c); return t.theirs.length || t.mine.length ? 'u' + c.u : null; } // the option to leave out
/* A second copy of a Continuous card that already works for the whole field (a player's report R-1419, 2026-12-09, Edison Advanced: the
 computer flipped its Set Skill Drain for 1000 LP while the player's face-up Skill Drain already negated every monster). The copy adds
 nothing while the first stays, and kept Set it is the backup if that one goes, so the activation is struck off at every level. Only
 field-wide cards (Skill Drain, Royal Oppression, Imperial Order, Gravity Bind, Dimensional Fissure...): one that targets or helps only
 its controller is left alone. */
const FIELDWIDE = /on the field|Neither player|Either player|Any (card|monster)|Monsters can't|All face-up/i, OWNSIDE = /target|You can|you control|your opponent controls|your LP|Increase your/i;
// Cards that make the turn player give up a face-up monster in their own End Phase (a player's report, 2026-12-10:
// the computer activated Ectoplasmer on turn 1 with Sonic Maid out, then De-Spelled it to save the monster).
// Activate one only on a turn when you control no face-up monster, so the first Tribute is the opponent's.
const OWN_END_TOLL = ['Ectoplasmer'];
function ownEndToll(g, me, k) {
  const m = k && /^a:(\d+)/.exec(k[0]); if (!m || g.tp !== me) return false; const c = findCard(g, +m[1]);
  if (!c || c.zone === 'st' && c.pos !== 'set' || !OWN_END_TOLL.includes(E().name(c))) return false;
  return g.p[me].m.some(x => x && x.pos !== 'set');
}
/* The same for a Continuous Spell with no effect of its own (Toon World), from the hand too: with my copy face-up another one does nothing, yet the computer
 activated a second one while losing (a player's report R-3192, 2026-12-31, Goat Tournament). A second lock (Level Limit - Area B) is left alone: it's a
 backup. So is a copy that feeds a card of mine counting Spell activations (Royal Magical Library). Guard AI193. */
const NO_EFFECT = /^activate (?:this card )?by paying \d+ (?:LP|Life Points)\.?$/i, COUNTS_SPELLS = /each time a spell card is activated/i;
function dupNoEffect(g, me, c) {
  if (!c || c.ctrl !== me || !(c.zone === 'hand' || c.zone === 'st' && c.pos === 'set')) return false; const d = E().data(c);
  if (!d || d.k !== 'spell' || d.sub !== 'Continuous' || !NO_EFFECT.test((d.tx || '').trim())) return false;
  const mine = [...g.p[me].m, ...g.p[me].st, g.p[me].fz].filter(x => x && x !== c && x.pos !== 'set');
  return mine.some(x => E().data(x).n === d.n) && !mine.some(x => COUNTS_SPELLS.test((E().data(x) || {}).tx || ''));
}
AI.dupNoEffect = dupNoEffect;
/* Last Will with no monster of its own that could still go to the Graveyard (a player's report R-3223, 2026-12-31, Goat Tournament: played on an empty field with
 Injection Fairy Lily in the hand, which it then didn't Summon). In Goat only a monster sent after it resolves counts, so it waits for a monster on the
 field (a Token doesn't count). The other formats count one sent earlier this turn too, so there it also needs no monster in the Graveyard. Guard AI195. */
function emptyWill(g, me, c) {
  if (!c || c.ctrl !== me || E().name(c) !== 'Last Will') return false; const f = playFmt(), mon = x => { const k = (E().data(x) || {}).k; return k !== 'spell' && k !== 'trap'; };
  if (g.p[me].m.some(x => x && (E().data(x) || {}).k !== 'token')) return false;
  return f === 'goat' || f === 'pc' || !g.p[me].gy.some(mon);
}
AI.emptyWill = emptyWill;
/* Tribe-Infecting Virus with no face-up monster across the field: only its own monsters could be destroyed (a player's report R-3247, 2026-12-31, Goat
 Tournament: it destroyed its own two Gravekeeper's Spies to put a DARK monster in the Graveyard for Black Luster Soldier). Guard AI196. */
function ownVirus(g, me, c) { return !!c && c.ctrl === me && c.zone === 'm' && E().name(c) === 'Tribe-Infecting Virus' && !g.p[1 - me].m.some(x => x && x.pos !== 'set'); }
AI.ownVirus = ownVirus;
function dupFieldCard(g, me, k) {
  const m = k && /^a:(\d+)/.exec(k[0]); if (!m) return false; const c = findCard(g, +m[1]); if (dupNoEffect(g, me, c) || emptyWill(g, me, c) || ownVirus(g, me, c)) return true; if (!c || c.zone !== 'st' || c.pos !== 'set') return false;
  const d = E().data(c) || {}; if (!/Continuous/i.test(d.sub || d.t || '') || !['spell', 'trap'].includes(d.k)) return false;
  const t = cardText(d); if (!FIELDWIDE.test(t) || OWNSIDE.test(t)) return false;
  return g.p.some(P => [...P.st, ...(P.fz ? [].concat(P.fz) : [])].some(x => x && x !== c && x.pos !== 'set' && E().data(x).n === d.n));
}
// R-1957. These optional ignition effects can only hit our own monsters on an
// empty opposing field. Do not filter battle triggers or mandatory target picks.
// R-2191 (Dec 21): Chaos Sorcerer only targets face-up monsters, so with nothing but Set monsters across the field it banished the
// computer's own monsters turn after turn. It needs a face-up one there (its effect has no battle trigger, so 'respond' counts too).
function ownChaosBanish(g, me, k, type = 'idle') {
  if (!k || !/^a:/.test(k[0])) return false;
  const c = findCard(g, +k[0].split(':')[1]);
  if (!c || c.zone !== 'm' || c.ctrl !== me) return false;
  const n = E().name(c), theirs = g.p[1 - me].m.filter(Boolean);
  if (n === 'Chaos Sorcerer') return !theirs.some(x => x.pos !== 'set');
  return type === 'idle' && CHAOS.has(n) && !theirs.length;
}
function throwAway(g, me, k) {
  if (!k || !/^atk:/.test(k[0])) return false; const o = (g.prompt.opts || []).find(x => x.key === k[0]); if (!o || o.t == null) return false;
  const a = findCard(g, o.u), t = findCard(g, o.t); if (!a || !t || t.pos === 'set' && !known(t)) return false; // a Set monster it knows counts like a face-up one (AI176)
  const r = rolesOf(E().data(a).n); if (r.has('floater') || r.has('battle_recruiter')) return false;
  const A = E().atk(g, a) + dsBoost(g, a, t); return t.pos === 'atk' ? E().atk(g, t) > A : E().def(g, t) > A;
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
/* Giving up (a player's report R-2626, 2026-12-26, Goat Tournament: under a Yata-Garasu lock with no cards left the computer played on for 11
 more turns). Every level, and only when nothing is left to play for: its own turn, no draw this turn and none on its turn before, no hand and
 no monsters, nothing it can use or that could still stop the lock, and Yata-Garasu back in their hand or face-up on their field (both are
 public). A Set card that only destroys Spells and Traps (Dust Tornado) doesn't keep it going. It plays on when their Deck is nearly empty
 and their attackers can't finish it first. The worker asks once per turn (js/worker.js runComputer). Guard AI144. */
const YATA = 'Yata-Garasu', ONLY_ST = /destroy .{0,60}(?:Spell|Trap)/i, DOES_MORE = /\b(?:monsters?|attack|Summon|draw|damage|Life Points|LP)\b/i;
const GY_LIFE = /this card from (?:your|the) (?:GY|Graveyard)|(?:remove|banish) this card (?:in|from) (?:your|the) (?:GY|Graveyard)|this card is in (?:your|the) (?:GY|Graveyard)/i, LATER = ['Final Countdown', 'Gold Sarcophagus'];
function surrender(g, me) {
  const pr = g.prompt, P = g.p[me], O = g.p[1 - me]; if (!pr || pr.p !== me || pr.type !== 'idle' || g.tp !== me || g.winner != null || (g.chain || []).length) return false;
  if (P.hand.length || P.m.some(Boolean) || P.fz) return false;
  const names = c => { const d = E().data(c); return [d.n, (d.ps || '') + ' ' + (d.tx || '')]; };
  for (const c of P.st) if (c) { const [, t] = names(c); if (c.pos !== 'set' || !ONLY_ST.test(t) || DOES_MORE.test(t.replace(/Spell(?: Cards?)?(?:\/| or | and )Traps?(?: Cards?)?/gi, ''))) return false; }
  const held = new Set(P.st.filter(Boolean).map(c => c.u));
  if (pr.opts.some(o => !['end', 'endbp', 'bp'].includes(o.key) && !held.has(o.u))) return false;
  if (P.gy.some(c => { const [n, t] = names(c); return LATER.includes(n) || GY_LIFE.test(t.split(`"${n}"`).join('this card').replace(/a this card exists/g, 'this card is')); })) return false;   // older texts name the card itself (Sinister Serpent)
  const yata = c => c && E().data(c).n === YATA;
  if (!O.hand.some(yata) && !O.m.some(c => yata(c) && c.pos !== 'set')) return false;
  // back from now over my last two turns: no draw in either, and their Yata-Garasu went back to their hand on the turn between them
  const who = (g.names && g.names[me]) || (g.cfg && g.cfg.names && g.cfg.names[me]) || '', log = g.log || []; let turns = 0, back = O.m.some(c => yata(c) && c.pos !== 'set');
  for (let i = log.length - 1; i >= 0 && turns < 2; i--) { const l = log[i];
    if (l.startsWith(`${who} drew `) || l.startsWith(`${who} added `)) return false;
    if (turns === 1 && l === `${YATA} returned to the hand.`) back = true;
    if (l.startsWith('— Turn ') && l.endsWith(`: ${who} —`)) turns++; }
  if (turns < 2 || !back) return false;
  const hit = O.m.reduce((n, c) => n + (c && c.pos === 'atk' ? E().atk(g, c) || 0 : 0), 0) + (O.hand.some(yata) ? 200 : 0);
  return O.deck.length > 8 || Math.ceil(P.lp / Math.max(1, hit)) <= O.deck.length;
}
AI.surrender = (g, me) => { try { return surrender(g, me); } catch (e) { return false; } };
/* A slip that only hurts the computer (a player's report R-1099, 2026-12-03: an Intermediate slip activated Tribute to the Doomed with only
 its own Berserk Gorilla to destroy). A planned mistake should look like a player's mistake, and no player discards a card to destroy
 their own monster. An activation picked as a slip is checked against doing nothing (one quick look, no look-ahead): when it scores
 over a card's worth below that, it is dropped and the level thinks the choice through. */
function selfHarm(g, me, L, cands, k) {
  // only activations: attacking into a bigger monster or a bad summon are real beginner mistakes and stay possible as slips
  if (!k) return false;
  /* a target pick (keys u<id>) picked as a slip is checked against the other targets: a slip that aims Ring of Destruction or Icarus
   Attack at the computer's own monster when the opponent's was there (R-1813, R-1754, 2026-12-15) is a mistake no player makes */
  if (g.prompt && g.prompt.type === 'pick' && /^u\d+$/.test(k[0]) && cands.length > 1) {
    try { const sc = scoreAll(g, me, { ...L, depth: 0, beam: 0, trapSamples: 0, samples: 1, work: 4, budget: 300, readSets: 0, dmgStep: 0 }, cands);
      const v = sc.find(s => s.k === k)?.v, best = Math.max(...sc.filter(s => s.k !== k).map(s => s.v));
      return v != null && v < best - 900; } catch (e) { return false; } }
  if (!/^a:/.test(k[0])) return false;
  const base = cands.find(x => ['pass', 'endbp', 'end', 'n'].includes(x[0])) || cands.find(x => x[0] === 'bp'); if (!base) return false;
  try { const sc = scoreAll(g, me, { ...L, depth: 0, beam: 0, trapSamples: 0, samples: 1, work: 4, budget: 300, readSets: 0, dmgStep: 0 }, [k, base]);
    const v = x => (sc.find(s => s.k === x) || {}).v; return v(k) < v(base) - 900; } catch (e) { return false; }
}
/* A slip never ends the turn with an empty field and a monster it could Summon or Set (a player's report R-2482, 2026-12-24, Perfect Circle Advanced:
 D.D. Warrior and Goblin Attack Force stayed in the hand against Vampire Lord). No player makes that mistake; the level thinks it through, and may
 still hold back on purpose. Every level. Guard AI138. */
function bareEnd(g, me, cands, k) {
  return !!k && k[0] === 'end' && g.prompt.type === 'idle' && !g.p[me].m.some(Boolean) && cands.some(x => /^(ns|set):/.test(x[0]));
}
// R-1985. Break exact ties between unknown Set cards without changing the
// chosen action, attacker, zone type, remembered targets or strategic scores.
function blindTie(g, me, chosen, scored) {
  if (!(g.yv >= 11) || chosen?.length !== 1 || scored.length < 2) return chosen;
  const match = /^(u|atk:\d+:)(\d+)$/.exec(chosen[0]);
  if (!match) return chosen;
  const enemy = g.p[1-me], uid = +match[2];
  const zone = enemy.m.some(c => c?.u === uid) ? enemy.m : enemy.st;
  const blind = k => k.length === 1 && k[0].startsWith(match[1]) &&
    zone.some(c => c && c.pos === 'set' && !known(c) && k[0] === match[1] + c.u);
  if (!blind(chosen)) return chosen;
  const score = scored.find(s => s.k.length === 1 && s.k[0] === chosen[0]);
  if (!score) return chosen;
  const ties = scored.filter(s => s.v === score.v && blind(s.k));
  return ties.length > 1 ? ties[Math.floor(Math.random() * ties.length)].k : chosen;
}
/* AI122: a play that ends the duel in a loss on the spot is never picked while another choice keeps it going (a player's report R-2323, 2026-12-23,
 Goat Tournament). Every line looked lost, so decide scored them as boards (IGNORE_END), and Ring of Destruction on its own 4200 ATK monster at
 3000 LP beat passing: the monster was gone from the player's side and the lost duel cost nothing. The opponent can still miss an attack.
 A draw isn't a loss: it scores 0 and wins over every lost line before this is asked. */
function lostNow(g, me, k) { let h; try { h = play(g, me, [k]); rollout(h, me, true); return h.winner === 1 - me; } catch (e) { return false; } finally { if (h) drop(h); } }
const doomed = sc => sc.length > 1 && sc.every(s => s.v <= -5e6);
function stayIn(g, me, sc) { if (!doomed(sc)) return sc; const on = sc.filter(s => !lostNow(g, me, s.k)); return on.length ? on : sc; }
/* AI123 (a player's report R-2330, 2026-12-23, Goat Tournament): with the duel won on board, Raigeki Break's 8 targets all scored as a win and the
 computer took the first one, its own Don Zaloog, and discarded Chaos Sorcerer the same way. When several picks win, the one that leaves it the best
 board goes first: the opponent can still stop the win. A yes or no works the same way, with "yes" judged by its best target (AI139, a player's
 report R-2555, 2026-12-25, Goat Tournament: with the win on board, Mobius the Frost Monarch destroyed the computer's own Set Sakuretsu Armor
 instead of declining). */
function wonTie(g, me, sc) {
  const pr = g.prompt; if ((pr.type !== 'pick' && pr.type !== 'yesno') || pr.p !== me) return sc;
  const won = sc.filter(s => s.v > 5e6); if (won.length < 2) return sc;
  const top = Math.max(...won.map(s => s.v));
  const board = (from, k, deep) => { let h, b = -Infinity; try { h = play(from, me, [k]);
    for (let i = 0; i < 12 && h.winner == null && h.prompt && h.chain.length && h.prompt.type === 'respond' && h.prompt.opts.some(o => o.key === 'pass'); i++) E().act(h, ['pass']);
    const q = h.prompt; if (deep && h.winner == null && q && q.p === me && q.type === 'pick' && (q.min || 0) <= 1) { for (const o of q.opts) b = Math.max(b, board(h, [o.key], false)); }
    else b = evaluate(h, me); } catch (e) {} finally { if (h) drop(h); } return b; };
  const at = won.map(s => ({ s, b: board(g, s.k, pr.type === 'yesno') })).sort((x, y) => y.b - x.b);
  let n = -1, last = null; for (const x of at) { if (x.b !== last) { n++; last = x.b; } x.s.v = top - n * 0.01; } return sc;
}
AI.decide = function (g, me, level = 'intermediate') {
  const L = levelOf(level), pr = g.prompt; let why = null;
  try {
  MUSTWHY = null; SINFO = null;
  const prep = prepare(g, me, L); if (prep.fixed) { why = { w: prep.cands.length === 1 ? 'one' : prep.must ? 'must' : 'deck', m: prep.must ? MUSTWHY : undefined }; return (why.k = weakFirst(g, me, sweepFirst(g, me, prep.fixed))); }
  const cands = prep.cands.filter(k => !throwAway(g, me, k) && !pointlessAttackPos(g, me, k) && !negatedAct(g, me, k) && !dupTarget(g, me, k, prep.cands) && !selfFlipBack(g, me, k) && !wastesPiece(g, me, k) && !wipeFirst(g, me, k) && !freeReviveDoomed(g, me, k) && !dupFieldCard(g, me, k) && !ownEndToll(g, me, k)); if (!cands.length) cands.push(...prep.cands);
  const f = prep.cands.length - cands.length;
  // a plain mistake (the levels' deliberate slips; nothing else belongs here)
  if (Math.random() < L.slip) {
    why = { w: 'slip', f };
    let k = null;
    if (L.slipStyle === 'human') { const h = humanSlip(g, me, L, cands); if (h) { why.h = 1; k = h; } }
    if (!k && pr.type === 'respond' && Math.random() < 0.6) k = ['pass'];
    if (!k && pr.type === 'idle') { const act = cands.filter(k => !['end', 'endbp'].includes(k[0])); if (act.length && Math.random() < 0.7) k = act[Math.floor(Math.random() * act.length)]; }
    if (!k) k = cands[Math.floor(Math.random() * cands.length)];
    if (!selfHarm(g, me, L, cands, k) && !bareEnd(g, me, cands, k) && !(cands.length > 1 && lostNow(g, me, k) && cands.some(x => x !== k && !lostNow(g, me, x)))) return (why.k = k);
    why = null;   // a slip that only hurts itself isn't a mistake a player makes: think this one through instead
  }
  if (pr.type === 'respond' && L.missResponse && Math.random() < L.missResponse * 0.5) { why = { w: 'miss' }; return (why.k = ['pass']); } // didn't see the response
  /* a level that plays its own Damage Step effects (dmgStep) lets the scores judge an attack into a bigger monster: Injection Fairy Lily's
   attack on Vorse Raider looked like a throw-away attack and was struck off before her 3000 ATK boost was counted (rubric E-RES-6) */
  const pool = L.dmgStep ? prep.cands.filter(k => !pointlessAttackPos(g, me, k) && !negatedAct(g, me, k) && !dupTarget(g, me, k, prep.cands) && !selfFlipBack(g, me, k) && !wastesPiece(g, me, k) && !wipeFirst(g, me, k) && !freeReviveDoomed(g, me, k) && !dupFieldCard(g, me, k) && !ownEndToll(g, me, k)) : cands;
  let scored = wonTie(g, me, scoreAll(g, me, L, pool.length ? pool : cands));
  if (doomed(scored)) { const on = stayIn(g, me, scored).map(s => s.k); IGNORE_END = true; try { scored = scoreAll(g, me, L, on); } finally { IGNORE_END = false; } }
  if (AI.watch) AI.watch(scored.map(s => [s.k[0], s.v, s.habit || 0])); // measuring only (tools/pulls.mjs)
  let best = null, bestV = -Infinity;
  // habit 5: equal scores share one wobble, so a tie goes by habitRank (the way players order plays), not by list order
  const wob = new Map(), wobOf = v => { if (!wob.has(v)) wob.set(v, (Math.random() - 0.5) * L.noise); return wob.get(v); }; // exact ties only (auditor)
  for (const s of scored) { const v = s.v + (s.v > 5e6 ? 0 : L.habits ? wobOf(s.v) + habitRank(g, s.k) * 1e-6 : (Math.random() - 0.5) * L.noise); if (v > bestV) { bestV = v; best = s.k; } } // no wobble between won lines (it chained Solemn to its own Brain Control on the way to a win)
  // AI67: a free attack waits on the board, so ending the turn without a Battle Phase is never the pick (Main Phase plays still go first)
  if (best && best[0] === 'end' && pr.type === 'idle' && g.phase === 'main1' && cands.some(k => k[0] === 'bp') && freeOnBoard(g, me)) best = ['bp'];
  best = habits(g, me, L, best, scored);
  const fin = blindTie(g, me, finish(g, me, L, best), scored);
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
  const raw = wonTie(g, me, scoreAll(g, me, L, cands)), on = stayIn(g, me, raw);
  const sc = raw.map(s => ({ k: s.k, v: on.includes(s) ? s.v : s.v - 1 })).sort((a, b) => b.v - a.v || (L.habits ? habitRank(g, b.k) - habitRank(g, a.k) : 0));
  const keys = fixed ? weakFirst(g, me, sweepFirst(g, me, fixed)) : finish(g, me, L, sc[0] ? habits(g, me, L, sc[0].k, sc) : null);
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
  direct.sort((x, y) => y.a - x.a); return [direct[0].o.key];   // weakFirst then orders them (weakest first unless one wins alone)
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
  const sc = wonTie(g, me, scoreAll(g, me, L, cands)), on = stayIn(g, me, sc); for (const s of sc) if (!on.includes(s)) s.v -= 1;   // AI122
  const top = sc.reduce((a, b) => (b.v > a.v ? b : a), sc[0]), pick = fixed || finish(g, me, L, top ? top.k : null);
  for (const s of sc) if (pick && s.k.join() === pick.join() && s.v < top.v) s.v = top.v + 1;
  return cands.map(k => sc.find(s => s.k === k)).map(s => ({ k: s.k, v: s.v }));
};
AI.lineState = function (g, me, keys) { setupUnknown(); KNOWN = (SEEN.get(g) || [])[me] || null; try { const h = play(g, me, [keys]); rollout(h, me); return h; } catch (e) { return null; } };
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
/* The board's parts, raw, for fitting the evaluation's weights to what wins in players' duels (Edison Tournament rebuild step 1,
 Zack 2026-12-06: "Yes, start step 1"). One entry per side, [me, them], the true cards (replays know them); changes no play. */
AI.features = (g, me) => { const k = KNOW, x = EXPOSE; EVAL_ME = me; KNOW = 1; EXPOSE = 1;
  try { const B = brainOf(brainKey()), side = p => { const P = g.p[p], f = { lp: Math.min(P.lp, 8000), low: Math.max(0, 2000 - P.lp), mon: 0, monN: 0, setM: 0, setMV: 0, stUp: 0, stSet: 0, stSetV: 0,
      hand: P.hand.length, handV: 0, gy: Math.min(P.gy.length, 10), gyV: 0, best: 0, deck: P.deck.length, borrowed: 0 };
    for (const c of P.m) if (c) { if (c.pos === 'set') { f.setM++; f.setMV += cardValue(g, c, true); } else if (c.ctrl !== c.owner && c.flags.ctrlUntil != null) f.borrowed++; else { f.mon += cardValue(g, c, true); f.monN++; if (c.pos === 'atk') f.best = Math.max(f.best, E().atk(g, c)); } }
    let n = 0; for (const c of P.st) if (c) { if (c.pos === 'set') { f.stSet++; f.stSetV += setWorth(g, c, P) * setShare(c, n++); } else f.stUp++; }
    for (const c of P.hand) f.handV += cardValue(g, c);
    if (B.gyValue) for (const c of P.gy) f.gyV += B.gyValue[E().data(c).n] || 0;
    return f; };
    const a = side(me), b = side(1 - me); a.expose = exposure(g, me); b.expose = exposure(g, 1 - me); return [a, b];
  } finally { KNOW = k; EXPOSE = x; } };
// what a side's Graveyard is worth (brain gyValue + Dark Armed Dragon fuel), for the review's reasons (a player's report, 2026-12-06:
// the review judged card advantage only by cards in hand, so Dark Grepher's discard read as "keeps one more card in your hand")
AI.gyWorth = (g, p) => { try { return gyWorth(g, p, p, brainOf(brainKey())); } catch (e) { return 0; } };
AI.evaluate = (g, me) => { const k = KNOW, t = TRAPRISK, x = EXPOSE; EVAL_ME = me; KNOW = 1; TRAPRISK = 1; EXPOSE = 1; try { return evaluate(g, me); } finally { KNOW = k; TRAPRISK = t; EXPOSE = x; } };
AI._hide = (h, me) => { setupUnknown(); hide(h, me); };   // tests only (gauntlet-twists.mjs)
root.EdisonAI = AI;
})(typeof window !== 'undefined' ? window : globalThis);
