/* Gauntlet stops (v1.96): every stop on the road between duels. Card Shop, Arcade and Trader,
   built from game-design's approved mock-ups (mockups/gauntlet/screens-b) and notes/sessions/game-design/specs/gauntlet-gameplay.md.

   Card Shop merge (game-design's spec section 5, 2026-12-13; Zack: "card shop should be one option where you can buy cards/packs at once",
   "we shouldnt limit players, they can trade/buy/swap etc however much they want if they have the currency"):
     'shop' is the Card Shop: shelf singles, a pack, remove a card, restock and Scout, all on one screen. The first Card Shop visit of a
       run gives one pack free. 'pack', 'cut' (old saves) and 'scout' open the same Card Shop.
     Cut a card is no longer a stop (Zack, 2026-12-13: "that should be able to be done at the card shop"): the shop's Remove a card does it.
     'trader' is its own stop: the first swap of a visit is free, every later one costs TRADE Tickets, and his 3 offers change after each swap.
     'arcade' no longer ends with the Trader, and the player can roll again as often as Tickets allow.
     Nothing is capped: the only limits are Tickets and a legal deck (40 or more cards, copies within the banlist).

   Entry: initStops(env) once (js/game.js), then openStop(kind, run, done).
     kind  'shop' | 'pack' | 'arcade' | 'cut' | 'trader' | 'scout'.
     The stop draws over the stage (its own layer, #s-gstop, above the Gauntlet screen) and calls done(run, finished) when the player leaves.
     When kind is the road's current stop (here(run).s), leaving it calls next(run) before done (finished = true). The Map key leaves
     without finishing (finished = false), and the stop comes back as it was. Any other kind is a visit on its own and never moves the road.
   env: { R (js/gauntlet-run.js), FM, rec(f, id), name(f, id), art(id), tiers(f), limit(f, rec), zoom(f, id), seeDeck(run),
          deckName(run), fmtName(f), sfx(k), mobile() }.

   True randomness (Zack, 2026-12-12): every random result goes through R.rollOnce(run, '<stop>:<stop index>:<what>', fn), which rolls with
   crypto at that moment and saves it, so a reload never rerolls. What the player has done at a stop (bought, opened, bet) is saved in
   run.pend under 'st:' keys the same way. */
let E = null, RUN = null, KIND = '', ROADED = false, DONE = null, V = {}, CSS = false;
export function initStops(env) { E = env; }

/* Lucide icons (ISC; the notice is in index.html) */
const P = {
  check: '<path d="M20 6 9 17l-5-5"/>', lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  coins: '<circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18"/><path d="M7 6h1v4"/><path d="m16.71 13.88.7.71-2.82 2.82"/>',
  store: '<path d="m2 7 4.41-4.41A2 2 0 0 1 7.830 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"/><path d="M2 7h20"/><path d="M22 7v3a2 2 0 0 1-2 2a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 16 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 12 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 8 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 4 12a2 2 0 0 1-2-2V7"/>',
  swords: '<path d="M14.5 17.5 3 6V3h3l11.5 11.5"/><path d="m13 19 6-6M16 16l4 4M19 21l2-2"/><path d="M14.5 6.5 18 3h3v3l-3.5 3.5"/><path d="m5 14 4 4M7 17l-3 3M3 19l2 2"/>',
  deck: '<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
  dice: '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><path d="M16 8h.01"/><path d="M8 8h.01"/><path d="M8 16h.01"/><path d="M16 16h.01"/><path d="M12 12h.01"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/>',
  cut: '<circle cx="6" cy="6" r="3"/><path d="M8.12 8.12 12 12"/><path d="M20 4 8.12 15.88"/><circle cx="6" cy="18" r="3"/><path d="M14.8 14.8 20 20"/>',
  pack: '<path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"/><path d="M12 22V12"/><polyline points="3.29 7 12 12 20.71 7"/><path d="m7.5 4.27 9 5.15"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/>',
  target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  sparkles: '<path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z"/><path d="M20 2v4"/><path d="M22 4h-4"/><circle cx="4" cy="20" r="2"/>',
  eye: '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  swap: '<path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/>',
  leave: '<path d="m16 17 5-5-5-5"/><path d="M21 12H9"/><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>',
  chev: '<path d="m9 18 6-6-6-6"/>', heart: '<path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5"/>'
};
const I = (k, c = '') => `<svg class="gi ${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${P[k]}</svg>`;
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

/* ---------- data helpers ---------- */
const RAR = { C: ['Common', 'c'], R: ['Rare', 'r'], SR: ['Super Rare', 's'], UR: ['Ultra Rare', 'u'] }, RORD = ['C', 'R', 'SR', 'UR'];
const F = () => RUN.fmt, PH = () => !!E.mobile(), R = () => E.R;
const rc = id => E.rec(F(), id), nm = id => E.name(F(), id) || '?', IMG = id => E.art(id), ART = id => `assets/art/${id}.webp`;
const T = () => E.tiers(F()), rarOf = id => T().tier.get(String(id)) || 'C';
const rar = k => `<span class="sb-rar ${RAR[k][1]}">${RAR[k][0]}</span>`;
const kind = id => { const r = rc(id), k = r && r.k; return k === 'spell' ? 1 : k === 'trap' ? 2 : 0; };
/* a deck as it is shown: Monsters, Spells, Traps, each in the deck's own order with copies side by side */
const sortDeck = ids => { const at = new Map(); ids.forEach((id, i) => { if (!at.has(String(id))) at.set(String(id), i); }); return ids.slice().sort((a, b) => kind(a) - kind(b) || at.get(String(a)) - at.get(String(b))); };
const owned = id => RUN.deck.main.filter(x => String(x) === String(id)).length + RUN.side.filter(x => String(x) === String(id)).length;
/* no Rituals from the stops (Zack, 2026-12-13: "there should not be any rituals in the deck builds"); Relinquished comes only through the draft of a theme whose decks run it */
const ritOk = r => !(r.k === 'ritual' || r.sub === 'Ritual');
const canOwn = id => { const r = rc(id); return !!r && ritOk(r) && owned(id) < E.limit(F(), r); };
const sideRoom = () => R().SIDE_MAX - RUN.side.length;
const st = (k, def) => { const key = 'st:' + k; if (!(key in RUN.pend)) RUN.pend[key] = def; return RUN.pend[key]; };
const keep = () => R().save(RUN);
const SI = () => RUN.stop;                                     // the stop index the saved keys carry
const STG = ['Locals', 'Regionals', 'Nationals'], LVN = ['beginner', 'intermediate', 'advanced'], cap = s => s[0].toUpperCase() + s.slice(1);
const duelAt = i => R().ROAD.slice(0, i + 1).filter(r => r.d != null).length, DUELS = () => R().ROAD.filter(r => r.d != null).length;
const nextIdx = test => { for (let i = RUN.stop; i < R().ROAD.length; i++) if (R().ROAD[i].d != null && (!test || test(R().ROAD[i]))) return i; return -1; };
function oppAt(i) {   // the duelist at road index i: cast entry, their deck in this format, the level they play at
  if (i < 0) return null; const rd = R().ROAD[i], c = (self.GAUNTLET_CAST || [])[rd.d]; if (!c) return null;
  const dn = c.deck[F()], d = E.FM[F()].decks.find(x => x.name === dn), li = Math.max(0, LVN.indexOf(RUN.level)), lv = LVN[rd.boss ? li : Math.max(0, li - 1)];
  const main = d ? d.main.map(String) : [], ace = rc(c.ace) ? String(c.ace) : (main.filter(id => kind(id) === 0).sort((a, b) => main.filter(x => x === b).length - main.filter(x => x === a).length)[0] || main[0]);
  return { i, n: duelAt(i), name: c.name, first: (w => w[0] === 'Dr.' ? w.slice(0, 2).join(' ') : /^(Old|Big|Lil|Little|Young|Mr\.|Ms\.|Mrs\.)$/.test(w[0]) && w.length > 1 ? w[w.length - 1] : w[0])(c.name.split(' ')), title: c.title, quote: c.quote, deck: dn, main, level: cap(lv), ace, boss: !!rd.boss };
}
/* a random card of a rating the run can still take: this rating first, then the nearest ones */
function pull(r, used, test) { const t = T().main, at = RORD.indexOf(r), order = [at, at - 1, at + 1, at - 2, at + 2, at - 3, at + 3].filter(x => x >= 0 && x < 4);
  for (const o of order) { const c = t[RORD[o]].filter(id => !used.has(String(id)) && canOwn(id) && (!test || test(id))); if (c.length) { const id = String(R().pick(c)); used.add(id); return { id, r: RORD[o] }; } }
  return null; }

