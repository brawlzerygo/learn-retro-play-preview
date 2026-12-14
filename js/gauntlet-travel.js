/* The Gauntlet's travel card (v1.96, sim-builder): the short card between the map and each stop or duel.
   Built from game-design's mock-up mockups/guide/index.html?s=g-travel (shots g-travel-kari-web / -phone); styles in css/gauntlet-travel.css.

   travel(run, stopIndex, done)
     Draws the card as its own layer (#s-gtravel) over #stage: the Rewind stripes, "Next stop · before duel N", the stop's picture in a
     wood frame, its name, the stage's venue and a bar that fills over 1.2 s. Then a 200 ms fade, the layer is removed and done() is called
     once. A tap, click, Space or Enter skips it. Under reduced motion it stays 600 ms with the bar full and no fade.
     A stop shows its own banner art (the same files as js/gauntlet-stops.js); a duel shows its stage's venue scene and
     "Duel N · <opponent's name>". It never looks at the guide setting, so it shows with the guide Off too.
   initTravel({ sfx })   optional: sfx(name) is the game's own sound player, so the card's sound follows the game's settings. Silent without it.
   ?test: window.__lr.gtravel(stopIndex, { fmt, kind, run }) shows the card on the saved run (or a blank test run) and resolves when it is done. */
import * as RUN from './gauntlet-run.js?v=796&b=1797208697';

/* Card Shop merge (2026-12-13): the Pack Shop and the Free pack are one stop, the Card Shop, and Scout is sold inside it; the Trader is a stop of its own */
const STOPS = { shop: ['pack-shop', 'Card Shop'], pack: ['pack-shop', 'Card Shop'], scout: ['pack-shop', 'Card Shop'], arcade: ['arcade', 'Arcade'], trader: ['trader', 'Trader'], cut: ['pack-shop', 'Card Shop'] };   // 'cut' (old saves): Cut a card is done in the Card Shop now
const SCENES = ['locals', 'regionals', 'nationals'];   // a duel's picture: its stage's venue (assets/gauntlet-art/pkg/scene-<stage>.png)
const SHOW = 1200, FADE = 200, CALM = 600;
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const VQ = (import.meta.url.match(/\?v=[\w.]+/) || [''])[0];
let ENV = {}, LIVE = null, CSSP = null;

export function initTravel(env) { ENV = env || {}; }

// the stylesheet: index.html links it; if it is not there yet (a test page, an older shell), load it once and wait for it
function css() {
  if (CSSP) return CSSP;
  if ([...document.styleSheets].some(s => /gauntlet-travel\.css/.test(s.href || '')) || document.querySelector('link[href*="gauntlet-travel.css"]')) return (CSSP = Promise.resolve());
  CSSP = new Promise(res => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'css/gauntlet-travel.css' + VQ; l.onload = l.onerror = () => res(); document.head.appendChild(l); setTimeout(res, 400); });
  return CSSP;
}

/* what the card says for a stop on the road. kind: a stop's side when the caller knows it (a fork's pick);
   otherwise the picked side of a fork, else the stop's own. */
export function cardFor(run, i, kind) {
  const x = RUN.ROAD[i]; if (!x) return null;
  const venue = RUN.STAGES[x.stage] || '';
  if (x.d != null && !kind) {
    const c = (self.GAUNTLET_CAST || [])[x.d], name = c && c.name ? `Duel ${x.n} · ${c.name}` : `Duel ${x.n}`;
    return { label: `Next stop · ${x.boss ? 'boss duel' : `duel ${x.n} of ${RUN.ROAD.filter(y => y.d != null).length}`}`, img: `assets/gauntlet-art/pkg/scene-${SCENES[x.stage] || SCENES[0]}.png`, name, venue };
  }
  const p = run && run.pick && run.pick[i], k = kind && STOPS[kind] ? kind : p && STOPS[p] ? p : x.s, s = STOPS[k]; if (!s) return null;
  const nx = RUN.ROAD.slice(i + 1).find(y => y.d != null);
  return { label: nx ? `Next stop · before duel ${nx.n}` : 'Next stop', img: `assets/gauntlet-art/stops/stop-${s[0]}.png`, name: s[1], venue };
}

function fit(el) {   // a long name ("Duel 10 · <name>") shrinks to stay on one line; it never drops under 22 px, where it wraps instead
  const max = el.clientWidth; if (!max) return; el.style.whiteSpace = 'nowrap';
  const w = el.scrollWidth, fs = parseFloat(getComputedStyle(el).fontSize);
  if (w > max) { const n = Math.max(22, Math.floor(fs * max / w)); el.style.fontSize = n + 'px'; if (fs * max / w < 22) el.style.whiteSpace = 'normal'; }
}

export function travel(run, stopIndex, done, kind) {
  const stage = document.getElementById('stage'), card = cardFor(run, stopIndex, kind);
  const end = typeof done === 'function' ? done : () => {};
  if (!stage || !card) { end(); return null; }
  if (LIVE) LIVE(true);   // a second call while one shows: the first finishes at once
  const calm = !!(self.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const el = document.createElement('div'); el.id = 's-gtravel'; if (calm) el.className = 'still';
  el.setAttribute('role', 'status'); el.setAttribute('aria-label', `${card.name}, ${card.venue}`);
  el.innerHTML = `<div class="gt-stripes t"></div><div class="gt-stripes b"></div><div class="gt-body"><div class="gt-label">${esc(card.label)}</div>
    <img class="gt-pic" src="${esc(card.img)}" alt="" draggable="false"><div class="gt-name">${esc(card.name)}</div><div class="gt-place">${esc(card.venue)}</div>
    <div class="gt-bar"><i></i></div></div>`;
  let over = false, t1 = 0, t2 = 0;
  const key = e => { if (e.key === ' ' || e.key === 'Enter' || e.code === 'Space') { e.preventDefault(); e.stopPropagation(); finish(true); } };
  const tap = e => { e.preventDefault(); e.stopPropagation(); finish(true); };
  function finish(now) {
    if (over) return;
    if (!now && !calm && !el.classList.contains('out')) { el.classList.add('out'); t2 = setTimeout(() => finish(true), FADE); return; }
    over = true; clearTimeout(t1); clearTimeout(t2); document.removeEventListener('keydown', key, true); el.remove(); if (LIVE === finish) LIVE = null; end();
  }
  LIVE = finish;
  css().then(() => {
    if (over) return;
    stage.appendChild(el); fit(el.querySelector('.gt-name'));
    el.addEventListener('click', tap); el.addEventListener('pointerdown', e => e.stopPropagation());
    document.addEventListener('keydown', key, true);
    try { if (ENV.sfx) ENV.sfx('nav'); } catch (e) {}
    if (!calm) requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('go')));   // the bar starts empty, then fills
    t1 = setTimeout(() => finish(false), calm ? CALM : SHOW);
  });
  return el;
}

/* testing only. Registered after the game's own module has made window.__lr. */
if (/[?&]test\b/.test(location.search)) setTimeout(() => {
  (window.__lr = window.__lr || {}).gtravel = (i, o = {}) => new Promise(res => {
    const f = o.fmt || 'goat', run = Object.assign(RUN.load(f) || { fmt: f, stop: i, pick: {} }, o.run || {});
    window.__lr.gtdone = false; travel(run, i, () => { window.__lr.gtdone = true; res(true); }, o.kind);
  });
}, 0);
