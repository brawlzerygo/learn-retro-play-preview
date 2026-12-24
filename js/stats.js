/* Counts of how the game is used (Zack, 2026-12-24; the list: marketing/stats/EVENTS.md; the server: server/events.js). Finished duels are counted by
   the server as it saves them; everything else the game knows goes from here to POST /ev, a few at a time.
   Never a name, account, email, deck list or typed text. The browser's random id goes along only while Link my duels is on; off, it is empty and no id
   is made here. A count never slows or breaks the game: nothing waits for it, a failed one is lost. Copies on this computer, test links and automated
   browsers send nothing. */
const Q = new URLSearchParams(location.search), HOST = location.hostname, LOCAL = /^(localhost|127\.0\.0\.1)$/.test(HOST);
const URL_ = LOCAL ? (/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(Q.get('ev') || '') ? Q.get('ev') : '') : HOST === 'play.learnretro.com' ? 'https://reports.learnretro.com' : HOST === 'preview-play.learnretro.com' ? 'https://preview-reports.learnretro.com' : '';
const ON = !!URL_ && !navigator.webdriver && ![...(LOCAL ? [] : ['test', 'skip']), 'board', 'demo', 'autoplay'].some(k => Q.has(k));   // on this computer only an address given with ?ev= is ever used (tools/test_stats.mjs)
let api = null, queue = [], timer = 0;
const opened = new Set();
export function stat(n, x) {
  try { if (!ON) return; queue.push({ n, ...(x || {}) }); if (queue.length >= 20) return flush(); if (!timer) timer = setTimeout(flush, 5000); } catch (e) {}
}
function flush() {
  clearTimeout(timer); timer = 0; if (!queue.length || !api) return; const e = queue.splice(0, 20);
  try { navigator.sendBeacon(URL_ + '/ev', JSON.stringify({ d: api.device, v: api.version, id: api.id() || '', e })); } catch (x) {}   // plain text: no extra request to ask first
}
/* the first time a feature is opened in this visit */
export function statOpen(a) { if (opened.has(a)) return; opened.add(a); stat('open', { a }); }
const FEATURE = { gauntlet: 'gauntlet', sealed: 'sealed', draft: 'draft', practice: 'practice', online: 'online', coll: 'collection', cards: 'collection', ranks: 'ranks', build: 'deck builder' };
const AREA = { title: 'home', gauntlet: 'gauntlet', build: 'deck', deck: 'deck', online: 'online', coll: 'collection', cards: 'collection', ranks: 'ranks', duel: 'duel', load: 'duel', results: 'duel' };
export function initStats(a) {   // a: { device, version, id() -> the random id or '', screen(), online() }
  api = a; if (!ON) return;
  const here = () => { if (document.visibilityState === 'visible') stat('here', { a: AREA[api.screen()] || 'other' }); };
  here(); setInterval(here, 5 * 60000);
  addEventListener('lr:show', e => { const f = FEATURE[e.detail]; if (f) statOpen(f); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); }); addEventListener('pagehide', flush);
}
/* the Gauntlet: a run gets its own random number at its start, kept with the run and used nowhere else. A run from before this has none and isn't counted. */
const runId = () => [...crypto.getRandomValues(new Uint8Array(12))].map(x => (x % 36).toString(36)).join('');
const gx = run => ({ g: run.sid, f: run.fmt, l: run.level, m: run.mode, s: +run.bo === 3 ? 'best of 3' : 'single' });
export function statRun(run) { run.sid = runId(); stat('gx_start', { ...gx(run), a: run.start, x: run.heat || 0 }); }
export function statGx(n, run, x) { if (run && run.sid) stat(n, { ...gx(run), ...x }); }
/* a room's mode, the same words as a duel's */
export const roomMode = r => [['sealed', 'draft'].includes(r.mode) ? r.mode : '', r.nb ? 'no banlist' : '', r.lp === 'rapid' || +r.lp === 4000 ? 'rapid' : ''].filter(Boolean).join('+') || 'standard';
