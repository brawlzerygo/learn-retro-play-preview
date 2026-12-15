/* The meta report: which decks players use against the computer and how they do (Ranks > Decks; Zack picked option A, the ranked list,
   2026-12-09: play/mockups/meta-report/index.html?s=A and &m=1). vs Computer only; vs Players waits for online duels (Soon).
   The numbers come from the report Worker's GET /meta (server/report-worker.js, table meta_counts): counters bumped when a duel is saved,
   cached for an hour. Each saved duel carries dg, its deck group (metaGroup below): the prebuilt deck's name, or for a custom deck the
   prebuilt it shares the most Main Deck cards with when that's 60% or more, else "Other". Practice and tutorial duels are never counted. */

import { PC_ON } from './formats.js?v=807&b=1797365550';   // Perfect Circle's deck reports open with 1.94
let G = null;
const MS = { f: null, days: 30, level: 'all', sort: 'share', all: false, pick: null, data: new Map(), busy: new Set(), redraw: null,
  who: 'me', mine: new Map(), mbusy: new Set() };   // who: 'me' (the default, Zack 2026-12-10) or 'all'; mine: the signed-in player's own duels per format
const ME_MIN = 5;   // under Me a win rate needs 5 duels, and the list needs 5 duels to show at all
const LVN = [['beginner', 'Beginner'], ['intermediate', 'Intermediate'], ['advanced', 'Advanced'], ['tournament', 'Tournament']];
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pct = n => n.toFixed(1) + '%', num = n => Number(n || 0).toLocaleString('en-US');
const FMTN = { goat: 'Goat', pc: 'Perfect Circle', edison: 'Edison' }, FMTS = PC_ON ? ['goat', 'pc', 'edison'] : ['goat', 'edison'];   /* Perfect Circle with 1.94 (formats.js PC_ON) */   // the game's order (js/formats.js)

/* ---------- the deck group a saved duel is counted under (game.js saveDuel sends it as dg, dgc) ---------- */
export function metaGroup(f, d) {
  const FM = window.FORMATS; if (!d || !FM || !FM[f]) return null;
  if (d.kind === 'Sealed' || d.sealed || d.draft || d.kind === 'Random' || d.kind === 'Jank') return null;   // Sealed, Draft and Jank decks aren't constructed decks
  const pre = FM[f].decks;
  if (!d.custom) { const hit = pre.find(x => (x.key || x.name) === d.key) || pre.find(x => x.name === d.name); return hit ? { g: hit.name, c: 0 } : null; }
  const main = (d.main || []).map(Number); if (!main.length) return null;
  const want = new Map(); for (const id of main) want.set(id, (want.get(id) || 0) + 1);
  let best = null, bestN = 0;
  for (const x of pre) for (const m of [x.main, ...(x.versions || []).map(v => v.main)]) {
    if (!m) continue; const used = new Map(); let n = 0;
    for (const id0 of m) { const id = +id0, u = used.get(id) || 0; if (u < (want.get(id) || 0)) { n++; used.set(id, u + 1); } }
    if (n > bestN) { bestN = n; best = x.name; }
  }
  return { g: best && bestN / main.length >= 0.6 ? best : 'Other', c: 1 };
}

/* ---------- data ---------- */
const keyOf = () => `${MS.f}|${MS.days}|${MS.level}`;
async function load() {
  const k = keyOf(); if (MS.data.has(k) || MS.busy.has(k)) return; MS.busy.add(k);
  let v;
  try { const r = await fetch(`${G.meta.url}/meta?format=${MS.f}&mode=cpu&days=${MS.days}&level=${MS.level}`); v = r.ok ? await r.json() : { err: true }; }
  catch (e) { v = { err: true }; }
  MS.busy.delete(k); MS.data.set(k, v);
  if (MS.redraw) MS.redraw();
}
/* Me (Zack approved game-design's mock-up 2026-12-10, play/mockups/meta-report-me/): the same report over the signed-in player's own saved
   duels of the last 30 days (accounts Worker POST /duels/meta, one ask per format each time the tab opens). The 7-day range and the
   computer level are filtered here. A duel saved before the meta report existed has no deck group, so it is worked out from its deck's
   name: a prebuilt deck by name, a deck saved in this browser by its cards; anything else counts as Other. */
