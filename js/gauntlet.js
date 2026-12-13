/* Gauntlet (v1.96, roguelike mode; spec notes/sessions/game-design/specs/gauntlet-gameplay.md, approved by Zack 2026-12-12).
   duel-simulator's half: run setup, theme and its 20-card core, the draft or quick build, the map, duel intros, the duels (levels, twists,
   lives, best of three), the prize pick and swap, and the run end. sim-builder builds the stops (Pack Shop, Scout, Arcade, Trader, Free pack,
   Cut a card) against the same run state (js/gauntlet-run.js). Markup and styles follow game-design's mock-ups exactly
   (mockups/gauntlet/screens-a; css/gauntlet.css is generated from its a.css). Faces are silhouettes until visual-design's portraits exist. */
import * as RUN from './gauntlet-run.js?v=793&b=1797142974';

let G = null;   // the game's helpers, from initGauntlet
let V = { scr: 'setup' };   // what the Gauntlet screen shows: { scr, ...that screen's own picks }
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const IMG = id => `img/${id}.webp`, ART = id => `assets/art/${id}.webp`;
const FMTS = [
  { k: 'goat', n: 'Goat', art: 73915051, line: 'Chaos, Scapegoat and the classic staples.' },
  { k: 'pc', n: 'Perfect Circle', art: 47297616, line: 'Synchros, Monarchs and Gladiator Beasts.' },
  { k: 'edison', n: 'Edison', art: 44508094, line: 'Early Synchros: Blackwings and Plants.' }];
const LV = ['beginner', 'intermediate', 'advanced', 'tournament'];
const LVN = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced', tournament: 'Tournament' };
const RN = { c: 'Common', r: 'Rare', s: 'Super Rare', u: 'Ultra Rare' }, RK = { C: 'c', R: 'r', SR: 's', UR: 'u' }, RORD = { c: 0, r: 1, s: 2, u: 3 };
const VENUE = [['The Locals', 'Card shop'], ['Riverside Mall', 'Food court'], ['Convention Center', 'Main hall']];

/* Lucide icons (ISC), the mock-up's set */
const P = {
  back: '<path d="m15 18-6-6 6-6"/>', check: '<path d="M20 6 9 17l-5-5"/>',
  cog: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  full: '<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>',
  layers: '<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"/><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"/><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"/>',
  sparkles: '<path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z"/><path d="M20 2v4"/><path d="M22 4h-4"/><circle cx="4" cy="20" r="2"/>',
  zap: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
  trophy: '<path d="M10 14.66V17a1 1 0 0 1-1 1 2 2 0 0 0-2 2v2"/><path d="M14 14.66V17a1 1 0 0 0 1 1 2 2 0 0 1 2 2v2"/><path d="M17.916 10H19.5A2.5 2.5 0 0 0 22 7.5V5a1 1 0 0 0-1-1h-3"/><path d="M4 22h16"/><path d="M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z"/><path d="M6.084 10H4.5A2.5 2.5 0 0 1 2 7.5V5a1 1 0 0 1 1-1h3"/>',
  swords: '<path d="m13 19 6-6"/><path d="M14.5 17.5 3.586 6.586A2 2 0 013 5.172V3h2.172a2 2 0 011.414.586L17.5 14.5"/><path d="m14.828 6.172 2.586-2.586A2 2 0 0118.828 3H21v2.172a2 2 0 01-.586 1.414l-2.586 2.586"/><path d="m16 16 4 4"/><path d="m19 21 2-2"/><path d="m5 14 4 4"/><path d="m5 21-2-2"/><path d="M7.5 16.5 4 20"/>',
  house: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  again: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
  skull: '<path d="m12.5 17-.5-1-.5 1h1z"/><path d="M15 22a1 1 0 0 0 1-1v-1a2 2 0 0 0 1.56-3.25 8 8 0 1 0-11.12 0A2 2 0 0 0 8 20v1a1 1 0 0 0 1 1z"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="12" r="1"/>',
  ticket: '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2"/><path d="M13 17v2"/><path d="M13 11v2"/>',
  flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
  crown: '<path d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z"/><path d="M5 21h14"/>',
  pin: '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
  map: '<path d="M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z"/><path d="M15 5.764v15"/><path d="M9 3.236v15"/>',
  cut: '<circle cx="6" cy="6" r="3"/><path d="M8.12 8.12 12 12"/><path d="M20 4 8.12 15.88"/><circle cx="6" cy="18" r="3"/><path d="M14.8 14.8 20 20"/>',
  archive: '<rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>',
  timer: '<line x1="10" x2="14" y1="2" y2="2"/><line x1="12" x2="15" y1="14" y2="11"/><circle cx="12" cy="14" r="8"/>',
  bulboff: '<path d="M16.8 11.2c.8-.9 1.2-2 1.2-3.2a6 6 0 0 0-9.3-5"/><path d="m2 2 20 20"/><path d="M6.3 6.3a4.67 4.67 0 0 0 1.2 5.2c.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  star: '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"/>'
};
const I = (k, c = '') => `<svg class="gi ${c}" viewBox="0 0 24 24">${P[k]}</svg>`;
const SIL = '<svg class="sil" viewBox="0 0 100 100"><circle cx="50" cy="40" r="17" fill="#6a5646"/><path d="M18 88c2-18 15-28 32-28s30 10 32 28z" fill="#6a5646"/></svg>';
/* the duelists' faces (visual-design, approved by Zack 2026-12-12): our own pixel art, 256x256, drawn at 84% of the medallion */
const FACE = c => `<img class="face" src="assets/gauntlet-faces/${c.name.toLowerCase().replace(/[^a-z]+/g, '-')}.png" alt="">`;

/* ---------- card data ---------- */
const PHONE = () => !!G.MOBILE;
const rec = (f, id) => G.rec(f, id);
const NM = (f, id) => (rec(f, id) || {}).n || String(id);
const mon = r => r && !['spell', 'trap'].includes(r.k);
function rarityOf(f, id) { const t = G.draftTiers(f).tier.get(String(id)); return t ? RK[t] : 'c'; }   // cards no deck list runs are Commons
const TYPEW = ['Zombie', 'Warrior', 'Spellcaster', 'Dragon', 'Machine', 'Fiend', 'Beast', 'Insect', 'Plant', 'Fairy', 'Aqua', 'Pyro', 'Rock', 'Thunder', 'Winged Beast', 'Beast-Warrior', 'Reptile', 'Sea Serpent', 'Fish', 'Dinosaur', 'Psychic', 'DARK', 'LIGHT', 'EARTH', 'WATER', 'FIRE', 'WIND', 'Synchro', 'Fusion', 'Ritual', 'Tuner'];
/* "fits any deck" (spec, round 2 notes): its text names no archetype, Type or Attribute and needs no specific card */
const anyDeck = r => r && !mon(r) && !/"/.test(r.tx || '') && !TYPEW.some(w => new RegExp(`\\b${w}s?\\b`).test(r.tx || ''));
/* the theme list from game-design's mock-up (16 themes), each with its picture and line; a format shows the themes it can build */
const THEMES = [
  ['Zombies', 53839837, 'Come back from the Graveyard again and again.', r => r.r === 'Zombie', 'Zombie'], ['Warriors', 57046845, 'Solid beaters with tricks to match.', r => r.r === 'Warrior', 'Warrior'],
  ['Spellcasters', 46986414, 'Magic users that bend the rules.', r => r.r === 'Spellcaster', 'Spellcaster'], ['Dragons', 39111158, 'Big, slow and hard to stop.', r => r.r === 'Dragon', 'Dragon'],
  ['Machines', 83104731, 'Heavy metal that hits hard.', r => r.r === 'Machine', 'Machine'], ['Fiends', 70781052, 'Dark power at a price.', r => r.r === 'Fiend', 'Fiend'],
  ['Beasts', 42129512, 'Wild beaters that swarm the field.', r => r.r === 'Beast', 'Beast'], ['Insects', 14141448, 'Bugs that sting and lock you down.', r => r.r === 'Insect', 'Insect'],
  ['Burn', 3510565, 'Win by burning Life Points.', r => /inflict \d+ damage|inflict damage to your opponent/i.test(r.tx || '') && !/battle damage/i.test(r.tx || ''), null], ['Flip', 32362575, 'Set it, flip it, surprise them.', r => /^FLIP:/.test(r.tx || ''), null],
  ['Plants', 4179849, 'Small seeds, steady growth.', r => r.r === 'Plant', 'Plant'], ['Fairies', 31447217, 'Light monsters that heal and protect.', r => r.r === 'Fairy', 'Fairy'],
  ['Aqua', 72929454, 'Water monsters that wash the field.', r => r.r === 'Aqua', 'Aqua'], ['Pyro', 60862676, 'Fire monsters that burn hot.', r => r.r === 'Pyro', 'Pyro'],
  ['Rock', 47986555, 'Hard walls that hit back.', r => r.r === 'Rock', 'Rock'], ['Thunder', 46037213, 'Fast strikes, shocking power.', r => r.r === 'Thunder', 'Thunder']];
