/* Collection's main page (Zack, 2026-12-31: "yes build it"; mock-up mockups/collection-redesign/2c): the menu on the left, your progress, what is new and what you
   are closest to in the middle, your cards on the right. Phones: your cards, new, the closest one, then the menu. The numbers come from js/collection.js; look: css/collection-home.css. */
const ICO = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const STALL = ICO('<path d="M4 3h16l2 6a3.33 3.33 0 0 1-6.67 0 3.33 3.33 0 0 1-6.66 0A3.33 3.33 0 0 1 2 9zM4 12v9h16v-9M9 21v-6h6v6"/>'), HOUSE = ICO('<path d="M3 11l9-8 9 8M5 9.500V21h5v-6h4v6h5V9.500"/>');
/* the card art behind an item, by its id. A sleeve or a board with none here shows its own picture. Guard: tools/test_collection_home.cjs (every file is there) */
const SKILL = { swordplay: 72989439, demolition: 53129443, cunning: 53582587, sorcery: 12580477, conjuring: 46986414, reflexes: 41420027, necromancy: 33420078, instinct: 70095154, fortitude: 32012841 };
const ART = { gold: 71625222, black: 46986414, blueeyes: 89631139, magician: 46986414, girl: 38033121, kuriboh: 40640057, reborn: 33420078, skull: 70781052, sangan: 26202165, marsh: 31305911, goat: 73915051, shield: 32012841, servant: 32274490, mokey: 27288416,
  jinzo: 77585513, bls: 5405694, jar: 33508719, toon: 89631139, buster: 78193831, stardust: 44508094, raigeki: 12580477, mirror: 44095762, rose: 73580471, slifer: 10000020, darkhole: 53129443, ced: 82301904, redeyes: 74677422, greed: 19613556, cyber: 70095154, ring: 53582587 };
const PLAIN = { badge: 71413901, title: 72989439, card: 74677422 };
export const artIds = () => [...new Set([...Object.values(SKILL), ...Object.values(ART), ...Object.values(PLAIN)])];
const url = s => new URL(s, document.baseURI).href, artOf = (kind, id, own) => { const n = id.startsWith('sk_') ? SKILL[id.slice(3)] : kind === 'coin' || kind === 'box' ? ART[id] : PLAIN[kind]; return url(n ? `assets/art/${n}.webp` : own || `assets/art/${ART.black}.webp`); };
export const KIND = { coin: 'Coin', box: 'Deck box', sleeve: 'Sleeve', board: 'Board', badge: 'Badge', title: 'Title', card: 'Player card' };
const PAGE = { coin: 'coins', box: 'boxes', sleeve: 'sleeves', board: 'boards', badge: 'badges', title: 'titles', card: 'cards' };
const NAME = { coin: n => `${n} coin`, box: n => `${n} deck box`, sleeve: n => `${n} sleeve`, board: n => `${n} board`, badge: n => `${n} badge`, title: n => `${n} title`, card: n => `${n} player card` };
const MINE = '<b>My cards</b>';
const num = n => n.toLocaleString('en-US'), of = (a, b) => `<em><b>${num(a)}</b>/${num(b)}</em>`, bar = p => `<i class="bar"><i style="width:${Math.max(0, Math.min(100, p))}%"></i></i>`;

/* ---------- since your last visit ---------- */
const SEEN = 'lrplay:collAt'; let from = null;   // when the visit before this one began; the same until you leave Collection
export function visit() { try { from = +localStorage.getItem(SEEN) || 0; localStorage.setItem(SEEN, String(Date.now())); } catch (e) { from = 0; } }
/* the five newest items, and how many of them came since the last visit (none on the very first one) */
export const latest = items => { const L = [...items].sort((a, b) => b.at - a.at).slice(0, 5); return { L, n: from ? items.filter(x => x.at > from).length : 0 }; };
/* the three locked items you are closest to. A skill counts once, with its next reward */
export const closest = items => { const had = new Set(); return items.filter(x => x.n > 0 && x.at < x.n).sort((a, b) => b.at / b.n - a.at / a.n || a.n - b.n).filter(x => !had.has(x.how) && had.add(x.how)).slice(0, 3); };