const signed = () => !!(G && G.signedIn && G.signedIn());
function groupOld(f, name) {
  const pre = ((window.FORMATS || {})[f] || { decks: [] }).decks; if (pre.some(x => x.name === name)) return { g: name, c: 0 };
  try { const d = JSON.parse(localStorage.getItem('lrplay:decks') || '[]').find(x => x && x.name === name && (!x.fmt || x.fmt === f)); if (d) return metaGroup(f, { ...d, custom: true }); } catch (e) {}
  return { g: 'Other', c: 1 };   // a custom deck built on another device, or renamed or deleted since: still the player's duel
}
async function loadMine() {
  const f = MS.f; if (!signed() || MS.mine.has(f) || MS.mbusy.has(f)) return; MS.mbusy.add(f);
  let v = { err: true };
  try { const A = G.acct; let tok = null; for (let i = 0; i < 8 && A && !(tok = await A.token()); i++) await new Promise(r => setTimeout(r, 500));   // sign-in may still be starting up right after the game opens
    let pid = null; try { pid = localStorage.getItem('lrplay:pid'); } catch (e) {}
    if (tok) { const r = await fetch(A.API + '/duels/meta', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: JSON.stringify({ pid, format: f }) });
      if (r.ok) { const j = await r.json(); if (Array.isArray(j.duels)) v = { duels: (j.duels || []).map(d => { const g = d.dg ? { g: String(d.dg), c: d.dgc ? 1 : 0 } : groupOld(f, d.you); const lv = LVA[d.level] || d.level;
        return g && LVN.some(l => l[0] === lv) ? { t: Date.parse(d.created), lv, win: d.result === 'win' ? 1 : 0, g: g.g, c: g.c, you: d.you || '' } : null; }).filter(Boolean) }; } } }
  catch (e) {}
  MS.mbusy.delete(f); MS.mine.set(f, v);
  if (MS.redraw) MS.redraw();
}
const LVA = { easy: 'beginner', normal: 'intermediate', hard: 'advanced', experienced: 'tournament' };
function viewMe() {
  if (!signed()) return { state: 'out', me: true };
  const M = MS.mine.get(MS.f); if (!M) return { state: 'loading', me: true }; if (M.err) return { state: 'err', me: true };
  const since = Date.now() - MS.days * 864e5, min = ME_MIN, by = new Map(), builds = new Set();
  let total = 0;
  for (const d of M.duels) { if (!(d.t >= since)) continue;
    let r = by.get(d.g); if (!r) by.set(d.g, r = { name: d.g, plays: 0, wins: 0, cust: 0, lv: {}, all: 0 });
    r.all++; const x = r.lv[d.lv] || (r.lv[d.lv] = [0, 0]); x[0]++; x[1] += d.win;
    if (MS.level !== 'all' && d.lv !== MS.level) continue;
    total++; r.plays++; r.wins += d.win; r.cust += d.c; if (d.g === 'Other') builds.add(d.you); }
  const rows0 = [...by.values()].filter(r => r.plays).map(r => ({ ...r, share: r.plays / total * 100, wr: r.wins / r.plays * 100, low: r.plays < min }));
  let other = rows0.find(r => r.name === 'Other') || null, named = rows0.filter(r => r.name !== 'Other');
  if (!named.length && other && total >= min) { named = [other]; other = null; }   // every duel was with a deck we can't name: show them as one Other row, never as "not enough duels"
  if (total < min || !named.length) return { state: 'empty', me: true, total, decks: named.length, min };
  const byShare = [...named].sort((a, b) => b.plays - a.plays || b.wins - a.wins); byShare.forEach((r, i) => { r.srank = i + 1; const d = deckOf(r.name); r.tag = d ? d.tier : ''; });
  const rows = MS.sort === 'wr' ? [...named].sort((a, b) => (a.low - b.low) || (b.wr - a.wr) || (b.plays - a.plays)) : byShare;
  const best = named.filter(r => !r.low).sort((a, b) => b.wr - a.wr)[0] || null;
  const spot = (MS.pick && named.find(r => r.name === MS.pick)) || byShare[0];
  return { state: 'ok', me: true, total, decks: named.length, rows, byShare, other, otherN: builds.size, most: byShare[0], best, spot, min };
}
// the deck list's own facts for a group: its best tier, its picture
function deckOf(name) {
  const f = MS.f, T = G.meta.TIERS[f] || [], all = (window.FORMATS[f] || { decks: [] }).decks.filter(x => x.name === name);
  all.sort((a, b) => (T.indexOf(a.tier) + 99) % 99 - (T.indexOf(b.tier) + 99) % 99);
  return all[0] || null;
}
const tagTxt = t => MS.f === 'goat' ? (G.meta.TIERNAME[t] || t) : t;
const tagCls = t => t === 'Top 5' || t === 'A' ? ' mr-t5' : '';
function art(name, extra) {
  const d = deckOf(name); if (!d) return `style="background:#100c0a${extra ? ';' + extra : ''}"`;
  let st = ''; try { st = G.meta.posterBg(G.meta.posterId(MS.f, { ...d, key: d.key || d.name })); } catch (e) {}
  return `style="${esc(st)}${extra ? ';' + extra : ''}"`;
}
function view() {
  if (MS.who === 'me') return viewMe();
  const D = MS.data.get(keyOf()); if (!D) return { state: 'loading' }; if (D.err) return { state: 'err' };
  const total = D.totals && D.totals.duels || 0; if (!total) return { state: 'empty', total: 0, decks: 0 };
  const min = MS.days === 7 ? 20 : 50;
  const rows0 = D.rows.map(r => ({ name: r.deck, plays: r.plays, wins: r.wins, cust: r.cust || 0, lv: r.lv || {}, share: r.plays / total * 100, wr: r.plays ? r.wins / r.plays * 100 : 0, low: r.plays < min }));
  const other = rows0.find(r => r.name === 'Other') || null, named = rows0.filter(r => r.name !== 'Other');
  if (!named.length) return { state: 'empty', total, decks: 0 };
  const byShare = [...named].sort((a, b) => b.plays - a.plays); byShare.forEach((r, i) => { r.srank = i + 1; const d = deckOf(r.name); r.tag = d ? d.tier : ''; });
  const rows = MS.sort === 'wr' ? [...named].sort((a, b) => (a.low - b.low) || (b.wr - a.wr) || (b.plays - a.plays)) : byShare;
  const best = named.filter(r => !r.low).sort((a, b) => b.wr - a.wr)[0] || null;
  const spot = (MS.pick && named.find(r => r.name === MS.pick)) || byShare[0];
  return { state: 'ok', total, decks: D.totals.decks || named.length, rows, byShare, other, most: byShare[0], best, spot, min };
}

