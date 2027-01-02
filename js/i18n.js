/* The game's own words in other languages (Zack, 2026-12-30: "translating the whole game. menus and all").
   The game is written, reads itself and runs in English. This swaps the words as a screen is drawn, before it is painted, from data/lang/ui-<l>.js. With English on, nothing here runs.
   What the player sees is translated; what the code reads back (textContent) is still the English, so a check like textContent === 'Home' keeps working.
   A phrase with no translation stays in English. Phrases: tools/lang_phrases.mjs. Translations: tools/lang/<l>.json, checked and written out by tools/build_ui_lang.mjs. */
const H = location.hostname, OPEN = /^(localhost|127\.0\.0\.1|\[::1\])$|^preview-/.test(H);
export const UI_LIVE = ['es', 'it', 'fr', 'de', 'pt'];   // the languages the live game offers its menus in (Zack: all five go out with 2.02.1)
export const UI_READY = ['es', 'it', 'fr', 'de', 'pt'];   // the finished languages: offered on localhost and preview, and tools/check_lang.mjs keeps them complete
export const uiHas = l => (OPEN ? UI_READY : UI_LIVE).includes(l);

const INLINE = /^(B|I|EM|STRONG|BR|SMALL|U|S)$/, ATTRS = ['title', 'aria-label', 'placeholder', 'data-sm', 'data-sp'];   // the last two are the phone deck list's words, drawn by css/skin-deck.css
/* what players write, card text with its own EN button, and names: never touched */
const SKIP = 'script,style,textarea,[data-noi18n],[data-lgp],[data-lgn],[contenteditable],.dcmsgs,.dc-x p,.fc-m,.anm';
let D = null, card = () => null, miss = null, mo = null;
const was = new WeakMap(), wasA = new WeakMap();   // a text node (or an element's attributes): the English, and what we put there

