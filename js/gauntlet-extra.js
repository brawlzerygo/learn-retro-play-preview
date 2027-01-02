// Which Extra Deck cards a Gauntlet deck can really Summon, read from the materials line of the card's text (a player's report, 2026-12-25:
// no Extra Deck cards in the rewards). A materials line this can't read counts as "can't make it", so a reward is never a dead card.
// tools/test_gauntlet_extra_prizes.mjs
const TYPES = ['Aqua', 'Beast', 'Beast-Warrior', 'Cyberse', 'Dinosaur', 'Divine-Beast', 'Dragon', 'Fairy', 'Fiend', 'Fish', 'Insect', 'Machine', 'Plant', 'Psychic', 'Pyro', 'Reptile', 'Rock', 'Sea Serpent', 'Spellcaster', 'Thunder', 'Warrior', 'Winged Beast', 'Wyrm', 'Zombie'].sort((a, b) => b.length - a.length);
const isMon = r => !!r && r.lv != null && !['spell', 'trap', 'token', 'fusion', 'synchro', 'xyz'].includes(r.k);
export const materialsLine = r => String(r.tx || '').split(/\r?\n/)[0].trim();

// one part of the line, such as '1 or more non-Tuner WATER monsters': { n, more, tuner, ok(card) }, or null when it can't be read
function part(s) {
  const named = /^"([^"]+)"$/.exec(s); if (named) return { n: 1, more: false, tuner: null, named: true, ok: r => r.n === named[1] || (r.n === 'Quickdraw Synchron' && / Synchron$/.test(named[1])) };   // Quickdraw stands in for any Synchron Tuner
  const m = /^(\d)( or more|\+)? (.+)$/.exec(s); if (!m) return null;
  let d = ' ' + m[3].replace(/\.$/, '').replace(/ monsters?$/i, '') + ' ', tuner = null; const tests = [];
  const eat = (re, fn) => { const x = re.exec(d); if (!x) return false; d = d.replace(x[0], ' '); fn(x); return true; };
  eat(/"([^"]+)"/, x => tests.push(r => r.n.includes(x[1])));
  if (!eat(/ non-Tuner /i, () => { tuner = false; })) eat(/ Tuners? /i, () => { tuner = true; });
  eat(/ Level (\d+) /, x => tests.push(r => +r.lv === +x[1]));
  eat(/ (LIGHT|DARK|EARTH|WATER|FIRE|WIND) /, x => tests.push(r => r.a === x[1]));
  eat(/ Normal /, () => tests.push(r => r.k === 'normal'));
  eat(/ Gemini /, () => tests.push(r => /Gemini/.test(r.ab || '')));
  for (const t of TYPES) if (eat(new RegExp(` ${t}(-Type)? `), () => tests.push(r => r.r === t))) break;
  if (d.trim()) return null;   // "Level 6 or higher", "Synchro", two names: not read
  return { n: +m[1], more: !!m[2], tuner, ok: r => (tuner == null || !!r.tu === tuner) && tests.every(t => t(r)) };
}
export const readable = s => !!part(s);
/* a monster's own limits as a material (a player's report, 2026-12-26: Quickdraw Synchron brought Synchros it can't be used for). Read from its text:
   "Cannot be used as Synchro Material[, except for the Synchro Summon of a Dragon monster]" and "all other Synchro Materials must be "Nordic"
   monsters". A limit this can't read counts as "can't be used". Lines about other monsters ("They cannot...", "it cannot...") are not its own. */
const says = d => { d = ' ' + d.replace(/\b(Synchro|Xyz|Fusion|Main Deck)\b/g, ' ').replace(/\bmonsters?\b.*$/i, '').replace(/-Type\b/g, '').replace(/^\s*(an?|\d+)\s/i, ' ').replace(/\s+/g, ' ').trim() + ' ';
  const t = [], eat = (re, fn) => { const x = re.exec(d); if (x) { d = d.replace(x[0], ' '); t.push(fn(x)); } };
  eat(/"([^"]+)"/, x => r => r.n.includes(x[1])); eat(/ Level (\d+) or higher /, x => r => +r.lv >= +x[1]); eat(/ (LIGHT|DARK|EARTH|WATER|FIRE|WIND) /, x => r => r.a === x[1]);
  for (const ty of TYPES) if (d.includes(` ${ty} `)) { eat(new RegExp(` ${ty} `), () => r => r.r === ty); break; }
  return !d.trim() && t.length ? r => t.every(f => f(r)) : null; };