/* ---------- drawing (the mock-up's sizes and colors; css/site.css "Meta report") ---------- */
const I = {
  chev: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#a89c8d" stroke-width="3" stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg>',
  info: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#a89c8d" stroke-width="2.4" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><path d="M12 11v6M12 7.5v.5"/></svg>',
  grp: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="9" rx="1.5"/><path d="M6.5 12v3h11v-3M12 15v5"/></svg>',
};
const SIGNIN = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h4a2 2 0 012 2v14a2 2 0 01-2 2h-4M10 17l5-5-5-5M15 12H3"/></svg>';   // Lucide log-in (ISC)
// the words that change under Me (the mock-up's L)
function labels(V) {
  const fmtName = FMTN[MS.f], min = V.me ? ME_MIN : MS.days === 7 ? 20 : 50, lvTxt = MS.level === 'all' ? 'all levels' : (LVN.find(l => l[0] === MS.level) || [, ''])[1] + ' level';
  return V.me ? { duels: 'Your duels', decks: 'Decks you used', most: 'Your most played', best: `Your best deck (${min}+ duels)`, h3: `Your ${fmtName} decks vs Computer, last ${MS.days} days`,
    share: 'Your play share', wr: 'Your win rate', rank: n => `#${n} most played by you`, trioS: 'Your share', trioW: 'Your win rate', built: 'How you built it', pre: 'Prebuilt list', cust: 'Your custom builds',
    other: V.otherN ? `Other (${V.otherN} build${V.otherN === 1 ? '' : 's'})` : 'Other', foot: `Win rate is your record with that deck against the computer, ${lvTxt}. Under ${min} duels it shows in grey. `,
    psum: `<b>${num(V.total)}</b> of your duels · <b>${V.decks}</b> deck${V.decks === 1 ? '' : 's'}`, phd: 'YOUR DECKS · PLAY SHARE' }
  : { duels: 'Duels counted', decks: 'Decks seen', most: 'Most played', best: `Best win rate (${min}+ duels)`, h3: `${fmtName} decks vs Computer, last ${MS.days} days`,
    share: 'Play share', wr: 'Win rate', rank: n => `#${n} most played`, trioS: 'Play share', trioW: 'Win rate', built: 'How players built it', pre: 'Prebuilt list', cust: 'Custom, grouped here',
    other: 'Other', foot: `Win rate is the player's record with that deck against the computer, ${lvTxt}. Under ${min} duels it shows in grey. `,
    psum: `<b>${num(V.total)}</b> duels · <b>${V.decks}</b> decks`, phd: 'DECK · PLAY SHARE' };
}
const wrBar = w => { const d = Math.min(14, Math.abs(w - 50)) / 14 * 50; return `<div class="mr-wr"><i class="${w >= 50 ? 'mr-up' : 'mr-dn'}" style="width:${d}%"></i></div>`; };
const groupNote = `Custom decks count too: each one is grouped with the prebuilt deck it shares the most cards with. Builds that match none closely go in <b>Other</b>.`;
function sliders(mob) {
  const f = `<div class="mr-sl${mob ? ' mr-full' : ''}">${FMTS.map(k => `<button class="${MS.f === k ? 'mr-on' : ''}" data-mr="f" data-v="${k}"${mob ? ' style="padding:0 6px"' : ''}>${FMTN[k]}</button>`).join('')}</div>`;
  const t = `<div class="mr-sl${mob ? ' mr-full' : ''}"><button class="mr-on" data-mr="t" data-v="cpu">vs Computer</button><button data-mr="t" data-v="pvp" aria-disabled="true">vs Players <span class="mr-soon">Soon</span></button></div>`;
  const r = `<div class="mr-sl${mob ? ' mr-full' : ''}"><button class="${MS.days === 7 ? 'mr-on' : ''}" data-mr="r" data-v="7">${mob ? '7 days' : 'Last 7 days'}</button><button class="${MS.days === 30 ? 'mr-on' : ''}" data-mr="r" data-v="30">${mob ? '30 days' : 'Last 30 days'}</button></div>`;
  const w = `<div class="mr-sl${mob ? ' mr-full' : ''}"><button class="${MS.who === 'me' ? 'mr-on' : ''}" data-mr="w" data-v="me">Me</button><button class="${MS.who === 'me' ? '' : 'mr-on'}" data-mr="w" data-v="all">All players</button></div>`;
  return { f, t, r, w };
}
const lvSel = () => `<div class="mr-sel"><span>${MS.level === 'all' ? 'All levels' : (LVN.find(l => l[0] === MS.level) || [, 'All levels'])[1]}</span>${I.chev}<select data-mr="lv" aria-label="Computer level"><option value="all"${MS.level === 'all' ? ' selected' : ''}>All levels</option>${LVN.map(([k, n]) => `<option value="${k}"${MS.level === k ? ' selected' : ''}>${n}</option>`).join('')}</select></div>`;
const sortSel = () => `<div class="mr-sortk"><span class="mr-cap">Sorted by ${MS.sort === 'wr' ? 'win rate' : 'play share'}</span>${I.chev}<select data-mr="sort" aria-label="Sort by"><option value="share"${MS.sort === 'share' ? ' selected' : ''}>Play share</option><option value="wr"${MS.sort === 'wr' ? ' selected' : ''}>Win rate</option></select></div>`;
const msg = (t, sub) => `<div class="mr-msg"><b>${t}</b>${sub ? `<span>${sub}</span>` : ''}</div>`;
const stateMsg = V => V.state === 'loading' ? msg('Loading…') : V.state === 'err' ? msg(V.me ? 'Couldn’t load your duels.' : 'Couldn’t load the meta report.', 'Check your connection and try again.')
  : V.state === 'out' ? `<div class="mr-msg"><b>Sign in to see your deck stats</b><span>Your duels against the computer are saved to your account. Sign in and this shows the decks you play most and how you do with each.</span><button class="mr-k mr-ko" data-mr="signin">${SIGNIN}Sign in</button></div>`
  : V.me ? msg('Not enough duels yet', `Finish ${V.min} duels against the computer and your decks show up here. You've played ${V.total} so far.`)
  : msg('Not enough duels yet', 'Finished duels against the computer show up here within the hour.');

