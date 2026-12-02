// Release notes, newest first (Zack, 2026-11-26: a "latest release notes" page next to the version in the home screen's corner).
// Keep each line a short general summary (Zack, 2026-11-27: no card-by-card detail). v is the version players see (167 shows as 1.67); the newest entry is the version on the home screen. The ?v= cache number can be
// higher (a small change added to the current version's notes still needs new cache numbers). Written for players: what changed in the game, plain words, no code.
export const NOTES = [
  { v: 187, date: 'Dec 2, 2026', pop: [
    'You asked for it: best of three. Win 2 duels to take the match, and side your deck between games.',
    'Side Decks: build and edit them in the Deck Builder and the deck list. The computer sides too.',
    'The Deck Builder now lays out your deck in rows of 10, with Extra and Side Deck tabs.',
    'Advanced and Tournament play more consistently.',
  ], items: [
    'Best of three matches: pick Single duel or Best of three after Standard.',
    'Side Decks you can edit in the Deck Builder and the deck list, and siding between games.',
    'The loser of each game picks who goes first; a match picks back up if the game closes.',
    'Deck Builder in rows of 10, with Extra and Side Deck tabs.',
    'The computer now learns from each format\'s own players separately.',
    'Best-of-three wins and losses on the Stats screen.',
    'Advanced and Tournament play more consistently.',
  ] },
  { v: 186, date: 'Dec 1, 2026', popRev: 1, pop: [
    'Goat and Edison now follow their original rulings more closely, with many cards updated.',
    'You asked for it: tap a card and its actions now open right on the card.',
    'Rewind any finished duel to one of your plays and try a different line.',
    'Read the duel log on the final board, or restart a duel with the same decks.',
    'Search decks, and star or copy your own decks in the Deck Builder.',
  ], items: [
    'Goat and Edison now follow their original rulings more closely, with many cards updated.',
    'See board while picking cards, a swipeable big hand on phones, and picking the cards to keep on big discards.',
    'Open any Graveyard or banished pile, or See board, while you make a choice.',
    'The response question now names the card being targeted.',
    'Tap a card and its actions open right above it, on phones and the web.',
    'Rewind: after a duel, go back to any of your plays and try a different line against the computer. Rewound duels are practice and don\'t count.',
    'When a duel ends you stay on the final board with the duel log open, then go on to the results. The results screen has the log too.',
    'Restart duel in the duel menu: give up and start again with the same decks and level.',
    'Search the deck list by deck name or by a card in the deck.',
    'Deck Builder: star your own decks, copy a deck to make a variation, and start a new deck from one of your own builds.',
  ] },
  { v: 185, date: 'Dec 1, 2026', items: [
    'If the game closes mid-duel, a Duel in progress card on the home screen picks it back up, and iPads held upright now get the touch layout from phones.',
    'Fixed: on phones the game could close in the middle of a duel. It now uses far less memory, so duels stay open and run faster.',
    'Chains: every response button names its card, so you can chain a second Trap or a second copy of a card, and Skip minor chances never skips your chance right after your own play.',
    'Card effects show what they target, Trap Dustshoot shows the whole revealed hand, and declaring a card name (Prohibition, Mind Crush) lists every card with the ones seen this duel first.',
    'When a card can\'t be played, its card view says why. Report a problem has a Crash or freeze choice.',
    'Coin calls say Heads or Tails, and the deck builder\'s Save button fits on laptop screens again.',
    'A fairer duel review with clearer advice, and card rules fixes from your reports.',
  ] },
  { v: 184, date: 'Nov 30, 2026', items: [
    'A new rules engine: card effects, chains and timing now follow the official rules much more closely.',
    'New sounds: real card sounds for drawing, placing and flipping, a soft shimmer on summons, and a sword strike that lands when the monsters meet.',
    'Attacking monsters turn to face their target, destroyed cards shatter, and cards leaving the field fade out.',
    'A cleaner end-of-duel screen with your stats and a plain-words review of your plays, and new icons on every button.',
    'To attack, tap Attack and then tap the monster you want to hit on the board.',
    'Cards you can play glow orange, the card menu opens above the card, and the hand keeps its order.',
    'Phones: a simpler duel bar with the turn number on the Phase key, which glows when it is your move. Desktop: a higher camera that shows more of the board.',
    'Hints explain their reasons and show the next step of the plan.',
    'Since launch: favorite decks with a star, cleaner deck art, a smarter computer at every level, and card rules fixes.',
  ] },
  { v: 183, date: 'Nov 30, 2026', items: [
    'New: Suggest a feature on the home screen. Send us an idea, pick what it\'s about, and popular ideas go on the roadmap.',
    'Report a problem now opens a form you can type into and sends it straight to us, from the home screen or during a duel.',
    'A new home footer with our YouTube, Instagram, TikTok, Facebook and X, and a Bug fixes tab in What\'s new that lists every fix and the cards it touched.',
    'The CPU plays smarter: it learns from how players play, always tries to stop a finishing blow and takes the win when it has it, uses Set cards before they are destroyed, keeps weak monsters in Defense Position and doesn\'t throw away cards it could use.',
    'Hints now suggest exactly the play the Tournament CPU would make, and the review after a duel judges your plays the same way.',
    'Card and rules fixes from your reports, including effect timing, Fusion and Synchro Summons, and looking at your opponent\'s hand.',
    'The new Learn Retro logo and app icon, and the app is now called LearnRetro on your home screen.',
    'Phones: smoother card views, card search by name, the installed app keeps its layout after you reopen it, and the Hint panel stays open until you close it.',
  ] },
  { v: 182, date: 'Nov 29, 2026', items: [
    'Phones: a new home screen with a big Duel button on the day\'s monster art, and Continue to rematch your last setup in one tap.',
    'Phones: the new app icon when you add Learn Retro Play to your home screen, and a slimmer work in progress note.',
    'Picking a deck now shows a check with the deck and whose it is, and tapping a picked deck again unselects it.',
    'On phones, the Back button no longer covers the screen title, and Duel sits across the bottom.',
    'You can now activate cards in the Draw Phase, like Trap Dustshoot.',
    'Phones: the home screen art shows right away, and the deck tabs no longer sit under the Back button in the installed app.',
    'Quick edit: tap a card in your deck list to swap or remove it (saved as your own copy), and Add to home screen is now marked as recommended on phones. The Deck Builder\'s card list now comes in pages and scrolls smoothly on phones.',
    'Card and rules fixes from your reports: effect timing, looking at your opponent\'s hand, and monsters coming back from the Graveyard.',
    'The computer plays a little smarter: it Sets Flip monsters the way players do, and attacks for the win when it can, and uses a card to stop a finishing blow when it has one.',
    'Tokens without their own art now show as a token card with their stats, and the computer uses a Set card that is about to be destroyed.',
  ] },
  { v: 181, date: 'Nov 29, 2026', items: [
    'The new Learn Retro logo on booster boxes and packs.',
    'Duels where you use Undo no longer count toward your stats.',
  ] },
  { v: 180, date: 'Nov 29, 2026', items: [
    'New: Undo. Turn it on in Settings to take back your last play against the computer and try a different line, with or without an "are you sure?" check.',
    'The rest of the game now matches the Learn Retro website: the same type and straight buttons everywhere, including in duels.',
    'New cards on the home screen every day, from Goat and Edison favorites.',
    'Fixed choosing which monster to attack when the computer has more than one. You can also click the monster you want to attack.',
  ] },
  { v: 179, date: 'Nov 29, 2026', items: [
    'Finished duels are sent to Learn Retro, without your name, only to help make the computer smarter. Settings: Link my duels adds a random ID, and you can turn it off.',
    'You can now activate cards in the Standby Phase, like Trap Dustshoot.',
  ] },
  { v: 178, date: 'Nov 29, 2026', items: [
    'A new look to match the Learn Retro website: new type, buttons and monster backgrounds.',
  ] },
  { v: 177, date: 'Nov 29, 2026', items: [
    'New: Report a problem, in the duel menu and on the results screen.',
    'Card combinations fixed, like Skill Drain, Summon Limit, banishing cards and battle locks.',
  ] },
  { v: 176, date: 'Nov 29, 2026', items: [
    'Card and rules fixes for hundreds more cards, including attack responses, Toons, Rituals and Tributes.',
    'Hidden information stays hidden when cards look at your hand or Deck.',
  ] },
  { v: 175, date: 'Nov 28, 2026', items: [
    'Card and rules fixes for hundreds more cards, including ones outside the prebuilt decks.',
    'Changed names, Types, Attributes and Levels now count for cards that check them.',
    'Computer difficulty levels retuned.',
  ] },
  { v: 174, date: 'Nov 28, 2026', items: [
    'More card and rules fixes: attack and defense changes, battle effects and copied cards.',
    'The computer understands what its cards are for and plays them better.',
  ] },
  { v: 173, date: 'Nov 28, 2026', items: [
    'A big rules accuracy pass: hundreds of cards checked against their rulings, with fixes to chains, summons, negation, face-down cards and battle timing.',
  ] },
  { v: 172, date: 'Nov 27, 2026', items: [
    'Card fixes: X-Saber and Ancient Gear cards.',
  ] },
  { v: 171, date: 'Nov 27, 2026', items: [
    'Card and rules fixes: Tribute costs and Special Summon positions.',
  ] },
  { v: 170, date: 'Nov 27, 2026', items: [
    'Card and rules fixes: Level changes, Special Summon positions and trap timing.',
    'A banner lets you know when a new version is ready.',
  ] },
  { v: 169, date: 'Nov 27, 2026', items: [
    'A smarter computer on Advanced and Tournament.',
    'Choose Attack or Defense Position when you Special Summon.',
    'Card and rules fixes.',
    'Phones: your Extra Deck and Graveyard are easier to open.',
  ] },
  { v: 168, date: 'Nov 26, 2026', items: [
    'Your hand fans out again, in a clean arc: the cards overlap evenly and tilt to follow the curve. The computer\'s hand fans the same way.',
    'A new table picker in Settings: see every table at once, look at one big, and pick it with one tap.',
    'Lighter on phones and laptops: the duel table now rests while it waits for you instead of redrawing all the time, and the table pictures load smaller.',
  ] },
  { v: 167, date: 'Nov 26, 2026', items: [
    'Every Edison and Goat legal card is now in the Deck Builder: 3,673 cards for Edison and 1,691 for Goat.',
    'Every card was checked a second time against its own text, and over 30 cards that didn\'t work as written were fixed.',
    'Cards play the way they did in their format, without limits added years later: Witch of the Black Forest, Sinister Serpent, Dark Magician of Chaos, Makyura the Destructor, Exchange of the Spirit, D.D. Survivor and Destiny HERO - Disk Commander. Crush Card Virus works like the original card.',
    'New duel boards. Pick one in Settings > Table, with a preview: Rewind, Runestone, Dragon, Spellcaster, Fiend, Light and Dark. Each one reacts to the plays in your duel.',
    'Card Shop is retired. If you had it picked, you\'ll now see Rewind.',
    'The cards in each hand now lie level instead of fanned.',
    'Phones: buttons near the bottom of short screens work again (some players couldn\'t pick Gladiator Beast Darius in a draft).',
    'The version number and these notes now sit in the corner of the home screen.',
  ] },
  { v: 160, date: 'Nov 26, 2026', items: [
    'The Extra Deck works: Synchro Summons and contact Fusions can now be picked.',
    'Graveyard and banished effects can be used, like Vayu, Plaguespreader Zombie and Necro Gardna. A pile that has a play lights up, and opening it shows the play.',
    'Phantom of Chaos now copies the effect of the monster it copies, like Norleras.',
    'The Edison deck list no longer comes up empty after you pick a filter in Goat.',
  ] },
];
export const verLabel = v => 'v' + (v / 100).toFixed(2);
