/* My cards and Market (approved pictures 2026-12-22, mockups/my-cards; Zack: "we should also redesign the all cards and market screens, theyre not
   very intuitive"). Tabs over a list, with the chosen card's page beside it on computers and in a sheet on phones. This file only draws and picks:
   js/cards.js keeps the collection, and every key here (data-do, data-lib) runs the same buying, trading and binder code as before. */
import {tokens,isToken} from './prints/token-set.js?v=1277&b=1798868486';
import { choices, artCost, artBase, artTop, unlocked } from './card-art.js';
import { isChibi } from './art-catalog.js';
import { canonical, marketRank, ranks } from './prints/pool.js?v=1277&b=1798868486';
import { cost, tradeValue, tradeLimit, tradeBlock, legacyCard, keptCopies } from './card-rewards.js?v=1277&b=1798868486';
import { finishGrid, hand } from './prints/finish.js?v=1277&b=1798868486';
import { ddKey, bindRanks, dismissRanks } from './rankSelect.js?v=1277&b=1798868486';
import { ic } from './panes.js?v=1277&b=1798868486';
import { FORMATS, fmtName } from './formats.js?v=1277&b=1798868486';
import { lock, protectKey } from './pack-trade.js?v=1277&b=1798868486';

const TONE = ['#ecd9bc', '#71e3da', '#c89afa', '#ffca63', '#c8efff'], FMTS = [['all', 'All'], ...FORMATS.map(f => [f, f === 'goat' ? 'GOAT' : fmtName(f)])];
const TK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2ZM13 5v2M13 17v2M13 11v2"/></svg>';
const BOOK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 7v14M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/></svg>';
const CK = '<span class="mc-ck" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg></span>';
const num = n => n.toLocaleString('en-US'), tk = n => `<span class="mc-tk">${TK}${num(n)}</span>`, plain = t => t.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, '');
const RAR = [[-1, 'All'], ...ranks.map((r, i) => [i, r])];

// how much a card is played: its share of each format's deck lists already in the game
let share = null;
const madeBy = new Map([...tokens.values()].map(t => [t.id, t.by]));   // a token is played as much as the card that makes it
function playedIn(f) {
  if (!share) { share = {};
    for (const [k, F] of Object.entries(self.FORMATS || {})) { const m = share[k] = new Map(), L = (F.decks || []).flatMap(d => d.versions || [d]).filter(d => d.main);
      for (const d of L) for (const id of new Set([...d.main, ...d.extra || [], ...d.side || []].map(canonical))) m.set(id, (m.get(id) || 0) + 1 / L.length); } }
  const of = id => f === 'all' ? Object.values(share).reduce((n, m) => n + (m.get(id) || 0), 0) : share[f]?.get(id) || 0;
  return id => madeBy.has(id) ? Math.max(...madeBy.get(id).map(of)) : of(id);
}

