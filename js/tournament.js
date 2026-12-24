/* Computer tournaments (Zack, 2026-12-24; pictures: game-design's tournaments-2 mock-ups). Four screens in #s-tourn: set it up, the bracket, the
   winner's drop and, once you lose, the finished bracket. The rules and the save are js/tournament-run.js, the prize js/tournament-prize.js (the
   server rolls it). A match is played through the same door as a Gauntlet duel (js/game.js startDuel, gx.tour). Nobody's deck is shown before you
   have played them: until then an opponent is a name and a sleeve. */
import * as T from './tournament-run.js?v=1017&b=1798102276';
import { WIN, topLevel } from './tournament-prize.js?v=1017&b=1798102276';
import { ddKey, bindRanks } from './rankSelect.js?v=1017&b=1798102276';
import { BADGES } from './xp.js?v=1017&b=1798102276';
import { boosters } from './card-rewards.js?v=1017&b=1798102276';
import { SET_SLEEVES } from './sleeve-set.js?v=1017&b=1798102276';
const ROUND = { 8: 'Round of 16', 4: 'Quarterfinal', 2: 'Semifinal', 1: 'Final' }, roundName = run => ROUND[run.draw[run.r].length / 2];
const CUP = '<path d="M10 14.66v1.626a2 2 0 0 1-.976 1.696A5 5 0 0 0 7 21.978"/><path d="M14 14.66v1.626a2 2 0 0 0 .976 1.696A5 5 0 0 1 17 21.978"/><path d="M18 9h1.5a1 1 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z"/><path d="M6 9H4.5a1 1 0 0 1 0-5H6"/>';
export function initTourney(G) {
  const { esc, S, MOBILE: P } = G, V = { scr: null, tab: null, busy: 0, fail: 0 };
  let HELD = false;
  const host = () => document.querySelector('#s-tourn .tn-tw'), signed = () => !!window.lrCards?.signedIn?.();
  /* ---------- what the player picked ---------- */
  const pick = () => { const o = G.SEL.tour || {}, f = G.formats().some(([k]) => k === o.fmt) ? o.fmt : G.formats().some(([k]) => k === G.SEL.fmt) ? G.SEL.fmt : G.formats()[0][0];
    return { fmt: f, size: o.size === 16 ? 16 : 8, bo: o.bo === 3 ? 3 : 1, level: G.levels.some(l => l[0] === o.level) ? o.level : G.SEL.level, you: o.you || {} }; };
  const keep = x => { G.SEL.tour = { ...pick(), ...x }; G.saveSel(); };
  const deckOf = o => { const ready = G.readyDecks(o.fmt), k = [o.you[o.fmt], (G.SEL[o.fmt] || {}).you, ready[0]].find(k => k && ready.includes(k)); return k ? G.deckByKey(o.fmt, k) : null; };
  const levelName = l => { const n = (G.levels.find(x => x[0] === l) || [])[1] || l; return n === 'Tournament' ? 'Tournament level' : n; };
  /* ---------- pieces ---------- */
  const art = (f, d) => { const a = d.name === 'Goat Control' && !d.poster ? { src: 'assets/art/72989439.webp' } : G.enterArt(f, d); return `background-image:url(${a.src})${a.card ? ';background-size:131% auto;background-position:50% 34%' : ''}`; }, sleeve = id => `background-image:url(${G.sleeveUrl(id)})`;
  const btn = (a, t, cls = 'pri', off = '') => `<button type="button" class="gb ${cls} tn-go" data-t="${a}"${off}>${t}</button>`;
  const mySleeve = run => G.mySleeve(run.you);
  const who = (run, i) => i === 0 ? { n: 'You', sl: mySleeve(run) } : run.ppl[i];
  const row = (a, b) => `<div class="tn-row"><span>${a}</span><b>${b}</b></div>`;
  function dropBox(o) {
    const top = topLevel(o.level), big = WIN[o.size].drop, late = big && window.lrCards?.tourneyToday?.(), ic = (i, n) => `<div class="tn-kind"><svg aria-hidden="true"><use href="#${i}"/></svg>${n}</div>`;
    const name = !big || late ? 'Card pack' : top ? '<span class="tn-lg">Legendary</span> or <span class="tn-my">Mythic</span> drop' : '<span class="tn-ra">Rare</span> or <span class="tn-ep">Epic</span> card';
    const say = !signed() ? 'Prizes need a free account. Sign in before you enter.' : late ? "You already won today's drop. Win again today and you get a card pack. The next drop is tomorrow."
      : big ? "Guaranteed when you win the final. It's random, and you find out what it is when you win." : 'Guaranteed when you win the final. Play with 16 players for a Legendary or Mythic drop.';
    return `<div class="tn-drop${!big || late ? ' tn-pk' : top ? '' : ' tn-low'}"><div class="tn-qm"><i>?</i></div><div><b>${name}</b><p>${say}</p></div></div>${big && !late && top ? `<div class="tn-kinds">${ic('i-cards', 'Card')}${ic('i-image', 'Sleeve')}${ic('i-grid', 'Board')}</div>` : ''}`;
  }
  /* ---------- the screens ---------- */
  function setupH() {
    const o = pick(), d = deckOf(o), run = T.load(o.fmt), open = run && !run.over, fn = G.fmtName(o.fmt), w = WIN[o.size], q = open ? run : o, yd = open ? run.you : d;
    const hero = yd ? `<button type="button" class="tn-a tn-sh tn-deck" data-t="deck" style="${art(o.fmt, yd)}"${open ? ' disabled' : ''} aria-label="Your deck, ${esc(yd.name)}. ${open ? 'Locked for this tournament' : 'Change it'}"><div><span class="tn-k">Your deck</span><b>${esc(yd.name)}</b><small>${yd.main.length} cards, ${(yd.side || []).length} in the Side Deck</small></div>${open ? '' : '<span class="tn-chg gb">Change deck</span>'}</button>`
      : `<button type="button" class="tn-a tn-sh tn-deck" data-t="deck"><div><span class="tn-k">Your deck</span><b>Pick a deck</b></div></button>`;
    const lock = open ? ' locked' : '', dd = (k, label, v, L) => ddKey(k, label, v, L), dds = `<div class="tn-dds">${dd('tr-fmt', 'Format', o.fmt, G.formats())}<div class="tn-lk${lock}">${dd('tr-size', 'Players', q.size, [[8, '8'], [16, '16']])}</div><div class="tn-lk${lock}">${dd('tr-bo', 'Match', q.bo, [[1, 'Single duel'], [3, 'Best of three']])}</div><div class="tn-lk${lock}">${dd('tr-lv', 'Computer level', q.level, G.levels.map(l => [l[0], l[1]]))}</div></div>`;
    const main = open ? btn('bracket', 'Continue tournament') : btn('enter', 'Enter tournament', 'pri', d ? '' : ' disabled');
    const note = open ? `Your ${fn} tournament is waiting: ${ROUND[run.draw[run.r].length / 2].toLowerCase()} next.` : `${o.size} players, one deck each. Nobody knows what anyone else is playing until they sit down.`;
    const title = BADGES['tr_' + o.fmt][0], w2 = WIN[q.size], rows = row('Every duel', 'XP and tickets') + row('Win the final', `+${w2.tickets} tickets, +${w2.xp} XP`) + row(`First ${esc(fn)} win`, `${esc(title)} title`);
    return `<div class="tn-p tn-pl">${hero}${dds}${main}<p class="tn-nt">${esc(note)}</p></div><div class="tn-p tn-pr"><div class="tn-k">The winner's drop</div>${dropBox(q)}<div class="tn-rows">${rows}</div></div>`;
  }
  const slot = (run, i, sc, st, x) => { if (i == null) return `<div class="tn-s tn-e" style="${x}"></div>`; const w = who(run, i), sub = i && w.met ? w.deck.name : '';
    return `<div class="tn-s ${i === 0 ? 'tn-me ' : ''}${st}" style="${x}"><i style="${sleeve(w.sl)}"></i><span>${esc(w.n)}${sub ? `<small${sub.length > 19 ? ' class="tn-lg"' : ''}>${esc(sub)}</small>` : ''}</span><em>${sc == null ? '' : sc}</em></div>`; };
  // one match: its two slots, with the score once it is played
  const pair = (run, r, m, at) => { const d = run.draw[r], res = (run.res[r] || [])[m], a = d ? d[m * 2] : null, b = d ? d[m * 2 + 1] : null, mine = d && !run.over && r === run.r && (a === 0 || b === 0);
    const one = (i, j) => slot(run, i, res && res[j], (res && res[j] < res[1 - j] ? 'tn-o' : '') + (mine && i !== 0 ? ' tn-nx' : ''), at ? at(j) : ''); return one(a, 0) + one(b, 1); };
  function bracketWeb(run) {
    const N = T.roundsOf(run.size), COL = [42, 338, 634].slice(4 - N), W = 1920; let b = '', ln = '', heads = '';
    const Y = [[156, 170], [241, 340], [411, 0]].slice(4 - N), mid = (c, i) => Y[c][0] + i * Y[c][1] + 55;   // each column's first match and the step between its matches
    for (const R of [0, 1]) { const X = c => R ? W - c - 236 : c, px = c => R ? W - c : c;
      COL.forEach((x, c) => { const n = run.size / 4 >> c; heads += `<div class="tn-k tn-hd" style="${R ? 'right' : 'left'}:${x}px">Top ${run.size >> c}</div>`;
        for (let i = 0; i < n; i++) { const m = i + (R ? n : 0); b += pair(run, c, m, j => `left:${X(x)}px;top:${Y[c][0] + i * Y[c][1] + j * 58}px`);
          if (c < COL.length - 1) { const a = mid(c, i), z = mid(c + 1, i >> 1) + (i % 2 ? 29 : -29), on = (run.draw[c] || []).slice(m * 2, m * 2 + 2).includes(0) && (run.draw[c + 1] || []).includes(0);
            ln += `<path${on ? ' class="tn-h"' : ''} d="M${px(x + 236)} ${a}H${px(x + 266)}V${z}H${px(x + 296)}"/>`; }
          else { const on = (run.draw[c] || []).slice(m * 2, m * 2 + 2).includes(0) && (run.draw[c + 1] || []).includes(0); ln += `<path${on ? ' class="tn-h"' : ''} d="M${px(870)} 466H${px(888)}"/>`; } } }); }
    const last = N - 1, fin = run.draw[last], done = run.champ != null;
    const cup = `<div class="tn-cup${done ? ' tn-won' : ''}"><div><svg width="50" height="50" viewBox="0 0 24 24" fill="none" stroke="#ffb52e" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${CUP}</svg><b>${done ? esc(who(run, run.champ).n) : 'Final'}</b>${done ? '<small>Champion</small>' : ''}</div></div>`;
    // the final's own two players, once both are known
    const f2 = fin ? `<div class="tn-fin">${pair(run, last, 0)}</div>` : '';
    return `<div class="tn-p tn-board"></div><svg class="tn-l" aria-hidden="true">${ln}</svg>${heads}${b}${cup}${f2}${run.over ? '' : `<button type="button" class="gb tn-lv" data-t="leave">Leave tournament</button>`}`;
  }
  function bracketPhone(run) {
    const N = T.roundsOf(run.size), tab = V.tab == null ? run.over ? N - 1 : run.r : V.tab, n = run.size >> tab + 1;
    return `<div class="tn-p tn-board"><div class="tn-tabs" role="tablist" style="--n:${N}">${Array.from({ length: N }, (_, c) => `<button type="button" role="tab" data-t="tab:${c}" aria-selected="${c === tab}">${c === N - 1 ? 'Final' : 'Top ' + (run.size >> c)}</button>`).join('')}</div>
      <div class="tn-ms">${Array.from({ length: n }, (_, m) => `<div class="tn-mt">${pair(run, tab, m)}</div>`).join('')}${run.over ? '' : '<button type="button" class="gb tn-lv" data-t="leave">Leave tournament</button>'}</div></div>`;
  }
  function bracketH(run) {
    const bo = `${run.bo === 3 ? 'Best of three' : 'Single duel'}, ${levelName(run.level)}`; let strip;
    if (run.over) { const won = run.over === 'won', champ = who(run, run.champ), lostR = ROUND[run.size >> (run.lostAt || 0) + 1], lt = run.lostTo && run.ppl[run.lostTo], words = won ? ['You won the tournament', `${run.size} players, ${levelName(run.level)}`] : [`${lt.n} knocked you out in the ${lostR.toLowerCase()}`, champ === lt ? `${lt.n} played ${lt.deck.name} and won the tournament.` : `${lt.n} played ${lt.deck.name}. ${champ.n} won the tournament.`];
      strip = `<div class="tn-p tn-strip tn-end"><div class="tn-a tn-sh" style="${won ? art(run.fmt, run.you) : sleeve(champ.sl)}"></div><div class="tn-wd"><span class="tn-k">${won ? 'Champion' : "You're out"}</span><b>${esc(words[0])}</b><p>${esc(words[1])}</p></div><div class="tn-bt">${won ? btn('prize', 'See your prize', 'tn-dk') : ''}${btn('new', 'New tournament')}</div></div>`; }
    else { const o = run.ppl[T.oppOf(run)], m = run.m, sided = m && run.bo === 3;
      const me = `<div class="tn-a tn-sh tn-me" style="${art(run.fmt, run.you)}"><div><small>You</small><b>${esc(run.you.name)}</b></div></div>`, op = `<div class="tn-a tn-sh tn-op" style="${sleeve(o.sl)}"><div><small>Opponent</small><b>${esc(o.n)}</b><small class="tn-un">Deck unknown</small></div></div>`;
      const go = sided ? `${btn('side', 'Side Deck', 'tn-dk')}${btn('duel', `Game ${m.w + m.l + 1}`)}` : btn('duel', T.openDuel(run) ? 'Continue duel' : 'Duel'), sub = sided ? `You ${m.w}, ${esc(o.n)} ${m.l}` : bo;
      strip = P ? `<div class="tn-p tn-strip"><div class="tn-k">${roundName(run)}, ${sided ? `game ${m.w + m.l + 1}. ${sub}` : 'your match'}</div><div class="tn-two">${me}${op}<div class="tn-vs">VS</div></div><div class="tn-bt${sided ? ' tn-tw' : ''}">${go}</div></div>`
        : `<div class="tn-p tn-strip">${me}${op}<div class="tn-act"><div><span class="tn-k">${roundName(run)}</span><div class="tn-bo">${sub}</div></div><div class="tn-bt${sided ? ' tn-tw' : ''}">${go}</div></div><div class="tn-vs">VS</div></div>`; }
    return P ? strip + bracketPhone(run) : bracketWeb(run) + strip;
  }
  // the prize as won: a picture, what it is and its name
  function prizeOf(run) {
    const g = run.got || {}; if (g.card) { const [id, r] = g.card.split('.'); return { img: G.cardImg(id), k: ['', 'Rare', 'Epic', 'Legendary', 'Mythic'][+r] + ' card', n: G.cardName(run.fmt, id), r: +r }; }
    if (g.sleeve) return { img: G.sleeveUrl(g.sleeve), k: 'Legendary sleeve', n: (SET_SLEEVES[g.sleeve] || [])[0] || 'Sleeve', r: 3 };
    if (g.board) return { img: G.boardPic(g.board), k: 'New board', n: G.boardName(g.board), r: 3, wide: 1 };
    const b = boosters[g.pack] || boosters[0]; return { pack: b, k: 'Card pack', n: b.name, r: 0 };
  }
  function winH(run) {
    const head = `<div class="tn-rays"></div><div class="tn-in"><div class="tn-k">${run.size} players, ${esc(levelName(run.level))}</div><h2>You won the tournament</h2>`, keys = `<div class="tn-bt">${btn('bracket', 'Bracket', 'tn-dk')}${btn('new', P ? 'Play again' : 'Enter another')}</div></div>`;
    if (!run.got) return `<div class="tn-p tn-win">${head}<div class="tn-wait"><svg viewBox="0 0 24 24" fill="none" stroke="#ffb52e" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${CUP}</svg><p>${!signed() ? 'Prizes need a free account. Sign in before your next tournament and the winner\'s drop is yours to keep.' : run.lost ? "Your final duel couldn't be saved online, so this win has no prize. Check your connection before your next final." : V.fail ? "Your prize couldn't be opened. Your win is saved, so you can try again." : 'Opening your prize…'}</p>${signed() && V.fail && !run.lost ? btn('claim', 'Try again') : ''}</div>${keys}</div>`;
    const z = prizeOf(run), g = run.got, cell = [...(g.title ? [[BADGES[g.title][0], 'New title']] : []), ['+' + g.tickets, 'Tickets'], ['+' + g.xp, 'XP']];
    const pic = z.pack ? `<div class="tn-pic tn-pack" style="--c:${z.pack.col};background-image:linear-gradient(#0000 55%,#0a0605e0),url(assets/art/${z.pack.art}.webp)"><b>${esc(z.pack.name)}</b></div>` : `<img class="tn-pic${z.wide ? ' tn-wide' : ''}" src="${z.img}" alt="${esc(z.n)}">`;
    return `<div class="tn-p tn-win tn-r${z.r}">${head}${pic}<div class="tn-k tn-what">${z.k}</div><b class="tn-nm">${esc(z.n)}</b>${g.late ? '<p class="tn-late">You already won today\'s drop, so this win pays a card pack.</p>' : ''}<div class="tn-cells" style="--n:${cell.length}">${cell.map(([a, b]) => `<div><b>${esc(a)}</b><small>${b}</small></div>`).join('')}</div>${keys}</div>`;
  }
  /* ---------- drawing and moving around ---------- */
  function draw() {
    if (HELD || G.cur() !== 'tourn') return; const h = host(); if (!h) return; const o = pick(), run = T.load(o.fmt);
    if (V.scr !== 'setup' && !run) V.scr = 'setup'; if (V.scr === 'win' && run.over !== 'won') V.scr = 'bracket';
    const list = h.querySelector('.tn-ms'), tm0 = h.querySelector('.tn-tm'), at = [tm0 ? tm0.scrollTop : 0, list ? list.scrollTop : 0], same = V.was === V.scr + V.tab;
    h.innerHTML = `${self.lrBar({ title: 'Tournament', key: P ? 'tickets' : undefined })}<div class="tn-tm${P ? ' tn-tph' : ''}">${V.scr === 'setup' ? setupH() : V.scr === 'win' ? winH(run) : bracketH(run)}</div>`;
    h.querySelectorAll('.tn-lk.tn-locked button').forEach(b => { b.disabled = true; });
    if (same) { h.querySelector('.tn-tm').scrollTop = at[0]; const l = h.querySelector('.tn-ms'); if (l) l.scrollTop = at[1]; } V.was = V.scr + V.tab;
    document.querySelector('#s-tourn').dataset.step = V.scr;
  }
  const go = (scr, x = {}) => { Object.assign(V, { scr, tab: null, ...x }); if (G.cur() !== 'tourn') G.show('tourn'); else draw(); };
  // from the Tournament tile: straight to an open bracket, else the setup screen
  const enter = f => { if (f) keep({ fmt: f }); const live = T.load(pick().fmt); V.scr = live && !live.over ? 'bracket' : 'setup'; V.tab = null; };
  /* ---------- your matches ---------- */
  function start() {
    const o = pick(), d = deckOf(o), bad = d && G.problem(o.fmt, d); if (!d || bad) return G.toast(bad || 'Pick a deck first.');
    const run = T.newRun({ ...o, you: { key: d.key, name: d.name, poster: d.poster, main: [...d.main], extra: [...(d.extra || [])], side: [...(d.side || [])] }, decks: G.field(o.fmt) });
    if (!run) return G.toast('This format has no tournament yet.'); if (!T.save(run)) return G.toast('Storage full. The tournament could not be saved.'); S.play('summon'); go('bracket');
  }
  function duel(run) {
    const i = T.oppOf(run), opp = run.ppl[i], m = run.m, g = m ? m.w + m.l + 1 : 1, need = run.bo === 3 ? 2 : 1, id = run.id, r = run.r, snap = T.openDuel(run), fresh = () => { const x = T.load(run.fmt); return x && x.id === id && x.r === r && !x.over && (x.m ? x.m.w + x.m.l : 0) === g - 1 ? x : null; };
    if (run.seed == null) { run.seed = Math.floor(Math.random() * 2 ** 31); run.coin = Math.random() < .5; T.save(run); }   // the same shuffle and coin if the game closes before your first play
    let won = false, warned = false;
    const put = s => { const x = fresh(); if (!x) return false; const ok = T.saveDuel(x, s); if (!ok && !warned) { warned = true; G.toast('Storage full. Your latest turn could not be saved.'); } return ok; };
    G.startDuel(null, { fmt: run.fmt, you: { key: run.you.key, name: run.you.name, poster: run.you.poster, main: [...run.you.main], extra: [...run.you.extra] }, cpu: { name: opp.deck.name, main: [...opp.deck.main], extra: [...opp.deck.extra] },
      gx: { tour: true, hide: { name: opp.n, sleeve: opp.sl }, level: run.level, seed: run.seed, label: roundName(run), quitText: run.bo === 3 ? `Give up game ${g}? ${opp.n} wins it.` : `Give up this duel? ${opp.n} wins it and you are out of the tournament.`,
        toss: g > 1 ? { game: g, you: m.last === 1 } : { coin: true, won: run.coin }, score: run.bo === 3 ? { you: m ? m.w : 0, them: m ? m.l : 0, game: g } : null,
        rec: { run: id, size: run.size, round: r + 1, bo: run.bo, dec: (m ? m.w : 0) + 1 >= need ? 1 : 0 },
        checkpoint: put, pause: s => !s || put(s), ...(snap ? { resume: snap } : {}),
        done: (win, over, x) => { won = !!win && !x.draw; after(fresh, won, x); },
        // the saved duel's number: the ones that won your matches are what the prize is checked against
        saved: no => { const x = T.load(run.fmt); if (!x || x.id !== id || !won) return; if ((m ? m.w : 0) + 1 >= need) { if (no) { x.duels.push(no); T.save(x); } if (x.over === 'won') { x[no ? 'sent' : 'lost'] = 1; T.save(x); no ? claim() : draw(); } } } } });
  }
  function after(fresh, win, x) {
    const run = fresh(); if (!run) return; T.closeDuel(run.fmt); const opp = run.ppl[T.oppOf(run)];
    if (x.draw) { delete run.seed; T.save(run); V.scr = 'bracket'; V.next = 'Duel again'; G.toast('A draw. You duel again.', 3600); return; }
    const end = T.game(run, win); if (!end) { T.save(run); V.scr = 'bracket'; V.next = `On to game ${run.m.w + run.m.l + 1}`; V.side = run.you.side.length ? 1 : 0; return; }
    T.finish(run); T.save(run); V.tab = null; V.fail = 0; V.scr = run.over === 'won' ? 'win' : 'bracket'; V.next = run.over === 'won' ? 'See your prize' : run.over ? 'See the bracket' : 'On to the ' + roundName(run).toLowerCase(); V.met = opp.n;
  }
  async function claim() {
    const f = pick().fmt, run = T.load(f); if (!run || run.over !== 'won' || run.got || run.lost || V.busy || !signed()) return;
    V.busy = 1; V.fail = 0; draw(); let got = null; try { got = await window.lrCards.tourney({ run: run.id, duels: run.duels }); } catch (e) { /* offline, or the server hasn't counted it: Try again */ }
    V.busy = 0; const now = T.load(f); if (now && now.id === run.id && got) { now.got = got; T.save(now); self.lrXpFresh?.(); if (G.cur() === 'tourn' && !HELD && V.scr === 'win') S.play('win'); } else V.fail = 1; draw();
  }
  async function side(run) {
    const m = run.m; if (!m) return; const n = m.w + m.l, o = run.ppl[T.oppOf(run)], id = run.id, who = m.last === 1 ? `You lost game ${n}, so you pick who goes first.` : `You won game ${n}, so ${o.n} picks who goes first.`, base = JSON.stringify([m.base.main, m.base.extra, m.base.side].map(a => [...a].map(String).sort()));
    const r = await G.sideDeck(run.fmt, { id: 'tr' + id, name: run.you.name, main: [...run.you.main], extra: [...run.you.extra], side: [...run.you.side] }, { game: n + 1, score: [m.w, m.l], them: o.n, who,
      gx: { back: 'Back', dirty: JSON.stringify([run.you.main, run.you.extra, run.you.side].map(a => [...a].map(String).sort())) !== base, plan: 'vs ' + o.n } });
    const x = T.load(run.fmt); if (!r || G.cur() !== 'tourn' || !x || x.id !== id || !x.m || x.m.w + x.m.l !== n) return;
    if (r.reset) { Object.assign(x.you, JSON.parse(JSON.stringify(x.m.base))); T.save(x); G.toast("Back to game 1's deck."); return side(x); }
    x.you.main = r.main.map(Number); x.you.side = r.side.map(Number); if (r.extra) x.you.extra = r.extra.map(Number); T.save(x); duel(x);
  }
  async function leave(f) { const run = T.load(f || pick().fmt); if (!run || run.over || !(await G.ask('Leave this tournament? It ends here and can\u2019t be picked back up. XP and tickets you already earned stay yours.', 'Leave tournament', 'Keep playing'))) return false; T.drop(run.fmt); if (!f) go('setup'); return true; }
  document.querySelector('#s-tourn').addEventListener('click', async e => {
    const b = e.target.closest('[data-t]'); if (!b || b.disabled) return; const [a, x] = b.dataset.t.split(':'), run = T.load(pick().fmt); S.unlock(); S.play('click');
    if (a === 'tab') { V.tab = +x; return draw(); } if (a === 'deck') { const o = pick(), d = await G.pickDeck(o.fmt, deckOf(o)); if (d) keep({ you: { ...o.you, [o.fmt]: d.key } }); return go('setup'); }
    if (a === 'enter') return start(); if (a === 'bracket') return go('bracket'); if (a === 'prize') { go('win'); if (!run.got) claim(); return; } if (a === 'claim') return claim(); if (a === 'leave') return leave();
    if (a === 'new') { T.drop(pick().fmt); return go('setup'); }
    if (!run || run.over) return; if (a === 'side') return side(run); if (a === 'duel') return duel(run);
  });
  bindRanks(document.querySelector('#s-tourn'), (k, v) => { S.play('click'); if (k === 'tr-fmt') keep({ fmt: v }); else if (k === 'tr-size') keep({ size: +v }); else if (k === 'tr-bo') keep({ bo: +v }); else if (k === 'tr-lv') keep({ level: v }); draw(); });
  return { open: draw, enter, leave,
    back() { if (V.scr === 'win') { go('bracket'); return true; } if (V.scr === 'bracket') { go('setup'); return true; } return false; },
    // a tournament touched in the last day, for Home's Resume
    live() { let best = null; for (const [f] of G.formats()) { const r = T.load(f); if (r && !r.over && Date.now() - (r.at || 0) < 864e5 && (!best || r.at > best.at)) best = r; } return best && { fmt: best.fmt, you: best.you, line: `${G.fmtName(best.fmt)} · ${roundName(best)} next`, tour: 1 }; },
    // the duel screen keeps the result up until Continue, then this screen comes in
    hold: { hold() { HELD = true; }, next: () => V.next || 'Continue', release() { HELD = false; const s = V.side; V.side = 0; G.show('tourn'); if (V.scr === 'win') { const r = T.load(pick().fmt); if (r && !r.got && r.sent) claim(); } if (s) { const r = T.load(pick().fmt); if (r && r.m) side(r); } } },
    T, V, draw };
}