/* the start pool: playable Main Deck cards at 3 copies (nothing on the banlist), Commons and Rares only (spec section 1) */
function startPool(f) {
  return G.FM[f].cards.filter(r => r && !r.cl && G.playable(f, r.id) && G.LIMIT(r) === 3 && !G.isExtraK(r) && !['token'].includes(r.k) && RORD[rarityOf(f, r.id)] <= 1);
}
function themeParts(f, t) {
  const pool = startPool(f), [, , , test, word] = t, mons = pool.filter(r => mon(r) && test(r)), wre = word ? new RegExp(`\\b${word}s?\\b`) : null;
  const sup = pool.filter(r => !mon(r) && (wre ? wre.test(r.tx || '') : test(r))), gen = pool.filter(anyDeck);
  return { mons, sup, gen };
}
const themesFor = f => THEMES.filter(t => themeParts(f, t).mons.length >= 15);
/* the 20-card core: 15 monsters of the theme and 5 Spells and Traps (theme support first, then any-deck), rolled once with crypto and saved */
function buildCore(f, t) {
  const { mons, sup, gen } = themeParts(f, t), score = r => (RORD[rarityOf(f, r.id)] * 4000) + (+r.atk || 0) + (+r.def || 0) / 2;
  const top = (a, n, k) => RUN.shuffle(a.slice().sort((x, y) => score(y) - score(x)).slice(0, Math.max(n, k))).slice(0, n);
  const ms = top(mons, 15, 24), st = [...top(sup, Math.min(3, sup.length), 6)]; for (const r of RUN.shuffle(gen)) { if (st.length >= 5) break; if (!st.includes(r)) st.push(r); }
  return [...ms, ...st].map(r => String(r.id));
}
/* draft and quick-build offers: the theme's monsters, its support and any-deck cards, Commons and Rares, 3 copies at most in the deck */
function draftPool(f, t) { const { mons, sup, gen } = themeParts(f, t); return [...new Set([...mons, ...sup, ...gen])].map(r => String(r.id)); }
function offer3(f, run) {
  const have = new Map(); for (const id of run.deck.main) have.set(id, (have.get(id) || 0) + 1);
  const t = THEMES.find(x => x[0] === run.theme), ok = draftPool(f, t).filter(id => (have.get(id) || 0) < 3), out = [];
  /* keep the deck a deck: while it has fewer than 20 monsters, at least one of the three is a monster; past 18 Spells and Traps, all three are */
  const isM = id => mon(rec(f, id)), nm = run.deck.main.filter(isM).length, nst = run.deck.main.length - nm;
  const ms = RUN.shuffle(ok.filter(isM)), all = RUN.shuffle(ok);
  if (nst >= 18) return ms.slice(0, 3);
  if (nm < 20 && ms.length) out.push(ms[0]);
  for (const id of all) { if (out.length >= 3) break; if (!out.includes(id)) out.push(id); }
  return RUN.shuffle(out);
}

/* ---------- the run's duels ---------- */
const CAST = () => self.GAUNTLET_CAST || [];
const castOf = (run, stop) => CAST()[RUN.ROAD[stop].d];
function levelOf(run, stop) { const st = RUN.ROAD[stop], i = LV.indexOf(run.level); return LV[Math.min(3, Math.max(0, (st.boss ? i : i - 1) + (run.heat || 0)))]; }
function cpuDeck(run, stop) { const c = castOf(run, stop), d = G.FM[run.fmt].decks.find(x => x.name === c.deck[run.fmt]); return d && { name: d.name, main: d.main.map(String), extra: (d.extra || []).map(String) }; }
/* the prize offer (spec 3 and round 2): from the opponent's deck, face up. 1 monster, 1 Spell or Trap that fits any deck, 1 more of either.
   Rarity cap by stage: Locals Rare, Regionals Super Rare, Nationals and bosses Ultra Rare. A boss offers its ace plus two any-deck staples. */
function prizeOffer(run, stop) {
  const f = run.fmt, st = RUN.ROAD[stop], c = castOf(run, stop), d = cpuDeck(run, stop), cap = st.boss || st.stage === 2 ? 3 : st.stage === 1 ? 2 : 1;
  const cnt = new Map(); for (const id of run.deck.main) cnt.set(id, (cnt.get(id) || 0) + 1);
  const ids = [...new Set(d.main)].filter(id => { const r = rec(f, id); return r && !G.isExtraK(r) && G.LIMIT(r) > (cnt.get(id) || 0) && RORD[rarityOf(f, id)] <= cap; });
  /* every run rolls fresh (Zack, 2026-12-12): any eligible card of the deck within the stage's cap, crypto random, saved by rollOnce;
     a deck with fewer than 8 eligible cards is topped up with fit-any-deck Spells and Traps of the format within the cap */
  if (ids.length < 8) for (const id of RUN.shuffle(G.FM[f].cards.filter(r => r && !r.cl && G.playable(f, r.id) && !G.isExtraK(r) && anyDeck(r) && RORD[rarityOf(f, r.id)] <= cap && G.LIMIT(r) > (cnt.get(String(r.id)) || 0)).map(r => String(r.id)))) { if (ids.length >= 8) break; if (!ids.includes(id)) ids.push(id); }
  const ms = ids.filter(id => mon(rec(f, id))), any = ids.filter(id => anyDeck(rec(f, id))), out = [], has = id => out.some(o => o[0] === id);
  const ace = st.boss && c.ace && d.main.map(String).includes(String(c.ace)) && ids.includes(String(c.ace)) ? String(c.ace) : null;
  if (ace) out.push([ace, 'ace']);
  if (!out.length && ms.length) out.push([RUN.pick(ms)]);
  const sp = any.filter(x => !has(x)); if (sp.length) out.push([RUN.pick(sp), 'any']);
  for (const id of RUN.shuffle(ids)) { if (out.length >= 3) break; if (!has(id)) out.push([id]); }
  return out.map(([id, fl]) => ({ id, r: rarityOf(f, id), fl: fl || null }));
}
function ticketsFor(run, stop, x) {
  const st = RUN.ROAD[stop], base = st.boss ? RUN.TICKETS.boss : st.twist ? RUN.TICKETS.twist : RUN.TICKETS.win;
  const lines = [['swords', st.boss ? 'Boss win' : st.twist ? 'Twist duel win' : 'Win', base]];
  if (x.turns < 8) lines.push(['timer', `Fast win (${x.turns} turns)`, RUN.TICKETS.fast]);
  if (!x.hints) lines.push(['bulboff', 'No Hints used', RUN.TICKETS.noHints]);
  const sum = lines.reduce((a, l) => a + l[2], 0); return { lines, sum: Math.round(sum * (run.mode === 'hardcore' ? RUN.TICKETS.hardcore : 1)) };
}