/* ---------- looking a phrase up ---------- */
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export function dictionary(raw) {
  const exact = new Map(), upper = new Map(), first = new Map(), loose = [], plain = [];
  /* a gap at either end is often an icon ("Trade in one {0}"), and then the words stand alone */
  const more = {}, cut = (k, t) => { if (/ \S/.test(k.trim()) && /[A-Za-z]{3}/.test(k) && !(k in raw)) more[k] ??= t; }, less = x => x.replace(/\{(\d)\}/g, (_, i) => `{${i - 1}}`);
  for (const k in raw) { const t = raw[k]; if (/^\{0\}/.test(k) && /^\{0\}/.test(t) && t.split('{0}').length === 2) cut(less(k.slice(3)).trim(), less(t.slice(3)).trim()); const e = / ?\{\d\}$/.exec(k); if (e && t.endsWith(e[0].trim()) && t.split(e[0].trim()).length === 2 && k.split(e[0].trim()).length === 2) cut(k.slice(0, e.index), t.slice(0, -3).trim()); }
  raw = { ...more, ...raw };
  for (const k in raw) { const t = raw[k]; if (!/\{\d\}/.test(k)) { exact.set(k, t); upper.set(k.toUpperCase(), t); continue; } plain.push(k);
    /* bits: the fixed words. lit: the longest, looked for first since that is quick. A gap right against a word ("You{0}") is not the rest of that word ("YouTube") */
    const bits = k.split(/\{\d\}/), p = { n: k.replace(/\{\d\}|<\/?\w+>/g, '').length, t, lit: bits.reduce((a, b) => b.length > a.length ? b : a, ''), re: new RegExp('^' + bits.map((x, i) => esc(x) + (i < bits.length - 1 && /[A-Za-z]{2}$/.test(x) ? '(?![A-Za-z])' : '')).join('([\\s\\S]*?)').replaceAll('([\\s\\S]*?) (', "([Tt]he computer's|[\\s\\S]*?) (") + '$'), ends: bits.slice(1).map(x => /^[A-Za-z]{2}/.test(x)) }, w = /^[^\s{]+(?=\s)/.exec(k); if (w) (first.get(w[0]) || first.set(w[0], []).get(w[0])).push(p); else loose.push(p); }
  /* a short pattern ("Play {0}") counts only when what fills it is known too, so nothing comes out half translated */
  const by = (a, b) => b.n - a.n; loose.sort(by); for (const l of first.values()) l.sort(by); return { raw, exact, upper, first, loose, plain, seen: new Map() }; }
/* names stay as they are, and a sentence may be built around one: formats, decks, packs, and a word the game's own phrases never use (a player's name) */
const NAMES = new Set(['Learn Retro', 'Edison', 'Goat', 'GOAT', 'Perfect Circle', 'Tengu', 'REDU', 'HAT', 'Gauntlet', 'Star Chips', 'Road to Nationals', 'Retro Icons', 'GOAT Icons', 'PC Icons', 'Edison Icons', 'Tengu Icons', 'REDU Icons', 'HAT Icons', 'Dragon’s Den', 'Synchro Surge', 'Xyz Rising', 'Alternate Archives']);
function name(d, s, deep) { if (NAMES.has(s) || people.has(s) || /^\w*[a-z]\w*(_|\d)\w*$/i.test(s) && s.length < 25 && !/^\d+(st|nd|rd|th)$/.test(s)) return true; if (!d.decks) { d.decks = new Set(); for (const f of Object.values(self.FORMATS || {})) for (const x of f.decks || []) d.decks.add(x.name); for (const x of self.STARTER_DECKS || []) d.decks.add(x.name); d.words = new Set(); for (const k of [...d.exact.keys(), ...d.plain]) for (const w of k.toLowerCase().match(/[a-z]{2,}/g) || []) d.words.add(w); }
  return d.decks.has(s) || !deep && s.length < 30 && !/[<>.!?]/.test(s) && (s.toLowerCase().match(/[a-z]+/g) || []).every(w => !d.words.has(w)); }
/* "Dec 30", "Dec 30, 2026, 8:36 PM" */
const DATE = /^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)(?:uary|ruary|ch|il|e|y|ust|t|tember|ober|ember)? (\d{1,2})(, \d{4})?(, \d{1,2}:\d\d [AP]M)?$/;
function date(s) { const m = DATE.exec(s); if (!m) return null; const x = new Date(`${m[1]} ${m[2]}${m[3] || ', 2024'}${(m[4] || '').replace(',', '')}`); return isNaN(x) ? null : x.toLocaleString(want, { month: 'short', day: 'numeric', ...(m[3] ? { year: 'numeric' } : {}), ...(m[4] ? { hour: 'numeric', minute: '2-digit' } : {}) }); }
const caps = s => /[A-Z]{2}/.test(s) && s === s.toUpperCase();
/* the patterns a phrase can match, the one with the most fixed words first */
const both = (d, w) => { const a = d.first.get(w); if (!a) return d.loose; const m = d.both ||= new Map(); return m.get(w) || m.set(w, [...a, ...d.loose].sort((x, y) => y.n - x.n)).get(w); };
/* "5th" on its own, and a phrase the code gave a small or a capital first letter ("On to the quarterfinal", from "Quarterfinal") */
/* a filled-in word that starts with a vowel changes the little word before it: "l'Extra Deck", "d'Anneau de Destruction" */
const JOIN = { en: [/$^/, ''], it: [/\b(il|del|nel|al|dal|sul) (?=Extra Deck)/gi, (x, a) => a.length < 3 && /il/i.test(a) ? (a[0] === 'I' ? 'L' : 'l') + "'" : a + "l'"],
  es: [/\bDeck (?=Fusión(?!\p{L}))/gu, 'Deck de '], pt: [/\bDeck (?=Fusão(?!\p{L}))/gu, 'Deck de '],
  fr: [/(^|[^\p{L}])(du|le|au|d|qu)(e?) \u0001(?=(Extra Deck)?)(?=[aeiouàâéèêëîïôû])/giu, (x, p, a, e, X) => { const k = a.toLowerCase(), c = t => a[0] === a[0].toUpperCase() ? t[0].toUpperCase() + t.slice(1) : t; return e ? k === 'd' || k === 'qu' ? p + a + "'" : x : !X ? x : p + c({ du: 'de l’', le: 'l’', au: 'à l’' }[k]?.replace('’', "'") || x.slice(p.length)); }] };
