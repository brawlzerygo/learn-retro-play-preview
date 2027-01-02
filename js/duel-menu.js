/* The Duel screen (Zack, 2027-01-01; mock-ups: Featured 1 on computers, Four tabs on phones).
   Phones: Online, Computer, Gauntlet and Tournament are tabs joined to the top bar, each with only its own tiles; a mode played against the computer opens the formats as the next page. One page in place of four: the mode, the match
   and the format are picked here, then Pick your decks. Online, Standard, Gauntlet and Tournament are Featured. Standard, Rapid Retro and No Banlist share the format page; Online,
   Gauntlet and Tournament list what they have; Draft, Sealed and Random & Jank open their own first page. js/game.js starts everything (G). Look: css/duel-menu.css.
   Guard: tools/test_duel_menu.mjs */
import { ddKey, bindRanks } from './rankSelect.js?v=1277&b=1798868486';
const BIG = ['goat', 'edison'];   // the two big formats; the others follow in the order they were played
const PAGES = ['online', 'computer', 'standard', 'gauntlet', 'tourney', 'rapid', 'nobanlist'];
const PIC = n => `assets/duel/${n}.webp`, ART = { online: PIC('quick'), standard: PIC('standard'), tourney: PIC('cup'), rapid: PIC('rapid'), draft: PIC('draft'), sealed: PIC('sealed'), nobanlist: PIC('nobanlist'), random: PIC('random') };   // our own deck boxes, cards, coins and ranks (Zack, 2027-01-01)
const ROAD = 'assets/road/thumb-locals.webp', REALM = 'assets/adventure/start-web.webp';   // the Gauntlet shows its own maps (Zack, 2027-01-01)
const FEATURED = [['online', 'Online', 'i-globe'], ['standard', 'Standard', 'i-swords'], ['gauntlet', 'Gauntlet', 'i-bolt'], ['tourney', 'Tournament', 'i-trophy']];
const MORE = [['rapid', 'Rapid Retro', '4000 LP'], ['draft', 'Draft', 'Pick 1 of 3, cut to 40'], ['sealed', 'Sealed', 'Open 10 packs'], ['nobanlist', 'No Banlist', '3 of every card'], ['random', 'Random & Jank', 'Straight in']];
const TABS4 = [['online', 'Online', 'i-globe'], ['computer', 'Computer', 'i-swords'], ['gauntlet', 'Gauntlet', 'i-bolt'], ['tourney', 'Tournament', 'i-trophy']];   // phones
const SUB = { online: 'Ranked and rooms', standard: 'Duel the computer', gauntlet: 'Roguelike modes', tourney: '8 to 32 players' };
const MODE = { standard: 'Standard', rapid: 'Rapid Retro', nobanlist: 'No Banlist' };   // the title over a mode's formats
const LINE = { standard: 'against the computer, 8000 LP', rapid: 'against the computer, 4000 LP' };