/* ---------- frame pieces (the mock-up's) ---------- */
function bgOf(ids) { return `<div class="bg">${ids.map(id => `<i style="background-image:url(${ART(id)})"></i>`).join('')}</div>`; }
const cardH = (f, id, o = {}) => `<div class="cd${o.on ? ' on' : ''}${o.cut ? ' cut' : ''}"${o.a ? ` data-a="${o.a}"` : ''}${o.w ? ` style="width:${o.w}px"` : ''}>${o.flag || ''}<img src="${IMG(id)}" alt="${esc(NM(f, id))}">${o.cut ? `<span class="cutt">${I('cut')}Cut</span>` : ''}${o.r ? `<span class="rar ${o.r}">${RN[o.r]}</span>` : ''}${o.name ? `<div class="cn">${esc(NM(f, id))}</div>` : ''}</div>`;
const flagOf = k => k === 'ace' ? `<span class="flag ace">${I('crown')}Ace</span>` : k === 'st' ? `<span class="flag st">${I('star')}Staple</span>` : k === 'any' ? `<span class="flag any">${I('layers')}Fits any deck</span>` : '';
const hearts = (n, of = 3) => `<span class="hearts">${Array.from({ length: of }, (_, i) => I('heart', i < n ? '' : 'gone')).join('')}</span>`;
const fmtN = f => (FMTS.find(x => x.k === f) || {}).n || f;
const head = (title, crumbs, opt = {}) => `<div class="stripe"></div><div class="wh">${opt.noBack ? '' : `<div class="k back" data-a="${opt.backA || 'back'}">${I('back')}${opt.back || 'Back'}</div>`}
  <div class="tt" style="left:${opt.noBack ? 40 : opt.back ? 280 : 190}px"><div class="crumb">${crumbs.join(' · ')}</div><div class="ttl">${esc(title)}</div></div>
  ${opt.run ? `<div class="runbar">${opt.run}</div>` : `<div class="rk"><div class="k" data-a="full">${I('full')}Full screen<kbd>F</kbd></div><div class="k" data-a="settings">${I('cog')}Settings</div></div>`}</div>`;
const runbar = run => { const n = Math.min(10, wonCount(run) + 1); return `<div class="rchip"><small>Duel</small>${n}<small>/ 10</small></div><div class="rchip">${hearts(run.lives, run.mode === 'hardcore' ? 1 : 3)}</div><div class="rchip tk">${I('ticket')}${run.tickets}</div><div class="k" data-a="settings">${I('cog')}Settings</div>`; };
const mtop = (title, o = {}) => `<div class="mt">${o.noBack ? '' : `<div class="k bk" data-a="${o.backA || 'back'}">${I('back')}</div>`}<h1>${esc(title)}</h1>${o.right ? `<div class="k rt" data-a="${o.rightA || ''}">${o.right}</div>` : ''}</div>`;
const tabs = on => `<div class="tabs">${[['house', 'Home', 'title'], ['layers', 'Decks', 'build'], ['swords', 'Duel', 'pick'], ['trophy', 'Ranks', 'ranks'], ['user', 'Profile', 'profile']].map(([i, t, k]) => t === on ? `<div class="on" data-tab="${k}"><span class="ic">${I(i)}</span>${t}</div>` : `<div data-tab="${k}">${I(i)}${t}</div>`).join('')}</div>`;
const phone = (bg, title, body, btns, o = {}) => { const fh = 88 + (o.tabs ? 64 : 0);
  return `${bg}${mtop(title, o)}<div class="ms" style="bottom:${fh - 20}px">${body}</div><div class="mfoot"><div class="mb">${btns}</div>${o.tabs ? tabs(o.tabs) : ''}</div>`; };
const wonCount = run => Object.values(run.done || {}).filter(x => x && x.won).length;
const runLine = run => `${LVN[run.level]} · ${run.mode === 'hardcore' ? 'Hardcore' : 'Casual'} · ${run.bo === 3 ? 'Best of 3' : 'Single'}`;
const chipsRun = run => `<span class="chip">${fmtN(run.fmt)}</span><span class="chip">${LVN[run.level]}</span><span class="chip">${I('heart')}${run.mode === 'hardcore' ? 'Hardcore · 1 life' : 'Casual · 3 lives'}</span><span class="chip">${run.bo === 3 ? 'Best of 3' : 'Single duel'}</span>`;

/* ================= 1. run setup ================= */
function setupScr() {
  const s = V.set || (V.set = { fmt: null, level: 'intermediate', mode: 'casual', bo: 1, start: 'draft' }), ready = !!s.fmt, ph = PHONE();
  const fmt = FMTS.filter(f => G.FM[f.k]).map(f => `<div class="opt fopt${f.k === s.fmt ? ' on' : ''}" data-a="set:fmt:${f.k}"><div class="art" style="background-image:url(${ART(f.art)})"><div class="fn">${f.n}</div></div>${ph ? '' : `<span>${f.line}${RUN.load(f.k) ? ' Run in progress.' : ''}</span>`}<i class="ck">${I('check')}</i></div>`).join('');
  const o = (k, v, b, sub, tag) => `<div class="opt${s[k] === v ? ' on' : ''}" data-a="set:${k}:${v}"><b>${b}</b><span>${sub}</span>${tag ? `<span class="tag">${tag}</span>` : ''}<i class="ck">${I('check')}</i></div>`;
  const diff = [o('level', 'beginner', 'Beginner', ph ? 'New to the game' : 'New to the game. Lots of slips.'), o('level', 'intermediate', 'Intermediate', ph ? 'Knows the basics' : 'Knows the basics, still misplays.'), o('level', 'advanced', 'Advanced', ph ? 'Plays to win' : 'Plays to win. Few mistakes.')].join('');
  const lives = [o('mode', 'casual', 'Casual', ph ? '3 lives' : '3 lives. Lose a duel and keep going.'), o('mode', 'hardcore', 'Hardcore', ph ? 'One loss ends it' : 'One loss ends the run.', '1.5x Tickets')].join('');
  const match = [o('bo', 1, 'Single duel', ph ? 'One game' : 'One game decides each duel.'), o('bo', 3, 'Best of 3', ph ? 'First to 2 wins' : 'First to 2 game wins, bosses included.')].join('');
  const start = [o('start', 'draft', 'Draft the rest', ph ? '20 picks, 1 of 3' : '20 picks, 1 of 3 each time.'), o('start', 'quick', 'Quick build', ph ? 'Auto-fills, jump in' : 'The game fills it. Jump straight in.')].join('');
  const bnote = `<div class="note">${I('info')}Next you pick a theme and get its 20-card core.</div>`;
  const note = `<div class="note">${I('info')}Bosses play at this level, everyone else one step lower.</div>`;
  const bg = bgOf([73915051, 47297616, 44508094]);
  if (ph) {
    const sec = (n, t, body, extra = '') => `<div class="msec"><div class="cap"><u>${n}</u>${t}</div>${body}${extra}</div>`;
    const body = sec(1, 'Format', `<div class="ops c3">${fmt}</div>`) + sec(2, 'Difficulty', `<div class="ops c3">${diff}</div>`, note) + sec(3, 'Lives', `<div class="ops c2">${lives}</div>`)
      + sec(4, 'Matches', `<div class="ops c2">${match}</div>`) + sec(5, 'Build your deck', `<div class="ops c2">${start}</div>`, bnote);
    return phone(bg, 'New Gauntlet run', body, ready ? `<div class="k o" data-a="start">${I('swords')}Start run</div>` : `<div class="k dis">Pick a format to start</div>`, { tabs: 'Duel' });
  }
  const row = (n, t, sub, cls, body, extra = '') => `<div class="srow"><div class="lab"><span class="n">${n}</span><b>${t}</b><span>${sub}</span></div><div><div class="ops ${cls}">${body}</div>${extra}</div></div>`;
  const go = ready ? `<div class="k o big" data-a="start">${I('swords')}Start run</div>` : `<div class="k dis big">Pick a format to start</div>`;
  return `${bg}${head('New Gauntlet run', ['Home', 'Duel', 'Gauntlet'])}<div class="setup"><div class="pl"><div class="rows">
    ${row(1, 'Format', 'One run in progress per format.', 'c3', fmt)}
    ${row(2, 'Difficulty', 'How well the computer plays.', 'c3', diff, note)}
    ${row(3, 'Lives', 'How many losses you can take.', 'c2', lives)}
    ${row(4, 'Matches', 'How each duel is decided.', 'c2', match)}
    ${row(5, 'Build your deck', 'You pick a theme next.', 'c2', start, bnote)}
    </div></div>
    <div class="side"><div class="pl"><div class="cap">Your run</div><dl class="sum">
      <dt>Format</dt><dd${ready ? '' : ' class="miss"'}>${ready ? fmtN(s.fmt) : 'Pick one'}</dd><dt>Difficulty</dt><dd>${LVN[s.level]}</dd><dt>Lives</dt><dd>${s.mode === 'hardcore' ? 'Hardcore · 1 life' : 'Casual · 3 lives'}</dd><dt>Matches</dt><dd>${s.bo === 3 ? 'Best of 3' : 'Single duel'}</dd><dt>Build</dt><dd>${s.start === 'quick' ? 'Theme, then quick build' : 'Theme, then draft'}</dd></dl></div>
      <div class="pl"><div class="cap">Tickets you earn</div><div class="tix"><div><b>${I('ticket')}${RUN.TICKETS.win}</b><span>Win</span></div><div><b>${I('ticket')}${RUN.TICKETS.twist}</b><span>Twist duel</span></div><div><b>${I('ticket')}${RUN.TICKETS.boss}</b><span>Boss</span></div></div>
        <div class="note" style="color:var(--mut)">${I('info')}Spend them at shops along the road.</div></div>
      <div class="pl"><div class="cap">How a run works</div><ul class="how"><li>${I('map')}10 duels over 3 stages, one stop at a time.</li><li>${I('layers')}Beat a duelist, take 1 of 3 cards from their deck.</li><li>${I('trophy')}Beat the final boss to win the run.</li></ul></div>
      <div class="go">${go}</div></div></div>`;
}