/* the menu on the left. Computers keep it beside every Collection page (Zack, 2026-12-31: "whenever you click on an item on the left, it should open it up in the main
   area"), with the open page marked; phones show it on the main page only. on: the page open, 'top' for the main page */
export function navHtml(d, on = 'top') {
  const { ic } = d, row = (k, pic, name, end = '') => `<button type="button"${k === on ? ' class="on" aria-current="page"' : ''} data-k="${k}"><span class="th">${pic}</span><span class="nm">${name}</span>${end}</button>`;
  return `<nav class="cxNav" aria-label="Collection">${row('top', HOUSE, 'Overview')}
      <h4>Cards</h4>${row('owned', '<img src="img/t/46986414.webp" alt="">', 'My cards', `<em>${num(d.cards)}</em>`)}${row('directory', ic('book'), 'Binders')}${row('packs', ic('box'), 'Packs', d.packs ? `<em class="dot">${num(d.packs)}</em>` : '')}${row('shop', STALL, 'Market')}${d.trade ? row('trade', ic('swap'), 'Trade') : ''}
      <h4>Items</h4>${d.kinds.map(([k, name, pic, a, b]) => row(k, pic, name, of(a, b))).join('')}</nav>`;
}
/* d: { bar, fan, cards, total, packs, trade, kinds: [[key, name, thumb, have, all]], items, near, esc, ic } */
export function homeHtml(d) {
  const { esc, ic } = d;
  const have = d.kinds.reduce((t, x) => t + x[3], 0), all = d.kinds.reduce((t, x) => t + x[4], 0), { L, n } = latest(d.items), fresh = n >= L.length, near = closest(d.near);
  const to = x => `data-k="item" data-to="${PAGE[x.kind]}" data-id="${esc(x.id)}"`;
  return `<div class="cxHome colx cH"><header class="tbHold"></header>${d.bar}<div class="cxIn">
    ${navHtml(d)}
    <main><section class="tot"><h3><span>${num(have)} of ${num(all)} items</span></h3>${bar(100 * have / (all || 1))}</section>
      <section><h3><span>${fresh ? 'New' : 'Latest'}</span>${fresh ? '<small>Since your last visit</small>' : n ? `<small>${n} new since your last visit</small>` : ''}</h3>
      <div class="nw">${L.map(x => `<button type="button" ${to(x)} style="--art:url(${esc(artOf(x.kind, x.id, x.pic))})"><span class="pic p-${x.kind}">${x.html || `<img src="${esc(x.pic)}" alt="">`}</span><b>${esc(x.name)}</b><small>${KIND[x.kind]}</small></button>`).join('')}</div></section>
      ${near.length ? `<section><h3><span>Almost yours</span></h3><div class="nr">${near.map(x => `<button type="button" ${to(x)} style="--art:url(${esc(artOf(x.kind, x.id, x.pic))})"><span class="pic p-${x.kind}">${x.html || `<img src="${esc(x.pic)}" alt="">`}</span><span class="tx"><b>${NAME[x.kind](esc(x.name))}</b><small>${x.how}</small>${bar(100 * x.at / x.n)}</span>${of(x.at, x.n)}</button>`).join('')}</div></section>` : ''}</main>
    <button type="button" class="cxHero" data-k="owned"><span class="cxFan" aria-hidden="true">${d.fan}</span><span class="ft"><span class="hct">${num(d.cards)} of ${num(d.total)}</span>${MINE}${bar(100 * d.cards / (d.total || 1))}<span class="cta cxBrowse"><span>View my cards</span> ${ic('next')}</span></span></button>
  </div></div>`;
}