function web(V) {
  const s = sliders(false), ok = V.state === 'ok', L = labels(V);
  const top = `<div class="mr mr-ctl"><div><div class="mr-cl">Show</div>${s.w}</div><div><div class="mr-cl">Format</div>${s.f}</div><div><div class="mr-cl">Duels</div>${s.t}</div><div><div class="mr-cl">Time range</div>${s.r}</div>
    <div><div class="mr-cl">Computer level</div>${lvSel()}</div><div class="mr-sp"></div><div class="mr-fine">Updated every hour<br>Practice duels are not counted</div></div>
  <div class="mr mr-stats">
    <div class="mr-st"><div><div class="mr-l">${L.duels}</div><div class="mr-v">${ok || V.state === 'empty' ? num(V.total) : '–'}</div></div></div>
    <div class="mr-st"><div><div class="mr-l">${L.decks}</div><div class="mr-v">${ok || V.state === 'empty' ? V.decks : '–'}</div></div></div>
    <div class="mr-st">${ok ? `<div class="mr-art" ${art(V.most.name)}></div>` : ''}<div style="min-width:0"><div class="mr-l">${L.most}</div><div class="mr-v mr-v2">${ok ? `${esc(V.most.name)} <small>${pct(V.most.share)}</small>` : '–'}</div></div></div>
    <div class="mr-st">${ok && V.best ? `<div class="mr-art" ${art(V.best.name)}></div>` : ''}<div style="min-width:0"><div class="mr-l">${L.best}</div><div class="mr-v mr-v2">${ok && V.best ? `${esc(V.best.name)} <small>${pct(V.best.wr)}</small>` : '–'}</div></div></div>
  </div>`;
  const head = `<div class="mr-stripes"></div><div class="mr-ph"><div class="mr-tick"></div><h3>${L.h3}</h3><div style="flex:1"></div>${ok ? sortSel() : ''}</div>`;
  if (!ok) return top + `<div class="mr mr-main"><div class="mr-pn mr-tbl">${head}${stateMsg(V)}</div><div class="mr-pn mr-spot"><div class="mr-stripes"></div><div class="mr-how" style="margin-top:18px"><div class="mr-note" style="display:flex;gap:10px">${I.grp}<div>${groupNote}</div></div></div></div></div>`;
  const list = MS.all ? V.rows : V.rows.slice(0, 10), mx = V.byShare[0].share, s1 = V.spot;
  const tr = list.map((r, i) => `<div class="mr-tr${r === s1 ? ' mr-sel1' : ''}" data-mr="pick" data-v="${esc(r.name)}"><div class="mr-rk${i < 3 ? ' mr-top' : ''}">${i + 1}</div><div class="mr-art" ${art(r.name)}></div>
    <div class="mr-nm"><span>${esc(r.name)}</span>${r.tag ? `<i class="mr-tag${tagCls(r.tag)}">${esc(tagTxt(r.tag))}</i>` : ''}</div>
    <div class="mr-cell"><div class="mr-bar"><i style="width:${r.share / mx * 100}%"></i></div><div class="mr-n">${pct(r.share)}</div></div>
    <div class="mr-cell"><div class="mr-n${r.low ? ' mr-low' : ''}">${pct(r.wr)}</div>${wrBar(r.wr)}</div>
    <div class="mr-du">${num(r.plays)}</div></div>`).join('');
  const O = V.other, other = O ? `<div class="mr-tr mr-oth"><div class="mr-rk">·</div><div class="mr-art" style="background:#100c0a"></div><div class="mr-nm"><span>${esc(L.other)}</span></div>
    <div class="mr-cell"><div class="mr-bar"><i style="width:${Math.min(100, O.share / mx * 100)}%;background:#6b5a4b"></i></div><div class="mr-n">${pct(O.share)}</div></div>
    <div class="mr-cell"><div class="mr-n${O.low ? ' mr-low' : ''}">${pct(O.wr)}</div>${wrBar(O.wr)}</div><div class="mr-du">${num(O.plays)}</div></div>` : '';
  const more = V.rows.length > 10 ? `<button class="mr-k mr-ksm" data-mr="all">${MS.all ? 'Show top 10' : `Show all ${V.rows.length} decks`}</button>` : '';
  const lv = `<div class="mr-sec"><div class="mr-cap">Win rate by computer level</div>${LVN.map(([k, n]) => { const x = s1.lv[k]; const w = x && x[0] ? x[1] / x[0] * 100 : null;
    return `<div class="mr-lv"><span>${n}</span>${w == null ? '<div class="mr-wr"></div>' : wrBar(w)}<div class="mr-n${x && x[0] < V.min ? ' mr-low' : ''}">${w == null ? '–' : Math.round(w) + '%'}</div></div>`; }).join('')}</div>`;
  const preP = s1.plays ? Math.round((s1.plays - s1.cust) / s1.plays * 100) : 0;
  return top + `<div class="mr mr-main">
    <div class="mr-pn mr-tbl">${head}
      <div class="mr-tr mr-th"><div style="text-align:center">#</div><div></div><div>Deck</div><div>${L.share}</div><div>${L.wr}</div><div style="text-align:right">Duels</div></div>
      <div class="mr-rows${MS.all ? ' mr-allon' : ''}">${tr}${other}</div>
      <div class="mr-tfoot">${I.info}<div class="mr-note">${L.foot}</div><div style="flex:1"></div>${more}</div>
    </div>
    <div class="mr-pn mr-spot"><div class="mr-stripes"></div>
      <div class="mr-hero" ${art(s1.name, 'background-position:center 30%')}><span class="mr-badge mr-rk1">${L.rank(s1.srank)}</span><div class="mr-plate"><div class="mr-k1">${FMTN[MS.f]}${s1.tag ? ' · ' + esc(tagTxt(s1.tag)) : ''}</div><div class="mr-k2">${esc(s1.name)}</div></div></div>
      <div class="mr-trio"><div><div class="mr-l">${L.trioS}</div><div class="mr-v">${pct(s1.share)}</div></div><div><div class="mr-l">${L.trioW}</div><div class="mr-v${s1.low ? ' mr-low' : ''}">${pct(s1.wr)}</div></div><div><div class="mr-l">Duels</div><div class="mr-v">${num(s1.plays)}</div></div></div>
      ${lv}
      <div class="mr-sec"><div class="mr-cap">${L.built}</div><div class="mr-split"><i style="width:${preP}%;background:#ff5b1f"></i><i style="width:${100 - preP}%;background:#f59e0b"></i></div>
        <div class="mr-legend"><span><i style="background:#ff5b1f"></i>${L.pre} ${preP}%</span><span><i style="background:#f59e0b"></i>${L.cust} ${100 - preP}%</span></div></div>
      <div class="mr-how"><div class="mr-note" style="display:flex;gap:10px">${I.grp}<div>${groupNote}</div></div></div>
    </div></div>`;
}
function phone(V) {
  const s = sliders(true), ok = V.state === 'ok', L = labels(V);
  const top = `<div class="mr-pstr mr-stripes"></div>
    <div class="mr-pctl">${s.w}<div class="mr-row"><div style="flex:1">${s.f}</div><div style="flex:1">${s.r}</div></div>${s.t}</div>
    <div class="mr-psum"><span>${ok || V.state === 'empty' ? L.psum : '&nbsp;'}</span><span>Practice not counted</span></div>`;
  if (!ok) return top + `<div class="mr-plist">${stateMsg(V)}<div class="mr-pnote">${I.grp}<div>${groupNote}</div></div></div>`;
  const mx = V.byShare[0].share, O = V.other;
  const row = (r, i, hl) => `<div class="mr-prow${hl ? ' mr-hl' : ''}"><div class="mr-rk${i < 3 ? ' mr-top' : ''}">${i + 1}</div><div class="mr-art" ${art(r.name)}></div>
    <div style="min-width:0"><div class="mr-nm">${esc(r.name)}</div><div class="mr-sh"><span>${pct(r.share)}</span><div class="mr-bar"><i style="width:${r.share / mx * 100}%"></i></div></div></div>
    <div class="mr-w"><b class="${r.low ? 'mr-low' : ''}">${r.wr.toFixed(1)}%</b><small>${num(r.plays)} DUELS</small></div></div>`;
  const rows = V.rows.map((r, i) => row(r, i, i === 0)).join('');
  const other = O ? `<div class="mr-prow mr-oth"><div class="mr-rk">·</div><div class="mr-art" style="background:#100c0a"></div>
    <div style="min-width:0"><div class="mr-nm">${esc(L.other)}</div><div class="mr-sh"><span>${pct(O.share)}</span><div class="mr-bar"><i style="width:${Math.min(100, O.share / mx * 100)}%;background:#6b5a4b"></i></div></div></div>
    <div class="mr-w"><b class="${O.low ? 'mr-low' : ''}">${O.wr.toFixed(1)}%</b><small>${num(O.plays)} DUELS</small></div></div>` : '';
  return top + `<div class="mr-plist">
    <div class="mr-prow mr-phd"><div>#</div><div></div><div>${L.phd}</div><div style="text-align:right">WIN RATE</div></div>
    ${rows}${other}
    <div class="mr-pnote">${I.grp}<div>${groupNote}</div></div></div>`;
}