/* ================= 2. theme pick and its 20-card core ================= */
function themeScr() {
  const s = V.set, f = s.fmt, list = themesFor(f), quick = s.start === 'quick', ph = PHONE();
  if (V.th == null || !list.some(t => t[0] === V.th)) V.th = list[0][0];
  const th = list.find(t => t[0] === V.th);
  if (!V.core || V.core.th !== V.th) V.core = { th: V.th, ids: buildCore(f, th) };
  const CORE = V.core.ids.map(id => [id, rarityOf(f, id)]), nR = CORE.filter(x => x[1] === 'r').length;
  const btn = quick ? `${I('zap')}Quick build` : `${I('layers')}Draft the rest`;
  const tile = ([n, art, line]) => `<div class="pl ttile${n === V.th ? ' on' : ''}" data-a="th:${n}"><div class="ta" style="background-image:url(${ART(art)})"></div>${n === V.th ? `<i class="ck">${I('check')}</i>` : ''}<div class="tt"><b>${n}</b><span>${line}</span></div></div>`;
  const mini = ([id, r]) => `<div class="mc ${r}"><img src="${IMG(id)}" alt="${esc(NM(f, id))}"></div>`;
  const legend = `<div class="leg"><span><i class="c"></i>${CORE.length - nR} Common</span><span><i class="r"></i>${nR} Rare</span></div>`;
  const next = quick ? 'The game fills the other 20 cards. Then your first duel.' : 'Then draft the other 20 cards, 1 of 3 at a time.';
  const bg = bgOf([th[1], 46986414, 39111158]);
  if (ph) {
    if (!V.coreView) {
      const body = `<div class="mrun"><div class="t"><b>${fmtN(f)} run</b><span>${runLine(s)}</span></div></div><div class="msec"><div class="cap">Pick a theme</div><div class="tgrid">${list.map(tile).join('')}</div></div>`;
      return phone(bg, 'Pick a theme', body, `<div class="k o" data-a="coreview">${I('check')}See the ${th[0]} core</div>`, { tabs: 'Duel' });
    }
    const body = `<div class="pl thero"><div class="ta" style="background-image:url(${ART(th[1])})"></div><div class="tt"><div class="cap">Theme · 20-card core</div><b>${th[0]}</b><span>${th[2]}</span></div></div>
      ${legend}<div class="cgrid">${CORE.map(mini).join('')}</div><div class="note">${I('info')}${next}</div>`;
    return phone(bg, `${th[0]} core`, body, `<div class="k o" data-a="build">${btn}</div>`, { tabs: 'Duel', backA: 'coreback' });
  }
  return `${bg}${head('Pick a theme', ['Home', 'Duel', 'Gauntlet', fmtN(f)])}<div class="wrapc"><div class="chiprow"><span class="lbl">Your run</span>${chipsRun(s)}<span class="chip or">${I(quick ? 'zap' : 'layers')}${quick ? 'Quick build' : 'Draft the rest'}</span></div>
    <div class="thw"><div class="tgrid">${list.map(tile).join('')}</div>
    <div class="pl core"><div class="ch"><div><div class="cap">Your 20-card core</div><h2>${th[0]}</h2></div>${legend}</div>
      <div class="cgrid">${CORE.map(mini).join('')}</div>
      <div class="note">${I('info')}Commons and Rares only. ${next}</div><div class="k o big" data-a="build">${btn}</div></div></div></div>`;
}