const NTH = { es: '.º', it: 'º', fr: 'e', de: '.', pt: 'º' }, first = (t, up) => up ? t.replace(/^[¿¡]?\p{Ll}/u, x => x.toUpperCase()) : want === 'de' || /^\p{Lu}{2}/u.test(t) ? t : t.replace(/^[¿¡]?\p{Lu}/u, x => x.toLowerCase());
/* what a player called their own decks stays as they wrote it ("My Goat Control") */
let mineAt = -9e9, mine = new Set(); const ownName = s => { const n = performance.now(); if (n - mineAt > 3000) { mineAt = n; mine = new Set(); try { for (const x of JSON.parse(localStorage.getItem('lrplay:decks')) || []) if (x?.name) mine.add(x.name); } catch { /* none */ } } return mine.has(s); };
/* tournaments keep their name ("1st at Wizards of Wind-Up 1") */
let evF = 0, ev = new Set(); const events = () => { const F = Object.values(self.FORMATS || {}), n = F.reduce((a, f) => a + (f.decks || []).length, 0); if (n !== evF) { evF = n; ev = new Set(F.flatMap(f => (f.decks || []).flatMap(x => (x.versions || []).map(v => v.event)))); } return ev; };
const whole = a => a.every(x => !x || (x.match(/<\w/g) || []).length === (x.match(/<\//g) || []).length);   // a gap or a split never cuts through <b>…</b>
/* a long line with many commas and colons fits thousands of patterns in pieces of pieces: one What's New line took 6 s, and the whole window froze the game in every
   language but English (a player's report, 2027-01-01). One line gets this much work, then it stays English. Real lines need 600 at most. Guard: tools/test_notes_lang.mjs */
const FUEL = 3000; let fuel = FUEL;
function find(d, s, depth, flip) {
  if (--fuel < 0) return null;
  if (depth && people.has(s) || own.has(s)) return s; let t = d.exact.get(s) ?? (s.includes('{0}') ? d.raw[s] : null); if (t != null) return t; if (people.has(s) || ownName(s) || depth && events().has(s)) return s; if (!/[A-Za-z]/.test(s)) return s;
  { const m = / at /.test(s) && /^(.+?) at (.+)$/.exec(s); if (m && d.raw['{0} at {1}'] && events().has(m[2])) return d.raw['{0} at {1}'].replace('{0}', part(d, m[1], depth + 1)).replace('{1}', m[2]); }
  { const w = /^<(\w+)>([^<]+)<\/\1>$/.exec(s); if (w) { t = find(d, w[2], depth + 1); return t == null ? null : `<${w[1]}>${t}</${w[1]}>`; } }
  { const q = /^([“"])([^“”"]+)([”"])$/.exec(s); if (q) { t = find(d, q[2], depth + 1); return t == null ? null : q[1] + t + q[3]; } }   // somebody's line, in quote marks
  if (caps(s) && (t = d.upper.get(s)) != null) return t.toUpperCase(); if (caps(s) && depth < 2) { for (const l of [...d.first.values(), d.loose]) for (const p of l) { const m = p.n > 3 && s.includes(p.up ??= p.lit.toUpperCase()) && (p.rei ||= new RegExp(p.re.source, 'i')).exec(s); if (m && m.slice(1).every(x => !/[A-Za-z]{2}/.test(x))) return p.t.replace(/\{(\d)\}/g, (_, i) => m[+i + 1]).toUpperCase(); } } if ((t = card(s)) != null || (t = date(s)) != null) return t; if (depth > 4) return null;
  { const m = /^([·+] )?(.+?)( ·)?$/.exec(s); if (m && (m[1] || m[3])) { t = find(d, m[2], depth + 1); return t == null ? null : (m[1] || '') + t + (m[3] || ''); } }   // "· Single duel", a piece of a line
  if (s.includes('; ') && !/[.:] /.test(s)) { const a = s.split('; '), b = whole(a) ? a.map(x => find(d, x, depth + 1)) : [null]; if (b.every(x => x != null)) return b.join('; '); }   // the review: "you lost 2 cards; you took 900 damage"
  const you = /^[Yy]ou /.test(s), rev = !depth && /\. (Right call|Better:)/.test(s);
  if (!rev) { const m = /^((?:In|When|Right after|As) .+?), (you .+)$/.exec(s), a = m && find(d, m[1], depth + 1), b = a && find(d, m[2], depth + 1); if (b) return want === 'de' && /^du \S+ /i.test(b) ? a + (/^[Ii]n /.test(a) ? ' ' : ', ') + b.replace(/^du (\S+)/i, '$1 du') : a + ', ' + b; }   // the review: "When Jinzo attacked, you passed" (German puts the verb first there: "hast du")
  if (depth && s.endsWith(')') && /\)(,| and) \S/.test(s)) { const a = s.split(/\)(, | and )/).map((x, i, l) => i % 2 || i === l.length - 1 ? x : x + ')'), b = a.map((x, i) => i % 2 ? x === ', ' ? x : (d.raw['{0} and {1}'] || '{0} and {1}').replace(/\{\d\}/g, '') : x.endsWith(')') ? find(d, x, depth + 1) : null); if (b.every(x => x != null)) return b.join(''); }   // "Sangan (Level 3) and Kuriboh (Level 1, in your Graveyard)"
   let list = both(d, s.split(' ', 1)[0]); if (rev) list = [...d.loose.filter(p => /Right call|Better:/.test(p.lit)), ...list]; else if (you) list = [...d.first.get(s.split(' ', 1)[0]) || [], ...(s[0] === 'Y' ? d.loose : [])];   // "You activated X" has its own words; "{0} activated X" is for the other player
  for (const p of list) { const m = s.includes(p.lit) && p.re.exec(s); if (!m || s.includes('<') && !whole(m.slice(1)) || p.ends.some((x, i) => x && /[A-Za-z]$/.test(m[i + 1])) || p.n < 14 && m.slice(1).some(x => x.includes(' · ') && !p.t.includes(' · ') || /[A-Za-z]{2}/.test(x) && find(d, x.trim(), depth + 1) == null && !name(d, x.trim(), depth > 1))) continue; return p.t.replace(/\{(\d)\}/g, (_, i, at) => (want === 'fr' ? '\u0001' : '') + (m[+i + 1] === 'Fusion' && p.t.startsWith(' Deck', at + 3) ? 'Fusion' : part(d, m[+i + 1], depth + 1))).replace(...JOIN[want] || JOIN.en).replace(/\u0001/g, ''); }   /* "Fusion Deck" keeps its name where the language writes it that way round */
  for (const sep of [', ', ': ', ' / ', ' vs ']) if (s.includes(sep)) { const a = s.split(sep); if (a.length > 7 || a.length === 2 && sep === ', ' && a[0].length > 39 || !whole(a)) continue; const b = a.map(x => find(d, x, depth + 1)); if (b.some(x => x != null) && b.every((x, i) => x != null || name(d, a[i]))) return b.map((x, i) => x ?? a[i]).join(sep); }   // "Hand size, Normal", "Format: Edison"
  { const m = /^(.+?):? ([\d.,]+%?(?: ?\/ ?[\d.,]+)?|I{1,3}|IV|V)$/.exec(s), b = m && find(d, m[1], depth + 1); if (b != null) return b + s.slice(m[1].length); }   // "Rare 4/12", "Gold II"
  if (s.includes(' · ')) { const a = s.split(' · '), b = whole(a) ? a.map(x => find(d, x, depth + 1)) : []; if (b.some((x, i) => x != null && x !== a[i])) return b.map((x, i) => x ?? a[i]).join(' · '); }
  { const m = /^(\d+(?:st|nd|rd|th)) at (.+)$/.exec(s), b = m && find(d, m[1], depth + 1); if (b) return b + ', ' + m[2]; }   // a finish: "1st at Excalibur Cup 11", the event keeps its name
  if (NTH[want] && /^\d+(st|nd|rd|th)$/.test(s)) return parseInt(s) + (want === 'fr' && s === '1st' ? 'er' : NTH[want]);
  if (!depth && /[a-z]\.$/.test(s) && !/[.!?] /.test(s) && (t = find(d, s.slice(0, -1), 1)) != null && !/[.!?]$/.test(t)) return t + '.';   // a reason written as a sentence ("It draws you 2 cards.")
  if (!flip && depth < 5 && /^[A-Za-z][a-z ]/.test(s)) { const up = s[0] !== s[0].toUpperCase(), t = find(d, (up ? s[0].toUpperCase() : s[0].toLowerCase()) + s.slice(1), depth, 1); if (t != null) return first(t, !up); }
  return null; }
const part = (d, s, depth) => { if (!s || !/[A-Za-z]/.test(s)) return s || ''; const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s); const t = find(d, m[2], depth) ?? (/^[^ ]+( [^ ]+)?['’]s$/.test(m[2]) ? find(d, m[2].slice(0, -2), depth) ?? m[2].slice(0, -2) : null);   /* "Name's": the sentence around it says whose it is */ if (t == null && miss && /[A-Za-z]{3}/.test(m[2]) && !name(d, m[2])) miss.add('(inside) ' + m[2]); return m[1] + (t ?? m[2]) + m[3]; };
/* the people you duel: "June" is somebody here, not the month (js/road-cast.js) */
const people = new Set(); self.lrPerson = n => { people.add(n).add(n.toUpperCase()); return n; };
/* other players: their usernames in what a server sent, so "Sangan99 is offline." is read as a sentence about somebody */
self.lrPeople = (j, depth = 0) => { if (j && typeof j === 'object' && depth < 5) { const n = j.username || (j.id || j.uid) && ('level' in j || 'pfp' in j) && j.name; if (typeof n === 'string' && n) self.lrPerson(n); for (const x of Object.values(j)) if (x && typeof x === 'object') self.lrPeople(x, depth + 1); } return j; };
const own = new Set();   // pieces of our own finished lines (a wrapped or split translation): never looked up again
export function look(d, s, quiet) { if (own.has(s)) return s; if (d.seen.has(s) && !miss) return d.seen.get(s); fuel = FUEL; let t = find(d, s, 0); if (fuel < 0) t = null; if (d.seen.size > 6000) d.seen.clear(); d.seen.set(s, t); if (t == null && miss && !quiet && /[A-Za-z]{2}/.test(s) && !name(d, s)) miss.add(s); return t; }
/* one phrase, for a word drawn on a canvas or handed to the system */
export const tr = s => { if (!D || typeof s !== 'string') return s; const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s), t = m[2] && look(D, m[2].replace(/\s+/g, ' ')); return t == null || !m[2] ? s : m[1] + t + m[3]; };

/* ---------- on the page ---------- */
/* some screens copy their own finished text into a new one: a translation we wrote ourselves still reads as the English it came from */
const back = new Map(), eng = v => { if (!back.size) return v; const k = v.trim(), e = back.get(k); return e == null || D?.exact.has(k) ? v : v.replace(k, () => e); };
const noted = (e, t) => { const k = t.trim(), v = e.trim(); if (k && v && k !== v) { if (back.size > 8000) back.clear(); back.set(k, v); } };
const en = n => { const w = was.get(n); return w && w.t === n.data ? w.e : eng(n.data); };
const put = (n, e, t) => { noted(e, t); if (n.data === t) { if (e !== t) was.set(n, { e, t }); return; } was.set(n, { e, t }); n.data = t; };
const plain = n => n.nodeType === 1 && INLINE.test(n.tagName) && !n.attributes.length && [...n.childNodes].every(c => c.nodeType === 3 || plain(c));
/* text and plain <b>, <i>, <br> beside each other are one sentence. Its translation has the same tags in the same order (build_ui_lang.mjs checks), so every text node keeps its place */
function flat(ns, out = []) { for (const n of ns) if (n.nodeType === 3) out.push(n); else { const t = n.tagName.toLowerCase(); out.push(`<${t}>`); if (t !== 'br') { flat(n.childNodes, out); out.push(`</${t}>`); } } return out; }
/* data-lg="x" on an element: the same English word needs its own translation there ("card@x" in the list) */
/* a deck's name stays English, also when it is a word the game translates elsewhere ("Zombie", the Type) */
const DECKS = '.deckName,.dksPic,.dksT,.gdeck,.ldeck,.dk,.mdtabs,.deckOption,.tn-a,.estile,#s-stats,#s-online,#s-results', deckHere = (n, s) => { if (!D.decks) name(D, '-'); return D.decks.has(s) && !!n.parentElement?.closest(DECKS); };
/* the same words with another meaning in one place (data-lg): "2 won" is a streak, a name before "won" is a person */
const at = (s, c) => { const t = D.exact.get(s + '@' + c); if (t != null) return t; const m = /^\d+/.exec(s), x = m && D.raw[s.replace(m[0], '{0}') + '@' + c]; return x ? x.replace('{0}', m[0]) : null; };
const one = n => { const e = en(n), c = n.parentElement?.closest('[data-lg]')?.dataset.lg, t = (c && at(e.trim(), c)) ?? (deckHere(n, e.trim()) ? e : tr(e)); if (t !== e || was.has(n)) put(n, e, t); };
function run(ns) {
  const f = flat(ns), texts = f.filter(x => typeof x !== 'string'); if (!texts.some(n => /[A-Za-z]{2}/.test(en(n)) || n.parentElement?.dataset?.lg)) { for (const n of texts) if (was.has(n)) put(n, en(n), en(n)); return; }
  if (f.length > 1) { const key = f.map(x => typeof x === 'string' ? x : en(x)).join('').replace(/\s+/g, ' ').trim(), t = look(D, key, 1); if (t != null && t !== key) { const T = t.split(/(<\/?\w+>)/), tags = f.filter(x => typeof x === 'string'), slots = []; let cur = []; for (const x of f) if (typeof x === 'string') { slots.push(cur); cur = []; } else cur.push(x); slots.push(cur);
      if (T.length === tags.length * 2 + 1 && !slots[0].length && T[0].trim()) { const n = document.createTextNode(''); ns[0].before(n); slots[0].push(n); }   // the line starts with a bold name and the translation puts words before it ("El efecto de <b>…</b>"): they get a place of their own, empty in English
      if (T.length === tags.length * 2 + 1 && slots.every((s, i) => s.length || !T[i * 2].trim())) { slots.forEach((s, i) => { if (!s.length) return; const a = s.map(en), lead = /^\s*/.exec(a[0])[0], tail = /\s*$/.exec(a.at(-1))[0], x = T[i * 2].trim(); s.forEach((n, j) => put(n, a[j], j ? '' : x ? (lead || (i && /^\s/.test(T[i * 2]) ? ' ' : '')) + x + (tail || (/\s$/.test(T[i * 2]) ? ' ' : '')) : T[i * 2] || (/\S/.test(a.join('')) ? '' : a[0]))); }); return; } } }
  texts.forEach(one); }
function attrs(e) { for (const a of ATTRS) { const v = e.getAttribute(a); if (!v) continue; const w = wasA.get(e) || {}, x = w[a] && w[a].t === v ? w[a].e : eng(v), c = e.dataset?.lg, t = (c && at(x.trim(), c)) ?? tr(x); noted(x, t); if (t !== v) { w[a] = { e: x, t }; wasA.set(e, w); e.setAttribute(a, t); } } }
function kids(e) { let g = []; const end = () => { if (g.length && g.some(n => n.nodeType === 3 || n.firstChild)) run(g); g = []; }; for (const n of [...e.childNodes]) if (n.nodeType === 3 || plain(n)) g.push(n); else if (n.nodeType === 1) end(); end(); }
/* js/topbar.js writes a screen's name translated and split in two: the code still reads the English (data-lgw) */
function titled(e) { const w = document.createTreeWalker(e, 4), l = []; while (w.nextNode()) l.push(w.currentNode); const s = e.dataset.lgw, k = s.lastIndexOf(' '), p = l.length === 3 && k > 0 ? [s.slice(0, k), ' ', s.slice(k + 1)] : [s];
  /* drawn before the word list was here: still English, so it is translated now, whole */
  const t = l.map(n => n.data).join('') === s ? tr(s) : s; if (t !== s && l.length) { const i = t.lastIndexOf(' '), q = l.length === 3 ? i > 0 ? [t.slice(0, i), ' ', t.slice(i + 1)] : ['', '', t] : [t]; l.forEach((n, j) => { n.data = q[j]; }); e.classList.remove('two'); e.setAttribute('aria-label', t); }
  l.forEach((n, i) => was.set(n, { e: p[i] ?? '', t: n.data })); }
function tree(e) { if (e.nodeType !== 1) return; if (e.dataset?.lgw) return titled(e); if (e.matches(SKIP)) { if (e.localName === 'textarea') attrs(e); return; } attrs(e); if (e.localName === 'svg') { for (const t of e.querySelectorAll('text,tspan,title')) kids(t); return; } kids(e); for (const c of e.children) if (!plain(c)) tree(c); }
const home = n => { let e = n.nodeType === 1 ? n : n.parentElement; while (e && plain(e) && e.parentElement) e = e.parentElement; return e; };
function changed(list) {
  if (!D) return; const deep = new Set(), near = new Set();
  for (const m of list) { if (m.type === 'attributes') { if (m.target.localName === 'textarea' ? !m.target.parentElement?.closest(SKIP) : !m.target.closest(SKIP)) attrs(m.target); continue; } const h = home(m.target); if (h) near.add(h); for (const n of m.addedNodes) if (n.nodeType === 1 && !plain(n)) deep.add(n); }
  for (const e of deep) if (e.isConnected && !(e.localName === 'textarea' ? e.parentElement : e).closest(SKIP)) tree(e); for (const e of near) if (e.isConnected && !e.closest(SKIP)) kids(e); mo.takeRecords(); }

/* ---------- the code keeps reading English ---------- */
const TC = Object.getOwnPropertyDescriptor(Node.prototype, 'textContent'), FT = CanvasRenderingContext2D.prototype.fillText, MT = CanvasRenderingContext2D.prototype.measureText;
function english(n) { if (n.nodeType === 3) return en(n); if (n.nodeType !== 1 && n.nodeType !== 11) return TC.get.call(n); const w = document.createTreeWalker(n, 4); let s = ''; while (w.nextNode()) s += en(w.currentNode); return s; }
function hooks(on) {
  Object.defineProperty(Node.prototype, 'textContent', on ? { ...TC, get() { return english(this); } } : TC);
  CanvasRenderingContext2D.prototype.fillText = on ? function (s, ...a) { return FT.call(this, tr(s), ...a); } : FT; CanvasRenderingContext2D.prototype.measureText = on ? function (s) { return MT.call(this, this.lrRaw ? s : tr(s)); } : MT; }
/* back to English: every text node and attribute we changed gets its own words again */
function restore() { const w = document.createTreeWalker(document.documentElement, 5); let n = w.currentNode; do { if (n.nodeType === 3) { const x = was.get(n); if (x && x.t === n.data) n.data = x.e; was.delete(n); } else { const a = wasA.get(n); if (a) { for (const k in a) if (n.getAttribute(k) === a[k].t) n.setAttribute(k, a[k].e); wasA.delete(n); } } } while ((n = w.nextNode())); }

/* words written in a stylesheet (content: 'in hand') */
let sheets = [];
function styles() { const walk = rs => { for (const r of rs) { if (r.style?.content) { const v = r.style.content, m = /^"([^"\\]*[A-Za-z]{2}[^"\\]*)"$/.exec(v), t = m && !sheets.some(x => x[0] === r) && tr(m[1]); if (t && t !== m[1]) { sheets.push([r, v]); r.style.content = JSON.stringify(t); } } if (r.cssRules?.length) walk(r.cssRules); } };
  for (const s of document.styleSheets) { let rs = null; try { rs = s.cssRules; } catch { } if (rs) walk(rs); } }
document.addEventListener('load', e => { if (D && e.target.localName === 'link') styles(); }, true);

const V = new URL(import.meta.url).search;   // the game's own file number (?v=1183&b=1798868486), so the word lists always load fresh with an update
let want = null, $css = null;   // css/lang.css: room for longer words
/* for code that breaks a line itself: the translated text, remembered so the page never translates it a second time */
export const say = s => { const t = tr(s); if (t !== s) { noted(s, t); const x = String(t).trim(); if (/ /.test(x) && !D?.exact.has(x)) pieces([x]); } return t; };
export const pieces = l => { if (D) { if (own.size > 4000) own.clear(); for (const x of l) if (x) own.add(x.trim()); } return l; };
self.lrTr = say;   // for js/topbar.js, which loads before the modules
export function setUi(l, cardName) {
  if (cardName) card = cardName; want = l && uiHas(l) ? l : null; if (/[?&]lgmiss\b/.test(location.search) && !miss) self.__lgMiss = miss = new Set();
  const go = () => { back.clear(); if (mo) { mo.disconnect(); mo = null; restore(); for (const [r, v] of sheets) r.style.content = v; sheets = []; } D = null; own.clear(); hooks(false); document.documentElement.lang = want || 'en'; if (!want) return;
    if (!$css) { $css = document.createElement('link'); $css.rel = 'stylesheet'; $css.href = 'css/lang.css' + V; document.head.append($css); } D = dictionary(self.LRUI[want]); hooks(true); mo = new MutationObserver(changed); tree(document.body); styles(); mo.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS }); dispatchEvent(new Event('lrlang')); };   // lrlang: words drawn as pictures are drawn again (js/adventure-ui.js)
  if (!want || self.LRUI?.[want]) return go(); const l0 = want, sc = document.createElement('script'); sc.src = `data/lang/ui-${l0}.js${V}`; sc.onload = () => want === l0 && go(); sc.onerror = () => { sc.remove(); again(l0, cardName); }; document.head.appendChild(sc); }
/* a word list that didn't load (a weak connection) is asked for again: the whole game stayed in English until the next visit (a player's report, 2027-01-01) */
let tries = 0; const again = (l, c) => { const go = () => { if (want === l && !self.LRUI?.[l]) setUi(l, c); }; if (tries++ < 4) setTimeout(go, 2000 * 2 ** tries); else addEventListener('online', go, { once: true }); };
/* card names came in after the words did: look everything up again */
export function freshNames() { if (D) { D.seen.clear(); tree(document.body); } }
