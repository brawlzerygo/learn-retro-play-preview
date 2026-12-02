// Bug fixes, newest first, for the "Bug fixes" tab of the What's new window (Zack, 2026-11-30: "a one liner on the bug specifically,
// so which cards were impacted and what the problem was, with a simple fix line"). Unlike NOTES (short general lines), each entry here
// names the cards. v matches the version in notes.js (182 shows as 1.82). Each item: cards (names as printed), bug (what went wrong, from
// the player's side), fix (what it does now). Plain words, no em dashes, no player names. The computer opponent is called "the CPU" here (Zack, 2026-11-30). The bug-fixes session adds the lines for every
// fix bundle; duel-simulator owns the tab itself.
export const BUGFIXES = [
  { v: 186, date: 'Dec 1, 2026', items: [
    { cards: ['Goat cards'], bug: 'About 40 Goat cards played by modern rulings, and Life Point costs, drawing with too few cards and Union monsters used modern rules.', fix: 'They follow the goatformat.com rulings.' },
    { cards: ['Edison cards'], bug: 'About 100 Edison cards played by modern rulings, and a duel could freeze when two cards like Toll both applied to an attack.', fix: 'They follow the 2010 Edison rulings, and the freeze is fixed.' },
    { cards: ['Red-Eyes Darkness Metal Dragon', 'Brionac, Dragon of the Ice Barrier'], bug: 'In Edison, the opponent could respond to your summon with a card like Bottomless Trap Hole before you could use your monster\'s effect.', fix: 'You now get the first chance to use its effect, as the 2010 rules allow.' },
    { cards: ['Edison rules'], bug: 'A few Edison rules played the modern way: two 0 ATK monsters battling, paying Life Points down to 0, changing the position of a monster you took control of, the order of early triggers like Sangan Tributed for Caius, and chains in the Damage Step.', fix: 'They now follow the 2010 Edison rules.' },
    { cards: ['Trap monsters'], bug: 'A Trap Card summoned as a monster showed no ATK/DEF on the field.', fix: 'Its ATK/DEF now shows like any monster.' },
    { cards: ['Rewind'], bug: 'After a rewind, the review added the damage from the line you abandoned.', fix: 'A rewind now drops everything after the point you went back to.' },
    { cards: ['Results screen'], bug: 'The Duel log and Rewind buttons on the results screen did nothing.', fix: 'Both open as they should.' },
    { cards: ['Banished pile'], bug: 'On phones the banished pile sat past the edge of the screen, so it was barely visible and could not be tapped.', fix: 'A Banished tag with the count now sits on each Graveyard; tap it to see the cards.' },
    { cards: ['Phone Back button'], bug: "The phone's own Back button or swipe closed the app or did nothing on a menu.", fix: 'It goes back a screen, closes an open card or menu, and opens the duel menu during a duel.' },
    { cards: ['Picking cards'], bug: 'When an effect has you pick cards one at a time (Future Fusion), tapping a second card replaced the first.', fix: 'Each tap now picks that card right away.' },
  ] },
  { v: 185, date: 'Dec 1, 2026', items: [
    { cards: ['Chains'], bug: 'You couldn\'t chain a second card of your own, like a second Trap to Heavy Storm or a second Super Rejuvenation.', fix: 'You now get every chance to respond the rules give you, even right after your own play.' },
    { cards: ['Response buttons'], bug: 'Every Set card you could activate just said Activate.', fix: 'Each button now names its card.' },
    { cards: ['Injection Fairy Lily'], bug: 'Its effect was never offered when it attacked.', fix: 'It is offered in the Damage Step, as its text says.' },
    { cards: ['Tribe-Infecting Virus', 'Black Luster Soldier - Envoy of the Beginning'], bug: 'In Goat, the CPU could respond to your summon before you could use your monster\'s effect.', fix: 'You get the first chance after your own summon, as Goat rules allow.' },
    { cards: ['Arcane Apprentice'], bug: 'Used as Synchro Material next to another monster whose effect also triggered, its search was skipped.', fix: 'Both effects are offered, and you can add Assault Mode Activate.' },
    { cards: ['Gladiator Beast'], bug: 'With two Gladiator Beasts that battled, only one could tag out.', fix: 'Each one gets its tag-out.' },
    { cards: ['Crystal Seer'], bug: 'The card it added to your hand was shown to your opponent.', fix: 'The cards stay hidden, as its ruling says.' },
    { cards: ['Mausoleum of the Emperor', 'Evil HERO Malicious Edge'], bug: 'Summoning Malicious Edge cost 2000 LP even when it needed only 1 Tribute.', fix: 'It costs 1000 LP while your opponent controls a monster.' },
    { cards: ['Brain Control'], bug: 'When the CPU used a card on one of your monsters, you couldn\'t see which one before responding.', fix: 'The target is ringed on the board and named in the question.' },
    { cards: ['Trap Dustshoot'], bug: 'It showed only the monsters in your opponent\'s hand.', fix: 'The whole hand shows, and the cards you can\'t pick are greyed out.' },
    { cards: ['Prohibition', 'Mind Crush'], bug: 'Some card names, Monster Reborn among them, were missing from the list.', fix: 'The list is complete, and cards seen in the duel come first.' },
    { cards: ['Coin tosses'], bug: 'Calling a coin showed Option 1 and Option 2.', fix: 'It now says Heads and Tails.' },
    { cards: ['Deck Builder'], bug: 'Save and Delete were off screen on some laptops.', fix: 'They now fit on screen.' },
    { cards: ['Setting Spells'], bug: 'The CPU Set Spells for no reason, leaving them open to Heavy Storm.', fix: 'It only Sets a Spell to avoid discarding it at the end of its turn.' },
    { cards: ['Debris Dragon'], bug: 'The CPU Normal Summoned it with nothing in the Graveyard to bring back.', fix: 'It Sets it instead, unless the summon leads to a play.' },
    { cards: ['Super Rejuvenation'], bug: 'The CPU activated it without having discarded or Tributed a Dragon, so it drew nothing.', fix: 'It only activates it after a Dragon went to the Graveyard that turn.' },
    { cards: ['Brionac, Dragon of the Ice Barrier'], bug: 'After picking a card to discard, the button to finish stayed greyed out until you picked and un-picked another card.', fix: 'Done is ready as soon as you can stop picking.' },
    { cards: ['iPad'], bug: 'Choosing Summon or Set, or tapping a lit zone, did nothing.', fix: 'Taps now always register.' },
    { cards: ['Duel review'], bug: 'The review called some good plays mistakes and gave unclear advice.', fix: 'It checks each mistake again and explains effects in plain words.' },
  ] },
  { v: 184, date: 'Dec 1, 2026', items: [
    { cards: ['Crashes'], bug: 'On phones the game could close in the middle of a duel, and it felt slower than before.', fix: 'The rules engine now uses far less memory, so duels stay open and run faster.' },
    { cards: ['Battle Phase'], bug: 'The CPU on Beginner and Intermediate often ended its turn instead of attacking.', fix: 'It now goes to battle when it has attacks to make.' },
    { cards: ['Tribute Summon'], bug: 'The Tribute Summon option showed even when you had no monster to Tribute.', fix: 'It only shows when you control a monster.' },
  ] },
  { v: 183, date: 'Nov 30, 2026', items: [
    { cards: ['Super Rejuvenation'], bug: 'A copy activated during the End Phase drew nothing.', fix: 'It now draws for each Dragon discarded or Tributed that turn, as its ruling says.' },
    { cards: ['Future Fusion'], bug: 'You picked the materials from a list of combinations.', fix: 'You now pick each card to send yourself.' },
    { cards: ['Rush Recklessly'], bug: 'The CPU used ATK boosts when no battle was coming, like in your Draw Phase.', fix: 'It saves them for a battle.' },
    { cards: ['Breaker the Magical Warrior'], bug: 'The CPU sometimes Set monsters that players almost always summon face-up.', fix: 'It summons them face-up, unless Setting one is what keeps it alive.' },
    { cards: ['Jar of Greed'], bug: 'The CPU drew its last card early and lost when it couldn\'t draw.', fix: 'It no longer empties its own Deck before its next draw.' },
    { cards: ['Kycoo the Ghost Destroyer', 'Airknight Parshath'], bug: 'The CPU sometimes attacked a stronger face-up monster and lost its own for nothing.', fix: 'It no longer makes that attack.' },
    { cards: ['Synchro Summon'], bug: 'On phones, long material choices ran off the screen, and a full row of monsters had overlapping ATK/DEF tags.', fix: 'Choices wrap onto two lines, and ATK sits over DEF on phones.' },
    { cards: ['Attacking face-down monsters'], bug: 'Several face-down targets all had the same button.', fix: 'Each button now says which one it is, counted from the left.' },
    { cards: ['Red-Eyes Darkness Metal Dragon'], bug: 'When a pick mixed cards from your hand and Graveyard, you could not tell which copy was which.', fix: 'Each card now shows where it is: Hand, Graveyard and so on.' },
    { cards: ['Reasoning'], bug: 'The Level the CPU declared only showed in the log.', fix: 'Whatever the CPU declares now pops up on screen.' },
    { cards: ['Undo'], bug: 'A misclick that opened a choice covered the Undo button.', fix: 'Choices now have their own Undo button when Undo is on.' },
    { cards: ['Treeborn Frog', 'Battle Fader'], bug: 'The CPU Special Summoned weak monsters like Treeborn Frog in Attack Position when it could pick Defense.', fix: 'A monster under 1000 ATK the CPU Special Summons now goes to Defense Position when it has the choice.' },
    { cards: ['Tribute to the Doomed', 'Pot of Greed'], bug: 'The CPU discarded Pot of Greed to pay for Tribute to the Doomed.', fix: 'The CPU no longer discards a card it could use this turn while another card can pay the cost.' },
    { cards: ['Hint'], bug: 'The Hint panel closed a split second after it opened.', fix: 'It now stays open until you close it.' },
    { cards: ['Dupe Frog', 'Junk Synchron'], bug: 'Dupe Frog still added a Frog when it was used for a Synchro Summon.', fix: 'Used as Synchro or Fusion Material, it now misses the timing, as its ruling says.' },
  ] },
  { v: 182, date: 'Nov 30, 2026', items: [
    { cards: ['Insect Queen'], bug: 'Its Insect Monster Token showed as a black card.', fix: 'Tokens without their own picture now show as a token card with their name and stats.' },
    { cards: ['Bottomless Trap Hole', 'Gladiator Beast Gyzarus'], bug: 'The CPU let Gyzarus destroy its Set Bottomless Trap Hole instead of using it on Gyzarus.', fix: 'The CPU now uses a Set card that is about to be destroyed, when it can.' },
    { cards: ['Dupe Frog', 'Ryko, Lightsworn Hunter'], bug: 'Dupe Frog still added a Frog when Ryko destroyed it.', fix: 'It now misses the timing, since Ryko sends cards from the Deck after destroying it.' },
    { cards: ['Trap Dustshoot'], bug: 'Only the monsters in your opponent\'s hand were shown, so a hand with no monsters showed nothing.', fix: 'You now see their whole hand first, then pick a monster.' },
    { cards: ['Stardust Dragon', 'Starlight Road'], bug: 'A Stardust Dragon summoned by Starlight Road could come back from the Graveyard with its own effect.', fix: 'It can\'t, as the Starlight Road ruling says. A Stardust that was Synchro Summoned still can.' },
    { cards: ['Future Fusion', 'Chimeratech Overdragon'], bug: 'Future Fusion only sent one extra Machine for Chimeratech Overdragon.', fix: 'You now choose how many Machines to send.' },
    { cards: ['Manju of the Ten Thousand Hands'], bug: 'You couldn\'t see which card the CPU added from its Deck.', fix: 'Cards the CPU adds from its Deck or Graveyard now show on screen.' },
    { cards: ['Blade Knight', 'Magician of Faith'], bug: 'A Flip effect stopped by Blade Knight did nothing and didn\'t say why.', fix: 'The log now says the effect was negated, and by which card.' },
    { cards: ['Thousand-Eyes Restrict'], bug: 'It had 0 ATK after equipping a face-down monster, with no reason given.', fix: 'The log now explains that a face-down monster gives 0 ATK and DEF, as the card\'s ruling says.' },
  ] },
  { v: 182, date: 'Nov 29, 2026', items: [
    { cards: ['Trap Dustshoot'], bug: 'It couldn\'t be activated in your opponent\'s Draw Phase.', fix: 'You get a chance to activate cards in the Draw Phase.' },
  ] },
  { v: 180, date: 'Nov 29, 2026', items: [
    { cards: ['Honest'], bug: 'With an Attack and a Defense Position monster on the CPU\'s side, the attack seemed to go straight to battle with no chance to use Damage Step cards.', fix: 'You pick which monster to attack, and Damage Step cards are offered.' },
  ] },
  { v: 179, date: 'Nov 29, 2026', items: [
    { cards: ['Trap Dustshoot'], bug: 'It couldn\'t be activated in your opponent\'s Standby Phase.', fix: 'You get a chance to activate cards in the Standby Phase.' },
  ] },
  { v: 175, date: 'Nov 28, 2026', items: [
    { cards: ['Elemental HERO Prisma', 'Gladiator Beast Bestiari'], bug: 'After Prisma took Bestiari\'s name, it couldn\'t be used for a Gladiator Beast contact fusion.', fix: 'A card\'s changed name now counts for fusion materials.' },
    { cards: ['Magician of Faith', 'Man-Eater Bug'], bug: 'The CPU put low-ATK Flip monsters face-up every time.', fix: 'It now Sets them face-down, like players do.' },
  ] },
  { v: 172, date: 'Nov 27, 2026', items: [
    { cards: ['Gottoms\' Emergency Call'], bug: 'It didn\'t work with XX-Saber monsters.', fix: 'Every "X-Saber" card counts, XX-Sabers included.' },
  ] },
  { v: 171, date: 'Nov 27, 2026', items: [
    { cards: ['Icarus Attack'], bug: 'It couldn\'t Tribute a face-down Winged Beast.', fix: 'Any Winged Beast you control can be Tributed.' },
  ] },
  { v: 170, date: 'Nov 27, 2026', items: [
    { cards: ['A Legendary Ocean'], bug: 'Level 5 WATER monsters still needed a Tribute to Normal Summon.', fix: 'Their Levels go down by 1 in the hand, so they need none.' },
  ] },
  { v: 169, date: 'Nov 27, 2026', items: [
    { cards: ['Monster Reborn', 'Call of the Haunted'], bug: 'You couldn\'t choose the position of a monster you Special Summoned.', fix: 'You choose Attack or Defense when the card lets you.' },
    { cards: ['Geartown'], bug: 'Setting another Field Spell over it didn\'t trigger its "destroyed" effect.', fix: 'A replaced Field Spell counts as destroyed.' },
  ] },
];