/* ---------- the Ranks screen calls these ---------- */
export function metaInit(g) { G = g; addEventListener('lr:acct', () => { MS.mine.clear(); if (MS.who === 'me' && MS.redraw) MS.redraw(); }); }   // signing in or out redraws Me
// the Leaderboard | Decks switch at the top of Ranks
export const metaSwitch = (pane, mob) => `<div class="mr mr-sw${mob ? ' mr-swm' : ''}"><div class="mr-sl${mob ? ' mr-full' : ''}"><button class="${pane !== 'decks' ? 'mr-on' : ''}" data-rksw="lb">Leaderboard</button><button class="${pane === 'decks' ? 'mr-on' : ''}" data-rksw="decks">Decks</button></div></div>`;
// a fresh look each time the Decks tab is opened (the Worker and the browser cache each answer for an hour)
export function metaOpen(redraw) {
  MS.redraw = redraw; MS.data.clear(); MS.mine.clear(); MS.pick = null; MS.all = false;
  if (!MS.f) { let f = 'edison'; try { f = (JSON.parse(localStorage.getItem('lrplay:sel') || '{}').fmt) || f; } catch (e) {} MS.f = FMTN[f] ? f : 'edison'; }
  if (MS.who === 'me') loadMine(); else load();
}
export function metaHTML(mob) { const V = view(); if (V.state === 'loading') { if (V.me) loadMine(); else load(); } return mob ? `<div class="mr mr-pb">${phone(V)}</div>` : web(V); }
// a click inside the report: returns true when it handled it
export function metaClick(b) {
  const k = b.dataset.mr; if (!k) return false;
  if (k === 't') { if (b.dataset.v === 'pvp' && G.toast) G.toast('vs Players opens with online duels. Soon!'); return true; }
  if (k === 'signin') { if (G.signIn) G.signIn(); return true; }
  if (k === 'w') { if (b.dataset.v === MS.who) return true; MS.who = b.dataset.v === 'all' ? 'all' : 'me'; MS.pick = null; MS.all = false; }
  else if (k === 'f' && b.dataset.v !== MS.f) { MS.f = b.dataset.v; MS.pick = null; MS.all = false; }
  else if (k === 'r' && +b.dataset.v !== MS.days) { MS.days = +b.dataset.v; MS.pick = null; }
  else if (k === 'all') MS.all = !MS.all;
  else if (k === 'pick') MS.pick = b.dataset.v;
  else return true;
  if (MS.redraw) MS.redraw(); return true;
}
export function metaChange(sel) {
  const k = sel.dataset.mr;
  if (k === 'lv') MS.level = sel.value; else if (k === 'sort') MS.sort = sel.value === 'wr' ? 'wr' : 'share'; else return false;
  if (MS.redraw) MS.redraw(); return true;
}