/* One card on the Pack Shop shelf answers the next boss. The answers are written per boss deck, from the cards' own text; a card the format's
   pool doesn't have (or the run can't take another copy of) is skipped, and with none left the shelf is 4 plain cards. */
const COUNTERS = {
  goat: {
    'Old Man Tetsu': [['Skill Drain', "Skill Drain negates the effects of face-up monsters, so his Monarchs' effects do nothing when they are Summoned."]],
    'Mirai Kurogane': [['Kycoo the Ghost Destroyer', 'Face-up Kycoo stops her banishing cards from the Graveyard, and her Chaos monsters need that.']],
    'Dr. Yoru Shinsei': [['Nobleman of Crossout', 'Nobleman of Crossout destroys a face-down monster and removes it from play, and his deck leans on Flip monsters.']] },
  edison: {
    'Old Man Tetsu': [['Royal Oppression', 'Royal Oppression lets you pay 800 Life Points to negate a Special Summon, and his Gladiator Beasts swap in by Special Summon.']],
    'Mirai Kurogane': [['Shadow-Imprisoning Mirror', 'Shadow-Imprisoning Mirror negates DARK monster effects that activate on the field or in the Graveyard, and every Blackwing is DARK.']],
    'Dr. Yoru Shinsei': [['Kycoo the Ghost Destroyer', 'Face-up Kycoo stops him banishing cards from the Graveyard, which shuts off Destiny HERO - Malicious.']] },
  pc: {
    'Old Man Tetsu': [['Pulling the Rug', 'Pulling the Rug negates an effect that activates when a monster is Normal Summoned, and that is every Monarch.'], ['Skill Drain', "Skill Drain negates the effects of face-up monsters, so his Monarchs' effects do nothing when they are Summoned."]],
    'Mirai Kurogane': [['Skill Drain', "Skill Drain negates the effects of face-up monsters, and that includes Destiny HERO - Diamond Dude's."]],
    'Dr. Yoru Shinsei': [['Pulling the Rug', 'Pulling the Rug negates an effect that activates when a monster is Normal Summoned, and that is every Monarch.'], ['Skill Drain', "Skill Drain negates the effects of face-up monsters, so his Monarchs' effects do nothing when they are Summoned."]] }
};
const byName = n => { const r = E.FM[F()].cards.find(c => c.n === n); return r ? String(r.id) : null; };
function counterFor(boss) { if (!boss) return null; for (const [n, tip] of (COUNTERS[F()] || {})[boss.name] || []) { const id = byName(n); if (id && canOwn(id)) return { id, tip }; } return null; }

/* ---------- frame (screens-b: the web header and run panel, the phone top bar, strip and button area) ---------- */
const key = (label, icon, cls = '', a = '', dis = false) => `<button class="k ${cls}${dis ? ' dis' : ''}"${a ? ` data-a="${a}"` : ''}${dis ? ' disabled' : ''}>${icon ? I(icon) : ''}${label}</button>`;
const cd = (id, cls = '', extra = '', attr = '') => `<div class="sb-cd ${cls}" style="background-image:url(${IMG(id)})" ${attr || `data-z="${id}"`}>${extra}</div>`;
const silh = (cls = '', face = '') => face ? `<div class="sb-silh face ${cls}" style="background-image:url(${face})"></div>` : `<div class="sb-silh ${cls}">${I('user')}</div>`;
/* faces (visual-design, OK'd by Zack): the duelists' from assets/gauntlet-faces, the Trader's and the Scout's with their stop pictures */
const FACE = n => `assets/gauntlet-faces/${String(n).toLowerCase().replace(/[^a-z]+/g, '-')}.png`, SFACE = n => `assets/gauntlet-art/stops/face-${n}.png`;
/* the stop's picture: web tops the right column, phones open the scroll with it; the Trader and the Scout wear their faces on it */
const STOPS = { shop: ['pack-shop', 'Card Shop'], scout: ['scout', 'Scout', 'scout'], arcade: ['arcade', 'Arcade'], trader: ['trader', 'Trader', 'trader'], pack: ['free-pack', 'Free pack'], cut: ['cut-a-card', 'Cut a card'] };
/* the inside of each stop (visual-design, Zack picked option 2 on 2026-12-13: "yeah i like 2"): the room as a dark backdrop and in the picture slot */
const INSIDE = { shop: 'card-shop', pack: 'card-shop', scout: 'card-shop', trader: 'trader', arcade: 'arcade' };
const banner = k => { const b = STOPS[k]; if (!b) return ''; const inn = k !== 'scout' && INSIDE[k]; return `<div class="sb-banner${inn ? ' inside' : ''}" style="background-image:url(${inn ? `assets/gauntlet-art/interiors/in-${inn}-banner.webp` : `assets/gauntlet-art/stops/stop-${b[0]}.png`})">${b[2] ? `<div class="sb-bface" style="background-image:url(${SFACE(b[2])})"></div>` : ''}<span class="sb-bn">${b[1]}</span></div>`; };
const tk = (n, cls = '') => `<span class="sb-tk ${cls}">${I('coins')}<b>${n}</b></span>`;
const runSub = () => { const i = nextIdx(); if (i < 0) return 'The last stop'; return KIND === 'shop' ? `Before duel ${duelAt(i)}` : `Duel ${duelAt(i)} of ${DUELS()} next`; };
const stageName = () => STG[(R().ROAD[Math.min(RUN.stop, R().ROAD.length - 1)] || {}).stage || 0];
const sideMini = (ids, big = false, fresh = -1) => `<div class="sb-sidepile${big ? ' big' : ''}"><div class="sb-sph">${big ? '<b>Side Deck</b>' : '<span class="gs-cap">Side Deck</span>'}<b>${ids.length} / ${R().SIDE_MAX}</b></div><div class="sb-spr">${ids.map((id, i) => `<i class="${i === fresh ? 'new' : ''}" style="background-image:url(${IMG(id)})" data-z="${id}"></i>`).join('')}${big ? '' : Array.from({ length: Math.max(0, 5 - ids.length) }, () => '<i class="e"></i>').join('')}</div></div>`;
const runPanel = () => `<div class="gstat sb-run">
    <div class="gs-top"><div><div class="gs-cap">Your run</div><div class="sb-stage"><b>${stageName()}</b><span>${runSub()}</span></div></div><div class="gs-pts">${I('coins')}<b>${RUN.tickets}</b><span>Tickets</span></div></div>
    <div class="gs-deck"><div class="gs-dn"><span class="gs-cap">Your deck · ${RUN.deck.main.length} cards</span><b>${esc(E.deckName(RUN))}</b></div><button class="k sm" data-a="deck">${I('deck')}See deck</button></div>
    ${sideMini(RUN.side)}</div>`;
