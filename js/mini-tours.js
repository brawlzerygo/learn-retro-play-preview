/* Mini tours (Zack, 2026-12-24: "anytime we're changing layouts of screens like this, it should come with a little mini tour").
   A release that changes a screen's layout adds one entry here; game.js (miniCheck) does the rest: it shows once, to players who had
   played before the change, after any pop-up closes, with Next and Skip. New players never see it: the layout isn't new to them.
     id     never reuse one; it is saved in lrplay:tours as 'mini:<id>'
     at     what must be on screen for it to start (web and phone may differ)
     steps  [what to light up, heading, note]; a step whose target isn't there is left out. Up to 3. Press on web, Tap on phones.
   Keep an entry for about two versions, then take it out. Checked by tools/test_mini_tours.mjs. */
export const MINI_TOURS = [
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
];
