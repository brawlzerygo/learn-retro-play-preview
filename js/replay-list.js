/* Saved replays, one line per match (a player's idea, 2026-12-30; Zack picked list B). Who you faced, both decks, the format, how you met, the
   score and when; a best of three opens any of its games. The rows come from /duels/mine and are never added to your stats. */

// Rows newest first. The games of one match share a room and count down; a room can play several matches, so a new one starts when the number stops going down
export function groupReplays(rows) {
  const out = [], last = new Map();
  for (const d of rows) {
    const key = d.level === 'online' && d.room ? d.room : null, g = key && last.get(key), p = g && g.games[0];
    if (p && +p.game > +d.game && !d.score) { g.games.unshift(d); continue; }
    const m = { games: [d], top: d }; out.push(m); if (key) last.set(key, m);
  }
  return out;
}
/* How a match ended, from your side: the score saved with the game that decided it, what your account says, or the games themselves.
   One game alone is just that game's result. */
export function matchResult(m, decided = []) {
  const d = m.top, n = k => m.games.filter(g => g.result === k).length; let s = d.score || null;
  if (!s && d.level === 'online') { const x = decided.find(q => q.id === 'o' + d.id && q.mo); if (x) s = x.mscore; }
  const open = !!d.open; if (!s && m.games.length > 1) s = [n('win'), n('loss')];
  if (open) return { r: null, open: true, score: null };
  if (!s || (m.games.length < 2 && s[0] + s[1] < 2)) return { r: d.result, score: null };
  return { r: s[0] > s[1] ? 'win' : s[0] < s[1] ? 'loss' : d.result, score: s };
}
export function whenText(at, now = new Date()) {
  const t = new Date(at); if (isNaN(t)) return ''; const day = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(), n = Math.round((day(now) - day(t)) / 864e5);
  const time = t.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return n === 0 ? 'Today, ' + time : n === 1 ? 'Yesterday, ' + time : t.toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(t.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }) });
}
const KIND = { ranked: 'Ranked', quick: 'Quick match', match: 'Online match', friend: 'Friend room' }, TILE = { win: ['W', 'Won'], loss: ['L', 'Lost'], draw: ['D', 'Draw'] }, PAGE = 20;

function rowHtml(m, i, X) {
  const d = m.top, e = X.esc, on = d.level === 'online', R = matchResult(m, X.won), many = m.games.length > 1 || !!R.score, [t, word] = TILE[R.r] || ['–', R.open ? 'Still being played' : 'No result'];
  const how = [X.fmtName(d.format), on ? KIND[d.kind] || 'Online' : X.levelName(d.level)].join(' · ');
  const sub = [R.open ? 'Match still being played' : R.score ? `${R.r === 'loss' ? 'Lost' : R.r === 'win' ? 'Won' : 'Tied'} ${R.score[0]} to ${R.score[1]}` : m.games.length < 2 && d.turns ? `${d.turns} turn${+d.turns === 1 ? '' : 's'}` : '', whenText(d.created)].filter(Boolean).join(' · ');
  const decks = on ? (d.cpu ? `${d.you || 'Your deck'} vs ${d.cpu}` : d.you || '') : `${d.you} vs ${d.cpu}`, name = on ? d.opp || 'Opponent' : 'Computer';
  const key = (g, k) => `<button type="button" class="rlKey${many ? '' : ' one'}" data-rl="watch" data-i="${i}" data-k="${k}" aria-label="Watch ${many ? 'game ' + e(g.game || k + 1) + ' ' : ''}against ${e(name)}">${X.icon('play', 15)}<span>${many ? 'Game ' + e(g.game || k + 1) : 'Watch'}</span></button>`;
  const face = X.mobile ? '' : `<i class="rlFace${d.pfp ? '' : ' no'}"${d.pfp ? ` style="${X.face(d.pfp)}"` : ''}>${d.pfp ? '' : X.icon(on ? 'user' : 'monitor', 22)}</i>`;
  return `<div class="rlRow${many ? ' many' : ''}"><span class="rlRes ${R.r || 'none'}" data-lg="wl" role="img" aria-label="${word}">${t}</span>${face}<div class="rlTxt"><b>vs ${e(name)}</b><span>${e(decks)}</span><small>${e(how)}<i> · </i><u>${e(sub)}</u></small></div><div class="rlGames">${m.games.map(key).join('')}</div><button type="button" class="rlKey sq" data-rl="more" data-i="${i}" aria-label="More for the duel against ${e(name)}">${X.icon('more', 20)}</button></div>`;
}

