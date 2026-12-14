/* Gauntlet power cards for Goat (goat-engine, 2026-12-13; v1.96 Arcade revamp, spec notes/sessions/game-design/specs/gauntlet-gameplay.md section 5).
   Sold at the Arcade's Prize Counter and reached by aging an Ultra Rare with the Time Wizard. The banlist doesn't apply to these (Zack:
   "if somebody gets a chance to run 3 extremely strong cards, we should give them the option"), so Forbidden and Limited cards are in.
   Every card is in the Goat pool, scripted, and a Main Deck card (no Rituals). The Card Shop's boss counters (Skill Drain, Kycoo the Ghost
   Destroyer, Nobleman of Crossout) are left out so the two never overlap; the shelf should skip every id on this list. */
self.GAUNTLET_POWER = self.GAUNTLET_POWER || {};
self.GAUNTLET_POWER.goat = [
  { id: 44095762, name: 'Mirror Force', why: 'When an opponent\'s monster attacks, destroy every Attack Position monster they control.' },
  { id: 45986603, name: 'Snatch Steal', why: 'Take control of the opponent\'s best monster for as long as it stays equipped.' },
  { id: 87910978, name: 'Brain Control', why: 'Pay 800 Life Points to borrow an opponent\'s face-up monster until the End Phase.' },
  { id: 4031928, name: 'Change of Heart', why: 'Take any opponent\'s monster for the turn, face-down ones included, and no Life Points to pay.' },
  { id: 12580477, name: 'Raigeki', why: 'Destroy every monster the opponent controls with one card.' },
  { id: 18144507, name: 'Harpie\'s Feather Duster', why: 'Destroy every Spell and Trap the opponent controls with one card.' },
  { id: 19613556, name: 'Heavy Storm', why: 'Destroy every Spell and Trap on the field, clearing the way to attack.' },
  { id: 83764719, name: 'Monster Reborn', why: 'Special Summon the best monster from either player\'s Graveyard.' },
  { id: 55144522, name: 'Pot of Greed', why: 'Draw 2 cards for the cost of 1.' },
  { id: 79571449, name: 'Graceful Charity', why: 'Draw 3, then discard 2, to dig for your best cards.' },
  { id: 44763025, name: 'Delinquent Duo', why: 'Pay 1000 Life Points and the opponent loses 2 cards from their hand.' },
  { id: 17375316, name: 'Confiscation', why: 'Pay 1000 Life Points, look at the opponent\'s hand and throw away the card you fear most.' },
  { id: 72989439, name: 'Black Luster Soldier - Envoy of the Beginning', why: 'Banish 1 LIGHT and 1 DARK from your Graveyard for a 3000 ATK monster that removes a monster or attacks twice.' },
  { id: 82301904, name: 'Chaos Emperor Dragon - Envoy of the End', why: 'Banish 1 LIGHT and 1 DARK from your Graveyard for a 3000 ATK monster that can wipe both hands and fields.' },
  { id: 53582587, name: 'Torrential Tribute', why: 'When a monster is Summoned, destroy every monster on the field.' },
  { id: 83555666, name: 'Ring of Destruction', why: 'Destroy a face-up monster and both players take damage equal to its ATK.' },
  { id: 61740673, name: 'Imperial Order', why: 'Negate every Spell card on the field while it stays face-up.' },
  { id: 77585513, name: 'Jinzo', why: 'While it is face-up, Trap cards on the field can\'t be activated and their effects are negated.' },
  // 2026-12-13, duel-simulator: the Prize Counter always offers 1 monster, 1 Spell and 1 Trap, so more monsters and Traps for variety
  { id: 71413901, name: 'Breaker the Magical Warrior', why: 'Normal Summoned with a Spell Counter at 1900 ATK, then remove it to destroy a Spell or Trap on the field.' },
  { id: 33184167, name: 'Tribe-Infecting Virus', why: 'Discard a card and name a Type to destroy every face-up monster of that Type.' },
  { id: 78010363, name: 'Witch of the Black Forest', why: 'When it goes to the Graveyard from the field, add a monster with 1500 or less DEF from your Deck to your hand.' },
  { id: 26202165, name: 'Sangan', why: 'When it goes to the Graveyard from the field, add a monster with 1500 or less ATK from your Deck to your hand.' },
  { id: 18036057, name: 'Airknight Parshath', why: 'Deals piercing damage and draws you a card each time it does battle damage.' },
  { id: 97077563, name: 'Call of the Haunted', why: 'Special Summon a monster from your Graveyard in Attack Position, even on the opponent\'s turn.' },
  { id: 62279055, name: 'Magic Cylinder', why: 'Negate an attack and the attacker\'s controller takes damage equal to its ATK.' }
];
