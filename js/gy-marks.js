/* Why a monster is in the Graveyard, as icons on its card (a player's idea on Discord, 2026-12-31, after World Championship 2011; Zack picked "on the card").
   The engine says why (E.gyMarks, engine-ygo.js): mk = [[mark, card name?], ...]. Looks: css/gy-marks.css. Guard: tools/test_gy_marks.mjs */
const KEY = { syn: 'Used as Synchro Material', fus: 'Used as Fusion Material', bat: 'Destroyed by battle', neg: 'Its effect was negated', nos: 'Can’t be Special Summoned' };
const LINE = { syn: 'Used as Synchro Material for', fus: 'Used as Fusion Material for', bat: 'Destroyed by battle with', neg: 'Effect negated by' };
const ic = k => `<i class="gm gm-${k}" aria-hidden="true"></i>`, ok = c => (c && c.mk || []).filter(x => KEY[x[0]]);
// the icons on one card
export const marksOn = c => { const l = ok(c); return l.length ? `<div class="gmc" role="img" aria-label="${l.map(x => KEY[x[0]]).join(', ')}">${l.map(x => ic(x[0])).join('')}</div>` : ''; };
// the key over the cards: only the icons this Graveyard has
export const marksKey = list => { const has = new Set((list || []).flatMap(c => ok(c).map(x => x[0]))), l = Object.keys(KEY).filter(k => has.has(k)); return l.length ? `<div class="gmk">${l.map(k => `<span>${ic(k)}<em style="font-style:normal">${KEY[k]}</em></span>`).join('')}</div>` : ''; };
// what happened, under the card's text. name: writes a card's name (escaped, in the player's language)
export const marksText = (c, name) => { const l = ok(c); return l.length ? `<div class="gml">${l.map(([k, n]) => `<span>${ic(k)}<em style="font-style:normal">${n && LINE[k] ? `${LINE[k]} <b>${name(n)}</b>` : KEY[k]}</em></span>`).join('')}</div>` : ''; };
