/* Deck look (1.98.1, a player's ask; approved picture play/mockups/deck-looks look-*): one panel for a saved deck. Its best rarities in one tap, for this
   deck or all of them, with Undo; better pulls straight into decks (off until a player turns it on); and the deck's own sleeve and board, kept on
   the saved deck as look: { sl, bd }. A missing one follows the main pick; sl '' is the normal card back. Only owned items show.
   Everything owned is on one screen (Zack, 2026-12-22: "should be able to view all yours on one screen and select"; pictures pick-web, pick-phone):
   the tiles take the biggest size that still shows them all; at the smallest size the grid scrolls down. Phones have Sleeves, Boards and Rarities tabs. */
import { SLEEVES, GX_SLEEVES, SET_SLEEVES, has, equipped } from './owned.js?v=1017&b=1798102276';
import { sleeveSmall } from './collection-view.js?v=1017&b=1798102276';

export const sleeveName = id => id === '' ? 'Normal back' : SLEEVES[id] || (GX_SLEEVES[id] || SET_SLEEVES[id] || [id])[0];
const ownedSleeves = () => [...new Set([...Object.keys(SLEEVES), ...Object.keys(SET_SLEEVES), ...Object.keys(GX_SLEEVES)])].filter(id => has('sleeve', id)).concat('');
const TICK = '<i class="dlkt"><svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg></i>', CROSS = '<svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg>';
const cards = (n, end) => `${n} ${n === 1 ? 'card' : 'cards'} ${end}`;

// the biggest tile that shows all k of them in w x h; below min it stops shrinking and the grid scrolls
function fit(w, h, k, r, g, max, min) {
  let b = null;
  for (let c = 1; c <= 60; c++) { const t = Math.min(max, Math.floor((w - g * (c - 1)) / c)); if (t < min) break; const th = Math.round(t * r), rows = Math.ceil(k / c); b = { c, t, th, ok: false }; if (rows * th + g * (rows - 1) <= h) { b.ok = true; break; } }
  if (b?.ok && b.t === max) {   // few tiles at full size: fill the row first, then go down (one more a row when that costs under 5% of the size)
    let c = Math.max(b.c, Math.floor((w + g) / (max + g))), t = max; const u = Math.floor((w - g * c) / (c + 1)); if (u >= max * .95) { c++; t = u; }
    b.c = c; b.t = t; b.th = Math.round(t * r);
  }
  return b || { c: 1, t: min, th: Math.round(min * r), ok: false };
}

let barT = 0;
function undoBar(text, undo) {
  clearTimeout(barT); document.querySelector('#builderUndo')?.remove();
  const bar = document.createElement('div'); bar.id = 'builderUndo'; bar.className = 'dlkUndo'; bar.innerHTML = '<span role="status"></span><button data-back>Undo</button><button aria-label="Dismiss">×</button>'; bar.firstChild.textContent = text;
  document.body.append(bar); const off = () => bar.remove(); barT = setTimeout(off, 9000);
  bar.onclick = e => { const b = e.target.closest('button'); if (!b) return; e.stopPropagation(); clearTimeout(barT); off(); if (b.hasAttribute('data-back')) undo(); };
}

