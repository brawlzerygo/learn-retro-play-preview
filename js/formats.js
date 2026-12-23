// The game's formats in one place (v1.95, Perfect Circle; Zack, 2026-12-11: "put perfect circle between Goat and Edison, because that was a
// format that happened in between them"). Every list, switch and tile row reads FORMATS in this order. A screen never decides a format's name,
// its Extra Deck's name or its color itself: it asks here, so a format that isn't Goat is never treated as Edison again.
/* Perfect Circle ships in 1.94 (Zack, 2026-12-12: "perfect circle is not going out in this next push"). Off everywhere for 1.93.1; on locally
   with ?pc (or localStorage lrplay:pc = 1) so its agents can keep testing. Turn PC_ON to true on the 1.94 push. */
export const PC_ON = true;   // on with 1.94 (Zack, 2026-12-12: "lets get prepped for 1.94, perfect circle and all its features on preview")
/* The release switches. A format set to false here is off for players everywhere: no tile, no list, no data in the duel worker, and the
   standard rules core. Flip one to true (and bump ?v=) to ship it. To test one while it's off, on localhost or the preview only:
   ?formats=tengu (or tengu,redu); ?formats=live goes back to what players see. The choice is remembered in that browser. */
export const SWITCH = { tengu: true, redu: true, hat: true };
const TESTING = (() => { try {
  if (!/^(localhost|127\.0\.0\.1|preview-play\.learnretro\.com)$/.test(location.hostname)) return [];
  const q = new URLSearchParams(location.search).get('formats');
  if (q != null) { if (q === 'live') localStorage.removeItem('lrplay:formats'); else localStorage.setItem('lrplay:formats', q); }
  return (localStorage.getItem('lrplay:formats') || '').split(',').filter(Boolean);
} catch (e) { return []; } })();
export const NEW_FORMATS = Object.keys(SWITCH).filter(f => SWITCH[f] || TESTING.includes(f));   // the later formats that are on
export const FORMATS = [...(PC_ON ? ['goat', 'pc', 'edison'] : ['goat', 'edison']), ...NEW_FORMATS];
export const fmtOn = f => FORMATS.includes(f);
const F = {
  goat:   { name: 'Goat',           short: 'Goat',   up: 'GOAT',           xl: 'Fusion', color: '#15803d', when: 'Summer 2005' },
  pc:     { name: 'Perfect Circle', short: 'PC',     up: 'PERFECT CIRCLE', xl: 'Fusion', color: '#1d4ed8', when: 'September 2007' },
  edison: { name: 'Edison',         short: 'Edison', up: 'EDISON',         xl: 'Extra',  color: '#c2410c', when: 'April 2010' },
};
F.tengu = { name:'Tengu',short:'Tengu',up:'TENGU',xl:'Extra',color:'#8c65ba',when:'September 2011' };
F.redu = { name:'REDU',short:'REDU',up:'REDU',xl:'Extra',color:'#be3a5b',when:'October 2012' };
F.hat = { name:'HAT',short:'HAT',up:'HAT',xl:'Extra',color:'#0e7f8f',when:'July 2014' };
/* The formats after Edison: Xyz Monsters, card limits that count alternate names together, rulings in shards (js/tengu.js) */
export const newer = f => f === 'tengu' || f === 'redu' || f === 'hat';
const get = f => F[f] || F.edison;
export const isFmt = f => Object.prototype.hasOwnProperty.call(F, f);
export const fmtName = f => isFmt(f) ? F[f].name : String(f || '');   // "Perfect Circle"
export const fmtShort = f => isFmt(f) ? F[f].short : String(f || '');  // "PC": only where the full name can't fit (web Deck Builder pool switch, Build for row)
export const fmtUp = f => get(f).up;                                    // pills: "PERFECT CIRCLE"
export const xlName = f => get(f).xl;                                   // "Fusion" or "Extra"
export const xlDeck = f => get(f).xl + ' Deck';                         // "Fusion Deck" or "Extra Deck"
export const fmtColor = f => get(f).color;
export const fmtWhen = f => get(f).when;                                // "October 2012"