/* X: { G, page, esc, info, thumb, cards() (every card, A to Z), filed(k), wears(k), look() ('owned' | 'market' | ''), s, detail, confirm, scroll, sort, saveSort(v) } */
export function myCards(X) {
  const { G, esc, info } = X, M = G.MOBILE, SIZE = M ? 30 : 42, $ = q => X.page.querySelector(q);
  const mine = { tab: 'all', q: '', rar: -1, fmt: 'all', show: 'all', page: 0 };
  const mk = { tab: null, up: { q: '', deck: null, rar: -1, sort: 'deck', page: 0 }, all: { q: '', rar: -1, fmt: 'all', deck: -1, sort: 'played', page: 0 }, alt: { q: '', rar: -1, fmt: 'all', deck: -1, show: 'all', sort: 'played', page: 0 }, tok: { q: '', rar: -1, fmt: 'all', deck: -1, sort: 'played', page: 0 } };
  // tokens: their own tab in both places. In All they sit with your other cards; Browse sells cards only.
  const tok = () => (owned() ? mine.tab : mk.tab) === 'tok', maker = id => { const n = madeBy.get(id).map(v => info(v + '.0').name).filter(v => v !== 'Card'); return n.length > 2 ? `${n[0]} and ${n.length - 1} more` : n.join(' and '); };
  let rows = [], last = null, sheet = null, decks = [], release = null, sel = null;   // sel: the cards picked to protect together (a player's idea, I-2842, 2026-12-28)
  const kept = new Map(), owned = () => X.look() === 'owned', st = () => owned() ? mine : mk[mk.tab];
  const loadDecks = () => { decks = G.marketDecks().sort((a, b) => Number(b.favorite) - Number(a.favorite) || a.name.localeCompare(b.name)); };
  const has = k => X.s.owned[k] || 0, group = id => choices(id) || [id];
  const best = id => { for (let r = 4; r > 0; r--) if (group(id).some(x => has(canonical(x) === id ? id + '.' + r : x + '.' + r))) return r; return 0; };
  const nextUp = id => Math.min(marketRank(id), best(id) + 1);
  const zones = d => [...d.main || [], ...d.extra || [], ...d.side || []].map(canonical), inDecks = id => decks.filter(d => zones(d).includes(id));
  const named = (q, id) => { const n = plain(info(id + '.0').name); return q.split(/\s+/).map(plain).filter(Boolean).every(w => n.includes(w)); };
  const spares = () => { const saved = G.marketDecks(); let n = 0, worth = 0; for (const [k, c] of Object.entries(X.s.owned)) if (c > 1) { const x = Math.max(0, Math.min(tradeLimit(X.s, k, saved), c - 1)); n += x; worth += x * tradeValue(info(k).r); } return { n, worth }; };

  /* ---------- the lists ---------- */
  function ownedRows() {
    const S = X.s, o = mine, alpha = (a, b) => info(a).name.localeCompare(info(b).name, 'en', { numeric: true, sensitivity: 'base', ignorePunctuation: true }) || info(b).r - info(a).r;
    const keys = [...new Set([...(S.recent || []), ...Object.keys(S.owned)])].filter(k => { if (!(has(k) > 0)) return false; const c = info(k), alt = c.scan !== c.id;
      return (o.tab !== 'spares' || has(k) > 1 && keptCopies(X.s, k) < has(k)) && (o.tab !== 'alt' || alt) && (o.tab !== 'tok' || isToken(c.id)) && (o.rar < 0 || c.r === o.rar) && (o.fmt === 'all' || X.formats(c.id)[o.fmt]) && named(o.q, c.id)
        && (o.show === 'all' || o.tab === 'tok' || (o.show === 'original' ? !alt : o.show === 'legacy' ? legacyCard(k) : o.show === 'filed' ? !!X.filed(k) : !X.filed(k))); });
    const by = { rare: (a, b) => info(b).r - info(a).r || alpha(a, b), common: (a, b) => info(a).r - info(b).r || alpha(a, b), name: alpha, copies: (a, b) => has(b) - has(a) || alpha(a, b) }[X.sort]; if (by) keys.sort(by);
    // the same card's other rarities and arts sit right after it, rarest first in Newest and Name order
    const g = new Map(); for (const k of keys) { const id = artBase(k.split('.')[0]); g.has(id) ? g.get(id).push(k) : g.set(id, [k]); }
    if (X.sort === 'recent' || X.sort === 'name') for (const v of g.values()) v.sort((a, b) => info(b).r - info(a).r || info(a).scan - info(b).scan);
    return [...g.values()].flat();
  }
  const deckOf = v => v === -2 ? decks : decks[v] ? [decks[v]] : [];
  function marketRows() {
    const o = st(), out = [];
    if (mk.tab === 'up') {
      for (const id of new Set(deckOf(o.deck).flatMap(zones))) { if (!X.known(id) || !named(o.q, id)) continue; const b = best(id), r = o.rar < 0 ? b + 1 : o.rar; if (r > marketRank(id) || has(id + '.' + r) >= 3) continue; out.push(id + '.' + r); }
      if (o.sort === 'price') out.sort((a, b) => info(a).r - info(b).r); else if (o.sort === 'dear') out.sort((a, b) => info(b).r - info(a).r); else if (o.sort === 'name') out.sort((a, b) => info(a).name.localeCompare(info(b).name));
      return out;
    }
    const only = o.deck === -1 ? null : new Set(deckOf(o.deck).flatMap(zones)), r = o.rar < 0 ? 1 : o.rar;
    for (const c of X.cards()) { const id = c.id; if (!!c.token !== (mk.tab === 'tok')) continue; if (only && !only.has(id) || o.fmt !== 'all' && !c.formats[o.fmt] || r > marketRank(id) || !named(o.q, id)) continue;
      if (mk.tab !== 'alt') { if (r) out.push(id + '.' + r); continue; }
      for (const scan of choices(id) || []) { if (canonical(scan) === id || r > artTop(scan) || o.show === 'chibi' && !isChibi(scan)) continue; const got = unlocked(X.s, id, scan, r); if (o.show === 'owned' && !got || o.show === 'locked' && got) continue; out.push(scan + '.' + r); } }
    if (o.sort === 'played') { const p = playedIn(o.fmt), v = new Map(out.map(k => [k, p(info(k).id)])); out.sort((a, b) => v.get(b) - v.get(a)); }
    return out;
  }
  const altNo = c => c.scan === c.id ? '' : 'Alt ' + group(c.id).indexOf(c.scan);
  function tile(k) {
    const c = info(k), n = has(k), alt = altNo(c), name = esc(c.name); let sub, right, aria;
    if (owned()) { sub = (legacyCard(k) ? 'Legacy ' : '') + ranks[c.r]; right = '×' + n; aria = `${name}${alt ? ', ' + alt : ''}, ${sub}, ${n} ${n === 1 ? 'copy' : 'copies'}${X.s.protect?.[k] ? ', protected' : ''}`; }
    else { const p = alt ? artCost(c.r) : cost(c.r), from = (mk.tab === 'all' || mk.tab === 'tok') && st().rar < 0; sub = alt || (from ? 'From' : ranks[c.r]); right = alt && n ? '×' + n : tk(p); aria = `${name}, ${alt ? alt + ', ' : ''}${from ? 'from ' : ranks[c.r] + ', '}${alt && n ? n + ' owned' : p + ' tickets'}`; if (from) sub = '<em>From</em>'; }
    const on = owned() && sel?.has(k);
    return `<button type="button" class="mc-ct${on ? ' mc-pk' : ''}" data-k="${k}" data-do="${owned() && sel ? 'mc:pick.' : 'card:'}${k}"${owned() && sel ? ` aria-pressed="${on}"` : ''} aria-label="${aria}">${X.thumb(c.id, c.r, c.scan)}<b>${name}</b><span class="mc-m"><span style="--tone:${TONE[c.r]}">${sub}</span><i>${right}</i></span>${owned() && X.s.protect?.[k] ? `<span class="ptB">${lock()}</span>` : ''}${on ? CK : ''}</button>`;
  }
  const same = (a, b) => a && b && (owned() || mk.tab === 'alt' ? a.split('.')[0] === b.split('.')[0] && (!owned() || a === b) : a.split('.')[0] === b.split('.')[0]);
  const none = () => { const o = st(), filtered = o.q || o.rar >= 0 || (o.fmt && o.fmt !== 'all') || (o.show && o.show !== 'all' && !tok()) || (o.deck >= 0 && mk.tab !== 'up');
    return owned() ? filtered ? 'No matching cards.' : mine.tab === 'spares' ? 'No spares yet. Extra copies past your first show here.' : mine.tab === 'alt' ? 'No alternate art yet. Find it in Packs and Market.' : mine.tab === 'tok' ? 'No tokens yet. Find them in the Token Pack and Market.' : 'Open a pack or visit Market to collect cards.'
      : mk.tab === 'up' && !decks.length ? 'Save a deck and its cards show here, each at its next rarity up.' : mk.tab === 'up' && !filtered ? 'Every card here is at its top rarity.' : 'No matching cards. Try fewer filters or a shorter name.'; };
  // Protect several cards: pick them here, on any page or filter. The key takes the protection off when every picked card already has it.
  const picked = () => { const keys = [...sel || []].filter(k => (X.s.real || X.s.owned)[k] > 0); return { keys, on: !keys.every(k => keptCopies(X.s, k) >= has(k)) }; };
  const canPick = () => rows.filter(k => (X.s.real || X.s.owned)[k] > 0), key = (t, a, c = '', off = false) => `<button type="button" class="mc-b ${c}" data-do="${a}"${off ? ' disabled' : ''}>${t}</button>`;
  const lineKeys = any => any ? `${key(M ? 'Protect' : 'Protect cards', 'mc:select')}${key(M ? 'Trade in' : 'Trade in cards', 'bulk')}` : '';
  function pickLine() { const { keys, on } = picked(), all = canPick(), full = all.length > 0 && all.every(k => sel.has(k));
    return `<div class="mc-sp mc-sl"><div><b aria-live="polite">${num(keys.length)} picked</b>${M ? '' : `<span>${keys.length ? 'Protected cards can\'t be traded in or traded away.' : 'Click the cards you want to protect.'}</span>`}</div>${key(full ? 'Clear' : 'Pick all', 'mc:all', '', !all.length)}${key(on || !keys.length ? 'Protect' : 'Unprotect', 'protectPicked', 'mc-o', !keys.length)}${key(M ? ic('x', 18) : 'Cancel', 'mc:leave').replace('<button', '<button aria-label="Cancel"')}</div>`; }
  let note = '';   // what was just done, said in the line for a moment (a toast sat over its keys on phones)
  function leave(said = '') { if (!sel) return false; sel = null; note = said; list($('main').scrollTop); if (said) setTimeout(() => { if (note !== said) return; note = ''; const l = $('.mc-line'); if (l && owned() && !sel) l.innerHTML = line(); }, 3500); return true; }
  function line() {
    if (owned() && sel) return pickLine();
    if (owned()) { const { n, worth } = spares(), any = Object.values(X.s.owned).some(c => c > 0);
      if (tok() && !note) { const t = rows.reduce((a, k) => a + has(k), 0); return `<div class="mc-sp"><div><b>${num(t)} ${t === 1 ? 'token' : 'tokens'}</b><span>One copy covers every token of that name</span></div>${lineKeys(any)}</div>`; }
      if (note) return `<div class="mc-sp"><div role="status"><b>${note}</b></div>${lineKeys(any)}</div>`;
      return `<div class="mc-sp"><div><b>${num(n)} ${n === 1 ? 'spare' : 'spares'}</b><span>${n ? `${M ? '' : 'Extra copies past your first. '}Worth ${num(worth)} tickets` : 'Extra copies past your first'}</span></div>${lineKeys(any)}</div>`; }
    if (tok()) return `<div class="mc-nt"><b>${num(rows.length)} ${rows.length === 1 ? 'token' : 'tokens'}</b><span>${M ? 'One upgrade covers every copy.' : 'One upgrade covers every copy of that token, in all your decks.'}</span></div>`;
    const n = rows.length, up = mk.tab === 'up', cards = n === 1 ? 'card' : 'cards';
    return `<div class="mc-nt"><b>${up && !decks.length ? 'No saved decks yet' : `${num(n)} ${up ? mk.up.rar < 0 ? `${cards}${M ? '' : mk.up.deck === -2 ? ' in your decks' : ' in this deck'} can go up${M ? '' : ' a rarity'}` : `${cards} at ${ranks[mk.up.rar]}` : cards}`}</b><span>Every card is free to play.${M ? '' : ' Tickets buy rarer versions.'}</span></div>`;
  }
  // draws the list again and keeps the chosen card when it is still there
  function list(top = 0) {
    if (!$('.mc-gd')) return;
    rows = owned() ? ownedRows() : marketRows(); const o = st(), pages = Math.max(1, Math.ceil(rows.length / SIZE)); o.page = Math.min(o.page, pages - 1);
    release?.(); $('.mc-line').innerHTML = line(); const g = $('.mc-gd'), pg = $('.mc-pg');
    g.innerHTML = rows.slice(o.page * SIZE, (o.page + 1) * SIZE).map(tile).join('') || `<p class="mc-no">${none()}</p>`;
    pg.hidden = pages < 2; pg.innerHTML = pages < 2 ? '' : `<button type="button" class="mc-b" data-do="mc:prev" ${o.page ? '' : 'disabled'}>Previous</button><b aria-live="polite">Page ${o.page + 1} / ${pages}</b><button type="button" class="mc-b" data-do="mc:next" ${o.page < pages - 1 ? '' : 'disabled'}>Next</button>`;
    release = finishGrid(g, kept); $('main').scrollTop = top;
    if (sheet) sheet.querySelector('[data-do="mc:shut"].mc-o').textContent = showN();
    if (!M) { const keep = X.detail || last, hit = keep && (rows.find(k => k === keep) || rows.find(k => same(k, keep))); if (!hit) { X.confirm = false; X.detail = rows.length ? pickKey(rows[o.page * SIZE]) : null; } else if (!X.detail) X.detail = owned() ? hit : pickKey(hit); side(); }
  }
  // Browse shows a card from its lowest price; its page opens on the next rarity up from what you own
  const pickKey = k => !owned() && (mk.tab === 'all' || mk.tab === 'tok') && st().rar < 0 ? k.split('.')[0] + '.' + nextUp(+k.split('.')[0]) : k;

  /* ---------- one card's page ---------- */
  function cardPage() {
    const k = X.detail, c = info(k), { id, r, scan } = c, n = has(k), alt = altNo(c), S = X.s, own = owned(), t = isToken(id), src = X.filed(k), b = (a, t, cls = '', off = false) => `<button type="button" class="mc-b ${cls}" data-do="${a}"${off ? ' disabled' : ''}>${t}</button>`;
    const uses = inDecks(id), copies = d => zones(d).filter(x => x === id).length, where = uses.length === 1 ? `×${copies(uses[0])} in ${esc(uses[0].name)}` : t ? `Made by ${esc(maker(id))}` : uses.length ? `In ${uses.length} of your decks` : 'Not in your decks';
    const one = !own && mk.tab === 'up' && mk.up.deck >= 0 ? `×${copies(decks[mk.up.deck])} in ${esc(decks[mk.up.deck].name)}` : where;
    const head = sub => `<div class="mc-hd"><div class="mc-dc lc-hero" style="--tone:${TONE[r]}"><img src="img/${scan}.webp" alt=""></div><div><h2>${esc(c.name)}</h2>${sub}</div></div>`, wear = X.wears(k), chip = `<em style="--tone:${TONE[r]}">${ranks[r]}</em>`;
    const wearKey = (r || alt) && n ? b('wear', wear ? 'Take off my decks' : 'Use in my decks', own && !wear ? 'mc-o' : '') : '', bound = S.bound?.owned[k];
    const file = n ? `<button type="button" class="mc-b" data-lib="move">${BOOK} ${src ? 'Move to binder' : 'Add to binder'}</button>` : '';
    if (own) {
      const h = head(`<p class="mc-ln">${chip} You own ${n}${alt ? ' · ' + alt : ''}${bound ? ` · ${bound} account only` : ''}</p>`), pay = tradeValue(r);
      if (X.confirm === 'trade') return h + `<div class="mc-dt"><p class="mc-q"><b>Trade in one copy?</b>${n} owned, ${n - 1} left after. ${n === 1 ? (src ? 'Its pocket in ' + esc(src.name) + ' will be empty. ' : '') + 'This is your last copy.' : 'Your other copies stay in place.'} This can't be undone. You can still play the card.</p>${b('confirmTrade', `Trade in for ${tk(pay)}`, 'mc-o')}${b('cancel', 'Cancel')}<p class="mc-ft">Leaves you ${num(S.tickets + pay)} tickets.</p></div>`;
      const block = tradeBlock(S, k, G.marketDecks()), up = r < marketRank(id) && r < artTop(scan), lg = legacyCard(k) && S.legacy1981?.[k] > 0, safe = keptCopies(S, k) >= n;
      return h + `<div class="mc-dt"><div class="mc-fx"><div><small>${t ? 'Made by' : 'In your decks'}</small><b>${t ? esc(maker(id)) : uses.length ? uses.slice(0, 2).map(d => esc(d.name)).join(', ') + (uses.length > 2 ? ` and ${uses.length - 2} more` : '') : 'None yet'}</b></div><div><small>Binder</small><b>${src ? esc(src.name) : 'None yet'}</b></div></div>${wearKey}
        <div class="mc-two">${file}${b('tradeCopy', `Trade in one ${tk(pay)}`, '', !!block)}${src ? '<button type="button" class="mc-b" data-lib="art">Use as cover</button>' : ''}${lg ? b('exchange', 'Legacy exchange', '', !!block) : ''}</div>
        ${n ? protectKey(S, k) : ''}
        ${block && !safe ? `<p class="mc-ft">${esc(block === 'Unequip this rarity first' ? 'Your decks use this copy. Take it off to trade it in.' : block + '.')}</p>` : ''}${lg ? '<p class="mc-ft">Legacy: keep it, or exchange it for another card of the same rarity.</p>' : ''}
        ${up ? `<button type="button" class="mc-lk" data-do="mc:higher">See higher rarities in Market ${ic('chev', 15)}</button>` : ''}</div>`;
    }
    const price = i => alt ? artCost(i) : cost(i), top = Math.min(marketRank(id), artTop(scan)), unit = price(r), short = unit - S.tickets, free = !r && !alt, starter = S.tickets - unit < S.bound?.tickets || S.bound?.first && S.bound.tickets;
    const table = `<div class="mc-rl">${ranks.map((t, i) => i > top ? '' : `<button type="button" data-do="rank:${i}" aria-pressed="${i === r}"><u style="--tone:${TONE[i]}"></u><b>${t}</b><span>${!i && !alt ? has(k.split('.')[0] + '.0') ? `Free to play · You own ${has(k.split('.')[0] + '.0')}` : 'Free to play' : has(scan + '.' + i) ? `You own ${has(scan + '.' + i)}` : ''}</span>${!i && !alt ? '' : tk(price(i))}</button>`).join('')}</div>`;
    const h = head(`<p class="mc-ln">${alt ? alt + ' · ' : ''}${one}</p>`);
    if (X.confirm) return h + `<div class="mc-dt"><p class="mc-q"><b>Get one ${ranks[r]} copy?</b>It costs ${num(unit)} tickets and leaves you ${num(S.tickets - unit)}.${starter ? ' This copy uses starter tickets, so it stays on this account.' : ''}</p>${b('buy', 'Confirm unlock', 'mc-o')}${b('cancel', 'Cancel')}</div>`;
    return h + `<div class="mc-dt">${table}${free ? '' : b('ask', `${t && n ? 'You own this' : n >= 3 ? 'You own all 3' : `Get ${ranks[r]} ${tk(unit)}`}`, 'mc-o', n >= (t ? 1 : 3) || short > 0)}${free ? '<p class="mc-ft">Every Common ' + (t ? 'token is free.' : 'is free to play in any deck.') + '</p>' : n >= (t ? 1 : 3) ? '' : short > 0 ? `<p class="mc-ft">You need ${num(short)} more tickets.</p>` : `<p class="mc-ft">Leaves you ${num(-short)} tickets. ${t ? `One upgrade covers ${tokens.get(id).codes.length === 4 ? `all 4 ${esc(c.name)}s` : `every ${esc(c.name)}`}.` : 'One copy covers one card in a deck.'}</p>`}${n && !free ? `<div class="mc-two">${wearKey}${file}</div>` : ''}</div>`;
  }
  function side() {
    const el = $('.mc-pn2'); if (!el) return; const had = el.contains(document.activeElement) && document.activeElement.dataset.do;
    last = X.detail || last; el.innerHTML = X.detail ? cardPage() : `<p class="mc-no">${rows.length ? 'Pick a card to see it here.' : ''}</p>`; shine(el);
    for (const t of X.page.querySelectorAll('.mc-ct')) t.classList.toggle('mc-on', !(owned() && sel) && !!X.detail && same(t.dataset.k, X.detail));
    if (had) [...el.querySelectorAll('button')].find(b => b.dataset.do === had && !b.disabled)?.focus({ preventScroll: true });
  }
  const shine = root => { const el = root.querySelector('.lc-hero'), c = X.detail && info(X.detail); if (el && c && c.r) hand(el, { scan: c.scan, r: c.r }); };

  /* ---------- filters: drop-downs on computers, one button and a sheet on phones ---------- */
  const deckList = none => [...(none ? [[-1, none]] : []), [-2, 'All my decks'], ...decks.map((d, i) => [i, d.name])];
  function filters() {
    const o = st(); if (owned()) return [['mcRar', 'Rarity', o.rar, tok() ? RAR.slice(0, 5) : RAR], ['mcFmt', 'Format', o.fmt, FMTS], ...tok() ? [] : [['mcShow', 'Show', o.show, [['all', 'Everything'], ['original', 'Original art'], ['filed', 'In binders'], ['loose', 'Not in a binder']]]], ['mcSort', 'Sort', X.sort, [['recent', 'Newest'], ['rare', 'Rarest first'], ['common', 'Common first'], ['name', 'Name A–Z'], ['copies', 'Most copies']]]];
    if (mk.tab === 'up') return [['mcRar', 'Rarity', o.rar, [[-1, 'Next one up'], ...RAR.slice(2)]], ['mcSort', 'Sort', o.sort, [['deck', 'Deck order'], ['price', 'Lowest price'], ['dear', 'Highest price'], ['name', 'Name A–Z']]]];
    return [['mcRar', 'Rarity', o.rar, mk.tab === 'alt' ? RAR : [RAR[0], ...RAR.slice(2, tok() ? 5 : 6)]], ['mcFmt', 'Format', o.fmt, FMTS], ...(mk.tab === 'alt' ? [['mcShow', 'Show', o.show, [['all', 'Everything'], ['chibi', 'Chibi art'], ['owned', 'Owned'], ['locked', 'To unlock']]]] : []), ...tok() ? [] : [['mcDeck', 'In deck', o.deck, deckList('Any')]], ['mcSort', 'Sort', o.sort, [['played', 'Most played'], ['name', 'Name A–Z']]]];
  }
  const dds = () => filters().map(a => ddKey(...a)).join('');
  function bar() {
    const o = st(), up = !owned() && mk.tab === 'up', hint = tok() ? owned() ? 'Search your tokens' : 'Search tokens' : owned() ? 'Search my cards' : up ? mk.up.deck === -2 ? 'Search your decks' : 'Search this deck' : 'Search Market';
    const find = `<label class="mc-fi">${ic('search', 19)}<input type="search" enterkeyhint="search" autocomplete="off" placeholder="${hint}" aria-label="${hint}" value="${esc(o.q)}"></label>`, pickDeck = up && decks.length ? ddKey('mcDeck', 'Deck', o.deck, deckList('')) : '';
    return M ? (up ? pickDeck || find : find) + `<button type="button" class="mc-fb${changed() ? ' mc-on' : ''}" data-do="mc:filters" aria-label="Filters">${ic('filter', 19)}</button>` : `<span class="mc-dds mc-d1">${pickDeck}</span>${find}<span class="mc-dds mc-d2">${dds()}</span>`;
  }
  const changed = () => { const o = st(); return o.rar >= 0 || (o.fmt || 'all') !== 'all' || ((o.show || 'all') !== 'all' && !tok()) || (!owned() && mk.tab !== 'up' && o.deck !== -1); };
  const showN = () => { const n = owned() ? rows.reduce((a, k) => a + has(k), 0) : rows.length; return `Show ${num(n)} ${tok() ? 'token' : 'card'}${n === 1 ? '' : 's'}`; };   // copies, as the tabs count them
  const sheetRows = () => filters().map(a => ddKey(...a)).join('');
  function filterSheet() {
    sheet = document.createElement('div'); sheet.className = 'lc-inspector mcI mcF'; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); sheet.setAttribute('aria-label', 'Filters');
    sheet.innerHTML = `<section class="lc-panel"><header><span class="grab" aria-hidden="true"></span><button type="button" class="mc-x" data-do="mc:shut" aria-label="Close filters">${ic('x', 19)}</button></header><div class="lc-body"><div class="mc"><h2>Filters</h2><div class="mc-fr">${sheetRows()}</div><button type="button" class="mc-b mc-o" data-do="mc:shut"></button></div></div></section>`;
    X.page.prepend(sheet); $('.lc-inner').inert = true; sheet.querySelector('.mc-b.mc-o').textContent = showN(); G.sheetSwipe(sheet.firstElementChild, shut, { pullFromTop: true });
  }
  function shut() { if (!sheet) return false; dismissRanks(); sheet.remove(); sheet = null; const i = $('.lc-inner'); if (i) { i.inert = false; const b = $('.mc-br'); if (b && M) b.innerHTML = bar(); } return true; }
  bindRanks(X.page, (key, v) => {
    const o = st(), n = /^-?\d+$/.test(v) ? +v : v;
    if (key === 'mcSort' && owned()) X.saveSort(v); else o[{ mcRar: 'rar', mcFmt: 'fmt', mcShow: 'show', mcDeck: 'deck', mcSort: 'sort' }[key]] = n;
    o.page = 0; if (key === 'mcDeck' && !owned() && mk.tab === 'up') { X.detail = last = null; try { localStorage.setItem('lrplay:upDeck', n === -2 ? 'all' : decks[n]?.id || ''); } catch (e) {} }
    if (sheet) sheet.querySelector('.mc-fr').innerHTML = sheetRows();
    if (M) { if (!sheet) $('.mc-br').innerHTML = bar(); } else { $('.mc-d2').innerHTML = dds(); if (mk.tab === 'up' && !owned()) $('.mc-d1').innerHTML = ddKey('mcDeck', 'Deck', o.deck, deckList('')); }
    if (!owned() && mk.tab === 'up' && !M) $('.mc-fi input').placeholder = o.deck === -2 ? 'Search your decks' : 'Search this deck';
    list();
  });

  function html() {
    if (!owned()) sel = null;
    loadDecks(); if (!owned()) { if (mk.up.deck === null || mk.up.deck >= decks.length) { let was = ''; try { was = localStorage.getItem('lrplay:upDeck') || ''; } catch (e) {} const i = decks.findIndex(d => d.id === was); mk.up.deck = was === 'all' && decks.length ? -2 : Math.max(0, i); } mk.tab ||= decks.length ? 'up' : 'all'; }
    const S = X.s, copies = Object.values(S.owned).reduce((n, c) => n + Math.max(0, c), 0), alts = Object.keys(S.owned).filter(k => has(k) > 0 && info(k).scan !== info(k).id).reduce((n, k) => n + has(k), 0), toks = Object.keys(S.owned).filter(k => isToken(k.split('.')[0])).reduce((n, k) => n + Math.max(0, has(k)), 0), forD = M ? 'My decks' : 'For your decks';
    const T = owned() ? [['all', 'All', copies], ['spares', 'Spares', spares().n], ['alt', M ? 'Alt art' : 'Alternate art', alts], ['tok', 'Tokens', toks]] : [...(decks.length ? [['up', forD], ['all', 'Browse']] : [['all', 'Browse'], ['up', forD]]), ['alt', M ? 'Alt art' : 'Alternate art'], ['tok', 'Tokens']], cur = owned() ? mine.tab : mk.tab;
    return `<div class="mc mcS"><div class="mc-tb" role="tablist">${T.map(([k, t, n]) => `<button type="button" role="tab" data-do="mc:tab.${k}" aria-selected="${k === cur}">${t}${n != null ? `<em>${num(n)}</em>` : ''}</button>`).join('')}</div>
      <div class="mc-pn1"><div class="mc-br">${bar()}</div><div class="mc-line"></div><main><div class="mc-gd"></div><div class="mc-pg" hidden></div></main></div>${M ? '' : '<div class="mc-pn2" aria-label="Card details"></div>'}</div>`;
  }
  return {
    html, mount: top => list(top), side, page: cardPage, shine, shut, get sheet() { return sheet; }, stop() { release?.(); release = null; },
    // Protect this card: its lock, the spares and its page change; the list stays where it is
    locked(k) {
      const t = $(`.mc-ct[data-k="${k}"]`), n = spares().n, on = !!X.s.protect?.[k];
      if (t) { t.querySelector('.ptB')?.remove(); if (on) t.insertAdjacentHTML('beforeend', `<span class="ptB">${lock()}</span>`); }
      const l = $('.mc-line'), c = $('[data-do="mc:tab.spares"] em'); if (l) l.innerHTML = line(); if (c) c.textContent = num(n);
    },
    clear() { kept.clear(); dismissRanks(); sel = null; }, picked, leave,
    find(q) { const o = st(); o.q = q; o.page = 0; list(); },
    show() { sel = null; mine.tab = 'all'; Object.assign(mine, { q: '', rar: -1, fmt: 'all', show: 'all', page: 0 }); last = null; },
    subset: () => mine.tab === 'spares' ? 'duplicates' : mine.tab === 'alt' ? 'alt' : mine.tab === 'tok' ? 'tokens' : mine.show !== 'all' ? mine.show : mine.fmt, rank: () => mine.rar, query: () => mine.q,
    pick: pickKey,
    act(v) {
      const [a, arg] = v.split('.'), o = st();
      if (a === 'select') { shut(); note = ''; sel = new Set(); return list($('main').scrollTop); }
      if (a === 'leave') return void leave();
      if (a === 'all') { const all = canPick(), full = all.every(k => sel.has(k)); for (const k of all) full ? sel.delete(k) : sel.add(k); return list($('main').scrollTop); }
      if (a === 'pick') { const k = v.slice(5), t = $(`.mc-ct[data-k="${k}"]`), on = !sel.has(k); on ? sel.add(k) : sel.delete(k);   // only this tile changes; the list stays where it is
        if (t) { t.classList.toggle('mc-pk', on); t.setAttribute('aria-pressed', on); t.querySelector('.mc-ck')?.remove(); if (on) t.insertAdjacentHTML('beforeend', CK); } $('.mc-line').innerHTML = line(); return; }
      if (a === 'tab') { if ((owned() ? mine.tab : mk.tab) === arg) return; if (owned()) { mine.tab = arg; mine.page = 0; } else mk.tab = arg; X.detail = last = null; X.confirm = false; X.scroll = 0; return true; }
      if (a === 'prev' || a === 'next') { o.page = Math.max(0, o.page + (a === 'next' ? 1 : -1)); X.detail = last = null; return list(); }
      if (a === 'filters') return filterSheet(); if (a === 'shut') return void shut();
      if (a === 'higher') { const c = info(X.detail), alt = c.scan !== c.id; loadDecks(); mk.tab = alt ? 'alt' : isToken(c.id) ? 'tok' : 'all'; Object.assign(mk[mk.tab], { q: c.name, rar: -1, fmt: 'all', deck: -1, page: 0 }, alt ? { show: 'all' } : {}); last = null; X.detail = c.scan + '.' + (c.r + 1); return 'market'; }
    },
  };
}
