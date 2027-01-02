/* Mini tours (Zack, 2026-12-24: "anytime we're changing layouts of screens like this, it should come with a little mini tour").
   A release that changes a screen's layout adds one entry here; game.js (miniCheck) does the rest: it shows once, to players who had
   played before the change, after any pop-up closes, with Next and Skip. New players never see it: the layout isn't new to them.
     id     never reuse one; it is saved in lrplay:tours as 'mini:<id>'
     at     what must be on screen for it to start (web and phone may differ)
     steps  [what to light up, heading, note]; a step whose target isn't there is left out. Up to 3. Press on web, Tap on phones.
            A 4th part ('mini:<older id>') leaves the step out for players who saw it in that older tour.
   Keep an entry for about two versions, then take it out. Checked by tools/test_mini_tours.mjs. */
const LANGS_IN = '<span class="tourLg" data-noi18n>¡Ya disponible en <b>español</b>!<br>Ora disponibile in <b>italiano</b>!<br>Disponible en <b>français</b>\u00a0!<br>Jetzt auf <b>Deutsch</b> verfügbar!<br>Agora disponível em <b>português</b>!</span>';
export const MINI_TOURS = [
  /* v938: coins and deck boxes first, the languages after them (Zack, 2026-12-31: "make the coins and deck boxes step 1 of the guided tour, but then still put the new languages on there").
     Takes the place of home-2021 (languages, chat): the chat step shows only to players who never saw that one. The languages are named in their own words */
  /* v940: player cards first; coins and languages (v938) only for players who missed that tour */
  { id: 'home-940', at: '#hp .loadout', busy: '#homeSwitch',
    web: [
      ['#hp .dest[data-c="#goColl"]', 'New player cards!', 'Pick from 10 designs for the card other players see. Press <b>Collection</b>, then <b>Player cards</b>.'],
      ['#hp .dest[data-c="#goColl"]', 'Coins and deck boxes are live!', 'Unlock 12 new coins and 25 deck boxes by playing. Press <b>Collection</b> to see them all.', 'mini:home-938'],
      ['.screen.on .tbar [data-tb=set]', 'Play in your language', LANGS_IN + 'Press <b>Settings</b>, then <b>Help & language</b>.', 'mini:home-938']],
    phone: [
      ['#hp .dest[data-c="#s-title .wtile[data-go=build]"]', 'Starter and Structure Decks are here!', 'Play the original decks from Yugi, Kaiba, Joey and more, with the cards they came with. Tap <b>Decks</b>, then <b>Lists</b>, or pick one when you start a duel.'],
      ['#hp .dest[data-c="#goColl"]', 'New player cards!', 'Pick from 10 designs for the card other players see. Tap <b>Collection</b>, then <b>Player cards</b>.', 'mini:home-940'],
      ['.screen.on .tbar .tbMe', 'Play in your language', LANGS_IN + 'Tap your picture, then <b>Settings</b>, then <b>Help & language</b>.', 'mini:home-938 mini:home-940']] },
  // v952: the Performance group (Zack, 2027-01-01: "add a performance section in settings")
  { id: 'settings-952', at: '#homePrefs .prefNav',
    web: [['#homePrefs .prefNav [data-section="1"]', 'Performance', 'Every setting that makes duels run lighter is now here. In <b>Board graphics</b>, pick <b>Simple</b> for the same board without 3D.']],
    phone: [['#homePrefs .prefNav', 'Performance', 'Every setting that makes duels run lighter is now under Performance in this list. In <b>Board graphics</b>, pick <b>Simple</b> for the same board without 3D.']] },
  { id: 'live-2021', at: '#onBody [data-a=live]',
    web: [['#onBody [data-a=live]', 'Live duels', 'Watch other players duel as it happens. Both hands and all Set cards stay hidden.']],
    phone: [['#onBody [data-a=live]', 'Live duels', 'Watch other players duel as it happens. Both hands and all Set cards stay hidden.']] },
  { id: 'ranked-202', at: '#onBody .pz-duR',   // only there while ranked is on (js/ranked-on.js)
    web: [['#onBody .pz-duR', 'Ranked duels', 'Your first 3 matches give you a rank, then win to climb from Bronze to Legend. Every match is a best of three. Goat and Edison each have their own rank, and you can search in both at once.'],
      ['#onBody button.pz-duN', 'Your rank', 'Press your rank to see your season, your record and the rewards.']],
    phone: [['#onBody .pz-duR .pz-duH', 'Ranked duels', 'Your first 3 matches give you a rank, then win to climb from Bronze to Legend. Every match is a best of three. Goat and Edison each have their own rank, and you can search in both at once.'],
      ['#onBody button.pz-duN', 'Your rank', 'Tap your rank to see your season, your record and the rewards.']] },
  { id: 'tourn-200', at: '#s-tourn[data-step=setup][data-kind=cup] .tn-pl',
    web: [
      ['#s-tourn .tn-pl', 'Set up a tournament', 'Pick your deck, the number of players and how hard the computer plays.'],
      ['#s-tourn .tn-pr', 'What you can win', 'You get this every time you win. Advanced and Tournament level pay the most.'],
      ['#s-tourn .tn-other', 'Star Chips', 'Another way to play: bet star chips on duels and collect 10 to reach the finals.']],
    phone: [
      ['#s-tourn .tn-dds', 'Set up a tournament', 'Pick your deck, the number of players and how hard the computer plays.'],
      ['#s-tourn .tn-pr', 'What you can win', 'You get this every time you win. Advanced and Tournament level pay the most.'],
      ['#s-tourn .tn-other', 'Star Chips', 'Another way to play: bet star chips on duels and collect 10 to reach the finals.']] },
  { id: 'binder-894', at: '#lrCards .desk .dkSide', busy: '#lrCards .dkSheet, #lrCards .dkOne, #lrCards .dkMove',
    web: [
      ['#lrCards .dkSide', 'Your cards are beside the binder', 'Press a card to fill the next empty pocket, or drag it into the pocket you want.'],
      ['#lrCards .desk .leather', 'Move cards between pages', 'Press a card in the binder, then <b>Move</b>. Pick any page and pocket. A full pocket swaps the two cards.']],
    phone: [
      ['#lrCards .dkSide', 'Your cards are under the page', 'Tap a card to fill the next empty pocket, or hold and drag it to the pocket you want.'],
      ['#lrCards .desk .leather', 'Move cards between pages', 'Tap a card in the binder, then <b>Move</b>. Pick any page and pocket. A full pocket swaps the two cards.']] },
  { id: 'room-884', at: '#onBody .pz-rmL, #onBody .pz-rms', busy: '#onBody .pz-mline',
    web: [
      ['#onBody .pz-rmC, #onBody .pz-rmR', 'Rooms have a new layout', 'Your room code is on the left, with the rules under it. The host sets the rules.'],
      ['#onBody .pz-rmL', 'Both players', 'You and your friend are in the middle. Press <b>Ready</b> once they join.'],
      ['#onBody [data-a=drand]', 'Random deck', 'Get a ready-made deck in the room\'s format. Press it again for another.']],
    phone: [
      ['#onBody [data-a=drand]', 'Random deck', 'Get a ready-made deck in the room\'s format. Tap it again for another.']] },
  { id: 'tradein-884', at: '#lrCards .tiS, #lrCards .tradeRow', busy: '#lrCards [data-do=submitTrade]',
    web: [
      ['#lrCards .tiS .mc-pn1', 'Trade in has a new layout', 'Pick the cards you want to trade for tickets here.'],
      ['#lrCards .tiS .mc-pn2', 'Your list', 'The cards you picked, and how many tickets you get for them.'],
      ['#lrCards .deckSelect', 'Leave out deck cards', 'Hide every card that is in one of your saved decks.']],
    phone: [
      ['#lrCards .deckSelect', 'Leave out deck cards', 'Hide every card that is in one of your saved decks.']] },
  { id: 'home-885', at: '#hp .loadout', busy: '#homeSwitch',
    web: [
      ['#hp .loadout', 'Your deck', 'The deck list is smaller now. Press here to switch decks, pick a format, and star the ones you use most.']],
    phone: [
      ['#hp .loadout', 'Your deck', 'The deck list is smaller now. Tap here to switch decks, pick a format, and star the ones you use most.']] },
  { id: 'binder-885', at: '#lrCards .bdPage', busy: '#lrCards .bdAsk',
    web: [
      ['#lrCards .bdArt', 'Use any card\'s art', 'Search for any card and press its art to put it on the cover.'],
      ['#lrCards .bdColor', '24 colors', 'Pick a color for the cover and spine.']],
    phone: [
      ['#lrCards .bdTabs', 'Any art, any color', 'Search for any card and use its art on the cover. The Color tab has 24 colors.']] },
  { id: 'packs-887', at: '#lrCards .pkTile .pkOwn', busy: '#lrCards .fpBar',
    web: [
      ['#lrCards .pkTile[data-set="0"] .pkOwn', 'How much you own', 'Every pack shows how much of its set you have, then each rarity in its own color.']],
    phone: [
      ['#lrCards .pkTile[data-set="0"] .pkOwn', 'How much you own', 'Every pack shows how much of its set you have. The bar has one part for each rarity.']] },
  { id: 'tokens-889', at: '#lrCards [data-do="mc:tab.tok"]', busy: '#lrCards .lcCta',
    web: [
      ['#lrCards [data-do="mc:tab.tok"]', 'Tokens have rarities', 'Get them in the Market or the Token Pack. One copy covers every token of that name.']],
    phone: [
      ['#lrCards [data-do="mc:tab.tok"]', 'Tokens have rarities', 'Get them in the Market or the Token Pack. One copy covers every token of that name.']] },
  { id: 'formats-890', at: '#onBody [data-a=mmfmts].pz-dd', busy: '#mmFl, #onBody .pz-mq',
    web: [
      ['#onBody [data-a=mmfmts].pz-dd', 'Search in several formats', 'Press here and tick every format you want to play. You get the first match found in any of them.']],
    phone: [
      ['#onBody [data-a=mmfmts].pz-dd', 'Search in several formats', 'Tap here and tick every format you want to play. You get the first match found in any of them.']] },
  /* Collection, 2027-01-01 (Zack: "make sure we do a mini tour on the new collection page"). Takes the place of coll-938 and coll-940, which named tiles of the old page */
  { id: 'coll-2027', at: '#s-coll .cxHome .cxNav', busy: '#stage .bigl',
    web: [
      ['#s-coll .cxHome .cxNav', 'Collection has a new layout', 'All your cards and items are in this menu. Press one and it opens right here, beside the menu.'],
      ['#s-coll .cxHome .cxIn>main', 'What to unlock next', 'Your newest items are here, with the ones you are closest to. Press any of them to see it.'],
      ['#s-coll .cxNav [data-k=rewards]', 'Rank rewards', 'See what you get at every rank. Press one to see it up close and what it takes.']],
    phone: [
      ['#s-coll .cxHome .nw', 'Collection has a new layout', 'Your newest items come first. Tap any of them to see it up close.'],
      ['#s-coll .cxNav [data-k=sleeves]', 'Your cards and items', 'Everything you can collect is in this list, with how many you have.'],
      ['#s-coll .cxNav [data-k=rewards]', 'Rank rewards', 'See what you get at every rank. Tap one to see it up close and what it takes.']] },
];