/* ================= 2b. draft the rest ================= */
function draftScr(run) {
  const f = run.fmt, n = run.deck.main.length, ph = PHONE();
  const offer = RUN.rollOnce(run, 'draft:' + n, () => offer3(f, run)).map(id => [id, rarityOf(f, id)]);
  const sel = V.dsel == null ? (ph ? 0 : -1) : V.dsel, pct = (n / RUN.MAIN * 100).toFixed(1);
  const chips = `<span class="chip">${fmtN(f)}</span><span class="chip">${LVN[run.level]}</span><span class="chip">${I('heart')}${run.mode === 'hardcore' ? 'Hardcore · 1 life' : 'Casual · 3 lives'}</span><span class="chip">${run.bo === 3 ? 'Best of 3' : 'Single duel'}</span>`;
  const bg = bgOf([72989439, 9596126, 18036057]);
  if (ph) {
    const id = offer[sel] ? offer[sel][0] : offer[0][0], c = rec(f, id) || {};
    const body = `<div class="pl dprog"><div class="big">Pick 1 of 3<small>${n + 1}/${RUN.MAIN}</small></div><div class="cap mu" style="margin-left:auto">Commons and Rares</div><div class="pbar"><i style="width:${pct}%"></i></div></div>
      <div class="p3">${offer.map(([id, r], i) => cardH(f, id, { r, on: i === sel, name: 1, a: 'dsel:' + i })).join('')}</div>
      <div class="rd"><b>${esc(c.n || '')}</b><div class="meta">${esc(kindLine(c))} · ${RN[rarityOf(f, id)]}</div><p>${esc(c.tx || '')}</p></div>`;
    return phone(bg, 'Draft the rest', body, `<div class="k o" data-a="dpick:${sel}">${I('check')}Pick ${esc(c.n || '')}</div>`, { tabs: 'Duel', backA: 'home' });
  }
  return `${bg}${head('Draft the rest', ['Home', 'Duel', 'Gauntlet', fmtN(f)], { noBack: 1 })}<div class="wrapc"><div class="chiprow"><span class="lbl">Your run</span>${chips}</div>
    <div class="pl dprog" style="margin-top:22px"><div class="big">Pick 1 of 3<small>${n + 1}/${RUN.MAIN}</small></div><div class="pbar"><i style="width:${pct}%"></i></div><span class="chip or">${I('info')}Commons and Rares only</span></div>
    <div class="dpick">${offer.map(([id, r], i) => `<div>${cardH(f, id, { r, on: i === sel, name: 1, a: 'dsel:' + i })}<div class="k${i === sel ? ' o' : ''}" data-a="dpick:${i}">${I('check')}Pick <kbd style="${i === sel ? 'color:#fff7ec;border-color:#fff7ec' : ''}">${i + 1}</kbd></div></div>`).join('')}</div>
    <div class="botbar"><div class="msg">${I('info')}${esc(run.theme)} core in. ${RUN.MAIN - n} picks from ${esc(run.theme)} support and any-deck cards.</div></div></div>`;
}
const kindLine = c => !c || !c.k ? '' : c.k === 'spell' ? `${c.sub || 'Normal'} Spell` : c.k === 'trap' ? `${c.sub || 'Normal'} Trap` : `${c.r || ''} · Level ${c.lv || '?'} · ${c.atk}/${c.def}`;

/* ================= 3. duel intro with prize preview ================= */
function introScr(run) {
  const stop = run.stop, st = RUN.ROAD[stop], c = castOf(run, stop), boss = !!st.boss, f = run.fmt, ph = PHONE(), lv = LVN[levelOf(run, stop)], bo = run.bo === 3 ? 'Best of 3' : 'Single duel';
  const prize = RUN.rollOnce(run, 'prize:' + stop, () => prizeOffer(run, stop)), tix = ticketsFor(run, stop, { turns: 99, hints: 1 }).sum;
  const stage = RUN.STAGES[st.stage], cap = `${stage}${boss ? ' boss' : ''} · Duel ${st.n} of 10`, tw = st.twist ? RUN.TWISTS[st.twist] : null, deck = c.deck[f];
  const twt = tw ? (st.twist === 'oppLp' ? `${c.name.split(' ')[0] === 'Dr.' ? c.name.split(' ').slice(0, 2).join(' ') : c.name.split(' ')[0]} ${tw.t}` : tw.t) : '';
  const chips = `<span class="chip">${I('layers')}Plays ${esc(deck)}</span><span class="chip dk">${I(boss ? 'crown' : 'flame')}${lv} computer</span><span class="chip or">${I('swords')}${bo}</span>`;
  const chipsM = `<span class="chip">${I('layers')}${esc(deck)}</span><span class="chip dk">${I(boss ? 'crown' : 'flame')}${lv}</span><span class="chip or">${I('swords')}${bo}</span>`;
  const twH = tw ? `<div class="twist"><span class="ic">${I('zap')}</span><div><b>Twist: ${esc(twt)}</b><span>${esc(tw.s)}</span></div></div>` : '';
  const prizes = prize.map(p => cardH(f, p.id, { r: p.r, flag: flagOf(p.fl), name: !ph })).join('');
  const ph2 = `<div class="ph"><div class="cap">Win one of these</div><span class="chip tk">${I('ticket')}+${tix} Tickets</span></div>`;
  const med = `<div class="med${boss ? ' boss' : ''}">${FACE(c)}<span class="mb">${I(boss ? 'crown' : 'swords')}${boss ? 'Boss' : 'Duel ' + st.n}</span></div>`;
  const quote = boss && c.taunt ? c.taunt : c.quote, venue = `${VENUE[st.stage][0]} · ${boss ? 'Center stage' : VENUE[st.stage][1]}`, game = V.game ? ` · Game ${V.game}` : '';
  const bg = bgOf([prize[0] ? prize[0].id : 72989439, c.ace || 72989439, 51945556].map(x => +x));
  if (ph) {
    const SHORT = (G.stageH ? G.stageH() : 844) < 700;
    const body = SHORT ? `<div class="mpl${boss ? ' gold' : ''}"><div class="shd"><div><div class="cap">${boss ? 'Boss' : stage} · Duel ${st.n} of 10</div><h2>${esc(c.name)}</h2><div class="ti">${esc(c.title)}</div></div><div class="med sm${boss ? ' boss' : ''}">${FACE(c)}</div></div>`
      : `<div class="vrow"><span class="venue">${I('pin')}${esc(venue)}</span></div><div class="medw">${med}</div>
      <div class="mpl${boss ? ' gold' : ''}"><div class="cap">${cap}</div><h2>${esc(c.name)}</h2><div class="ti">${esc(c.title)}</div>`;
    const rest = `<div class="chips">${chipsM}</div>${twH}<div class="prz">${ph2}<div class="cards">${prizes}</div></div><div class="quote${boss ? '' : ' lt'}">“${esc(quote)}”</div></div>`;
    return phone(bg, boss ? 'Boss duel' : 'Next duel', body + rest, `<div class="k o" data-a="duel">${I('swords')}Duel ${esc(c.name.split(' ')[0])}${game}</div>`, { right: `${I('map')}Map`, rightA: 'map', backA: 'map' });
  }
  return `${bg}${head(boss ? 'Boss duel' : 'Next duel', ['Home', 'Gauntlet', stage], { back: 'Back to map', backA: 'map', run: runbar(run) })}
    <div class="intro"><div class="vrow"><span class="venue">${I('pin')}${esc(venue)}</span></div><div class="pl${boss ? ' gold' : ''}">
      <div class="who">${med}<div class="cap">${cap}</div><h1>${esc(c.name)}</h1><div class="ti">${esc(c.title)}</div><div class="chips">${chips}</div></div>
      <div class="what"><div class="quote${boss ? '' : ' lt'}">“${esc(quote)}”</div>${twH}<hr class="dots"><div class="prz">${ph2}<div class="cards">${prizes}</div></div></div></div>
      <div class="acts"><div class="k big" data-a="map">${I('map')}Back to map</div><div class="k o big" data-a="duel">${I('swords')}Duel ${esc(c.name)}${game}</div></div></div>`;
}

