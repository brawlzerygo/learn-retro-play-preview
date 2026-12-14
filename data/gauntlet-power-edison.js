// Gauntlet Arcade power cards, Edison (edison-engine, 2026-12-13; spec notes/sessions/game-design/specs/gauntlet-gameplay.md section 5).
// Strong single cards that fit any deck. The Card Shop shelf never stocks these; the Arcade's Prize Counter rolls 3 of them.
// No banlist on Arcade cards (Zack: "if somebody gets a chance to run 3 extremely strong cards, we should give them the option"),
// so Forbidden and Limited cards are on purpose. Every card is scripted for Edison (Monster Reborn and Harpie's Feather Duster
// through their alias scripts). Ids are the ones data/edison.js uses.
self.GAUNTLET_POWER = self.GAUNTLET_POWER || {};
self.GAUNTLET_POWER.edison = [
  { id: 55144522, name: 'Pot of Greed', why: 'Draw 2 cards for free.' },
  { id: 79571449, name: 'Graceful Charity', why: 'Draw 3 and discard 2, so you dig deep and fill your Graveyard.' },
  { id: 83764719, name: 'Monster Reborn', why: 'Bring back the best monster from either Graveyard.' },
  { id: 70828912, name: 'Premature Burial', why: 'Bring back a monster from your Graveyard for 800 Life Points.' },
  { id: 53129443, name: 'Dark Hole', why: 'Wipe every monster off the field.' },
  { id: 12580477, name: 'Raigeki', why: "Destroy all your opponent's monsters and keep yours." },
  { id: 19613556, name: 'Heavy Storm', why: 'Clear every Spell and Trap on the field.' },
  { id: 18144507, name: "Harpie's Feather Duster", why: "Destroy all your opponent's Spells and Traps and keep yours." },
  { id: 45986603, name: 'Snatch Steal', why: "Take your opponent's best monster for as long as the card stays." },
  { id: 87910978, name: 'Brain Control', why: "Take your opponent's face-up monster for a turn for 800 Life Points." },
  { id: 37520316, name: 'Mind Control', why: "Take any of your opponent's monsters until the end of the turn, face-up or face-down." },
  { id: 44095762, name: 'Mirror Force', why: "Stop an attack and destroy all of your opponent's Attack Position monsters." },
  { id: 53582587, name: 'Torrential Tribute', why: 'Destroy every monster on the field the moment one is summoned.' },
  { id: 41420027, name: 'Solemn Judgment', why: 'Stop any summon, Spell or Trap for half your Life Points.' },
  { id: 83555666, name: 'Ring of Destruction', why: "On your opponent's turn, destroy their face-up monster; both players take damage equal to its ATK." },
  { id: 62279055, name: 'Magic Cylinder', why: 'Stop an attack and deal its ATK to your opponent.' },
];