const strip = () => `<div class="gstrip r6strip"><div class="gsm"><b>${runSub()}</b><span>${stageName()}</span></div><div class="gsp">${I('coins')}<b>${RUN.tickets}</b></div><button class="gsd" data-a="deck" aria-label="See your deck">${I('deck')}<b>${RUN.deck.main.length}</b></button></div>`;
const bg = ids => `<div class="menubg bc"><div class="xbg${PH() ? ' mm' : ''}" data-ids="">${ids.map((id, i) => `<div class="fm fm${i}" style="background-image:url(${ART(id)})"></div>`).join('')}<div class="ov"></div><div class="vg"></div></div></div><div class="lamp"></div>`;
const head = (title, crumb) => PH()
  ? `<div class="skh skp skr m sbhd"><div class="mh">${esc(title)}</div><div class="k sm ic" role="button" data-a="map" aria-label="Back to the map" style="position:absolute;left:14px;top:10px"><svg viewBox="0 0 24 24"><use href="#i-back"></use></svg></div></div>`
  : `<div class="skh skp skr sbhd"><div class="k" role="button" data-a="map" style="position:absolute;left:40px;top:34px"><svg viewBox="0 0 24 24"><use href="#i-back"></use></svg>Map</div><div style="position:absolute;left:190px;top:28px"><div class="mono" style="font-size:13px;letter-spacing:.2em;color:#ffb21f">HOME · DUEL · GAUNTLET · ${esc(crumb)}</div><div class="ttl">${esc(title)}</div></div>
      <div style="position:absolute;right:40px;top:34px;display:flex;gap:14px">${document.querySelector('#fsCorner') ? `<div class="k" role="button" data-c="#fsCorner"><svg viewBox="0 0 24 24"><use href="#i-full"></use></svg>Full screen<kbd>F</kbd></div>` : ''}<div class="k" role="button" data-c="#s-title .hk[data-go=settings]"><svg viewBox="0 0 24 24"><use href="#i-cog"></use></svg>Settings</div></div></div>`;
const BGS = { shop: [88240808, 71413901, 9596126], arcade: [74137509, 74137509, 74137509], scout: [25262697, 24317029, 57281778], trader: [33184167, 72989439, 31560081], pack: [72989439, 31560081, 71413901], cut: [78658564, 39168895, 47606319] };

/* ================= screens: each returns { title, crumb, main, side, go } ================= */
const SCR = {};

/* ---- Card Shop ---- */
const shopSt = () => st(`shop:${SI()}`, { n: 0, bought: [], last: null });
/* the run's free pack: at the first Card Shop the player visits (the old Free pack stop), once */
const freeSt = () => st('freepack', { at: null, used: false }), freeNow = () => { const f = freeSt(); return f.at === SI() && !f.used; };
const scoutSeen = o => !!o && st(`scout:${o.i}`, { seen: false }).seen;
function shelf() { const s = shopSt();
  return R().rollOnce(RUN, `shop:${SI()}:shelf:${s.n}`, () => { const used = new Set(), boss = oppAt(nextIdx(r => r.boss)), c = counterFor(boss), out = [], rs = R().shuffle(RORD);
    if (c) { used.add(c.id); const r = rarOf(c.id); out.push({ id: c.id, r, counter: boss.name, tip: c.tip }); const at = rs.indexOf(r); if (at >= 0) rs.splice(at, 1); else rs.pop(); }
    for (const r of rs) { const p = pull(r, used); if (p) out.push(p); }
    return out.sort((a, b) => RORD.indexOf(a.r) - RORD.indexOf(b.r)); }); }
const price = (p, a, bought) => bought ? `<div class="sb-pk done">${I('check')}Bought</div>` : p > RUN.tickets
  ? `<div class="sb-pkw"><div class="sb-pk off">${I('lock')}<b>${p}</b></div><small>Need ${p - RUN.tickets} more</small></div>`
  : `<div class="sb-pkw"><button class="sb-pk" data-a="${a}">${I('coins')}<b>${p}</b></button></div>`;
SCR.shop = () => { const s = shopSt(), sh = shelf(), PR = R().PRICES, boss = oppAt(nextIdx(r => r.boss)), ctr = sh.find(x => x.counter), toastOn = s.last != null && RUN.deck.main.length > R().MAIN;
  const slot = (x, i) => { const bought = s.bought.includes(i);
    return `<div class="sb-slot${bought ? ' bought' : ''}${x.counter ? ' ctr' : ''}">
      ${x.counter ? `<div class="sb-ctr">${I('target')}Counters ${esc(x.counter)}</div>` : ''}
      ${cd(x.id, '', bought ? `<div class="sb-stamp">${I('check')}Bought</div>` : '')}
      <div class="sb-si"><b>${esc(nm(x.id))}</b>${rar(x.r)}</div>${price(PR[x.r], 'buy:' + i, bought)}</div>`; };
  const free = freeNow(), opp = oppAt(nextIdx()), seen = scoutSeen(opp);
  const SERV = [free ? { ic: 'gift', n: 'Free pack', d: 'Your first Card Shop this run', p: 0, a: 'buypack', free: 1 } : { ic: 'pack', n: 'Buy a pack', d: `5 cards from ${E.fmtName(F())} Core`, p: PR.pack, a: 'buypack' },
    { ic: 'trash', n: 'Remove a card', d: RUN.deck.main.length > R().MAIN ? 'Cut one, no swap' : `Your deck is at ${R().MAIN}`, p: PR.remove, a: 'remove', off: RUN.deck.main.length <= R().MAIN },
    { ic: 'refresh', n: 'Restock the shelf', d: '4 new cards', p: PR.restock, a: 'restock' }];
  if (opp) SERV.push(seen ? { ic: 'eye', n: 'Scout', d: `${opp.first}'s deck, scouted`, p: 0, a: 'scoutsee', see: 1 } : { ic: 'eye', n: 'Scout', d: `See ${opp.first}'s full deck`, p: PR.scout, a: 'scout' });
  if (RUN.mode === 'casual' && RUN.lives < 3) SERV.push({ ic: 'heart', n: 'Second chance', d: 'One life back', p: PR.secondChance, a: 'life' });   // Casual only (spec section 5); shown once a life is lost
  const serv = v => `<div class="sb-serv${!v.free && !v.see && (v.p > RUN.tickets || v.off) ? ' dim' : ''}"><span class="sb-sic">${I(v.ic)}</span><div class="sb-svt"><b>${v.n}</b><small>${v.d}</small></div>${v.free ? `<div class="sb-pkw"><button class="sb-pk free" data-a="${v.a}">${I('gift')}<b>Free</b></button></div>` : v.see ? `<div class="sb-pkw"><button class="sb-pk see" data-a="${v.a}">${I('eye')}<b>See</b></button></div>` : v.off ? `<div class="sb-pkw"><div class="sb-pk off">${I('lock')}<b>${v.p}</b></div></div>` : price(v.p, v.a)}</div>`;
  const toast = toastOn ? `<div class="sb-toast">${I('check')}<div><b>Added ${esc(nm(s.last))}.</b><span>Choose a card to cut next.</span></div>${PH() ? '' : key('Choose a card to cut', 'cut', 'o', 'cutnext')}</div>` : '';
  const top = `<div class="sb-ph"><span class="sb-pic">${I('store')}</span><div><b>Card Shop</b><span>${esc(R().STAGES[(R().ROAD[RUN.stop] || {}).stage || 0])} · buy as much as your Tickets allow</span></div></div>`;
  return { title: 'Card Shop', crumb: 'CARD SHOP', cls: toastOn ? 'sbs-shop2' : '',
    main: `${top}${toast}<div class="gs-cap sb-cap">On the shelf</div><div class="sb-shelf">${sh.map(slot).join('')}</div>
      <div class="gs-cap sb-cap">Services</div><div class="sb-servs n${SERV.length}">${SERV.map(serv).join('')}</div>
      ${PH() ? '' : `<div class="sb-foot"><span>Tickets you don't spend carry to the next shop.</span>${key('Leave the shop', 'leave', '', 'leave')}</div>`}`,
    side: runPanel() + (boss ? `<div class="gnext sb-boss"><div class="gs-cap">Next boss · duel ${boss.n}</div><div class="sb-bossr">${silh('boss', FACE(boss.name))}<div><b>${esc(boss.name)}</b><small>${esc(boss.title)}</small><span>${esc(boss.deck)} · ${boss.level}</span></div></div>
      ${ctr ? `<div class="sb-tip">${I('target')}<p>${esc(ctr.tip)}</p></div>` : ''}</div>` : ''),
    go: toastOn ? `<div class="sb-two">${key('Skip', '', '', 'cutskip')}${key('Choose a card to cut', 'cut', 'o', 'cutnext')}</div>` : key('Leave the shop', 'leave', '', 'leave') };
};