/* ================= 4. prize pick, then take and swap ================= */
function prizeScr(run) {
  const stop = run.stop, c = castOf(run, stop), f = run.fmt, ph = PHONE(), res = run.done[stop], prize = run.pend['prize:' + stop], sel = V.psel == null ? 0 : V.psel;
  const cards = prize.map((p, i) => cardH(f, p.id, { r: p.r, flag: flagOf(p.fl), on: i === sel, name: 1, a: 'psel:' + i })).join(''), first = c.name.split(' ')[0];
  const id = prize[sel].id, bg = bgOf([+id, 33508719, 83011278]), nextStop = RUN.ROAD[stop + 1], nx = !nextStop ? 'the end of the road' : nextStop.s ? stopName(nextStop.s) : `Duel ${nextStop.n}`;
  if (ph) {
    const body = `<div class="mpl"><div class="cap">Tickets earned</div><div class="earnm" style="margin-top:6px">${I('ticket')}<b>+${res.tix}</b><div class="now">Now<b>${run.tickets}</b></div></div>
        <div class="blines">${res.lines.map(([i, t, n]) => `<span>${I(i)}${esc(t)} +${n}</span>`).join('')}</div></div>
      <div class="h2l">Pick 1 of 3</div><div class="h2s">Take one card from ${esc(first)}'s deck.</div>
      <div class="p3">${cards}</div>
      <div class="rd"><b>${esc(NM(f, id))}</b><div class="meta">${RN[prize[sel].r]} · ${esc(kindLine(rec(f, id)))}</div><p>${esc((rec(f, id) || {}).tx || '')}</p></div>`;
    return phone(bg, `You beat ${first}`, body, `<div class="k o" data-a="take">${I('check')}Take ${esc(NM(f, id))}</div>`, { noBack: 1 });
  }
  return `${bg}${head(`You beat ${c.name}`, ['Gauntlet', RUN.STAGES[RUN.ROAD[stop].stage], `Duel ${RUN.ROAD[stop].n} of 10`], { noBack: 1, run: runbar(run) })}<div class="two">
    <div class="lp"><div class="pl"><div class="cap">Tickets earned</div><div class="earn">${I('ticket')}<b>+${res.tix}</b><small>Tickets</small></div>
      <div class="lines">${res.lines.map(([i, t, n]) => `<div><span>${I(i)}${esc(t)}</span><b>+${n}</b></div>`).join('')}<div class="tot"><span>Your Tickets now</span><b>${run.tickets}</b></div></div></div>
      <div class="pl"><div class="cap">Run</div><div class="pips">${pips(run)}</div>
        <div class="sub" style="margin-top:10px">${wonCount(run)} of 10 won · next: ${esc(nx)}</div></div></div>
    <div class="pl main"><div class="steps"><i class="on"><u>1</u>Pick a card</i><span>·</span><i><u>2</u>Make room</i></div><h2>Pick 1 of 3</h2><div class="sub">Take one card from ${esc(first)}'s ${esc(c.deck[f])} deck. The other two go back.</div>
      <div class="pick3">${cards}</div>
      <div class="acts"><div class="nx">${I('info')}Next you pick a card to cut, so your deck stays at 40.</div><div class="k o big" data-a="take">${I('check')}Take ${esc(NM(f, id))}</div></div></div></div>`;
}
const stopName = s => ({ pack: 'Free pack', shop: 'Pack Shop', arcade: 'Arcade', cut: 'Cut a card' })[s] || s;
const pips = run => RUN.ROAD.filter(x => x.d != null).map(x => { const i = RUN.ROAD.indexOf(x), d = run.done[i]; return `<i class="${d && d.won ? 'won' : run.over && run.stop === i ? 'lost' : ''}${x.boss ? ' boss' : ''}"></i>`; }).join('');
function swapScr(run) {
  const f = run.fmt, ph = PHONE(), nw = V.take, deck = run.deck.main, cutI = V.cut == null ? -1 : V.cut, cutId = deck[cutI];
  const grid = deck.map((id, i) => cardH(f, id, { cut: i === cutI, a: 'cut:' + i })).join('');
  const cnt = { m: deck.filter(id => mon(rec(f, id))).length, s: deck.filter(id => (rec(f, id) || {}).k === 'spell').length, t: deck.filter(id => (rec(f, id) || {}).k === 'trap').length };
  const side = `${run.side.length}/${RUN.SIDE_MAX}`, full = run.side.length >= RUN.SIDE_MAX, bg = bgOf([+nw, 47606319, 39168895]), name = NM(f, nw);
  const go = cutI < 0 ? `<div class="k dis${ph ? '' : ' big'}">Pick a card to cut</div>` : `<div class="k o${ph ? '' : ' big'}" data-a="swap">${I(ph ? 'cut' : 'check')}${ph ? `Cut ${esc(NM(f, cutId))}` : 'Swap them'}</div>`;
  if (ph) {
    const body = `<div class="mpl"><div class="newm">${cardH(f, nw)}<p><b>${esc(name)}</b> is coming in. Pick a card to cut, so your deck stays at 40.</p></div>
        <div class="k sidek${full ? ' dis' : ''}" data-a="${full ? '' : 'toside'}">${I('archive')}Put it in your side pile<b>${side}</b></div></div>
      <div class="h2l">Your deck · ${deck.length}</div><div class="dcount"><span>${cnt.m} monsters</span><span>·</span><span>${cnt.s} Spells</span><span>·</span><span>${cnt.t} Traps</span></div>
      <div class="deckg">${grid}</div>`;
    return phone(bg, 'Make room', body, go, { backA: 'prizeback' });
  }
  return `${bg}${head(`Make room for ${name}`, ['Gauntlet', RUN.STAGES[RUN.ROAD[run.stop].stage], `Duel ${RUN.ROAD[run.stop].n} of 10`], { back: 'Back to pick', backA: 'prizeback', run: runbar(run) })}<div class="two">
    <div class="lp"><div class="pl"><div class="cap">Coming in</div><div class="newc">${cardH(f, nw, { r: rarityOf(f, nw) })}<p><b>${esc(name)}</b><br>Your deck stays at 40. Pick the card it replaces.</p></div></div>
      <div class="pl"><div class="cap">Or keep it for later</div><div class="sidep" style="margin-top:12px"><div class="k${full ? ' dis' : ''}" data-a="${full ? '' : 'toside'}">${I('archive')}Put it in your side pile<b>${side}</b></div>
        <div class="sub">Swap it in at any shop on the road.</div></div></div></div>
    <div class="pl main"><div class="dhead"><div><div class="steps"><i class="dn"><u>${I('check')}</u>Pick a card</i><span>·</span><i class="on"><u>2</u>Make room</i></div><h2>Pick a card to cut</h2></div>
      <div class="cnt"><span class="chip">${cnt.m} monsters</span><span class="chip">${cnt.s} Spells</span><span class="chip">${cnt.t} Traps</span></div></div>
      <div class="deckg">${grid}</div>
      <div class="acts" style="margin-top:auto"><div class="nx">${I('cut')}<span>${cutI < 0 ? 'Tap a card in your deck to cut it' : `Cut <b>${esc(NM(f, cutId))}</b>, add <b>${esc(name)}</b>`}</span></div>${go}</div></div></div>`;
}