export function mountDuelMenu(G) {
  const { esc } = G, host = document.getElementById('s-pick'), el = document.createElement('div'); let tab = null, f = null, was = '';
  el.className = 'du'; host.append(el);
  const ic = n => `<svg class="i" aria-hidden="true"><use href="#${n}"/></svg>`, art = (x, c = '') => `<i class="ar ${c}${/road|adventure|duel.cup/.test(x) ? ' px' : ''}" style="background-image:url(${typeof x === 'number' ? `assets/art/${x}.webp` : x})"></i>`;
  const formatPage = () => ['standard', 'rapid', 'nobanlist'].includes(tab), fmts = () => G.formats(), lp = () => tab === 'rapid' ? 4000 : tab === 'standard' ? 8000 : G.lp();
  let stay = false;   // Duel opens on Online every time (Zack, 2027-01-01); coming Back from something started here keeps your place
  /* a tile: a = what it does, x = { n: name, s: line, y: small line above, art, c: classes, cta: the words on its button } */
  const tile = (a, x) => `<button type="button" class="tl ${x.c || ''}" ${a}>${art(x.art, x.ac)}<span class="sh"></span>${x.on ? `<span class="ck">${ic('i-check')}</span>` : ''}<span class="tt">${x.y ? `<span class="y">${x.y}</span>` : ''}<b>${esc(x.n)}</b>${x.s ? `<small>${esc(x.s)}</small>` : ''}${x.cta ? `<span class="go">${x.cta}</span>` : ''}</span></button>`;
  const choices = () => {
    const n = +(self.__lrOnCount || 0), A = k => `data-go="${k}"`;
    if (tab === 'online') return { big: [[A('on:quick'), { n: 'Quick match', s: 'Duel the next player in your format.', y: n > 0 ? `<span>${n.toLocaleString('en-US')}</span> online now` : '', art: PIC('quickP'), cta: 'Play' }], ...(G.ranked ? [[A('on:ranked'), { n: 'Ranked', s: 'Win to climb. Every match is best of three.', art: PIC('rankedP'), cta: 'Play' }]] : [])],
      rest: [[A('on:create'), { n: 'Create a room', s: 'Send a friend the code', art: PIC('create') }], [A('on:join'), { n: 'Join a room', s: 'Enter a code', art: PIC('join') }], [A('on:live'), { n: 'Live duels', s: 'Watch other players', art: PIC('live') }], [A('on:friends'), { n: 'Friends', s: 'See who is online', art: PIC('friends') }]] };
    if (tab === 'gauntlet') return { big: [[A('gx:road'), { n: 'Road to Nationals', s: '10 duels from the Locals to Nationals.', art: ROAD, cta: 'Play' }], [A('gx:realm'), { n: 'Shadow Realm', s: 'Win duels and build your deck as you go.', art: REALM, c: G.realm ? '' : 'soon', cta: G.realm ? 'Play' : 'Coming soon' }]], rest: [] };
    return { big: [[A('tn:cup'), { n: 'Bracket', s: 'Win every round. 8 to 32 players.', art: PIC('cupP'), cta: 'Play' }], [A('tn:chips'), { n: 'Star Chips', s: 'Start with 2 star chips. Collect 10 to reach the finals.', art: PIC('chipsP'), cta: 'Play' }]],
      rest: [[A('tn:points'), { n: 'Points', s: 'Win points, then the top cut', art: PIC('points') }], [A('tn:draft'), { n: 'Draft tournament', s: 'Draft your deck first', art: PIC('draft') }]] };
  };
  const formatTiles = () => { const L = fmts(), one = (x, big) => [`data-f="${x.k}" aria-pressed="${x.k === f}"`, { n: x.name, s: big ? x.line : '', y: big ? G.when(x.k) : G.when(x.k).slice(-4), art: x.pic || x.art, ac: 'k-' + x.k, on: x.k === f, c: x.k === f ? 'sel' : '' }];
    return { big: BIG.map(k => L.find(x => x.k === k)).filter(Boolean).map(x => one(x, 1)), rest: L.filter(x => !BIG.includes(x.k)).map(x => one(x)) }; };
  const page = () => { const X = formatPage() ? formatTiles() : choices(), big = ([a, x]) => tile(a, { ...x, c: 'big ' + (x.c || '') }), small = ([a, x]) => tile(a, x);
    const match = ddKey('du-match', 'Match', G.match(), [['single', 'Single duel'], ['bo3', 'Best of three']]), go = '<button type="button" class="go" data-go="decks">Pick decks</button>';
    const name = esc((fmts().find(x => x.k === f) || {}).name || ''), line = tab === 'nobanlist' ? (lp() === 4000 ? 'with no banlist, 4000 LP' : 'with no banlist, 8000 LP') : LINE[tab];
    return `<div class="two">${X.big.map(big).join('')}</div>${X.rest.length ? `<div class="rs" style="--n:${X.rest.length}">${X.rest.map(small).join('')}</div>` : ''}${formatPage() ? `<div class="btm"><span class="wh"><b>${name}</b> <span>${line}</span></span>${match}${go}</div>` : ''}`; };
  /* phones: a tile is one big key; on the formats, the picked one holds Single and Best of 3 */
  const ptile = (a, n, s, x, c = '') => `<button type="button" class="tl ${c}" ${a}>${art(x)}<span class="sh"></span><span class="tt"><b>${esc(n)}</b>${s ? `<small>${esc(s)}</small>` : ''}</span></button>`, A = k => `data-go="${k}"`, M4 = k => `data-m="${k}"`, S4 = k => `data-m="${k}" data-step="1"`;
  const four = { online: () => [...(G.ranked ? [[A('on:quick'), 'Quick match', 'Duel the next player', PIC('quick')], [A('on:ranked'), 'Ranked', 'Win to climb', PIC('ranked')]] : [[A('on:quick'), 'Quick match', 'Duel the next player', PIC('quick')]]), 0, [A('on:create'), 'Create a room', '', PIC('create')], [A('on:join'), 'Join a room', '', PIC('join')], [A('on:live'), 'Live duels', '', PIC('live')], [A('on:friends'), 'Friends', '', PIC('friends')]],
    computer: () => [[S4('standard'), 'Standard', '8000 LP', ART.standard], [S4('rapid'), 'Rapid Retro', '4000 LP', ART.rapid], 0, [M4('draft'), 'Draft', '', ART.draft], [M4('sealed'), 'Sealed', '', ART.sealed], [S4('nobanlist'), 'No Banlist', '', ART.nobanlist], [M4('random'), 'Random & Jank', '', ART.random]],
    gauntlet: () => [[A('gx:road'), 'Road to Nationals', '10 duels from the Locals to Nationals', ROAD], [A('gx:realm'), 'Shadow Realm', G.realm ? 'Build your deck as you go' : 'Coming soon', REALM, G.realm ? '' : 'soon'], 0],
    tourney: () => [[A('tn:cup'), 'Bracket', 'Win every round', PIC('cup')], [A('tn:chips'), 'Star Chips', 'Collect 10 chips', PIC('chips')], 0, [A('tn:points'), 'Points', '', PIC('points')], [A('tn:draft'), 'Draft tournament', '', PIC('draft')]] };
  const fmtTile = (x, big) => { const on = x.k === f, d = `<span class="y">${big ? G.when(x.k) : G.when(x.k).slice(-4)}</span><b>${esc(x.name)}</b>`, bg = `${art(x.pic || x.art, 'k-' + x.k)}<span class="sh"></span>`, c = `tl ${big ? 'big' : 'sm'}${on ? ' sel' : ''}`;
    return on ? `<div class="${c}" data-f="${x.k}">${bg}<span class="tt">${d}<span class="sb"><button type="button" data-go="single">Single</button><button type="button" data-go="bo3">Best of 3</button></span></span></div>` : `<button type="button" class="${c}" data-f="${x.k}">${bg}<span class="tt">${d}</span></button>`; };
  const phone = () => { if (formatPage()) { const L = fmts(), R = L.filter(x => !BIG.includes(x.k)); return `<div class="pg fp${R.length === 5 ? ' n5' : ''}">${BIG.map(k => L.find(x => x.k === k)).filter(Boolean).map(x => fmtTile(x, 1)).join('')}<div class="sg">${R.map(x => fmtTile(x)).join('')}</div></div>`; }
    const L = four[tab](), i = L.indexOf(0), R = L.slice(i + 1);
    return `<div class="tb4" role="tablist">${TABS4.map(([k, n, i]) => `<button type="button" role="tab" aria-selected="${k === tab}" data-m="${k}"${k === tab ? ' class="on"' : ''}>${ic(i)}<span>${n}</span></button>`).join('')}</div><div class="pg">${L.slice(0, i).map(([a, n, s, x, c = '']) => ptile(a, n, s, x, 'big ' + c)).join('')}${R.length ? `<div class="sg">${R.map(([a, n, s, x]) => ptile(a, n, s, x, 'sm')).join('')}</div>` : ''}</div>`; };
  const html = m => m
    ? phone()
    : `<nav class="dunv dupn" aria-label="Ways to duel"><h4>Featured</h4>${FEATURED.map(([k, n]) => tile(`data-m="${k}"${k === tab ? ' aria-current="page"' : ''}`, { n, s: SUB[k], art: k === 'gauntlet' ? ROAD : ART[k], c: k === tab ? 'sel' : '' })).join('')}<h4>More modes</h4>${MORE.map(([k, n, s]) => `<button type="button" class="rw${k === tab ? ' on' : ''}" data-m="${k}"${k === tab ? ' aria-current="page"' : ''}><span class="th">${art(ART[k])}</span><span><b>${esc(n)}</b><small>${s}</small></span></button>`).join('')}${G.tut() ? `<div class="tut"><button type="button" data-go="tut">${ic('i-cap')}Try the tutorial</button><button type="button" data-go="tutx" aria-label="Hide this">${ic('i-x')}</button></div>` : ''}</nav><div class="dumm dupn">${page()}</div>`;
  function draw() {
    if (!tab) tab = 'online'; if (tab === 'computer' && !G.phone()) tab = 'standard'; const L = fmts(); if (!L.some(x => x.k === f)) { const c = G.lastFmt(); f = L.some(x => x.k === c) ? c : 'goat'; }
    const m = G.phone(), h = html(m); el.classList.toggle('m', m); self.lrDuelTitle = m && formatPage() ? MODE[tab] : ''; self.lrDuelBar?.(); if (h === was) return; was = h;
    const at = el.contains(document.activeElement) ? document.activeElement : null, q = at && ['data-m', 'data-f', 'data-go', 'data-filter-key'].filter(a => at.hasAttribute(a)).map(a => `[${a}="${at.getAttribute(a)}"]`)[0], y = el.scrollTop;
    el.innerHTML = h; el.scrollTop = y; if (q) el.querySelector(q)?.focus({ preventScroll: true });
  }
  const pick = k => { tab = k; G.mode(k === 'nobanlist' ? { rule: 'nobanlist' } : { rule: null, ...(k === 'standard' ? { lp: 8000 } : k === 'rapid' ? { lp: 4000 } : {}) }); draw(); };
  function go(k) {
    if (k === 'tut' || k === 'tutx') { document.querySelector(k === 'tut' ? '#tuChip' : '#tuChip .tux')?.click(); return draw(); }
    if (k === 'single' || k === 'bo3') { G.match(k); k = 'decks'; }
    if (k === 'decks') { if (!G.ready(f)) return G.none(); pick(tab); stay = true; return G.decks(f); }
    if (k === 'gx:realm' && !G.realm) return; stay = true; G.go(k);
  }
  el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.dataset.filterKey) return; const { m, f: k, go: g } = b.dataset;
    if (k) { f = k; G.tap(); return draw(); } if (g) { G.tap(); return go(g); } if (!m) return; G.tap(); if (PAGES.includes(m)) { const y = m !== tab; if (b.dataset.step) self.lrStep?.(); pick(m); if (b.dataset.step) el.scrollTop = 0; if (y) el.querySelector('.pg,.dumm')?.classList.add('in'); } else { stay = true; G.open(m); } });
  bindRanks(el, (k, v) => { G.tap(); G.match(v); draw(); });
  addEventListener('lr:show', e => { if (e.detail === 'title') stay = false; if (e.detail === 'pick') { if (!stay) tab = 'online'; stay = false; draw(); } }); addEventListener('lr:oncount', () => { if (host.classList.contains('on')) draw(); }); addEventListener('resize', () => { if (host.classList.contains('on')) draw(); });
  /* Back: from a mode's formats to Computer, and from a deck to the page it was picked on */
  (self.lrPlaces = self.lrPlaces || {}).pick = { get: () => tab || 'online', go(k) { if (PAGES.includes(k)) tab = k; stay = true; if (host.classList.contains('on')) pick(tab); else G.show(); } };
  return {
    page(k) { if (k && PAGES.includes(k)) { if (el.isConnected) { tab = k; stay = true; } } draw(); }, get tab() { return tab; }, get fmt() { return f; },
    /* computers: 1 to 9 pick a mode, left and right a format, Enter goes on */
    key(e) { const all = [...FEATURED, ...MORE], n = all[+e.key - 1]; if (n) { el.querySelector(`[data-m="${n[0]}"]`)?.click(); return true; } if (!formatPage()) return false;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { const o = [...el.querySelectorAll('[data-f]')].map(x => x.dataset.f), i = o.indexOf(f) + (e.key === 'ArrowLeft' ? -1 : 1); f = o[Math.max(0, Math.min(o.length - 1, i))]; G.tap(); draw(); return true; }
      if (e.key === 'Enter' && !el.contains(document.activeElement)) { go('decks'); return true; } return false; } };
}
