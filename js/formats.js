// The game's formats in one place (v1.95, Perfect Circle; Zack, 2026-12-11: "put perfect circle between Goat and Edison, because that was a
// format that happened in between them"). Every list, switch and tile row reads FORMATS in this order. A screen never decides a format's name,
// its Extra Deck's name or its color itself: it asks here, so a format that isn't Goat is never treated as Edison again.
export const FORMATS = ['goat', 'pc', 'edison'];
const F = {
  goat:   { name: 'Goat',           short: 'Goat',   up: 'GOAT',           xl: 'Fusion', color: '#15803d', when: 'Summer 2005' },
  pc:     { name: 'Perfect Circle', short: 'PC',     up: 'PERFECT CIRCLE', xl: 'Fusion', color: '#1d4ed8', when: 'September 2007' },
  edison: { name: 'Edison',         short: 'Edison', up: 'EDISON',         xl: 'Extra',  color: '#c2410c', when: 'April 2010' },
};
const get = f => F[f] || F.edison;
export const isFmt = f => Object.prototype.hasOwnProperty.call(F, f);
export const fmtName = f => isFmt(f) ? F[f].name : String(f || '');   // "Perfect Circle"
export const fmtShort = f => isFmt(f) ? F[f].short : String(f || '');  // "PC": only where the full name can't fit (web Deck Builder pool switch, Build for row)
export const fmtUp = f => get(f).up;                                    // pills: "PERFECT CIRCLE"
export const xlName = f => get(f).xl;                                   // "Fusion" or "Extra"
export const xlDeck = f => get(f).xl + ' Deck';                         // "Fusion Deck" or "Extra Deck"
export const fmtColor = f => get(f).color;