/* ================= 5. run end ================= */
function endScr(run) {
  const won = !!run.champion, f = run.fmt, ph = PHONE(), w = wonCount(run), lostAt = RUN.ROAD[run.stop], killer = !won && lostAt && lostAt.d != null ? castOf(run, run.stop) : null;
  const keys = run.won && run.won.length ? run.won.slice(-3) : run.deck.main.slice(0, 3);
  const badge = won ? `<div class="badge">${I('trophy')}<span class="rib">${fmtN(f).toUpperCase()} CHAMPION</span></div>` : `<div class="badge lost">${I('skull')}<span class="rib">RUN OVER</span></div>`;
  const h = won ? `You won the ${fmtN(f)} Gauntlet!` : 'Your run is over';
  const lede = won ? `You beat ${castOf(run, RUN.ROAD.length - 1).name} and all 10 duelists.` : killer ? `${killer.name} took your last life at duel ${lostAt.n}.` : 'You left the run.';
  const stats = won ? `<span class="chip">${I('swords')}10 of 10 won</span><span class="chip">${hearts(run.lives, run.mode === 'hardcore' ? 1 : 3)}${run.lives} ${run.lives === 1 ? 'life' : 'lives'} left</span><span class="chip tk">${I('ticket')}${(run.earned || 0).toLocaleString()} Tickets earned</span><span class="chip">${I('layers')}${(run.won || []).length} cards won</span>`
    : `<span class="chip">${I('swords')}${w} of 10 won</span><span class="chip">${hearts(0, run.mode === 'hardcore' ? 1 : 3)}Out of lives</span><span class="chip">${I('layers')}${(run.won || []).length} cards won</span>`;
  const xp = `<div class="cap">Duels won</div><div class="big2" style="margin-top:10px">${w} of 10</div><p style="margin-top:6px">${won ? 'Every duelist in Retro City beaten.' : `For the ${w} duel${w === 1 ? '' : 's'} you won.`}</p>
    <div class="xpb"><i style="width:${w * 10}%"></i></div><div class="xpl"><span>Start</span><span>Champion</span></div>`;
  const deck = `<div class="cap">Deck saved</div><h3>${esc(run.savedAs || '')}</h3><p>Saved to My decks. Duel with it any time.</p>
    <div class="mini3">${keys.map(id => `<img src="${IMG(id)}">`).join('')}${ph ? '' : `<div class="k" data-a="seedeck">${I('layers')}See deck</div>`}</div>`;
  /* no Heat for now (Zack, 2026-12-12: on hold); the run's reward drop goes in .gxdrop once js/gauntlet-rewards.js lands */
  const third = won ? `<div class="cap">Unlocked</div><div class="heat" style="margin-top:10px"><span class="hb">${I('trophy')}</span><div><h3 style="margin:0">${esc(fmtN(f))} champion${run.mode === 'hardcore' ? ' · gold' : ''}</h3><p>Your champion badge is on your profile.</p></div></div><div class="gxdrop"></div>`
    : `<div class="cap">How far you got</div><h3>Duel ${lostAt ? lostAt.n || w + 1 : w + 1} of 10</h3><p>${bestNote(run)}</p><div class="pips">${pips(run)}</div>`;
  const btns = won ? [`<div class="k big" data-a="home">${I('house')}Home</div>`, `<div class="k o big" data-a="new">${I('again')}Start a new run</div>`] : [`<div class="k big" data-a="home">${I('house')}Home</div>`, `<div class="k o big" data-a="new">${I('again')}Start a new run</div>`];
  const bg = bgOf(won ? [18036057, 72989439, 9596126] : [9596126, 72989439, 51945556]);
  if (ph) {
    const body = `<div class="endtop">${badge}<h1>${h}</h1><div class="lede">${esc(lede)}</div><div class="estat">${stats}</div></div>
      <div class="ecm">${xp}</div><div class="ecm">${deck}</div><div class="ecm">${third}</div><div class="k homek" data-a="home">${I('house')}Home</div>`;
    return phone(bg, won ? 'Run complete' : 'Run over', body, `<div class="k o" data-a="new">${I('again')}Start a new run</div>`, { noBack: 1, tabs: 'Duel' });
  }
  return `${bg}${head(won ? 'Run complete' : 'Run over', ['Home', 'Gauntlet', fmtN(f)], { noBack: 1 })}<div class="end">${badge}<h1>${h}</h1><div class="lede">${esc(lede)}</div><div class="estat">${stats}</div>
    <div class="ecards"><div class="pl">${xp}</div><div class="pl">${deck}</div><div class="pl${won ? ' gold' : ''}">${third}</div></div><div class="acts">${btns.join('')}</div></div>`;
}
function bestNote(run) { const b = +(localStorage.getItem('lrplay:gauntlet:best:' + run.fmt) || 0), w = wonCount(run); return w >= b ? `Your best ${fmtN(run.fmt)} run so far.` : `Your best ${fmtN(run.fmt)} run won ${b}.`; }

/* ================= the map (placeholder until round 7's art is baked) ================= */
function mapScr(run) {
  // TODO(duel-simulator): round 7 option A daytime, built from mockups/gauntlet/round7 with its art baked into assets/gauntlet-art/
  const ph = PHONE(), here = RUN.here(run), rows = RUN.ROAD.map((x, i) => { const d = run.done[i], now = i === run.stop, c = x.d != null ? castOf(run, i) : null;
    return `<div class="opt${now ? ' on' : ''}"${now ? ' data-a="go"' : ''}><b>${x.d != null ? `Duel ${x.n} · ${esc(c.name)}${x.boss ? ' (Boss)' : ''}` : stopName(x.s)}</b><span>${RUN.STAGES[x.stage]}${d ? (d.won ? ' · Won' : '') : now ? ' · You are here' : ''}</span><i class="ck">${I('check')}</i></div>`; }).join('');
  const body = `<div class="msec"><div class="ops" style="display:grid;gap:8px">${rows}</div></div>`;
  const go = here ? `<div class="k o${ph ? '' : ' big'}" data-a="go">${I(here.d != null ? 'swords' : 'map')}${here.d != null ? 'Next duel' : stopName(here.s)}</div>` : '';
  if (ph) return phone(bgOf([72989439, 9596126, 18036057]), 'Retro City', body, go, { tabs: 'Duel', backA: 'home' });
  return `${bgOf([72989439, 9596126, 18036057])}${head('Retro City', ['Home', 'Gauntlet', fmtN(run.fmt)], { back: 'Home', backA: 'home', run: runbar(run) })}<div class="wrapc"><div class="pl" style="padding:24px;margin-top:20px;max-height:760px;overflow:auto">${body}</div><div class="botbar"><div class="msg">${I('info')}The city map comes next.</div>${go}</div></div>`;
}