/* G: { stage, S, toast, esc, MOBILE, phoneSheet, SET, saveSet, decks(), current(), save(id, look), boards(), mainBoard(), boardName(id), boardPic(id), redraw() } */
export function deckLook(G) {
  const d = G.current(); if (!G.decks().some(x => x.id === d.id)) return G.toast('Save this deck first.');
  const C = self.lrCards, S = G.S;
  const M = G.MOBILE, v = document.createElement('div'), p = document.createElement('div'); v.className = 'veil'; v.style.zIndex = 69; p.className = 'deckLook'; p.style.zIndex = 70; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'Deck look');
  const all = () => G.decks().map(x => x.id === d.id ? d : x), main = '\u0000', sls = ownedSleeves(), bds = G.boards(); let tab = 'sl';
  const noAlt = () => G.SET.bestNoAlt === true;   // Highest rarities leaves alternate art alone (off until a player turns it on)
  const pick = () => { const l = d.look || {}, sl = l.sl != null && (l.sl === '' || has('sleeve', l.sl)) ? l.sl : main, bd = l.bd && bds.includes(l.bd) ? l.bd : main; return { sl, bd }; };
  const real = { sl: x => x === main ? equipped('sleeve') || '' : x, bd: x => x === main ? G.mainBoard() : x };   // what My main stands for right now
  const tiles = kind => [main, ...(kind === 'sl' ? sls : bds)].map(id => { const n = id === main ? 'My main' : kind === 'sl' ? sleeveName(id) : G.boardName(id);
    return `<button type="button" data-${kind}="${id === main ? '' : G.esc(id)}"${id === main ? ' data-main' : ''} aria-pressed="false" aria-label="${G.esc(n)}" title="${G.esc(n)}">${id === main ? '<b>My main</b>' : `<span><img decoding="async" alt="" src="${kind === 'sl' ? sleeveSmall(id) : G.boardPic(id)}"></span>`}${TICK}</button>`; }).join('');
  const grid = kind => `<div class="dlkg ${kind}" data-g="${kind}">${tiles(kind)}</div>`, cap = (t, n) => `<div class="dlks">${t}<em>${n}</em></div>`;
  const pv = '<div class="dlkp"><div class="bg"></div><img alt=""><div><p><small>Sleeve</small><b data-sn></b></p><p><small>Board</small><b data-bn></b></p></div></div>';
  const best = '<button type="button" data-best="all">Highest rarities for all my decks</button><button type="button" class="p" data-best="one">Highest rarities for this deck</button>', pulls = t => `<button type="button" class="dlkw" role="switch" data-pulls><span>Use better pulls right away${t}</span><i></i></button>`, alts = t => `<button type="button" class="dlkw" role="switch" data-noalt><span>Skip alternate art${t}</span><i></i></button>`;
  p.innerHTML = `<div class="dlkh"><h3>Deck look</h3><button type="button" data-x aria-label="Close">${CROSS}</button></div>` + (M
    ? `${pv}<div class="dlktb" role="tablist">${[['sl', 'Sleeves', sls.length + 1], ['bd', 'Boards', bds.length + 1], ['ra', 'Rarities', '']].map(([k, t, n]) => `<button type="button" role="tab" data-t="${k}">${t}${n ? `<em>${n}</em>` : ''}</button>`).join('')}</div>
<div class="dlkx">${grid('sl')}${grid('bd')}<div class="dlkra" data-g="ra">${cap('Card rarities', '')}<strong data-n></strong><div class="dlk2">${best}</div>${alts('<small>Highest rarities uses the original artwork only. Cards showing alternate art stay as they are.</small>')}${pulls('<small>New rarities from packs go straight into your decks.</small>')}</div></div>`
    : `<div class="dlkc"><div>${cap('Sleeves', sls.length + 1)}<div class="dlkf">${grid('sl')}</div></div><div>${cap('Boards', bds.length + 1)}<div class="dlkf b">${grid('bd')}</div>${pv}</div></div>
<div class="dlkft"><div>${cap('Card rarities', '')}<strong data-n></strong></div><div class="dlksw">${alts('')}${pulls('')}</div><div class="dlk2">${best}</div></div>`);
  function size() {
    for (const g of p.querySelectorAll('.dlkg')) { if (g.hidden) continue; const box = g.parentElement, cs = getComputedStyle(box), w = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), h = box.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom), sl = g.dataset.g === 'sl', short = M && G.stage.clientHeight < 640;
      const f = sl ? fit(w, h, g.children.length, 1.45, 8, M ? 82 : 104, M ? 40 : 44) : fit(w, h, g.children.length, .56, M ? 9 : 10, M ? 168 : 184, M ? short ? 60 : 78 : 84);
      g.style.cssText = `grid-template-columns:repeat(${f.c},${f.t}px);grid-auto-rows:${f.th}px;gap:${sl ? 8 : M ? 9 : 10}px`; g.classList.toggle('sm', f.t < 58); g.classList.toggle('roll', !f.ok); g.firstElementChild.firstElementChild.textContent = f.t < 58 ? 'Main' : 'My main'; }
  }
  function draw() {
    const n = C ? C.deckUps([d], noAlt()) : 0, a = C ? C.deckUps(all(), noAlt()) : 0, now = pick(), q = s => p.querySelector(s), sl = real.sl(now.sl), bd = real.bd(now.bd);
    q('[data-n]').textContent = n ? cards(n, 'can go up') : 'Already at its best';
    q('[data-best=one]').disabled = !n; q('[data-best=all]').disabled = !a;
    q('[data-pulls]').setAttribute('aria-checked', String(G.SET.bestPulls === true));
    q('[data-noalt]').setAttribute('aria-checked', String(noAlt()));
    q('[data-sn]').textContent = sleeveName(sl); q('[data-bn]').textContent = G.boardName(bd);
    q('.dlkp img').src = sleeveSmall(sl); q('.dlkp .bg').style.backgroundImage = `url("${G.boardPic(bd)}")`;
    for (const k of ['sl', 'bd']) for (const b of p.querySelectorAll(`[data-${k}]`)) b.setAttribute('aria-pressed', String(now[k] === main ? b.hasAttribute('data-main') : !b.hasAttribute('data-main') && b.dataset[k] === now[k]));
    for (const b of p.querySelectorAll('[data-t]')) b.setAttribute('aria-selected', String(b.dataset.t === tab));
    if (M) for (const g of p.querySelectorAll('[data-g]')) g.hidden = g.dataset.g !== tab;
  }
  const show = () => { for (const g of p.querySelectorAll('.dlkg.roll')) { const on = g.querySelector('[aria-pressed=true]'), box = g.parentElement; if (on && !g.hidden) box.scrollTop = Math.max(0, on.offsetTop - (box.clientHeight - on.offsetHeight) / 2); } };
  const done = () => { v.remove(); p.remove(); document.removeEventListener('keydown', key, true); removeEventListener('resize', size); }, key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(); } };
  if (M && G.stage.clientHeight < 640) p.classList.add('short');
  G.stage.append(v, p); document.addEventListener('keydown', key, true); v.onclick = done; if (M) G.phoneSheet(p, done); addEventListener('resize', size);
  p.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.hasAttribute('data-x')) { S.play('click'); return done(); }
    if (b.dataset.t) { if (b.dataset.t === tab) return; tab = b.dataset.t; S.play('click'); draw(); size(); p.querySelector('.dlkx').scrollTop = 0; return show(); }
    if (b.dataset.best) {
      const list = b.dataset.best === 'all' ? all() : [d], got = C.deckBest(list, noAlt()); if (!got) return G.toast('Could not save these rarities.');
      S.play('confirm'); draw(); G.redraw();
      undoBar(cards(got.n, 'went up') + (got.decks > 1 ? ` in ${got.decks} decks` : ''), () => { if (!got.undo()) return G.toast('Could not undo. Your collection changed.'); S.play('back'); if (p.isConnected) draw(); G.redraw(); G.toast('Your rarities are back.'); });
      return;
    }
    if (b.hasAttribute('data-pulls')) { G.SET.bestPulls = G.SET.bestPulls !== true; G.saveSet(); S.play('toggle'); return draw(); }
    if (b.hasAttribute('data-noalt')) { G.SET.bestNoAlt = !noAlt(); G.saveSet(); S.play('toggle'); return draw(); }
    const k = b.dataset.sl != null ? 'sl' : b.dataset.bd != null ? 'bd' : null; if (!k) return;
    const look = { ...(d.look || {}) }; if (b.hasAttribute('data-main')) delete look[k]; else look[k] = b.dataset[k];
    if (!G.save(d.id, look)) return G.toast('Could not save. Free some browser space and try again.');
    if (Object.keys(look).length) d.look = look; else delete d.look; S.play('select'); draw();
  });
  draw(); size(); show(); S.play('click');
}
