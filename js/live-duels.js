/* Live duels (Zack, 2026-12-30, from players' asks; approved mock-up 7-live): every Quick match and ranked duel anyone signed in can watch, drawn on
   the Online screen. The list is server/room/live.js: asked when the page opens, on Refresh, and every 30 s while the page is up. Watching is
   js/watch.js with the room's live pass, which never carries a hand or a Set card.
   G: { net(), esc, face(p, size), name(p), M(), up(): the page is on screen, paint(), watch(p, way), signedIn(), toast } from js/online.js */
import { ic } from './panes.js?v=1277&b=1798868486';
import { FORMATS, fmtName } from './formats.js?v=1277&b=1798868486';
import { ddKey } from './rankSelect.js?v=1277&b=1798868486';

const RE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg>';   // Lucide (ISC): refresh-cw
export function liveDuels(G) {
  const L = { rows: null, n: null, nAt: 0, at: 0, err: false, busy: false, kind: 'all', fmt: 'all', poll: null };
  const pick = () => (L.rows || []).filter(r => (L.kind === 'all' || (L.kind === 'rk') === !!r.rk) && (L.fmt === 'all' || r.fmt === L.fmt));
  async function ask(force) {
    const N = G.net(); if (!N || !N.live || L.busy || (!force && Date.now() - L.at < 5000)) return; L.busy = true;
    const r = await N.live(); L.busy = false; L.at = Date.now(); L.err = !r; if (r) { L.rows = r.duels; L.n = r.n; L.nAt = L.at; } if (G.up()) G.paint();
  }
  // the number on the Online page's button, at most once a minute
  async function count(done) { const N = G.net(); if (!N || !N.live || Date.now() - L.nAt < 60000) return; L.nAt = Date.now(); const r = await N.live(true); if (r && Number.isInteger(r.n) && r.n !== L.n) { L.n = r.n; done(); } }
  const row = r => { const M = G.M(), one = (p, b) => `<div class="ldP${b ? ' r' : ''}">${G.face(p, M ? 40 : 62)}<div><b>${G.name(p)}</b><small>${G.esc(p.rank || (r.rk ? 'Placement' : 'Level ' + (p.level || 1)))}</small></div></div>`;
    const say = [r.bo === 3 ? `Game ${r.game}` : '', r.bo === 3 && r.score[0] + r.score[1] ? `${r.score[0]} to ${r.score[1]}` : '', r.turn ? `Turn ${r.turn}` : r.bo === 3 && r.game > 1 ? 'Between games' : 'Starting', r.w ? `${r.w} watching` : ''].filter(Boolean).join(' · ');
    return `<div class="ldC"><div class="ldV">${one(r.p[0])}<i>vs</i>${one(r.p[1], 1)}</div><div class="ldF"><div><span>${fmtName(r.fmt)} · ${r.rk ? 'Ranked' : 'Quick match'}</span><small>${say}</small></div><button type="button" class="ldW" data-a="lvwatch" data-code="${G.esc(r.code)}" aria-label="Watch ${G.esc(r.p[0].name)} against ${G.esc(r.p[1].name)}">${ic('eye')}Watch</button></div></div>`; };
  function html(bar) {
    const l = pick(), M = G.M(), n = l.length === (L.rows || []).length && L.n != null ? L.n : l.length, none = t => `<div class="ldN">${t}</div>`;
    const say = `<p class="ldS">${L.rows ? `${n} live duel${n === 1 ? '' : 's'}. ` : ''}Both players’ hands and Set cards stay hidden.</p>`;
    return `${bar}<div class="pane ldX"><div class="ldT">${ddKey('lvkind', 'Duels', L.kind, [['all', 'All duels'], ['rk', 'Ranked'], ['mm', 'Quick match']])}${ddKey('lvfmt', 'Format', L.fmt, [['all', 'All formats'], ...FORMATS.map(f => [f, fmtName(f)])])}${M ? '' : say}<button type="button" class="ldR${M ? ' sq' : ''}" data-a="lvre"${M ? ' aria-label="Refresh"' : ''}>${RE}${M ? '' : 'Refresh'}</button></div>${M ? say : ''}
      <div class="scr ldL">${L.rows ? l.length ? l.map(row).join('') : none(L.rows.length ? 'No live duels match these choices.' : 'No one is dueling where you can watch right now. New duels show up here as they start.') : none(L.err ? "The live duels didn't load. Press Refresh to try again." : 'Loading live duels…')}</div></div>`;
  }
  function open() { L.at = 0; ask(true); clearInterval(L.poll); L.poll = setInterval(() => { if (!G.up()) { clearInterval(L.poll); L.poll = null; return; } if (!document.hidden && !document.getElementById('rankOptions')) ask(); }, 30000); }
  const door = () => `<button type="button" class="ldD" data-a="live">${ic('eye')}<b>Live duels</b><span>${G.M() ? L.n ? L.n + ' on now' : 'Casual and ranked' : 'Watch casual and ranked duels as they happen.' + (L.n ? ' ' + L.n + ' on now.' : '')}</span><i>${G.M() ? 'Watch' : 'Watch live duels'}</i></button>`;
  function act(a, el) {
    if (a === 'lvre') { ask(true); return true; }
    if (a === 'lvwatch') { const r = (L.rows || []).find(x => x.code === el.dataset.code); if (!G.signedIn()) G.toast('Sign in to watch.'); else if (r) G.watch({ name: r.p[0].name }, { c: r.code, p: r.pass, live: 1 }); return true; }
    return false;
  }
  function set(k, v) { if (k === 'lvkind') L.kind = String(v); else if (k === 'lvfmt') L.fmt = String(v); else return false; G.paint(); return true; }
  return { html, open, door, count, act, set, test: rows => { L.rows = rows; L.n = rows.length; L.nAt = L.at = Date.now(); L.busy = false; } };
}
