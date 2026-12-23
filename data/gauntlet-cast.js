/* Gauntlet cast (v1.96): Retro City's regulars, the same names in every format, each with that format's deck for their style.
   Goat from play/mockups/gauntlet/cast.md (game-design, 2026-12-12). Edison and Perfect Circle picks by duel-simulator (2026-12-12), matched to each
   duelist's style, bosses on top decks; game-design reviews them. Decks are named as in data/<fmt>.js; ace is a Goat passcode (others use the deck's
   signature monster, keyCards). Faces and dialogue come later from visual-design; until then the medallion shows a silhouette.
   Names are original: never anime characters or real players. */
self.GAUNTLET_CAST = [
  { name: 'Kazuki Kuroi', title: 'the Midnight Ghoul', quote: "My Zombies don't stay down. Neither do I.", deck: { hat: 'Twilight Zombie', redu: 'Chaos Zombie', tengu: 'Zombies', goat: 'Zombie', edison: 'Zombie Turbo', pc: 'Zombie' }, ace: 57281778 },
  { name: 'Blaze Kagari', title: 'the Slow Burn', quote: "I don't attack. I just wait for your Life Points to run out.", deck: { hat: 'Chain Burn', redu: 'Chain Burn', tengu: 'Chain Burn', goat: 'Burn', edison: 'Chain Burn', pc: 'Stall Burn' }, ace: 69579761 },
  { name: 'Old Man Tetsu', title: 'keeper of The Locals', quote: "Thirty years behind this counter. I've seen every trick in the binder.", deck: { hat: 'Bujin', redu: 'Gladiator Beast', tengu: 'Gladiator Beast', goat: 'Monarch', edison: 'Gladiator Beasts', pc: 'Macro Monarch' }, ace: 51945556, boss: true,
    taunt: "Win and I knock ten bucks off your next box. Lose and you're sweeping the floor." },
  { name: 'Jinx Morita', title: 'the Jar Trickster', quote: 'Shake the jar and see what falls out.', deck: { hat: 'Gadget', redu: 'Machina Gadget', tengu: 'Machina Gadget', goat: 'Empty Jar', edison: 'Machina Gadget', pc: 'Gadget' }, ace: 34124316 },
  { name: 'Turbo Jin', title: 'the Speed Demon', quote: "Blink and the duel's over. I'm already on turn two.", deck: { hat: 'Infernity', redu: 'Hieratic', tengu: 'Dragon Turbo', goat: 'Chaos Turbo', edison: 'Dragon Turbo', pc: 'Volcanic' }, ace: 72989439, bench: true },
  { name: 'Dusk Amari', title: 'the Tomb Warden', quote: "Necrovalley's my backyard. Watch the headstones.", deck: { hat: 'Gravekeeper', redu: 'Gravekeeper', tengu: 'Gravekeepers', goat: 'Gravekeeper', edison: 'GK', pc: 'Gravekeeper' }, ace: 25262697 },
  { name: 'Ren Takeda', title: 'the Dojo Blade', quote: 'Three belts, two trophies, zero losses this month.', deck: { hat: 'Noble Knight', redu: 'Six Samurai', tengu: 'Six Samurai', goat: 'Warrior', edison: 'Six Samurai', pc: 'Warrior' }, ace: 4041838 },
  { name: 'Mirai Kurogane', title: 'the Chaos Queen', quote: 'Light, dark, gone. Same as last year.', deck: { hat: 'Mermail', redu: 'Chaos Dragon', tengu: 'Agents', goat: 'Chaos Return', edison: 'Blackwing', pc: 'Diamond Dude Turbo' }, ace: 9596126, boss: true,
    taunt: "Cute deck. I'll send it to another dimension and give it back after the trophy photo." },
  { name: 'Rocky Tanabe', title: 'the Tomato Farmer', quote: 'One Tomato in the Graveyard and the whole farm shows up.', deck: { hat: 'Sylvan', redu: 'Plant Synchro', tengu: 'Tengu Plant', goat: 'Chaos Recruiter', edison: 'Plants', pc: 'Earth Beat' }, ace: 83011278 },
  { name: 'Madame Midori', title: 'the Lockdown Artist', quote: "You can draw all you want. You just can't play any of it.", deck: { hat: 'Spirit Control', redu: 'Rock Stun', tengu: 'Anti-Meta Stun', goat: 'Lockdown Burn', edison: 'Anti-Meta', pc: 'Macro Stun' }, ace: 3510565, bench: true },
  { name: 'Coach Ikazuchi', title: 'the Thunder Coach', quote: "Fundamentals win. Three Thunder Dragons don't hurt either.", deck: { hat: 'Artifact Thunder', redu: 'Agent', tengu: 'Lightsworn', goat: 'Thunder Dragon Chaos Control', edison: 'Lightsworn', pc: 'Wind Beat' }, ace: 31786629 },
  { name: 'Dr. Yoru Shinsei', title: 'the Final Answer', quote: "Every card you play, I've already answered.", deck: { hat: 'Artifact Traptrix', redu: 'Wind-Up', tengu: 'HERO Beat', goat: 'Goat Control', edison: 'Hero Frog', pc: 'Perfect Circle Monarch' }, ace: 18036057, boss: true, final: true,
    taunt: 'I wrote the notes you studied from. Sit down.' },
  { name: 'Doc Kenzo', title: 'the Mad Scientist', quote: "Today's lesson: fusion, then the last turn.", deck: { hat: 'Masked Hero', redu: 'Fusion Gate Turbo', tengu: 'Gigavise', goat: 'Stein Monarch', edison: 'GigaVise', pc: 'Fusion Hero' }, ace: 69015963, bench: true },
  { name: 'Neko Nana', title: 'the Cat Queen', quote: "Here kitty kitty. Oh, and that's game.", deck: { hat: 'Madolche', redu: 'Karakuri', tengu: 'Karakuri', goat: 'Cat OTK', edison: 'Machina Cat', pc: 'Rat Warrior' }, ace: 14878871, bench: true },
];
