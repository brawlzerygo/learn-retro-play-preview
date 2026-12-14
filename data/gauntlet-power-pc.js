/* Gauntlet Prize Counter power cards, Perfect Circle (v1.96 Arcade revamp; perfect-circle-engine, 2026-12-13; spec
   notes/sessions/game-design/specs/gauntlet-gameplay.md section 5). The Card Shop shelf stocks only cards from the format's deck lists that the
   banlist allows, so every card here is Forbidden on the September 2007 list: the shelf can never sell one. Every card is scripted for pc and
   is a Main Deck card. The banlist doesn't apply to these in a run. Test: engine-ygo/tests/pc-power.mjs */
self.GAUNTLET_POWER = self.GAUNTLET_POWER || {};
self.GAUNTLET_POWER.pc = [
  { id: 45986603, name: 'Snatch Steal', why: 'Take your opponent\'s best monster and keep it; they gain 1000 Life Points each of their Standby Phases.' },
  { id: 4031928, name: 'Change of Heart', why: 'Borrow any monster for a turn, then attack with it or tribute it.' },
  { id: 53129443, name: 'Dark Hole', why: 'Destroys every monster on the field at once.' },
  { id: 12580477, name: 'Raigeki', why: 'Destroys every monster your opponent controls and leaves yours alone.' },
  { id: 55144522, name: 'Pot of Greed', why: 'Draw 2 cards for free.' },
  { id: 79571449, name: 'Graceful Charity', why: 'Draw 3 cards and throw away the 2 you need least.' },
  { id: 44763025, name: 'Delinquent Duo', why: 'Pay 1000 Life Points: your opponent discards 2 cards, one at random and one they choose.' },
  { id: 17375316, name: 'Confiscation', why: 'Look at your opponent\'s hand and throw away the card that would hurt you most.' },
  { id: 42829885, name: 'The Forceful Sentry', why: 'See your opponent\'s hand and put their best card back into their Deck.' },
  { id: 83555666, name: 'Ring of Destruction', why: 'Destroy a face-up monster, then both players take damage equal to its ATK.' },
  { id: 61740673, name: 'Imperial Order', why: 'Turns off every Spell card on the field while it stays face-up. Costs 700 Life Points each of your Standby Phases.' },
  { id: 41482598, name: 'Mirage of Nightmare', why: 'Draw until you hold 4 cards in your opponent\'s Standby Phase, then discard that many at random in yours.' },
  { id: 78010363, name: 'Witch of the Black Forest', why: 'When it goes from the field to the Graveyard, add any monster with 1500 DEF or less from your Deck to your hand.' },
  { id: 8131171, name: 'Sinister Serpent', why: 'Comes back to your hand every turn, so you never run out of cards to discard or block with.' },
  { id: 33184167, name: 'Tribe-Infecting Virus', why: 'Discard a card to wipe out every face-up monster of one Type.' },
  { id: 34124316, name: 'Cyber Jar', why: 'Flip it to destroy every monster; then both players summon the Level 4 or lower monsters from their top 5 cards and take the rest into their hand.' },
  { id: 72989439, name: 'Black Luster Soldier - Envoy of the Beginning', why: 'A 3000 ATK monster that removes a monster from play or attacks twice. Needs a LIGHT and a DARK monster in your Graveyard.' },
  { id: 9596126, name: 'Chaos Sorcerer', why: 'Removes a face-up monster from play every turn. Needs a LIGHT and a DARK monster in your Graveyard.' },
  { id: 3078576, name: 'Yata-Garasu', why: 'When it deals battle damage, your opponent skips their next Draw Phase. It goes back to your hand each End Phase.' }
];