const LIM = new Map();
function limits(r, kind) {
  const key = kind + '|' + r.n + '|' + r.tx; if (LIM.has(key)) return LIM.get(key);
  let self = null, others = null;
  for (const raw of String(r.tx || '').replace(/can't/g, 'cannot').replace(/\.\s+/g, '.\n').split(/\r?\n/)) { const s = raw.trim();
    const no = new RegExp(`^(?:(?:This card|This face-up card on the field|If this card was Special Summoned, it|While this card is face-up on the field, it cannot be Tributed.*? and) )?cannot be used as (?:an? )?(?:${kind} Material|material for (?:a|an) [^.]*${kind})`, 'i').test(s);
    if (no) { const ex = new RegExp(`except for the ${kind} Summon of (.+)$`, 'i').exec(s);
      const f = !ex ? null : /lists an? "Synchron" Tuner/.test(ex[1]) ? m => /Synchron"/.test(materialsLine(m)) : says(ex[1].replace(/, and all other.*$/, '').replace(/\.$/, '')); self = f || (() => false); }
    const w = new RegExp(`other ${kind} Materials?(?: Monsters?)? must be (.+)$`, 'i').exec(s) || new RegExp(`except for the ${kind} Summon.*all other materials must be (.+)$`, 'i').exec(s);
    if (w && (/this card/i.test(s) || no)) others = says(w[1].replace(/\.$/, '')) || (() => false); }
  const out = self || others ? { self, others } : null; LIM.set(key, out); return out;
}
const canUse = (r, kind, x) => { const l = limits(r, kind); return !l || !l.self || l.self(x); };
const together = (set, kind) => set.every(r => { const l = limits(r, kind); return !l || !l.others || set.every(o => o === r || l.others(o)); });
// fill every slot with a different card; levels (Synchro) must add up to lv
function fill(slots, cards, lv, kind) {
  const used = new Set(), go = (i, sum) => {
    if (i === slots.length) return (lv == null || sum === lv) && together([...used].map(k => cards[k]), kind);
    const tried = new Set();
    for (let k = 0; k < cards.length; k++) { const r = cards[k]; if (used.has(k) || tried.has(r.n) || !slots[i](r) || (lv != null && sum + +r.lv > lv)) continue;
      tried.add(r.n); used.add(k); if (go(i + 1, sum + +r.lv)) return true; used.delete(k); }
    return false; };
  return go(0, 0);
}
export function canMake(r, deck) {
  if (!r) return false;
  const cards = deck.filter(Boolean), mons = cards.filter(isMon), has = n => cards.some(c => c.n === n), tx = String(r.tx || '');
  const only = /Special Summoned with "([^"]+)"/.exec(tx), must = /\bMust (first )?be\b|cannot be Special Summoned except|cannot be Special Summoned by other ways/i.test(tx);
  if (r.k === 'fusion' && !must && has('Metamorphosis') && mons.some(m => +m.lv === +r.lv)) return true;
  const ps = materialsLine(r).split(' + ').map(part); if (!ps.length || ps.some(p => !p)) return false;
  const kind = { synchro: 'Synchro', xyz: 'Xyz', fusion: 'Fusion' }[r.k], able = mons.filter(m => canUse(m, kind, r));
  const slots = ps.flatMap(p => Array(p.n).fill(p.ok)), extra = ps.find(p => p.more);
  if (r.k === 'xyz') return ps.length === 1 && fill(slots, able, null, kind);
  if (r.k === 'synchro') { if (!ps.some(p => p.tuner || p.named)) return false; for (let k = 0; k <= (extra ? 2 : 0); k++) if (fill([...slots, ...Array(k).fill(extra && extra.ok)], able, +r.lv, kind)) return true; return false; }
  if (r.k !== 'fusion' || !fill(slots, able, null, kind)) return false;
  if (only) return has(only[1]);
  if (/(do not|don't|without)[^.]*"?Polymerization/i.test(tx) || /Special Summoned (\()?from your (Extra|Fusion) Deck(\))? by/i.test(tx)) return true;   // no Fusion card needed (Gladiator Beasts, Chimeratech Fortress Dragon)
  return ['Polymerization', 'Super Polymerization', 'Fusion Gate', 'Future Fusion'].some(has) || (has('Miracle Fusion') && r.n.startsWith('Elemental HERO')) || (has("Dragon's Mirror") && r.r === 'Dragon') || (has('Power Bond') && r.r === 'Machine');
}