/* ---- Scout (a Card Shop item: the shop's Scout row pays and opens this; Back returns to the shelf) ---- */
SCR.scout = () => { const o = oppAt(nextIdx()), seen = st(`scout:${o ? o.i : 0}`, { seen: false }), PR = R().PRICES;
  if (!o) return { title: 'Scout', crumb: 'CARD SHOP', main: `<div class="sb-ph"><span class="sb-pic">${I('eye')}</span><div><b>Scout</b><span>No duel is left to scout.</span></div></div>`, side: runPanel(), go: key('Back to the shop', 'store', '', 'cutback') };
  if (seen.seen) { const grp = (k, t) => { const ids = sortDeck(o.main.filter(i => kind(i) === k)); return ids.length ? `<div class="sb-grp"><div class="sb-gh"><b>${t}</b><span>${ids.length}</span></div><div class="sb-grid g${k}">${ids.map(i => cd(i)).join('')}</div></div>` : ''; };
    const cnt = {}; o.main.forEach(i => cnt[i] = (cnt[i] || 0) + 1); const mx = Math.max(...Object.values(cnt)), most = Object.keys(cnt).filter(i => cnt[i] === mx).slice(0, 4);
    return { title: `${o.first}'s deck`, crumb: 'CARD SHOP',
      main: `<div class="sb-dh">${silh('sm', FACE(o.name))}<div><b>${esc(o.name)}'s deck</b><span>${esc(o.deck)} · ${o.main.length} cards · scouted for ${PR.scout} Tickets</span></div>${PH() ? '' : key('Back to the shop', 'store', 'o', 'cutback')}</div>
        ${grp(0, 'Monsters')}${grp(1, 'Spells')}${grp(2, 'Traps')}
        ${mx > 1 ? `<div class="sb-grp sb-watch"><div class="sb-gh"><b>Most copies</b><span>${mx} each</span></div><div class="sb-wl">${most.map(i => `<div class="sb-w">${cd(i)}<b>${esc(nm(i))}</b><span>x${mx}</span></div>`).join('')}</div></div>` : ''}`,
      side: runPanel(), go: key('Back to the shop', 'store', 'o', 'cutback') }; }
  const poor = RUN.tickets < PR.scout, buy = key(`Scout for ${PR.scout}`, 'eye', 'o', 'scout', poor);
  return { title: 'Scout', crumb: 'CARD SHOP',
    main: `<div class="sb-scout"><div class="sb-opp big">${silh('', FACE(o.name))}<div class="sb-oppt"><div class="gs-cap">Next duel · ${o.n} of ${DUELS()}</div><b>${esc(o.name)}</b><small>${esc(o.title)}</small>
        <div class="sb-chips"><span>${esc(o.deck)}</span><span>${o.level}</span></div><q>${esc(o.quote)}</q></div>
        <div class="sb-ace"><span class="gs-cap">Ace</span>${cd(o.ace)}<b class="sb-acen">${esc(nm(o.ace))}</b></div></div>
      <div class="sb-offer"><span class="sb-oic">${I('eye')}</span><b>See ${esc(o.name)}'s deck</b><p>All ${o.main.length} cards, before the duel. Plan your Side Deck swaps around it.</p>
        <div class="sb-price">${tk(PR.scout, 'big')}<span>Tickets</span></div>${poor ? `<p class="sb-need">You need ${PR.scout - RUN.tickets} more Tickets.</p>` : ''}
        ${PH() ? '' : `<div class="sb-acts">${buy}${key('Back', '', '', 'cutback')}</div>`}</div></div>
      ${PH() ? '' : `<div class="sb-hid"><div class="gs-cap">${esc(o.first)}'s deck · ${o.main.length} cards, hidden until you scout</div><div class="sb-backs">${Array.from({ length: o.main.length }, () => '<i></i>').join('')}</div></div>`}`,
    side: runPanel(), go: `<div class="sb-two">${key('Back', '', '', 'cutback')}${buy}</div>` };
};

/* ---- Arcade (Graceful Dice): bet 25, 50 or 100. 1-2 lose the bet, 3-4 double it, 5 a Super Rare pick (the bet comes back), 6 triple.
   As many rolls as Tickets allow: each roll is its own round (a.n), with its own saved die and pick ---- */
