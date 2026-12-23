/* Deck look (1.98.1, a player's ask; approved picture play/mockups/deck-looks look-*): one panel for a saved deck. Its best rarities in one tap, for this
   deck or all of them, with Undo; better pulls straight into decks (off until a player turns it on); and the deck's own sleeve and board, kept on
   the saved deck as look: { sl, bd }. A missing one follows the main pick; sl '' is the normal card back. Only owned items show. */
import { SLEEVES, GX_SLEEVES, SET_SLEEVES, has } from './owned.js?v=923&b=1797993652';
import { sleeveSmall } from './collection-view.js?v=923&b=1797993652';

export const sleeveName = id => id === '' ? 'Normal back' : SLEEVES[id] || (GX_SLEEVES[id] || SET_SLEEVES[id] || [id])[0];
const ownedSleeves = () => [...new Set([...Object.keys(SLEEVES), ...Object.keys(SET_SLEEVES), ...Object.keys(GX_SLEEVES)])].filter(id => has('sleeve', id)).concat('');
const TICK = '<span class="dlkm"><svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg></span>';
const cards = (n, end) => `${n} ${n === 1 ? 'card' : 'cards'} ${end}`;

let barT = 0;
function undoBar(text, undo) {
  clearTimeout(barT); document.querySelector('#builderUndo')?.remove();
  const bar = document.createElement('div'); bar.id = 'builderUndo'; bar.className = 'dlkUndo'; bar.innerHTML = '<span role="status"></span><button data-back>Undo</button><button aria-label="Dismiss">×</button>'; bar.firstChild.textContent = text;
  document.body.append(bar); const off = () => bar.remove(); barT = setTimeout(off, 9000);
  bar.onclick = e => { const b = e.target.closest('button'); if (!b) return; e.stopPropagation(); clearTimeout(barT); off(); if (b.hasAttribute('data-back')) undo(); };
}

/* G: { stage, S, toast, esc, MOBILE, phoneSheet, SET, saveSet, decks(), current(), save(id, look), boards(), boardName(id), boardPic(id), redraw() } */
export function deckLook(G) {
  const d = G.current(); if (!G.decks().some(x => x.id === d.id)) return G.toast('Save this deck first.');
  const C = self.lrCards, S = G.S;
  const v = document.createElement('div'), p = document.createElement('div'); v.className = 'veil'; v.style.zIndex = 69; p.className = 'dlk'; p.style.zIndex = 70; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'Deck look');
  const all = () => G.decks().map(x => x.id === d.id ? d : x);
  const tile = (kind, id, pic, name, on) => `<button type="button" class="dlki" data-${kind}="${G.esc(id)}" aria-pressed="${on}" title="${G.esc(name)}">${pic}<span>${G.esc(name)}</span></button>`;
  const main = '\u0000';
  const pick = () => { const l = d.look || {}, sl = l.sl != null && (l.sl === '' || has('sleeve', l.sl)) ? l.sl : main, bd = l.bd && G.boards().includes(l.bd) ? l.bd : main; return { sl, bd }; };
  const nm = id => id === main ? 'My main' : sleeveName(id), bn = id => id === main ? 'My main' : G.boardName(id);
  p.innerHTML = `<div class="dlkh"><h3>Deck look</h3><button type="button" data-x aria-label="Close"><svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div><div class="dlkb">
<div class="dlks">Card rarities<b data-n></b></div><div class="dlk2"><button type="button" class="p" data-best="one">Best for this deck</button><button type="button" data-best="all">Best for all my decks</button></div>
<button type="button" class="dlkw" role="switch" data-pulls><span>Use better pulls right away<small>New rarities from packs go straight into your decks.</small></span><i></i></button>
<div class="dlks">Sleeve<b data-sn></b></div><div class="dlkr sl">${[main, ...ownedSleeves()].map(id => tile('sl', id, id === main ? TICK : `<img decoding="async" alt="" src="${sleeveSmall(id)}">`, nm(id), false)).join('')}</div>
<div class="dlks">Board<b data-bn></b></div><div class="dlkr bd">${[main, ...G.boards()].map(id => tile('bd', id, id === main ? TICK : `<img decoding="async" alt="" src="${G.boardPic(id)}">`, bn(id), false)).join('')}</div></div>`;
  function draw() {
    const n = C ? C.deckUps([d]) : 0, a = C ? C.deckUps(all()) : 0, now = pick(), q = s => p.querySelector(s);
    q('[data-n]').textContent = n ? cards(n, 'can go up') : 'Already at its best';
    q('[data-best=one]').disabled = !n; q('[data-best=all]').disabled = !a;
    q('[data-pulls]').setAttribute('aria-checked', String(G.SET.bestPulls === true));
    q('[data-sn]').textContent = nm(now.sl); q('[data-bn]').textContent = bn(now.bd);
    for (const k of ['sl', 'bd']) for (const b of p.querySelectorAll(`[data-${k}]`)) b.setAttribute('aria-pressed', String(b.dataset[k] === (now[k] === main ? b.dataset[k] : now[k]) && (now[k] !== main || b === b.parentElement.firstElementChild)));
  }
  const done = () => { v.remove(); p.remove(); document.removeEventListener('keydown', key, true); }, key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(); } };
  G.stage.append(v, p); document.addEventListener('keydown', key, true); v.onclick = done; if (G.MOBILE) G.phoneSheet(p, done);
  p.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.hasAttribute('data-x')) { S.play('click'); return done(); }
    if (b.dataset.best) {
      const list = b.dataset.best === 'all' ? all() : [d], got = C.deckBest(list); if (!got) return G.toast('Could not save these rarities.');
      S.play('confirm'); draw(); G.redraw();
      undoBar(cards(got.n, 'went up') + (got.decks > 1 ? ` in ${got.decks} decks` : ''), () => { if (!got.undo()) return G.toast('Could not undo. Your collection changed.'); S.play('back'); if (p.isConnected) draw(); G.redraw(); G.toast('Your rarities are back.'); });
      return;
    }
    if (b.hasAttribute('data-pulls')) { G.SET.bestPulls = G.SET.bestPulls !== true; G.saveSet(); S.play('toggle'); return draw(); }
    const k = b.dataset.sl != null ? 'sl' : b.dataset.bd != null ? 'bd' : null; if (!k) return;
    const look = { ...(d.look || {}) }; if (b === b.parentElement.firstElementChild) delete look[k]; else look[k] = b.dataset[k];
    if (!G.save(d.id, look)) return G.toast('Could not save. Free some browser space and try again.');
    if (Object.keys(look).length) d.look = look; else delete d.look; S.play('select'); draw();
  });
  draw(); S.play('click');
  for (const r of p.querySelectorAll('.dlkr')) { const on = r.querySelector('[aria-pressed=true]'); if (on) r.scrollLeft = Math.max(0, on.offsetLeft - r.offsetLeft - (r.clientWidth - on.offsetWidth) / 2); }
}
