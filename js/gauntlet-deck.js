/* The Gauntlet's deck editor is the main Deck Builder holding only the run's own cards (approved picture mockups/gauntlet-editor, 2026-12-25): the
   Binder where the card pool is, the run's Main Deck and Side Deck beside it. js/game.js draws it, with short branches where B.gx is set; this file
   keeps the Binder, swaps, saving and leaving. Nothing here touches the player's own decks: their builder is set aside on open and put back on the way out. */
const MAIN = 40, MAIN_MAX = 60, SIDE_MAX = 15, S = String;
const count = a => { const m = new Map(); for (const id of a) m.set(S(id), (m.get(S(id)) || 0) + 1); return m; };

/* o: fmt, main, extra, side, binder, fresh (how many Binder cards at the front are new), cutting, art (the map picture), run {duel, lives, of, credits},
   save(state) keeps it in the run (false if the run is gone), done() and back() leave through the Gauntlet */
export function gauntletDeck(c) {
  const { B } = c; let own = null, last = '', have = null;
  const rep = id => c.rec(B.fmt, id), nm = id => rep(id)?.n || 'this card', ex = id => !!c.isExtraK(rep(id));
  const pileOf = z => z === 'side' ? B.deck.side : z === 'extra' ? B.deck.extra : B.deck.main;
  const used = () => count([...B.deck.main, ...B.deck.extra, ...B.deck.side]);
  const no = t => { c.S.play('error'); c.toast(t); return false; };

  function open(o) {
    own = { ...B }; for (const k of Object.keys(B)) delete B[k];
    Object.assign(B, { fmt: o.fmt, q: '', type: 'all', dirty: false, view: 'build', mtab: 'deck', lowTab: o.extra.length ? 'extra' : 'side', howto: false,
      deck: { id: 'gauntlet', fmt: o.fmt, name: o.rn ? 'Your run deck' : 'Gauntlet deck', main: o.main.map(S), extra: o.extra.map(S), side: o.side.map(S) },
      gx: { ...o, binder: o.binder.map(S), fresh: o.fresh || 0, rep: null } });
    have = used(); B.gx.own = count([...B.deck.main, ...B.deck.extra, ...B.deck.side, ...B.gx.binder]); last = snap();
    c.show('build');
  }
  // the player's own builder comes back exactly as they left it
  function drop() { if (!B.gx) return; c.closeCardZoom(); for (const k of Object.keys(B)) delete B[k]; Object.assign(B, own); own = have = null; c.undress(); }
  const snap = () => JSON.stringify([B.deck.main, B.deck.side, B.gx.binder, B.gx.fresh]);
  const short = () => Math.max(0, MAIN - B.deck.main.length), over = () => B.gx.cutting ? Math.max(0, B.deck.main.length - MAIN) : Math.max(0, B.deck.main.length - MAIN_MAX);
  const cards = n => `${n} more card${n === 1 ? '' : 's'}`;
  const why = () => short() ? `Add ${cards(short())} to reach 40` : over() ? `Cut ${cards(over())} to reach ${B.gx.cutting ? MAIN : MAIN_MAX}` : B.deck.side.length > SIDE_MAX ? 'The Side Deck holds 15 cards' : '';

  /* the Binder is whatever the run owns that isn't in the deck: cards that went into the deck leave it, cards that came out join its end. Runs after
     every change, undo and redo too, and keeps the run saved whenever the deck has its 40 */
  function sync() {
    const g = B.gx, now = used(), back = [];
    for (const id of new Set([...now.keys(), ...have.keys()])) { let d = (now.get(id) || 0) - (have.get(id) || 0);
      for (; d > 0; d--) { const i = g.binder.indexOf(id); if (i < 0) break; g.binder.splice(i, 1); if (i < g.fresh) g.fresh--; }
      for (; d < 0; d++) back.push(id); }
    g.binder.push(...back); have = now;
    const s = snap(); if (short() || s === last) return; if (g.save({ main: B.deck.main, side: B.deck.side, binder: g.binder, fresh: g.fresh }) !== false) last = s;
  }
  // one tile per copy; the new ones first, tagged
  function tiles(list) {
    const g = B.gx, all = count(g.binder), nu = count(g.binder.slice(0, g.fresh)), a = [], b = [];
    for (const r of list) { const k = S(r.id), n = nu.get(k) || 0; for (let i = 0; i < (all.get(k) || 0); i++) (i < n ? a : b).push({ r, isNew: i < n }); }
    return [...a, ...b];
  }

  const undoStep = () => { B.histT = 0; c.histPush(); };
  const redraw = () => { B.dirty = false; c.S.play('place', { gap: 30 }); c.renderPool(); c.renderDeckSide(); };
  /* a and b are { id, z }, z being pool, main or side: the two cards trade places, in one undo step */
  function swap(a, b) {
    if (a.z === 'pool') [a, b] = [b, a];
    if (a.z === b.z || a.z === 'extra' || b.z === 'extra') return;
    if (a.z === 'main' && ex(b.id) || b.z === 'main' && ex(a.id)) return no('That card can only go in your Side Deck.');
    const at = x => x.z === 'pool' ? -1 : pileOf(x.z).lastIndexOf(S(x.id)), i = at(a), j = at(b); if (i < 0 || b.z !== 'pool' && j < 0) return;
    undoStep(); pileOf(a.z)[i] = S(b.id); if (b.z !== 'pool') pileOf(b.z)[j] = S(a.id);
    B.gx.rep = null; redraw(); c.editNotice(`${nm(b.id)} in for ${nm(a.id)}`);
  }
  // Replace: the Binder asks for the card that comes in; Add card opens the Binder for that part of the deck
  function find(zone, id) {
    if (zone === 'extra') zone = 'main'; c.closeCardZoom(); B.gx.rep = id ? { id: S(id), z: zone } : null; B.quickSide = zone === 'side' ? B.deck : null;
    B.q = ''; B.type = 'all'; B.flt = {}; B.mtab = 'pool'; c.renderBuilder(); const p = document.getElementById('bPool'); if (p) p.scrollTop = 0;
  }
  const pick = id => { const r = B.gx.rep; if (!r) return false; swap(r, { id, z: 'pool' }); if (c.MOBILE && !B.gx?.rep) { B.mtab = 'deck'; c.renderBuilder(); } return true; };
  const cancel = () => { if (!B.gx?.rep) return false; B.gx.rep = null; c.S.play('back'); if (c.MOBILE) { B.mtab = 'deck'; c.renderBuilder(); } else c.renderPool(); return true; };
  const banner = () => { const r = B.gx.rep; return r ? `<div class="gxrep"><img src="${c.thumbUrl(r.id)}" alt=""><span>Pick the card that replaces <b>${c.esc(nm(r.id))}</b></span><button type="button" data-gxcancel>Cancel</button></div>` : ''; };

  // where a card can go. false: handled here, the builder stops
  const canAdd = (id, to) => { const z = to === 'side' || ex(id) ? 'side' : 'main';
    if (!B.gx.binder.includes(S(id))) return no(`No more copies of ${nm(id)} in your Binder.`);
    if (z === 'side' && B.deck.side.length >= SIDE_MAX) return no('The Side Deck holds at most 15 cards.');
    return z; };
  const canMove = (id, fromSide) => ex(id) ? no(fromSide ? 'That card can only go in your Side Deck.' : `Your ${c.xlName(B.fmt)} Deck stays as it is during a run.`) : true;
  // the draft's Cut to 40: a cut card goes to the Side Deck while there's room
  const cutsToSide = from => B.gx.cutting && from !== 'side' && B.deck.side.length < SIDE_MAX;

  let busy = false;
  // leaving with fewer than 40 asks first: those last changes aren't in the run
  async function leave() { if (busy) return false; if (!B.gx || !short() || snap() === last) return true; busy = true; const g = B.gx;
    const ok = await c.ask('Your deck needs 40 cards. Leave without these changes?', 'Leave', 'Keep editing'); busy = false; return !!ok && B.gx === g; }
  function done() { const w = why(); if (w) return no(w + '.'); const g = B.gx; sync(); g.done(); }
  async function back() { if (cancel()) return; const g = B.gx; if (await leave()) g.back(); }

  return { open, drop, sync, tiles, swap, find, pick, cancel, banner, canAdd, canMove, cutsToSide, leave, done, back, why, short, over };
}