/* ---------- drawing and actions ---------- */
/* every class gets the g- prefix css/gauntlet.css uses (tools/scope_gauntlet_css.mjs), so the game's own class rules never reach these screens */
const gcls = h => h.replace(/class="([^"]*)"/g, (m, c) => `class="${c.split(/\s+/).filter(Boolean).map(t => 'g-' + t).join(' ')}"`);
function draw() {
  const host = document.querySelector('#s-gauntlet .gx'); if (!host) return;
  const run = V.fmt ? RUN.load(V.fmt) : null;
  const R = { setup: setupScr, theme: themeScr, draft: () => draftScr(run), map: () => mapScr(run), intro: () => introScr(run), prize: () => prizeScr(run), swap: () => swapScr(run), end: () => endScr(run) };
  try { host.innerHTML = gcls((R[V.scr] || setupScr)()); } catch (e) { console.error('gauntlet', e); V.scr = 'setup'; host.innerHTML = gcls(setupScr()); }
  host.scrollTop = 0;
}
function go(scr, extra = {}) { Object.assign(V, extra, { scr }); draw(); }
/* where a run picks up: the draft, the map, a run end, or a loss for a duel left mid-way (spec: quitting counts as a loss) */
function resume(fmt) {
  const run = RUN.load(fmt); if (!run) return go('setup');
  V.fmt = fmt;
  if (run.over || run.champion) return go('end');
  if (run.inDuel != null) { run.inDuel = null; RUN.save(run); lose(run, 'left'); return; }
  if (run.deck.main.length < RUN.MAIN) return go('draft', { dsel: null });
  if (run.pend.take) return go('swap', { take: run.pend.take, cut: null });
  return go('map');
}
function startRun() {
  const s = V.set, t = THEMES.find(x => x[0] === V.th), run = RUN.newRun({ fmt: s.fmt, mode: s.mode, bo: s.bo, level: s.level, theme: t[0], start: s.start, heat: V.heat || 0 });
  run.deck.main = [...V.core.ids]; run.won = []; run.earned = 0;
  if (s.start === 'quick') { for (let n = run.deck.main.length; n < RUN.MAIN; n++) { const o = offer3(s.fmt, run); run.deck.main.push(o[0]); } }
  RUN.save(run); V.fmt = s.fmt; V.core = null; V.heat = 0;
  G.S.play('click'); go(run.deck.main.length < RUN.MAIN ? 'draft' : 'map', { dsel: null });
}
function duel(run) {
  const stop = run.stop, st = RUN.ROAD[stop], c = castOf(run, stop), tw = st.twist ? RUN.TWISTS[st.twist] : null, cpu = cpuDeck(run, stop);
  if (!cpu) { G.toast(`${c.name}'s deck isn't ready in ${fmtN(run.fmt)} yet.`); return; }
  run.inDuel = stop; RUN.save(run);
  const you = { name: `${fmtN(run.fmt)} Gauntlet`, main: [...run.deck.main], extra: [...run.deck.extra] }, game = V.game || 1;
  G.startDuel(null, { fmt: run.fmt, you, cpu: { ...cpu, name: c.name }, gx: { level: levelOf(run, stop), seed: RUN.seed(), label: `Gauntlet · Duel ${st.n}${run.bo === 3 ? ` · Game ${game}` : ''}`,
    ...(tw && tw.lpp ? { lpp: tw.lpp } : {}), ...(tw && tw.hand0 ? { hand0: tw.hand0 } : {}), done: (win, over, x) => after(run.fmt, win, x) } });
}
/* a duel ended: best of three keeps going until someone has 2; a win pays Tickets and opens the prize; a loss costs a life and you face them again */
function after(fmt, win, x) {
  const run = RUN.load(fmt); if (!run) return; run.inDuel = null; const stop = run.stop;
  G.show('gauntlet'); V.fmt = fmt;
  if (run.bo === 3) { const m = run.match && run.match.stop === stop ? run.match : (run.match = { stop, w: 0, l: 0, turns: 0, hints: 0 }); m[win ? 'w' : 'l']++; m.turns = Math.max(m.turns, x.turns); m.hints += x.hints;
    if (m.w < 2 && m.l < 2) { RUN.save(run); V.game = m.w + m.l + 1; G.toast(`Game ${m.w + m.l} ${win ? 'won' : 'lost'}. ${m.w}-${m.l}, game ${V.game} next.`); return go('intro'); }
    win = m.w >= 2; x = { turns: m.turns, hints: m.hints }; run.match = null; }
  V.game = null;
  if (!win) { RUN.save(run); return lose(run, 'duel'); }
  const t = ticketsFor(run, stop, x); run.done[stop] = { won: true, turns: x.turns, hints: x.hints, tix: t.sum, lines: t.lines }; run.tickets += t.sum; run.earned = (run.earned || 0) + t.sum;
  RUN.rollOnce(run, 'prize:' + stop, () => prizeOffer(run, stop)); RUN.save(run);
  G.S.play('win'); go('prize', { psel: null });
}
function lose(run, why) {
  run.lives = Math.max(0, run.lives - 1); run.log.push({ stop: run.stop, lost: why });
  if (run.lives <= 0) { run.over = true; finish(run); return go('end'); }
  RUN.save(run); G.toast(`Lost a life. ${run.lives} left. ${castOf(run, run.stop).name} is waiting for a rematch.`, 3600); go('map');
}
function finish(run) {
  const name = run.champion ? `${fmtN(run.fmt)} Gauntlet ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : `${fmtN(run.fmt)} Gauntlet run`;
  const all = G.MY(); all.unshift({ id: Date.now().toString(36), fmt: run.fmt, name, main: [...run.deck.main], extra: [...run.deck.extra], side: [...run.side], kind: 'Gauntlet', updated: Date.now() }); G.saveMY(all);
  run.savedAs = name; const k = 'lrplay:gauntlet:best:' + run.fmt; if (wonCount(run) > +(localStorage.getItem(k) || 0)) localStorage.setItem(k, String(wonCount(run))); RUN.save(run);
}
function stepOn(run) {   // after a duel's prize: the next stop, or the run's end after the final boss
  const st = RUN.ROAD[run.stop]; if (st.final) { run.champion = true; finish(run); return go('end'); }
  RUN.next(run); go('map');
}
function act(a) {
  const [k, x, y] = a.split(':'), run = V.fmt ? RUN.load(V.fmt) : null;
  G.S.play('click');
  if (k === 'set') { V.set[x] = x === 'bo' ? +y : y; if (x === 'fmt' && RUN.load(y)) { return resume(y); } return draw(); }
  if (k === 'start') { V.th = null; V.core = null; V.coreView = false; return go('theme'); }
  if (k === 'th') { V.th = x; V.core = null; if (PHONE()) V.coreView = false; return draw(); }
  if (k === 'coreview') { V.coreView = true; return draw(); }
  if (k === 'coreback') { V.coreView = false; return draw(); }
  if (k === 'build') return startRun();
  if (k === 'dsel') { V.dsel = +x; return draw(); }
  if (k === 'dpick') { const id = run.pend['draft:' + run.deck.main.length][+x]; run.deck.main.push(id); RUN.save(run); V.dsel = null; return go(run.deck.main.length < RUN.MAIN ? 'draft' : 'map'); }
  if (k === 'go') { const h = RUN.here(run); if (!h) return; if (h.d != null) return go('intro'); if (G.gauntletStop) return G.gauntletStop(run, () => go('map')); RUN.next(run); G.toast(`${stopName(h.s)}: coming soon.`); return draw(); }
  if (k === 'map') return go('map');
  if (k === 'duel') return duel(run);
  if (k === 'psel') { V.psel = +x; return draw(); }
  if (k === 'take') { const p = run.pend['prize:' + run.stop][V.psel || 0]; run.pend.take = p.id; RUN.save(run); return go('swap', { take: p.id, cut: null }); }
  if (k === 'prizeback') { delete run.pend.take; RUN.save(run); return go('prize'); }
  if (k === 'cut') { V.cut = +x; return draw(); }
  if (k === 'swap' || k === 'toside') { const id = V.take; if (k === 'swap') RUN.addCard(run, id, run.deck.main[V.cut]); else RUN.toSide(run, id); (run.won = run.won || []).push(id); delete run.pend.take; RUN.save(run); V.take = null; V.cut = null; return stepOn(run); }
  if (k === 'home') return G.show('title');
  if (k === 'new' || k === 'heat') { const keep = { fmt: run.fmt, level: run.level, mode: run.mode, bo: run.bo, start: run.start }; V.heat = k === 'heat' ? (run.heat || 0) + 1 : 0; RUN.clear(run.fmt); V.set = keep; return go('setup'); }
  if (k === 'seedeck') return G.deckList ? G.deckList(run.fmt, { name: run.savedAs, main: run.deck.main, extra: run.deck.extra }) : null;
  if (k === 'settings') return G.show('settings');
  if (k === 'full') { try { document.documentElement.requestFullscreen(); } catch (e) {} return; }
  if (k === 'back') { if (V.scr === 'theme') return go('setup'); return G.show('mode'); }
}

export function initGauntlet(ctx) {
  G = ctx;
  const scr = document.getElementById('s-gauntlet');
  scr.addEventListener('click', e => { const t = e.target.closest('[data-tab]'); if (t) { const b = document.querySelector(`#mTabs [data-tab="${t.dataset.tab}"]`); if (b) b.click(); return; }
    const el = e.target.closest('[data-a]'); if (el && el.dataset.a) act(el.dataset.a); });
  addEventListener('keydown', e => { if (G.cur() !== 'gauntlet') return;
    if (V.scr === 'draft' && /^[123]$/.test(e.key)) { act('dpick:' + (+e.key - 1)); e.preventDefault(); }
    if (e.key === 'Escape') { if (V.scr === 'theme') act('back'); else if (['intro', 'swap'].includes(V.scr)) act(V.scr === 'intro' ? 'map' : 'prizeback'); } });
  return {
    open(fmt) { V = { scr: 'setup', set: V.set || null }; const live = fmt || ['goat', 'pc', 'edison'].find(f => RUN.load(f)); if (live && RUN.load(live)) resume(live); else draw(); },
    redraw: draw, act, view: () => V,
    testAfter: (win, x) => after(V.fmt, win, x || { turns: 6, hints: 0 }),   // tools/gauntlet-shots.mjs only: end the current duel without playing it
  };
}