const BETS = [25, 50, 100], pips = n => ({ 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] }[n]);
const dieH = (n, cls = '') => `<div class="sb-die ${cls}">${Array.from({ length: 9 }, (_, i) => `<i class="${pips(n).includes(i + 1) ? 'on' : ''}"></i>`).join('')}</div>`;
const arcSt = () => st(`arcade:${SI()}`, { n: 0, bet: null, paid: false, took: false });
const arcKey = w => { const n = arcSt().n || 0; return `arcade:${SI()}:${w}` + (n ? ':' + n : ''); };   // round 0 keeps the first build's keys
const net = (d, b) => d <= 2 ? -b : d <= 4 ? b : d === 5 ? 0 : 2 * b;
function arcSettle() { const a = arcSt(), k = arcKey('die'); if (a.bet == null || !(k in RUN.pend) || a.paid) return; RUN.tickets = Math.max(0, RUN.tickets + net(RUN.pend[k], a.bet)); a.paid = true; keep(); }
SCR.arcade = () => { arcSettle(); const a = arcSt(), d = RUN.pend[arcKey('die')] || 0, res = !!d && !V.rolling;
  if (!res && (V.bet == null || V.bet > RUN.tickets)) V.bet = [50, 25].find(b => b <= RUN.tickets) || null;
  const bet = res ? a.bet : V.bet, shown = bet || 50, row = d <= 2 ? 0 : d <= 4 ? 1 : d === 5 ? 2 : 3;
  const ROLLS = [[[1, 2], 'Lose the bet', 'lose', `−${shown}`], [[3, 4], 'Double it', 'win', `+${shown}`], [[5], 'A Super Rare pick', 'pick', 'Pick'], [[6], 'Triple it', 'win', `+${shown * 2}`]];
  const table = `<div class="sb-rolls"><div class="gs-cap">The roll</div>${ROLLS.map((r, i) => `<div class="sb-roll ${r[2]}${res && i === row ? ' hit' : ''}"><span class="sb-rn">${r[0].map(n => dieH(n, 'xs')).join('')}</span><b>${r[1]}</b>${res && i === row ? `<em>${I('check')}</em>` : `<i class="sb-out">${r[3]}</i>`}</div>`).join('')}<p class="sb-rnote">Amounts are for a ${shown} Ticket bet. Double and triple pay back your bet times 2 or 3. A 5 gives your bet back with the pick.</p></div>`;
  const bets = `<div class="sb-bets"><div class="gs-cap">${res ? 'Your bet' : 'Pick a bet'}</div><div class="sb-chipsrow">${BETS.map(b => `<button class="sb-bet${b === bet ? ' on' : ''}${(res && b !== bet) || (!res && b > RUN.tickets) ? ' dim' : ''}"${res || b > RUN.tickets || V.rolling ? ' disabled' : ` data-a="bet:${b}"`}>${I('coins')}<b>${b}</b></button>`).join('')}<button class="sb-bet skip${res ? ' dim' : ''}"${res || V.rolling ? ' disabled' : ' data-a="leave"'}>Skip</button></div></div>`;
  const say = V.rolling ? 'Here it goes...' : !res ? (bet ? 'Feeling lucky? Pick a bet, then roll.' : `You need ${BETS[0]} Tickets to play. Come back richer.`)
    : d <= 2 ? `A ${d}. The house keeps your bet. Better luck next stop.` : d <= 4 ? `A ${d}! Double your bet. Luck likes you today.` : d === 5 ? 'A 5! Pick a Super Rare, on the house.' : 'A 6! Triple. Spend it well.';
  const host = `<div class="sb-host"><div class="sb-hart" style="background-image:url(${ART(74137509)})"></div><div class="sb-hn"><b>Graceful Dice</b><span>runs the Arcade</span></div><div class="sb-bub">${say}</div></div>`;
  const n = net(d, a.bet || 0), pickLeft = res && d === 5 && !a.took, poor = RUN.tickets < BETS[0], again = cls => key('Roll again', 'dice', cls, 'again', poor);
  const resT = d <= 2 ? 'Bet lost.' : d <= 4 ? 'Doubled!' : d === 5 ? 'Super Rare pick!' : 'Tripled!';
  const center = res
    ? `<div class="sb-dstage">${dieH(d, 'big landed')}<div class="sb-res">${I('sparkles')}<div><b>Rolled ${d}. ${resT}</b><span>${d === 5 ? `Your ${a.bet} Tickets come back · ${a.took ? 'card taken' : 'pick 1 of 3'}` : `${tk((n > 0 ? '+' : '−') + Math.abs(n), n > 0 ? 'plus' : 'minus')} Tickets · now ${RUN.tickets}`}</span></div></div>${PH() ? '' : pickLeft ? key('Pick your card', 'sparkles', 'o sb-rollk', 'arcpick') : again('o sb-rollk')}</div>`
    : `<div class="sb-dstage">${dieH(V.face || 6, 'big tilt' + (V.rolling ? ' roll' : ''))}<span class="sb-dh2">${V.rolling ? 'Rolling...' : bet ? `Bet ${bet} Tickets, then roll` : 'Not enough Tickets to bet'}</span>${PH() ? '' : key('Roll', 'dice', 'o sb-rollk', 'roll', !bet || V.rolling)}</div>`;
  const out = res ? (pickLeft ? `<div class="sb-two">${again('')}${key('Pick your card', 'sparkles', 'o', 'arcpick')}</div>` : poor ? key('Leave the arcade', 'leave', 'o', 'leave') : `<div class="sb-two">${key('Leave', 'leave', '', 'leave')}${again('o')}</div>`) : null;
  return { title: 'Arcade', crumb: 'ARCADE',
    main: PH() ? `${host}${center}${bets}${table}` : `<div class="sb-arc">${host}<div class="sb-amid">${center}${bets}</div>${table}</div>${res ? `<div class="sb-foot"><span>${poor ? `You need ${BETS[0]} Tickets to roll again.` : 'Roll as many times as your Tickets allow.'}</span><div class="sb-acts">${pickLeft ? again('') : ''}${key('Leave the arcade', 'leave', poor && !pickLeft ? 'o' : '', 'leave')}</div></div>` : `<div class="sb-foot"><span>Optional. Skip and keep your Tickets.</span>${key('Leave the arcade', 'leave', '', 'leave', V.rolling)}</div>`}`,
    side: runPanel(), go: out || `<div class="sb-two">${key('Skip', '', '', 'leave', V.rolling)}${key('Roll', 'dice', 'o', 'roll', !bet || V.rolling)}</div>` };
};
function roll() { const a = arcSt(); if (V.rolling || a.bet != null || !V.bet || V.bet > RUN.tickets) return;
  a.bet = V.bet; keep(); const d = R().rollOnce(RUN, arcKey('die'), R().die);   // the bet, then the roll, are saved before anything is shown
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches; E.sfx('dice');
  if (still) return draw();
  V.rolling = true; V.face = 1 + Math.floor(Math.random() * 6); draw(); let n = 0;   // the faces shown while it tumbles are only a picture; the result is already saved
  const my = V, t = setInterval(() => { if (V !== my) return clearInterval(t); const f = document.querySelector('#s-gstop .sb-die.big'); n++;
    if (n < 16) { if (n === 7 || n === 12) E.sfx('place'); if (f) { let x; do x = 1 + Math.floor(Math.random() * 6); while (x === V.face); V.face = x; f.innerHTML = Array.from({ length: 9 }, (_, i) => `<i class="${pips(x).includes(i + 1) ? 'on' : ''}"></i>`).join(''); } return; }
    clearInterval(t); V.rolling = false; E.sfx(d <= 2 ? 'lose' : 'win'); draw(); }, 110); }

/* ---- pick 1 of 3 (the Trader's offer, and the Arcade's Super Rare pick), then choose the card that leaves ---- */
const TRADE = 25;   // Tickets per Trader swap after a visit's free first one (spec section 5)
const trSt = () => st(`trader:${SI()}`, { n: 0 }), trCost = () => trSt().n ? TRADE : 0;
const traderOffer = () => R().rollOnce(RUN, `trader:${SI()}:offer` + (trSt().n ? ':' + trSt().n : ''), () => { const used = new Set(); return R().shuffle(['SR', 'R', 'R']).map(r => pull(r, used)).filter(Boolean).sort((a, b) => RORD.indexOf(b.r) - RORD.indexOf(a.r)); });
const arcadeOffer = () => R().rollOnce(RUN, arcKey('pick'), () => { const used = new Set(); return [0, 1, 2].map(() => pull('SR', used)).filter(Boolean); });
const traderHead = () => `<div class="sb-ph">${silh('sm', SFACE('trader'))}<div><b>The Trader</b><span>${PH() ? `Take 1 of his 3 cards, give 1 back. ${trCost() ? `Each swap costs ${TRADE} Tickets.` : 'The first swap is free.'}` : 'He offers 3 cards. You give 1 back.'}</span></div><span class="sb-free">${trCost() ? `${TRADE} Tickets a swap` : 'First swap free'}</span></div>`;
const arcHead = () => `<div class="sb-ph"><span class="sb-pic">${I('sparkles')}</span><div><b>Super Rare pick</b><span>${PH() ? 'Graceful Dice lets you take 1 of 3. It swaps in for one of your cards.' : 'Graceful Dice lets you take 1 of 3.'}</span></div><span class="sb-free">${I('check')}Rolled a 5</span></div>`;
function offerScr(o) { const sel = V.pick;
  return { title: o.title, crumb: o.crumb,
    main: `${o.head()}${o.note ? `<div class="sb-note sb-tnote">${I(o.noteIc || 'check')}<span>${o.note}</span></div>` : ''}<div class="sb-step"><span>1</span>Pick the card you want</div>
      <div class="sb-offers">${o.cards.map((c, i) => `<div class="sb-of${i === sel ? ' on' : ''}" data-a="offer:${i}">${i === sel ? `<div class="sb-pickd">${I('check')}Picked</div>` : ''}${cd(c.id, '', '', 'data-zz="' + c.id + '"')}<div class="sb-si"><b>${esc(nm(c.id))}</b>${rar(c.r)}</div></div>`).join('')}</div>
      ${PH() ? '' : `<div class="sb-foot"><span>${o.next}</span><div class="sb-acts">${key(o.skipLab || 'Skip', '', '', o.skip)}${key('Next: pick your card', 'chev', 'o', 'offernext', sel == null || !!o.block)}</div></div>`}`,
    side: runPanel(), go: `<div class="sb-two">${key(o.skipLab || 'Skip', '', '', o.skip)}${key('Next: your card', 'chev', 'o', 'offernext', sel == null || !!o.block)}</div>` }; }
const deckGrid = (ids, sel, mark) => `<div class="sb-dgrid">${ids.map((id, i) => cd(id, i === sel ? 'sel' : '', i === sel ? `<div class="sb-mk">${I(mark)}</div>` : '', `data-a="dsel:${i}"`)).join('')}</div>`;
/* the swap step (trader2): the card you get, the card that leaves, your deck to choose from */
function swapScr(o) { const ids = sortDeck(RUN.deck.main), sel = V.dsel, out = sel != null ? ids[sel] : null, n = ids.length;
  return { title: o.title, crumb: o.crumb,
    main: `${o.head()}<div class="sb-swap"><div class="sb-sw"><span class="gs-cap">You get</span>${cd(o.get)}<b>${esc(nm(o.get))}</b></div><span class="sb-swi">${I('swap')}</span>
        <div class="sb-sw give"><span class="gs-cap">${o.giveCap}</span>${out != null ? cd(out) : '<div class="sb-cd sb-none"></div>'}<b>${out != null ? esc(nm(out)) : 'Pick a card below'}</b></div>
        ${PH() ? '' : `<div class="sb-acts col">${key(o.ok, 'swap', 'o', 'swapok', out == null)}${key('Back', '', '', 'swapback')}</div>`}</div>
      <div class="sb-step"><span>2</span>Pick one of your ${n} cards to ${o.verb}</div>${deckGrid(ids, sel, 'swap')}`,
    side: runPanel(), go: `<div class="sb-two">${key('Back', '', '', 'swapback')}${key(o.ok, 'swap', 'o', 'swapok', out == null)}</div>` }; }
