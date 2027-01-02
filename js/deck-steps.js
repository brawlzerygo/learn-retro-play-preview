// Pick your decks on computers, one step at a time (Zack, 2026-12-23: "I like C a lot, where you go step by step"): 1 your deck, 2 the opponent, 3 the duel.
// Drawing: mockups/deck-pick (C, second round). js/game.js renderDecks() works out the decks and calls drawSteps(); every press goes back to it through c.act.
// Phones keep their own picker.
import { ddKey, bindRanks } from './rankSelect.js?v=1277&b=1798868486';
const COLS = 8, esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ic = id => `<svg class="u" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${id}"/></svg>`;
const li = p => `<svg class="l" viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>`;   // Lucide: chevron-left, chevron-right, check, chevron-down
const LEFT = li('m15 18-6-6 6-6'), RIGHT = li('m9 18 6-6-6-6'), CHECK = li('M20 6 9 17l-5-5'), DOWN = li('m6 9 6 6 6-6');
let host = null, C = null, page = 0, seen = '', part = 'main', partFor = '', from = 0, order = null;
const q = s => host.querySelector(s);
// a part is redrawn only when it changes, so pictures never flash; keyboard focus stays on the same key
function put(sel, html) {
  const e = q(sel); if (e.dataset.sig === html) return false;
  const f = document.activeElement, k = e.contains(f) && f.matches(':focus-visible') && f.dataset.do ? `[data-do="${f.dataset.do}"]${f.dataset.v == null ? '' : `[data-v="${CSS.escape(f.dataset.v)}"]`}` : '';
  e.innerHTML = html; e.dataset.sig = html; if (k) e.querySelector(k)?.focus({ preventScroll: true }); return true;
}
function build(scr) {
  host = document.createElement('div'); host.className = 'dks'; host.id = 'dkSteps';
  host.innerHTML = `<div class="dksTop"></div><div class="dksStep" role="list"></div><div class="dksMain"></div><div class="dksTools"><span class="dksShow"></span><span class="dksFind"></span><span class="dksSrc"></span><span class="dksPg" aria-live="polite"></span></div>
    <button type="button" class="dksAr l" data-do="turn" data-v="-1" aria-label="Previous decks">${LEFT}</button><div class="dksRow"></div><button type="button" class="dksAr r" data-do="turn" data-v="1" aria-label="Next decks">${RIGHT}</button><div class="dksDuel"></div>`;
  scr.append(host);
  q('.dksFind').append(scr.querySelector('.dksearch')); q('.dksSrc').append(document.getElementById('tdSrc'));   // the real search box and the source line (My decks: folder and sort)
  bindRanks(host, (k, v) => C.act[k](v));
  host.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (!b || b.disabled) return; const a = b.dataset.do, v = b.dataset.v;
    if (a === 'turn') return turn(+v);
    if (a === 'part') { part = v; C.act.click(); return main(); }
    if (a === 'fav') e.stopPropagation();
    C.act[a]?.(v, b); });
}
const pages = () => Math.max(1, Math.ceil(C.rows.length / COLS));
function turn(n) { const to = Math.max(0, Math.min(pages() - 1, page + n)); if (to === page) return; page = to; C.act.click(); row(n); }
function steps() {
  const L = ['Your deck', 'Opponent', 'Duel'];
  put('.dksStep', C.one ? '' : L.map((t, i) => { const n = i + 1, can = n !== C.step && (n < C.step || (n === 2 ? C.youOk : C.youOk && C.cpuOk));
    return `<button type="button" role="listitem" class="${n === C.step ? 'on' : n < C.step ? 'done' : ''}" data-do="step" data-v="${n}" ${can || n === C.step ? '' : 'disabled'}${n === C.step ? ' aria-current="step"' : ''}><b>${n < C.step ? CHECK : n}</b>${t}</button>`; }).join('<i></i>'));
}
const pic = (x, more = '') => `<div class="dksPic"><i${/135\.4%/.test(x.art) ? ' class="cr"' : ''} style="${x.art}"></i><em>${x.label}</em><div class="n"><b class="${x.name.length > 24 ? 'xs' : x.name.length > 15 ? 'sm' : ''}">${esc(x.name)}</b><small>${esc(x.sub)}</small></div>${x.box || ''}${more}</div>`;
const cards = (l, few) => { const n = Math.max(10, Math.ceil(l.length / 4)); return `<div class="dksCards${few ? ' few' : ''}" style="--n:${n}">${l.map(x => x === 0 ? '<span class="bk"></span>' : `<img src="${C.img(x)}" alt="${esc(C.cardName(x))}" title="${esc(C.cardName(x))}" loading="lazy">`).join('')}</div>`; };
const level = () => ddKey('level', 'Computer', C.level, C.levels.map(l => [l[0], l[1]]));
function main() {
  const S = C.sel, go = `<button type="button" class="dksGo" data-do="next" ${C.nextOk ? '' : 'disabled'}>${C.nextText}</button>`, opp = C.step === 2;
  const foot = `<div class="dksBt">${opp && !C.noBack ? '<button type="button" class="dksK bk" data-do="step" data-v="1">Back</button>' : ''}${go}</div>`;
  if (S.hidden) return put('.dksMain', `${pic(S)}<div class="dksList">${cards(Array(40).fill(0))}</div><div class="dksSide">${S.kinds
    ? `<div class="dksH"><b>What kind of deck?</b><span>Pick one or more</span></div><div class="dksKinds" role="group" aria-label="What kind of deck?">${S.kinds.map(k => `<button type="button" class="${k.on ? 'on' : ''}" data-do="kind" data-v="${esc(k.k)}" aria-pressed="${k.on}"><b>${esc(k.name)}</b><small>${k.n}</small></button>`).join('')}</div><p class="dksNote${S.note ? ' warn' : ''}">${esc(S.note || S.line)}</p>`
    : `<p>${esc(S.line)}</p>`}<span class="gap"></span>${level()}${foot}</div>`);
  if (partFor !== S.key) { partFor = S.key; part = 'main'; }
  const D = { main: S.main, extra: S.extra, side: S.side }; if (!D[part].length) part = 'main';
  const P = [['main', 'Main Deck'], ['extra', C.xl + ' Deck'], ['side', 'Side Deck']];
  const ver = S.version ? `<button type="button" class="pz-dd" data-do="versions" data-ver="${esc(S.key)}" aria-label="Version, ${esc(S.version)}"><small class="pz-ddl">Version</small><b>${esc(S.version)}</b>${DOWN}</button>` : '';
  put('.dksMain', `${pic(S, `<span class="dksOn">${S.version ? `<button type="button" class="dksK ic" data-do="about" data-info="${esc(S.key)}" title="About this version" aria-label="About this version">${ic('info')}</button>` : ''}<button type="button" class="dksK" data-do="list" title="See the full list">${ic('list')}See list</button></span>`)}
    <div class="dksList" data-do="list" title="See the full list">${cards(D[part], part !== 'main' && D[part].length <= 15)}</div>
    <div class="dksSide">${S.line ? `<p>${esc(S.line)}</p>` : ''}<div class="dksParts" role="group" aria-label="Part of the deck">${P.map(([k, t]) => `<button type="button" class="${k === part ? 'on' : ''}" data-do="part" data-v="${k}" aria-pressed="${k === part}" ${D[k].length ? '' : 'disabled'}><b>${t}</b><small>${D[k].length ? D[k].length + (D[k].length === 1 ? ' card' : ' cards') : 'None'}</small></button>`).join('')}</div><span class="gap"></span>${ver || opp ? `<div class="dksTwo">${ver}${opp ? level() : ''}</div>` : ''}${foot}</div>`);
}
const tile = r => `<div class="dksT${r.off ? ' off' : ''}${r.key.startsWith('sd:') ? ' long' : ''}" data-key="${esc(r.key)}"><button type="button" class="pk" data-do="pick" data-v="${esc(r.key)}" aria-label="${esc(r.name)}, ${esc(r.sub)}"><i style="${r.art}"></i><b>${esc(r.name)}</b><small>${esc(r.hit || r.sub)}</small></button>${r.star ? `<button type="button" class="fv${r.fav ? ' on' : ''}" data-do="fav" data-v="${esc(r.key)}" aria-label="${r.fav ? 'Remove from favorites' : 'Add to favorites'}">${r.star}</button>` : ''}</div>`;
function row(dir) {
  const n = pages(); page = Math.min(page, n - 1); const l = C.rows.slice(page * COLS, page * COLS + COLS);
  const ch = put('.dksRow', l.map(tile).join('') || `<p class="none">${esc(C.empty)}</p>`);
  for (const t of host.querySelectorAll('.dksT')) { const on = t.dataset.key === C.sel?.key; t.classList.toggle('on', on); t.firstElementChild.setAttribute('aria-pressed', on); }
  q('.dksPg').textContent = C.rows.length > COLS ? `Page ${page + 1} of ${n}` : '';
  q('.dksAr.l').disabled = !page; q('.dksAr.r').disabled = page >= n - 1;
  if (ch && dir && !matchMedia('(prefers-reduced-motion:reduce)').matches) q('.dksRow').animate([{ opacity: .2, transform: `translateX(${dir * 46}px)` }, { opacity: 1, transform: 'none' }], { duration: 190, easing: 'ease-out' });
}
function duel() {
  const seat = (x, n) => pic(x, `<span class="dksOn">${x.hidden ? '' : `<button type="button" class="dksK" data-do="list" data-v="${n}">${ic('list')}See list</button>`}<button type="button" class="dksK" data-do="step" data-v="${n}">Change</button></span>`);
  put('.dksDuel', `<div class="two">${seat(C.you, 1)}${seat(C.cpu, 2)}<span class="vs">VS</span></div><div class="go"><div class="dksTwo${C.match ? '' : ' one'}">${level()}${C.match ? ddKey('match', 'Match', C.match, [['single', 'Single duel'], ['bo3', 'Best of three']]) : ''}</div><p>${esc(C.levels.find(l => l[0] === C.level)[2])}</p><button type="button" class="dksGo big" data-do="duel">${C.match ? ic('swords') : ''}${C.match ? 'Duel' : 'Use these decks'}</button></div>`);
}
export function drawSteps(scr, c) {
  C = c; if (!host) build(scr);
  put('.dksTop', c.bar); self.lrBarSync?.(); host.dataset.step = c.step; steps();
  if (c.step === 3) duel(); else {
    // the page with the picked deck comes up on arriving, on a new search and on a new category; after that the arrows are the player's
    // and the decks keep their places, so a deck you star doesn't jump to another page
    if (c.view !== seen) order = new Map(c.rows.map((r, i) => [r.key, i])); else c.rows.sort((a, b) => (order.get(a.key) ?? 1e9) - (order.get(b.key) ?? 1e9));
    if (c.view !== seen) { seen = c.view; page = Math.max(0, Math.floor(c.rows.findIndex(r => r.key === c.sel?.key) / COLS)); }
    put('.dksShow', ddKey('show', 'Show', c.show, c.shows)); main(); row();
  }
  if (from !== c.step) { const was = from; from = c.step; if (was && !matchMedia('(prefers-reduced-motion:reduce)').matches) for (const s of c.step === 3 ? ['.dksDuel'] : ['.dksMain', '.dksRow']) q(s).animate([{ opacity: 0, transform: `translateX(${c.step > was ? 40 : -40}px)` }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'ease-out' }); }
}
export const resetSteps = () => { seen = ''; from = 0; };
/* the keyboard: left and right move the pick along the row, Enter or Space goes on, L opens the list. A focused key keeps its own Enter and Space */
export function stepKey(e) {
  if (!C || !host) return; const a = document.activeElement, k = e.key; if (/^(INPUT|TEXTAREA|SELECT)$/.test(a?.tagName || '')) return;
  if (C.step < 3 && (k === 'ArrowLeft' || k === 'ArrowRight') && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); const l = C.rows.filter(r => !r.off), i = l.findIndex(r => r.key === C.sel?.key), r = l[Math.max(0, Math.min(l.length - 1, i + (k === 'ArrowRight' ? 1 : -1)))];
    if (!r || r.key === C.sel?.key) return; const to = Math.floor(C.rows.indexOf(r) / COLS); page = to; return C.act.pick(r.key); }
  if (k === 'Enter' || k === ' ') { if (a?.tagName === 'BUTTON' && a.matches(':focus-visible')) return; e.preventDefault(); if (e.repeat) return; return C.step === 3 ? C.act.duel() : C.act.next(); }
  if (k === 'l' || k === 'L') C.act.list();
}