export async function openReplayList(X) {
  let side = X.online ? 'online' : 'cpu', fmt = 'all', shown = PAGE, list = [], load = 0; const cache = {};
  const dlg = X.sheet('Replays', '<div class="rlDD"></div><div class="savedReplayList" role="status"></div>'), box = dlg.querySelector('.savedReplayList'), dds = dlg.querySelector('.rlDD'); dlg.classList.add('rlSheet');
  const uid = X.acct()?.uid?.() ?? null; let pid = null; try { pid = localStorage.getItem('lrplay:pid'); } catch (e) { /* no storage */ }
  const active = () => dlg.open && !dlg.classList.contains('out') && uid === (X.acct()?.uid?.() ?? null), file = () => { dlg.dismiss(); X.pickFile(); };
  if (!X.mobile) { const b = document.createElement('button'); b.type = 'button'; b.className = 'toolKey rlFile'; b.textContent = 'Open a file'; b.onclick = file; dlg.querySelector('.cfDone').before(b); }
  const heads = () => { dds.innerHTML = X.ddKey('rl-side', 'Duels', side, [['online', 'Online'], ['cpu', 'Computer']]) + X.ddKey('rl-fmt', 'Format', fmt, [['all', 'All formats'], ...X.formats])
    + (X.mobile ? X.ddKey('rl-more', 'More', '', [['file', 'Open a replay file']]).replace('class="dd pz-dd"', 'class="rlKey sq"').replace(/<small class="pz-ddl">.*?<\/b><svg.*?<\/svg>/, X.icon('more', 20)).replace(/aria-selected="true"/g, 'aria-selected="false"') : ''); };
  const say = t => { box.textContent = t; };
  function paint() {
    const all = cache[side]; if (!all) return; list = groupReplays(all).filter(m => fmt === 'all' || m.top.format === fmt); X.won = side === 'online' ? X.decided() : [];
    if (!list.length) return say(all.length ? 'No replays in this format.' : side === 'online' ? 'No online replays found for this account or browser.' : 'No saved replays against the computer. Check the account and browser where you played.');
    box.innerHTML = list.slice(0, shown).map((m, i) => rowHtml(m, i, X)).join('') + (shown < list.length ? '<button type="button" class="rlKey rlNext" data-rl="next">Show more</button>' : '');
  }
  async function fill() {
    const me = ++load, on = side === 'online'; if (cache[side]) return paint(); say('Loading…');
    const stop = new AbortController(), end = () => stop.abort(), timer = setTimeout(end, 15000); dlg.addEventListener('close', end, { once: true });
    try {
      const acct = X.acct(), tok = await acct?.token(); if (!active() || me !== load) return; if (!acct || (uid && !tok)) throw Error('account');
      if (!tok && !pid) return say('Sign in, or try the browser where you played.');
      const r = await fetch(acct.API + '/duels/mine', { method: 'POST', signal: stop.signal, headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify({ pid, online: on }) });
      if (!r.ok) throw Error('lookup'); const { duels } = await r.json(); if (!Array.isArray(duels) || (on && duels.some(d => d.level !== 'online'))) throw Error('history');
      if (!active()) return; cache[on ? 'online' : 'cpu'] = duels; if (me === load) paint();
    } catch (e) { if (active() && me === load) say('Couldn’t check your replays. Check your connection and try again.'); } finally { clearTimeout(timer); dlg.removeEventListener('close', end); }
  }
  X.bind(dds, (k, v) => { if (k === 'rl-more') return file(); if (k === 'rl-side') side = v; else fmt = v; shown = PAGE; heads(); box.scrollTop = 0; fill(); });
  dlg.addEventListener('click', async e => {
    const b = e.target.closest('[data-rl]'); if (!b || !active() || box.inert) return; const a = b.dataset.rl;
    if (a === 'next') { shown += PAGE; return paint(); }
    const m = list[+b.dataset.i]; if (!m) return; if (a === 'more') { dlg.dismiss(); return X.more(m.games); }
    const d = m.games[+b.dataset.k], s = b.querySelector('span'), was = s.textContent; box.inert = true; b.classList.add('busy'); s.textContent = 'Loading…';
    const data = await X.fetchOne(d); box.inert = false; b.classList.remove('busy'); s.textContent = was; if (!active() || data === false) return;   // false: the match is still on, already said
    if (!data) return X.toast('Couldn’t load this replay. Check your connection and try again.'); dlg.dismiss(); if (!X.watch(d, data)) X.toast('This replay can’t be opened.');
  });
  heads(); await fill(); return dlg;
}