SCR.trader = () => { const t = trSt(), cost = trCost(), poor = cost > RUN.tickets, cards = traderOffer();
  if (V.step === 'swap' && !poor && cards[V.pick]) return swapScr({ title: 'Trader', crumb: 'TRADER', head: traderHead, get: cards[V.pick].id, giveCap: 'You give', ok: cost ? `Confirm trade · ${cost}` : 'Confirm trade', verb: 'give' });
  const note = poor ? `Another swap costs ${TRADE} Tickets. You need <b>${cost - RUN.tickets} more</b>.` : V.traded ? `Traded. He put out 3 new cards. Each swap now costs <b>${TRADE} Tickets</b>.` : t.n ? `Each swap now costs <b>${TRADE} Tickets</b>. He has 3 new cards.` : '';
  return offerScr({ title: 'Trader', crumb: 'TRADER', head: traderHead, cards, note, noteIc: poor ? 'lock' : 'check', block: poor, skipLab: t.n ? 'Leave' : 'Skip',
    next: cost ? `Next you choose one of your cards to give him. This swap costs ${cost} Tickets.` : 'Next you choose one of your cards to give him. This swap is free.', skip: 'leave' }); };

/* ---- a pack from the Card Shop (the run's free one, or bought): 5 cards, swap any in, the rest go to the Side Deck ---- */
const packKey = () => `pack:${SI()}:${shopSt().packs || 0}`;
const packSt = () => st(packKey(), { in: [] });
const packCards = () => R().rollOnce(RUN, packKey() + ':cards', () => { const used = new Set(), foil = R().rint(6) === 0 ? 'UR' : 'SR';
  return ['C', 'C', 'C', 'R', foil].map(r => pull(r, used)).filter(Boolean); });
function packScr() { const cards = packCards(), p = packSt(), left = cards.filter((c, i) => !p.in.includes(i)).length, fit = Math.min(left, sideRoom()), paid = !shopSt().freeOpen, core = `${E.fmtName(F())} Core`;
  const note = !left ? 'Every card went into your deck.' : fit === left ? `Cards you don't swap in go to your Side Deck: <b>${RUN.side.length} → ${RUN.side.length + fit} of ${R().SIDE_MAX}</b>. Swap them in at any shop.`
    : `Your Side Deck has room for <b>${fit} of these ${left}</b> (${RUN.side.length} of ${R().SIDE_MAX} used). Swap in the ones you want most: the rest are left behind.`;
  const done = key(left ? 'Keep all in Side Deck' : 'Done', 'check', 'o', 'packdone');
  return { title: paid ? 'Your pack' : 'Free pack', crumb: 'CARD SHOP',
    main: `<div class="sb-ph"><span class="sb-pic">${I(paid ? 'pack' : 'gift')}</span><div><b>${paid ? 'Your pack' : 'Free pack'}</b><span>${esc(core)} · ${cards.length} cards, all yours</span></div><span class="sb-free">${I('check')}Opened</span></div>
      <div class="sb-packrow">${PH() ? '' : `<div class="sb-foil"><div class="sb-tear"></div><div class="sb-band">LEARN RETRO</div><div class="sb-fart" style="background-image:url(${ART(F() === 'goat' ? 72989439 : F() === 'edison' ? 73580471 : 47297616)})"></div><div class="sb-fname">${esc(core)}</div><div class="sb-fcode">LR-${F().toUpperCase()}-CORE</div></div>`}
        <div class="sb-pulls">${cards.map((c, i) => `<div class="sb-pull ${RAR[c.r][1]}">${cd(c.id)}<div class="sb-si"><b>${esc(nm(c.id))}</b>${rar(c.r)}</div>${p.in.includes(i) ? `<button class="k sm dis" disabled>${I('check')}In your deck</button>` : `<button class="k sm" data-a="swapin:${i}">${I('swap')}Swap in</button>`}</div>`).join('')}</div></div>
      <div class="sb-note">${I('deck')}<span>${note}</span></div>
      ${PH() ? '' : `<div class="sb-foot"><span>Swap in takes you to the cut step for that card.</span>${done}</div>`}`,
    side: runPanel(), go: done }; }
/* ---- the pack opening (Zack, 2026-12-13: "need a fun opening animation for packs in card shop"): the pack drops in and wobbles, tap it (or wait)
   and the top tears off, five cards slide out face down and flip one by one; the foil card shakes, glows and flips last with a burst (gold for an
   Ultra Rare). Tap anywhere after to see the pack screen; Skip any time. Once per pack (packSt().fx), off under reduced motion. Transform and opacity only. ---- */
function packFx() {
  const p = packSt(), sec = document.getElementById('s-gstop'); if (p.fx || !sec || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  p.fx = 1; keep(); const cards = packCards(), core = `${E.fmtName(F())} Core`, ph = PH(), art = ART(F() === 'goat' ? 72989439 : F() === 'edison' ? 73580471 : 47297616);
  const o = document.createElement('div'); o.className = 'sbpo' + (ph ? ' ph' : '');
  o.innerHTML = `<div class="po-dim"></div><button class="po-skip">Skip</button>
    <div class="po-pack"><div class="po-top"><div class="po-crimp"></div></div><div class="po-body"><div class="po-band">LEARN RETRO</div><div class="po-art" style="background-image:url(${art})"></div><div class="po-name">${core}</div><div class="po-code">LR-${F().toUpperCase()}-CORE</div><div class="po-shine"></div></div></div>
    <div class="po-cards">${cards.map((c, i) => `<div class="po-c r-${RAR[c.r][1]}" style="--i:${i}"><div class="po-in"><div class="po-back"></div><div class="po-face" style="background-image:url(${IMG(c.id)})"></div></div><div class="po-glow"></div><div class="po-rt">${RAR[c.r][0]}</div></div>`).join('')}</div>
    <div class="po-hint">Tap the pack to open it</div>`;
  sec.appendChild(o); const T = [], at = (ms, f) => T.push(setTimeout(f, ms)); let stage = 0;
  const end = () => { T.forEach(clearTimeout); o.classList.add('out'); setTimeout(() => o.remove(), 260); };
  const open = () => { if (stage) return; stage = 1; o.classList.add('tear'); E.sfx('flip');
    at(420, () => o.classList.add('spill')); at(1150, () => o.classList.add('fan'));
    let t = 1500; cards.forEach((c, i) => { const big = c.r === 'SR' || c.r === 'UR', el = o.querySelectorAll('.po-c')[i];
      if (big) { at(t, () => el.classList.add('shake')); t += c.r === 'UR' ? 1300 : 800; }
      at(t, () => { el.classList.add('flip'); E.sfx(c.r === 'UR' ? 'win' : big ? 'summon' : 'draw'); if (big) o.classList.add('burst-' + RAR[c.r][1]); }); t += big ? 700 : 330; });
    at(t + 200, () => { stage = 2; o.querySelector('.po-hint').textContent = PH() ? 'Tap to continue' : 'Click anywhere to continue'; o.classList.add('done'); }); };
  o.addEventListener('click', e => { e.stopPropagation(); if (e.target.closest('.po-skip') || stage === 2) return end(); if (e.target.closest('.po-pack')) open(); });
  at(2600, open);   // nobody tapped: open it anyway
}
/* ---- Cut a card (the Card Shop's Remove a card, and the cut after a shelf buy) ---- */
function cutScr(o) { const ids = sortDeck(RUN.deck.main), sel = V.dsel, id = sel != null ? ids[sel] : null, n = ids.length, can = n > R().MAIN, room = sideRoom() > 0;
  const copies = id != null ? ids.filter(x => String(x) === String(id)).length : 0;
  const selRow = id != null ? `<div class="sb-selrow">${cd(id)}<div><span class="gs-cap">Cutting</span><b>${esc(nm(id))}</b><small>${copies} ${copies === 1 ? 'copy' : 'copies'} in your deck. ${room ? 'This one goes to your Side Deck.' : 'Your Side Deck is full, so this one leaves the run.'}</small></div></div>` : '';
  const ok = lab => key(lab, 'cut', 'o', 'cutok', id == null || !can), skip = key(o.skipLab || 'Skip', '', '', o.skip);
  const sub = can ? `${o.cost} · your deck goes from ${n} to ${n - 1}` : `Your deck is at ${R().MAIN} cards, the fewest a deck can have`;
  return { title: o.title || 'Cut a card', crumb: o.crumb || 'CUT A CARD', cls: 'sbs-cut',
    main: `<div class="sb-ph"><span class="sb-pic">${I('cut')}</span><div><b>${o.title || 'Cut a card'}</b><span>${sub}</span></div>${PH() ? '' : `<div class="sb-acts">${skip}${ok(id != null ? `Cut ${esc(nm(id))}` : 'Cut a card')}</div>`}</div>
      ${PH() ? selRow : ''}<div class="sb-step"><span>1</span>${can ? 'Pick one card to remove' : 'Nothing to cut this time'}</div>${deckGrid(ids, can ? sel : null, 'cut')}${PH() ? '' : selRow}
      ${PH() && can ? `<div class="sb-note">${I('deck')}<span>${room ? `The cut card goes to your Side Deck: <b>${RUN.side.length} → ${RUN.side.length + 1} of ${R().SIDE_MAX}</b>.` : 'Your Side Deck is full. The cut card leaves the run.'}</span></div>` : ''}`,
    side: runPanel() + `<div class="gnext sb-cutside"><div class="gs-cap">After the cut</div>${sideMini(id != null && room ? [...RUN.side, id] : RUN.side, true, id != null && room ? RUN.side.length : -1)}
      <p>${room ? 'The card you cut waits in your Side Deck. Swap it back in at any shop.' : 'Your Side Deck is full, so a card you cut now leaves the run.'}</p></div>`,
    go: `<div class="sb-two">${skip}${ok('Cut this card')}</div>` }; }

/* which screen is up: a stop's own, or one of its sub-steps */
function view() {
  if (KIND === 'shop') { if (V.step === 'pack') return packScr();
    if (V.step === 'swap') return swapScr(V.swap);
    if (V.step === 'cut') return cutScr(V.cut);
    if (V.step === 'scout') return SCR.scout();
    return SCR.shop(); }
  if (KIND === 'arcade') { if (V.step === 'offer') return offerScr({ title: 'Arcade', crumb: 'ARCADE', head: arcHead, cards: arcadeOffer(), next: 'Next you choose the card it replaces. That card goes to your Side Deck.', skip: 'offerback' });
    if (V.step === 'swap') return swapScr({ title: 'Arcade', crumb: 'ARCADE', head: arcHead, get: arcadeOffer()[V.pick].id, giveCap: 'You cut', ok: 'Confirm swap', verb: 'take out' });
    return SCR.arcade(); }
  return (SCR[KIND] || SCR.shop)(); }

/* ---------- drawing ---------- */
function css() { if (CSS) return; CSS = true; const v = (import.meta.url.match(/\?v=[\w.]+/) || [''])[0];
  if (!document.querySelector('link[data-gstops]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'css/gauntlet-stops.css' + v; l.dataset.gstops = '1'; document.head.appendChild(l); } }
function draw() { const v = view(), stage = document.getElementById('stage'); let sec = document.getElementById('s-gstop');
  const fresh = !sec;
  if (!sec) { sec = document.createElement('section'); sec.id = 's-gstop'; sec.className = 'screen on'; const under = document.getElementById('s-gauntlet'); if (under && under.parentNode === stage) under.after(sec); else stage.appendChild(sec); }
  const keepY = sec.dataset.sbk === KIND + ':' + (V.step || '') ? (sec.querySelector('.pm-scroll,.sb-main') || {}).scrollTop : 0;
  sec.classList.add('skrun', 'gmap'); sec.dataset.step = PH() ? 'pools' : 'map'; sec.dataset.sbk = KIND + ':' + (V.step || ''); sec.dataset.inside = INSIDE[KIND] || '';
  const face = KIND === 'shop' && V.step === 'scout' ? 'scout' : KIND;   // the Scout's page inside the Card Shop wears the Scout's picture
  const cls = `sbx sbxB sbk-${face} ${v.cls || ''}`, bgs = bg(BGS[face] || BGS.shop), pic = banner(face);
  sec.innerHTML = PH()
    ? `${bgs}<div class="skh ${cls} pm"><div class="pm-top">${strip()}</div><div class="pm-scroll sb-ps" id="pmScroll">${pic}${v.main}</div><div class="pm-go">${v.go}</div></div>${head(v.title, v.crumb)}`
    : `${bgs}${head(v.title, v.crumb)}<div class="skh ${cls}"><div class="sb-main">${v.main}</div><div class="sbx-side">${pic}${v.side}</div></div>`;
  if (keepY) { const sc = sec.querySelector('.pm-scroll,.sb-main'); if (sc) sc.scrollTop = keepY; }
  if (!sec.dataset.sbw) { sec.dataset.sbw = '1'; sec.addEventListener('click', onClick); }
  if (fresh) walkIn(sec); }
/* the walk-in (visual-design's WALK-IN.md, Zack 2026-12-13: "Walk-in only"): a new stop opens on its room at full brightness with a name plate,
   then after about a second the panel and header slide up and the wash fades in. A click, tap or key skips it; reduced motion skips it. */
const PLATE = { 'card-shop': ['Riverside Mall', 'Card Shop'], trader: ['Take 1 of his 3 cards, give 1 back', 'The Trader'], arcade: ['Graceful Dice runs the tables', 'Arcade'] };
function walkIn(sec) {
  const inn = INSIDE[KIND], pl = PLATE[inn]; if (!pl || KIND === 'scout' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  /* start hidden with no transition, so the panel never slides down first (Zack, 2026-12-13: "needs to start hidden then slide up") */
  sec.classList.add('wnt', 'walkin'); void sec.offsetHeight; requestAnimationFrame(() => sec.classList.remove('wnt')); const d = document.createElement('div'); d.className = 'sbplate'; d.innerHTML = `<small>${pl[0]}</small><b>${pl[1]}</b>`; sec.appendChild(d);
  let t = 0, ended = false; const go = () => { if (ended) return; ended = true; clearTimeout(t);   /* ends once, always lets taps through again (a redraw that reset the class left the tap blocker on: Zack, 2026-12-13 "cant click any options on arcade screen") */ sec.classList.remove('walkin'); sec.classList.add('walked'); setTimeout(() => sec.classList.remove('walked'), 700); d.classList.add('out');
    setTimeout(() => d.remove(), 400); removeEventListener('keydown', key, true); sec.removeEventListener('pointerdown', tap, true); };
  const key = e => { e.preventDefault(); e.stopPropagation(); go(); }, tap = e => { e.preventDefault(); e.stopPropagation(); go(); };
  addEventListener("keydown", key, true); sec.addEventListener("pointerdown", tap, true); t = setTimeout(go, 2200);   // 2.2 s so the room can be seen (Zack, 2026-12-13: "longer time once entering checkpoint")
}
/* the stop's layer comes off the stage and the caller hears about it: finished is true once the road has moved on */
function close(finished) { const run = RUN, d = DONE, sec = document.getElementById('s-gstop'); V = {}; RUN = null; DONE = null; if (sec) sec.remove(); if (d) d(run, !!finished); }
const go = (step, more) => { V = Object.assign({ bet: V.bet }, more || {}, { step }); draw(); };

/* ---------- actions ---------- */
/* Leaving the road's current stop moves the road on. A stop opened by name that isn't the road's current stop leaves the road alone.
   (The first build ran the shop on into Scout and the Arcade into the Trader; Scout now lives in the Card Shop and the Trader is its own stop.) */
const norm = k => k === 'pack' || k === 'scout' || k === 'cut' ? 'shop' : k;
const roadKind = () => norm((R().here(RUN) || {}).s);   // at a fork, the side the player took
function leave() { const run = RUN, fin = ROADED && roadKind() === KIND; V = {}; if (fin) R().next(run); close(fin); }
function cutCard(id) { if (RUN.deck.main.length <= R().MAIN) return false; const side = sideRoom() > 0; if (!R().removeCard(RUN, id)) return false; if (side) R().toSide(RUN, id); return true; }
/* a new card goes into the Main Deck and the chosen card comes out: to the Side Deck (take and swap), or away for good (the Trader keeps it) */
function swapIn(inId, outId, gone) { R().addCard(RUN, inId, outId); if (!gone && sideRoom() > 0) R().toSide(RUN, outId); }
function onClick(e) { const z = e.target.closest('[data-z]'), t = e.target.closest('[data-a]'); if (!RUN) return;
  const c = e.target.closest('[data-c]'); if (c) { const x = document.querySelector(c.dataset.c); if (x) x.click(); return; }   // the header's Full screen and Settings keys press the game's own, like every skin header
  if (!t || (z && t.contains(z) && !t.matches('.sb-of'))) { if (z) E.zoom(F(), z.dataset.z); return; }
  if (t.disabled) return; const [a, arg] = t.dataset.a.split(':'), n = +arg, PR = R().PRICES;
  if (a === 'map') return close(false);
  if (a === 'deck') return E.seeDeck(RUN);
  if (a === 'leave') { if (KIND === 'shop') finishPack(); return leave(); }
  E.sfx('click');
  /* Card Shop */
  if (a === 'buy') { const s = shopSt(), x = shelf()[n]; if (!x || s.bought.includes(n) || !canOwn(x.id) || !R().spend(RUN, PR[x.r])) return draw(); s.bought.push(n); s.last = x.id; R().addCard(RUN, x.id); return draw(); }
  if (a === 'cutnext') return go('cut', { cut: { title: 'Cut a card', crumb: 'CARD SHOP', cost: 'After your buy', skip: 'cutback', skipLab: 'Back' } });
  if (a === 'cutskip') { shopSt().last = null; keep(); return draw(); }
  if (a === 'cutback') return go('main');
  if (a === 'remove') { if (RUN.tickets < PR.remove || RUN.deck.main.length <= R().MAIN) return; return go('cut', { cut: { title: 'Remove a card', crumb: 'CARD SHOP', cost: `${PR.remove} Tickets`, skip: 'cutback', skipLab: 'Back', pay: PR.remove } }); }
  if (a === 'restock') { if (!R().spend(RUN, PR.restock)) return draw(); const s = shopSt(); s.n++; s.bought = []; s.last = null; keep(); return draw(); }
  if (a === 'life') { if (RUN.mode !== 'casual' || RUN.lives >= 3 || !R().spend(RUN, PR.secondChance)) return draw(); RUN.lives++; keep(); return draw(); }
  if (a === 'buypack') { const free = freeNow(); if (!free && !R().spend(RUN, PR.pack)) return draw(); if (free) freeSt().used = true;
    const s = shopSt(); s.packs = (s.packs || 0) + 1; s.open = true; s.freeOpen = free; keep(); go('pack'); return packFx(); }
  /* packs */
  if (a === 'swapin') { return go('swap', { pick: n, swap: { title: 'Your pack', crumb: 'CARD SHOP', head: () => `<div class="sb-ph"><span class="sb-pic">${I('pack')}</span><div><b>Swap it in</b><span>The card you take out goes to your Side Deck.</span></div></div>`, get: packCards()[n].id, giveCap: 'You cut', ok: 'Confirm swap', verb: 'take out' } }); }
  if (a === 'packdone') { finishPack(); return go('main'); }
  /* Scout */
  if (a === 'scout') { const o = oppAt(nextIdx()); if (!o) return draw(); if (!scoutSeen(o)) { if (!R().spend(RUN, PR.scout)) return draw(); st(`scout:${o.i}`, { seen: false }).seen = true; keep(); } return go('scout'); }
  if (a === 'scoutsee') return go('scout');
  /* Arcade */
  if (a === 'bet') { V.bet = n; return draw(); }
  if (a === 'roll') return roll();
  if (a === 'again') { const x = arcSt(); if (V.rolling || !x.paid || RUN.tickets < BETS[0]) return draw(); x.n = (x.n || 0) + 1; x.bet = null; x.paid = false; x.took = false; keep(); V = {}; return draw(); }
  if (a === 'arcpick') return go('offer');
  if (a === 'offerback') return go('main');
  /* offers and the deck grid */
  if (a === 'offer') { if (e.target.closest('[data-zz]') && V.pick === n) return E.zoom(F(), e.target.closest('[data-zz]').dataset.zz); V.pick = n; return draw(); }
  if (a === 'offernext') { if (V.pick == null) return; return go('swap', { pick: V.pick }); }
  if (a === 'dsel') { V.dsel = V.dsel === n ? null : n; return draw(); }
  if (a === 'swapback') { if (KIND === 'shop') return go('pack'); return go(KIND === 'arcade' ? 'offer' : 'main', { pick: V.pick }); }
  if (a === 'swapok') { const ids = sortDeck(RUN.deck.main), out = V.dsel != null ? ids[V.dsel] : null; if (out == null) return;
    if (KIND === 'trader') { const c = traderOffer()[V.pick], cost = trCost(); if (!c || (cost && !R().spend(RUN, cost))) return go('main'); swapIn(c.id, out, true); trSt().n++; keep(); return go('main', { traded: true }); }
    if (KIND === 'arcade') { const c = arcadeOffer()[V.pick]; swapIn(c.id, out); arcSt().took = true; keep(); return go('main'); }
    const c = packCards()[V.pick]; swapIn(c.id, out); packSt().in.push(V.pick); keep(); return go('pack'); }
  if (a === 'cutok') { const ids = sortDeck(RUN.deck.main), id = V.dsel != null ? ids[V.dsel] : null; if (id == null) return;
    const c = V.cut || {}; if (c.pay && !R().spend(RUN, c.pay)) return go('main'); cutCard(id); shopSt().last = null; keep(); return go('main'); }
}
/* a pack's cards that were not swapped in go to the Side Deck while it has room; this runs once per pack */
function finishPack() { const k = 'st:' + packKey(); if (!(k in RUN.pend) && !((packKey() + ':cards') in RUN.pend)) return; const p = packSt(); if (p.done) return;
  const cards = RUN.pend[packKey() + ':cards'] || []; cards.forEach((c, i) => { if (!p.in.includes(i) && sideRoom() > 0) R().toSide(RUN, c.id); }); p.done = true; shopSt().open = false; keep(); }

export function openStop(kind, run, done) { if (!E || !run) return null; css(); RUN = run; DONE = typeof done === 'function' ? done : null; V = {};
  const rk = roadKind(); KIND = STOP_KINDS.includes(kind) ? norm(kind) : rk || 'shop'; ROADED = KIND === rk;
  if (KIND === 'shop') { const f = freeSt(); if (f.at == null) { f.at = SI(); keep(); }   // the run's first Card Shop carries the free pack
    if (shopSt().open) V.step = 'pack';   // a reload with a pack still open comes back to it
    else if (kind === 'scout') V.step = 'scout'; }
  draw(); return document.getElementById('s-gstop'); }
export const STOP_KINDS = ['shop', 'pack', 'arcade', 'cut', 'trader', 'scout'];
