/* Computer tournaments (Zack, 2026-12-24; pictures: game-design's tournaments-2 mock-ups). Four screens in #s-tourn: set it up, the bracket, the
   winner's drop and, once you lose, the finished bracket. The rules and the save are js/tournament-run.js, the prize js/tournament-prize.js (the
   server rolls it). A match is played through the same door as a Gauntlet duel (js/game.js startDuel, gx.tour). Nobody's deck is shown before you
   have played them: until then an opponent is a name and a sleeve. */
import * as T from './tournament-run.js?v=1277&b=1798868486';
import { winPay, topLevel, CHIP_SEMI, inGap } from './tournament-prize.js?v=1277&b=1798868486';
import { ddKey, bindRanks } from './rankSelect.js?v=1277&b=1798868486';
import { BADGES } from './xp.js?v=1277&b=1798868486';
import { boosters } from './card-rewards.js?v=1277&b=1798868486';
import { SET_SLEEVES } from './sleeve-set.js?v=1277&b=1798868486';
import { hand } from './prints/finish.js?v=1277&b=1798868486';
const ROUND = { 16: 'Round of 32', 8: 'Round of 16', 4: 'Quarterfinal', 2: 'Semifinal', 1: 'Final' }, roundName = run => ROUND[run.draw[run.r].length / 2];
const CUP = '<path d="M10 14.66v1.626a2 2 0 0 1-.976 1.696A5 5 0 0 0 7 21.978"/><path d="M14 14.66v1.626a2 2 0 0 0 .976 1.696A5 5 0 0 1 17 21.978"/><path d="M18 9h1.5a1 1 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z"/><path d="M6 9H4.5a1 1 0 0 1 0-5H6"/>';
export function initTourney(G) {
  const { esc, S, MOBILE: P } = G, V = { kind: 'cup', scr: null, tab: null, busy: 0, fail: 0 };
  let HELD = false;
  const host = () => document.querySelector('#s-tourn .tn-tw'), signed = () => !!window.lrCards?.signedIn?.();
  const chips = () => V.kind === 'chips', drafts = () => V.kind === 'draft', now = f => T.load(f || pick().at, V.kind), own = run => ['chips', 'points'].includes(run.kind),   // own: its own round numbers and prize, and a bracket of four at the end
    event = run => run.kind === 'chips' ? 'Star Chips' : run.kind === 'points' ? `Points, ${run.ppl.length} players` : run.kind === 'draft' ? `${poolOf(run.pool)[1]} draft, ${run.size} players` : `${run.size} players`;
  const TYPES = [['cup', 'Bracket'], ['points', 'Points'], ['draft', 'Draft']], poolOf = k => G.pools().find(p => p[0] === k) || G.pools()[0];
  const ptsKey = n => n === 32 ? 'points32' : 'points';   // the name a points tournament's duels and prize go by
  /* ---------- what the player picked ---------- */
  // 32 players need 31 different decks, so a format offers it once it has them (one is kept spare for the deck you bring)
  const sizes = f => [8, 16, 32].filter(n => n < 32 || new Set(G.field(f).map(d => d.name)).size >= n);
  // points start at 16 players. Everyone drafts their own deck, so a draft can always have 32. Each type remembers its own size
  const szs = f => drafts() ? [8, 16, 32] : V.kind === 'points' ? sizes(f).slice(1) : sizes(f), SZ = () => ({ points: 'psize', draft: 'dsize' })[V.kind] || 'size';
  // a draft goes by its card pool, which has its format; at: where the tournament is kept (js/tournament-run.js at)
  const pick = () => { const o = G.SEL.tour || {}, D = drafts(), P = D ? poolOf(o.pool || 'bc') : null, f = D ? P[2] : G.formats().some(([k]) => k === o.fmt) ? o.fmt : G.formats().some(([k]) => k === G.SEL.fmt) ? G.SEL.fmt : G.formats()[0][0];
    return { fmt: f, at: D ? P[0] : f, pool: D ? P[0] : null, size: szs(f).includes(o[SZ()]) ? o[SZ()] : szs(f)[0], level: G.levels.some(l => l[0] === o.level) ? o.level : G.SEL.level, you: o.you || {} }; };
  const keep = x => { G.SEL.tour = { ...G.SEL.tour, ...x }; G.saveSel(); };
  const deckOf = o => { const ready = G.readyDecks(o.fmt), k = [o.you[o.fmt], (G.SEL[o.fmt] || {}).you, ready[0]].find(k => k && ready.includes(k)); return k ? G.deckByKey(o.fmt, k) : null; };
  const levelName = l => { const n = (G.levels.find(x => x[0] === l) || [])[1] || l; return n === 'Tournament' ? 'Tournament level' : n; };
  /* ---------- pieces ---------- */
  const isCard = (f, d) => (d.pool ? G.poolArt(d.pool) : G.enterArt(f, d)).card;
  const art = (f, d) => { const a = d.pool ? G.poolArt(d.pool) : d.name === 'Goat Control' && !d.poster ? { src: 'assets/art/72989439.webp' } : G.enterArt(f, d); return `background-image:url(${a.src})${a.card ? ';background-size:131% auto;background-position:50% 34%' : ''}`; }, sleeve = id => `background-image:url(${G.sleeveUrl(id)})`;
  // an opponent's portrait, on a quiet color of their own. A tournament saved before the portraits has only a name and a sleeve
  const HUE = ['#4d3a5e', '#31505a', '#5c4028', '#2f4a63', '#5a3436', '#3f5238'], faceNo = w => [...T.NAMES, ...T.CAST].indexOf(w.n) + 1, faceUrl = w => T.CAST.includes(w.n) ? `assets/gauntlet-faces/${w.n.toLowerCase().replace(/[^a-z]+/g, '-')}.png` : faceNo(w) ? `assets/rivals/${faceNo(w)}.png` : null;
  const face = w => faceNo(w) ? `--h:${HUE[faceNo(w) % HUE.length]};background-image:url(${faceUrl(w)}),radial-gradient(circle at 50% 35%,var(--h),#17100c)` : sleeve(w.sl), fc = w => faceNo(w) ? ' tn-f' : '';
  const btn = (a, t, cls = 'pri', off = '') => `<button type="button" class="gb ${cls} tn-go" data-t="${a}"${off}>${t}</button>`;
  const who = (run, i) => i === 0 ? { n: 'You' } : run.ppl[i];
  const myFace = () => (self.lrMe && self.lrMe().pic) || G.pfp(38033121);   // your profile picture; the default one is the top bar's
  const row = (a, b) => `<div class="tn-row"><span>${a}</span><b>${b}</b></div>`;
  function dropBox(o) {
    const top = topLevel(o.level), ic = (i, n) => `<div class="tn-kind"><svg aria-hidden="true"><use href="#${i}"/></svg>${n}</div>`;
    const name = top ? '<span class="tn-lg">Legendary</span> or <span class="tn-my">Mythic</span> drop' : '<span class="tn-ep">Epic</span> or <span class="tn-lg">Legendary</span><span data-lg="drop"> card</span>';
    const say = !signed() ? 'Prizes need a free account. Sign in before you enter.' : "Guaranteed every time you win. It's random, and you find out what it is when you win.";
    return `<div class="tn-drop${top ? '' : ' tn-low'}"><div class="tn-qm"><i>?</i></div><div><b>${name}</b><p>${say}</p></div></div>${top ? `<div class="tn-kinds">${ic('i-cards', 'Card')}${ic('i-image', 'Sleeve')}${ic('i-grid', 'Board')}</div>` : ''}`;
  }
  /* ---------- the screens ---------- */
  // your deck's cards beside its cover, as on the deck picker (Zack, 2026-12-26): Main, Extra and Side on keys. Web only; phones keep the cover
  function listH(f, d, C) {
    const L = [['main', 'Main Deck'], ['extra', (['goat', 'pc'].includes(f) ? 'Fusion' : 'Extra') + ' Deck'], ...(C ? [] : [['side', 'Side Deck']])], k = L.some(x => x[0] === V.part) && (d[V.part] || []).length ? V.part : 'main', l = d[k];
    return `<div class="tn-ls"><div class="tn-lt" role="group" aria-label="Part of the deck">${L.map(([x, t]) => { const n = (d[x] || []).length; return `<button type="button" data-t="part:${x}" aria-pressed="${x === k}"${n ? '' : ' disabled'}><b>${t}</b><span>${n}</span></button>`; }).join('')}</div>
      <div class="tn-lc" style="--n:${Math.max(10, Math.ceil(l.length / 4))}">${l.map(x => `<img src="${G.cardImg(x)}" alt="${esc(G.cardName(f, x))}" title="${esc(G.cardName(f, x))}">`).join('')}</div></div>`;
  }
  // a draft's three steps, beside its card pool (phones: under it)
  const steps = f => `<div class="tn-steps">${[['Draft your deck', `53 picks, one card out of three each time. 45 for the Main Deck and 8 for the ${['goat', 'pc'].includes(f) ? 'Fusion' : 'Extra'} Deck.`], ['Cut to 40', 'Take out 5 Main Deck cards, or let the game do it.'], ['Play the bracket', "Every opponent drafts their own deck from the same cards. Lose and you're out."]].map(([a, b], i) => `<div><i>${i + 1}</i><b>${a}</b><span>${b}</span></div>`).join('')}</div>`;
  // what the picked level changes, under the prizes (a player's idea, I-2929, 2026-12-31: Advanced and Tournament looked the same)
  const LVSAY = { beginner: 'Beginner: the computer makes plenty of mistakes.', intermediate: 'Intermediate: good plays, with a mistake now and then.', advanced: 'Advanced: few mistakes. Tournament level pays 50% more.', tournament: 'Tournament: almost no mistakes, 50% more tickets and XP.' };
  function setupH() {
    const o = pick(), C = chips(), DR = drafts(), PT = V.kind === 'points', d = DR ? null : deckOf(o), run = now(o.at), open = run && !run.over, fn = G.fmtName(o.fmt), q = open ? run : o, yd = open ? run.you : d;
    const half = DR && !open ? G.draftAt(o.pool) : null, pn = DR ? poolOf(o.pool)[1] : '';
    const cover = DR && !open ? `<div class="tn-a tn-sh tn-deck${isCard(o.fmt, o) ? ' tn-cd' : ''}" style="${art(o.fmt, o)}"><div><span class="tn-k">Card pool</span><b>${esc(pn)}</b><small>You draft your deck</small></div></div>` : yd ? `<button type="button" class="tn-a tn-sh tn-deck${isCard(o.fmt, yd) ? ' tn-cd' : ''}" data-t="deck" style="${art(o.fmt, yd)}"${open ? ' disabled' : ''} aria-label="Your deck, ${esc(yd.name)}. ${open ? 'Locked for this tournament' : 'Change it'}"><div><span class="tn-k">Your deck</span><b>${esc(yd.name)}</b><small>${yd.main.length} cards${C || DR ? '' : `, ${(yd.side || []).length} in the Side Deck`}</small></div>${open ? '' : '<span class="tn-chg gb">Change deck</span>'}</button>`
      : `<button type="button" class="tn-a tn-sh tn-deck" data-t="deck"><div><span class="tn-k">Your deck</span><b>Pick a deck</b></div></button>`;
    const hero = DR && !open ? P ? cover + steps(o.fmt) : `<div class="tn-dl">${cover}${steps(o.fmt)}</div>` : P || !yd ? cover : `<div class="tn-dl">${cover}${listH(o.fmt, yd, C || DR)}</div>`;
    const lock = open ? ' locked' : '', dd = (k, label, v, L) => ddKey(k, label, v, L), dds = `<div class="tn-dds${C ? ' tn-d2' : ' tn-d4'}">${C ? '' : dd('tr-type', 'Type', V.kind, TYPES)}${DR ? dd('tr-pool', 'Card pool', o.pool, G.pools().map(p => p.slice(0, 2))) : dd('tr-fmt', 'Format', o.fmt, G.formats())}${C ? '' : `<div class="tn-lk${lock}">${dd('tr-size', 'Players', PT && open ? run.ppl.length : q.size, szs(o.fmt).map(n => [n, String(n)]))}</div>`}<div class="tn-lk${lock}">${dd('tr-lv', 'Computer level', q.level, G.levels.map(l => [l[0], l[1]]))}</div></div>`;
    const main = open ? btn('bracket', C ? 'Continue Star Chips' : 'Continue tournament') : DR ? btn('draft', half ? 'Continue the draft' : 'Start the draft') : btn('enter', C ? 'Enter Star Chips' : 'Enter tournament', 'pri', d ? '' : ' disabled');
    const note = C ? open ? `Your ${fn} game is waiting: ${where(run).toLowerCase()}.` : 'Every duel is a single duel. You keep the same deck the whole way.' : open ? `Your ${DR ? pn + ' draft' : fn} tournament is waiting: ${where(run).toLowerCase()}.` : DR ? half ? `Your ${pn} draft is waiting: ${half} of 53 cards picked.` : 'Every match is a single duel. Your drafted deck is kept in My decks after the tournament.' : PT ? `Everyone plays ${T.roundsOf(o.size)} rounds, win or lose. A win is 3 points. ${o.size === 32 ? 'The top 8 then play quarterfinals, semifinals and a final.' : 'The top 4 then play a semifinal and a final.'}` : `Every match is best of three. Nobody knows what anyone else is playing until they sit down.`;
    const lvs = `<p class="tn-lvs">${esc(LVSAY[q.level] || '')}</p>`;   // phones: by the level itself; computers: under the prizes
    const title = BADGES['tr_' + o.fmt][0], w2 = winPay(C ? 'chips' : PT ? ptsKey(open ? run.ppl.length : o.size) : q.size, q.level), rows = row('Every duel', 'XP and tickets') + row('Win the final', `+${w2.tickets} tickets, +${w2.xp} XP, card pack`) + row(`First ${esc(fn)} win`, `${esc(title)} title`);
    return `<div class="tn-p tn-pl">${hero}${dds}${main}<p class="tn-nt">${esc(note)}</p>${P ? lvs : ''}</div><div class="tn-p tn-pr"><div class="tn-k">The winner's drop</div>${dropBox(q)}<div class="tn-rows">${rows}</div>${P ? '' : lvs}</div>${C ? how() : other()}`;
  }
  /* ---------- Star Chips ---------- */
  const stars = (n, of = n) => `<span class="tn-stars" aria-hidden="true">${Array.from({ length: of }, (_, i) => `<i class="tn-chip${i < n ? '' : ' tn-no'}"></i>`).join('')}</span>`, chipN = n => `${n} star chip${n === 1 ? '' : 's'}`;
  const where = run => T.inRoom(run) ? `${run.chips} of ${T.GOAL} star chips` : T.inTable(run) ? `Round ${run.sw.r + 1} of ${T.roundsIn(run)} next` : `${roundName(run)} next`;
  // the bracket's setup screen leads to Star Chips; Back leads back
  const other = () => { const r = T.load(pick().fmt, 'chips'), open = r && !r.over; return `<div class="tn-p tn-a tn-other"><div><span class="tn-k">Another way to play</span><b><i class="tn-chip"></i> Star Chips</b><p>${open ? `Your game is waiting: ${where(r).toLowerCase()}.` : `Start with 2 star chips. Bet them on duels. Collect ${T.GOAL} to reach the finals.`}</p></div>${btn('kind:chips', open ? 'Continue Star Chips' : 'Play Star Chips', 'tn-dk')}</div>`; };
  const how = () => `<div class="tn-how">${[['1. Start', 2, 'You get 2 star chips', 'Eight other duelists are in the room, holding 1 to 5 chips each.'], ['2. Bet', 1, 'Pick anyone and bet', 'Bet 1 chip or more, up to what you both have. Their deck stays hidden until you duel.'], ['3. Duel', 4, 'Winner takes the chips', 'Drop to 0 and you\'re out. The others bet against each other too.'], ['4. Finals', T.GOAL, `Get ${T.GOAL} to reach the finals`, 'Win the semifinal and the final for the winner\'s drop.']].map(([k, n, t, p]) => `<div class="tn-p"><div class="tn-ht"><span class="tn-k">${k}</span>${stars(n)}</div><b>${t}</b><p>${p}</p></div>`).join('')}</div>`;
  function roomH(run) {
    const L = run.live, sel = L ? L.o : run.sel, o = run.ppl[sel], out = run.over === 'out', max = T.maxBet(run, sel), bet = L ? L.bet : Math.min(Math.max(1, run.bet), max), nw = run.news;
    const tiles = `<div class="tn-room">${run.ppl.map((p, i) => i ? `<button type="button" class="tn-a tn-sh${fc(p)}${i === sel && !out ? ' tn-on' : ''}${p.c ? '' : ' tn-gone'}" data-t="opp:${i}" style="${face(p)}"${!p.c || L || out ? ' disabled' : ''} aria-pressed="${i === sel && !out}" aria-label="${esc(p.n)}, ${p.c ? chipN(p.c) : 'out of chips'}, ${p.met ? esc(p.deck.name) : 'deck unknown'}"><div><b>${esc(p.n)}<span>${p.c ? `<i class="tn-chip"></i> ${p.c}` : 'Out'}</span></b><small>${p.met ? esc(p.deck.name) : 'Deck unknown'}</small></div></button>` : '').join('')}</div>`;
    const news = nw && !out ? `<p class="tn-news">While you dueled, ${esc(run.ppl[nw.w].n)} took ${chipN(nw.x)} from ${esc(run.ppl[nw.l].n)}.</p>` : '', leaveB = outs(run);
    const bar = `<div class="tn-p tn-bar"><div><span class="tn-k">Your star chips</span><b>${run.chips} of ${T.GOAL}</b></div>${stars(run.chips, T.GOAL)}${P ? news : `<p>Reach ${T.GOAL} to enter the finals.<br>Drop to 0 and you're out.</p>`}</div>`;
    if (out) { const w = run.ppl[run.lostTo], t = `<div class="tn-wd"><span class="tn-k">You're out</span><b>${esc(w.n)} took your last ${run.lostBet === 1 ? 'chip' : run.lostBet + ' chips'}</b><p>${esc(w.n)} played ${esc(w.deck.name)}.</p></div>${btn('new', 'New game')}`;
      return `${bar}${tiles}<div class="tn-p tn-side tn-over">${P ? '' : `<div class="tn-a tn-pick${fc(w)}" style="${face(w)}"></div>`}${t}</div>`; }
    const dd = `<div class="tn-dds tn-one"><div class="tn-lk${L ? ' tn-locked' : ''}">${ddKey('tr-bet', 'Your bet', bet, Array.from({ length: L ? bet : max }, (_, i) => [i + 1, P ? `${i + 1} chip${i ? 's' : ''}` : chipN(i + 1)]))}</div></div>`, go = btn('duel', L ? 'Continue duel' : `Duel ${esc(o.n)}`), a = `You have ${run.chips + bet}`, z = run.chips - bet ? `You have ${run.chips - bet}` : "You're out";
    return P ? `${bar}${tiles}<div class="tn-p tn-side"><div class="tn-wl"><span>Win: ${a.toLowerCase()}</span><span>Lose: ${z.toLowerCase()}</span></div><div class="tn-bg">${dd}${go}</div></div>${leaveB}`
      : `${bar}${tiles}<div class="tn-p tn-side"><div class="tn-a tn-sh tn-pick${fc(o)}" style="${face(o)}"><div><span class="tn-k">Your opponent</span><b>${esc(o.n)}</b><small>${o.met ? esc(o.deck.name) : 'Deck unknown'}, has ${o.c} chip${o.c === 1 ? '' : 's'}</small></div></div>${dd}${row('Win', a)}${row('Lose', `<span class="tn-un0">${z}</span>`)}${go}${news}${leaveB}</div>`;
  }
  const slot = (run, i, sc, st, x) => { if (i == null) return `<div class="tn-s tn-e" style="${x}"></div>`; const w = who(run, i), sub = i && w.met ? w.deck.name : '';
    return `<div class="tn-s ${i === 0 ? 'tn-me ' : ''}${st}" style="${x}"><i class="${i ? fc(w) : ''}" style="${i ? face(w) : myFace()}"></i><span>${esc(w.n)}${sub ? `<small${sub.length > 19 ? ' class="tn-lg"' : ''}>${esc(sub)}</small>` : ''}</span><em>${sc == null ? '' : sc}</em></div>`; };
  // the two ways out: Pause keeps the tournament for later, Leave ends it (Zack, 2026-12-27: "add a pause function to tournaments")
  const outs = run => { const w = run.kind === 'chips' ? 'Star Chips' : 'tournament'; return `<div class="tn-out"><button type="button" class="gb" data-t="pause">Pause ${w}</button><button type="button" class="gb" data-t="leave">Leave ${w}</button></div>`; };
  // one match: its two slots, with the score once it is played
  const pair = (run, r, m, at) => { const d = run.draw[r], res = (run.res[r] || [])[m], a = d ? d[m * 2] : null, b = d ? d[m * 2 + 1] : null, mine = d && !run.over && r === run.r && (a === 0 || b === 0);
    const one = (i, j) => slot(run, i, res && res[j], (res && res[j] < res[1 - j] ? 'tn-o' : '') + (mine && i !== 0 ? ' tn-nx' : ''), at ? at(j) : ''); return one(a, 0) + one(b, 1); };
  function bracketWeb(run) {
    // 32 players: four thinner columns a side, smaller slots, the same middle (class tn-32)
    const N = T.roundsOf(run.size), B = N === 5, SW = B ? 184 : 236, GAP = B ? 28 : 60, SH = B ? 41 : 58, COL = (B ? [42, 254, 466, 678] : [42, 338, 634].slice(4 - N)), W = 1920, H2 = B ? 40 : 55; let b = '', ln = '', heads = '';
    const Y = B ? [0, 1, 2, 3].map(c => [153 + 43 * ((1 << c) - 1), 86 << c]) : [[156, 170], [241, 340], [411, 0]].slice(4 - N), mid = (c, i) => Y[c][0] + i * Y[c][1] + H2, half = B ? 20.5 : 29, by = B ? mid(3, 0) : 466;   // each column's first match and the step between its matches
    for (const R of [0, 1]) { const X = c => R ? W - c - SW : c, px = c => R ? W - c : c;
      COL.forEach((x, c) => { const n = run.size / 4 >> c; heads += `<div class="tn-k tn-hd" style="${R ? 'right' : 'left'}:${x}px">Top ${run.size >> c}</div>`;
        for (let i = 0; i < n; i++) { const m = i + (R ? n : 0); b += pair(run, c, m, j => `left:${X(x)}px;top:${Y[c][0] + i * Y[c][1] + j * SH}px`);
          const on = (run.draw[c] || []).slice(m * 2, m * 2 + 2).includes(0) && (run.draw[c + 1] || []).includes(0);
          if (c < COL.length - 1) { const a = mid(c, i), z = mid(c + 1, i >> 1) + (i % 2 ? half : -half);
            ln += `<path${on ? ' class="tn-h"' : ''} d="M${px(x + SW)} ${a}H${px(x + SW + GAP / 2)}V${z}H${px(x + SW + GAP)}"/>`; }
          else ln += `<path${on ? ' class="tn-h"' : ''} d="M${px(x + SW)} ${by}H${px(888)}"/>`; } }); }
    const last = N - 1, fin = run.draw[last], done = run.champ != null;
    const cup = `<div class="tn-cup${done ? ' tn-won' : ''}"><div><svg width="50" height="50" viewBox="0 0 24 24" fill="none" stroke="#ffb52e" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${CUP}</svg><b>${done ? esc(who(run, run.champ).n) : 'Final'}</b>${done ? '<small>Champion</small>' : ''}</div></div>`;
    // the final's own two players, once both are known
    const f2 = fin ? `<div class="tn-fin">${pair(run, last, 0)}</div>` : '';
    return `<div class="tn-p tn-board"></div>${run.size === 4 ? '<div class="tn-four">' : B ? '<div class="tn-32">' : ''}<svg class="tn-l" aria-hidden="true">${ln}</svg>${heads}${b}${cup}${run.size === 32 ? '</div>' : ''}${f2}${run.size === 4 ? '</div>' : ''}${run.over ? '' : outs(run)}`;
  }
  function bracketPhone(run) {
    const N = T.roundsOf(run.size), tab = V.tab == null ? run.over ? N - 1 : run.r : V.tab, n = run.size >> tab + 1;
    return `<div class="tn-p tn-board"><div class="tn-tabs" role="tablist" style="--n:${N}">${Array.from({ length: N }, (_, c) => `<button type="button" role="tab" data-t="tab:${c}" aria-selected="${c === tab}">${c === N - 1 ? 'Final' : 'Top ' + (run.size >> c)}</button>`).join('')}</div>
      <div class="tn-ms">${Array.from({ length: n }, (_, m) => `<div class="tn-mt">${pair(run, tab, m)}</div>`).join('')}${run.over ? '' : outs(run)}</div></div>`;
  }
  /* ---------- points: the standings, your rounds (approved pictures, 2026-12-27) ---------- */
  function tableB(run) {
    const s = run.sw, C = T.cutOf(run), L = T.table(run), next = run.over ? -1 : T.oppOf(run), out = !!run.over;
    const line = (i, n) => { const w = who(run, i), sub = i && w.met ? w.deck.name : ''; return `<div class="tn-r${i === 0 ? ' tn-me' : i === next ? ' tn-nx' : ''}"><u>${n + 1}</u><i class="${i ? fc(w) : ''}" style="${i ? face(w) : myFace()}"></i><span>${esc(w.n)}${sub ? `<small>${esc(sub)}</small>` : ''}</span><em>${s.rec[i][0]}-${s.rec[i][1]}</em><strong>${s.rec[i][0] * T.WIN_PTS}</strong></div>`; };
    const head = '<div class="tn-rh"><span>#</span><span></span><span>Player</span><span>W-L</span><span>Pts</span></div>', cut = `<div class="tn-cut">Top ${C} reach the ${C === 8 ? 'quarterfinals' : 'finals'}</div>`, R = (a, b, dim) => `<div class="tn-row${dim ? ' tn-dim' : ''}"><span>${a}</span><b>${b}</b></div>`;
    const mine = Array.from({ length: T.roundsIn(run) }, (_, r) => { const m = s.mine[r]; return m ? R(`Round ${r + 1}, ${esc(run.ppl[m[0]].n)}`, m[1] ? `Won, +${T.WIN_PTS}` : 'Lost', !m[1]) : r === s.r ? R(`Round ${r + 1}, ${esc(run.ppl[next].n)}`, 'Next') : R(`Round ${r + 1}`, `Drawn after round ${r}`, 1); }).join('')
      + (C === 8 ? R('Quarterfinal, top 8', out ? 'Not reached' : 'Best of three', 1) : '') + (out ? R('Semifinal, top 4', 'Not reached', 1) + R('Champion', esc(who(run, run.champ).n), 1) : R('Semifinal, top 4', 'Best of three', 1) + R('Final', 'Best of three', 1)), rows = (a, b) => L.slice(a, b).map((i, n) => line(i, a + n)).join('');
    if (P) { const t = V.tab === 1 ? 1 : 0; return `<div class="tn-p tn-board"><div class="tn-tabs" role="tablist" style="--n:2">${['Standings', 'Your rounds'].map((n, i) => `<button type="button" role="tab" data-t="tab:${i}" aria-selected="${i === t}">${n}</button>`).join('')}</div>${t ? `<div class="tn-mine">${mine}</div>` : `${head}${rows(0, C)}${cut}${rows(C)}`}${out ? '' : outs(run)}</div>`; }
    const h = L.length / 2, big = h > 8 ? ' tn-c32' + (C === 8 ? ' tn-c8' : '') : '';   // 32 players: two columns of 16 thinner rows
    return `<div class="tn-p tn-board"></div><div class="tn-col${big}" style="left:42px">${head}${rows(0, C)}${cut}${rows(C, h)}</div><div class="tn-col${big}" style="left:638px">${head}${rows(h, h + C)}<div class="tn-gap"></div>${rows(h + C)}</div><div class="tn-mine${big}"><div class="tn-k">Your rounds</div>${mine}</div>${out ? '' : outs(run)}`;
  }
  const NTH = n => n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th');
  // out before the finals: where you finished and, when the points were level with the last place that went through, what decided it
  function placeWords(run) { const s = run.sw, four = T.table(run)[T.cutOf(run) - 1], w = s.rec[0][0], tied = s.rec[four][0] === w, champ = who(run, run.champ).n;
    return [`You finished ${NTH(s.place)}`, `${tied ? `You and ${run.ppl[four].n} both had ${w * T.WIN_PTS} points. ${T.strength(run, four) > T.strength(run, 0) ? 'Their opponents won more duels, so they went through.' : 'Your opponents won as many duels as theirs, so it was drawn at random.'}` : `You won ${w} of ${T.roundsIn(run)} duels.`} ${champ} won the tournament.`]; }
  function bracketH(run) {
    if (run.kind === 'chips' && !run.draw.length) return roomH(run);
    const tbl = run.kind === 'points' && (T.inTable(run) || run.sw.place > T.cutOf(run));
    const bo = `${run.bo === 3 ? 'Best of three' : 'Single duel'}, ${levelName(run.level)}`; let strip;
    if (run.over) { const won = run.over === 'won', champ = who(run, run.champ), lostR = ROUND[run.size >> (run.lostAt || 0) + 1], lt = run.lostTo && run.ppl[run.lostTo], words = tbl ? placeWords(run) : won ? [run.kind === 'chips' ? 'You won Star Chips' : 'You won the tournament', `${event(run)}, ${levelName(run.level)}`] : [`${lt.n} knocked you out in the ${lostR.toLowerCase()}`, champ === lt ? `${lt.n} played ${lt.deck.name} and won the tournament.` : `${lt.n} played ${lt.deck.name}. ${champ.n} won the tournament.`];
      strip = `<div class="tn-p tn-strip tn-end"><div class="tn-a tn-sh${won ? '' : fc(champ)}" style="${won ? art(run.fmt, run.you) : face(champ)}"></div><div class="tn-wd"><span class="tn-k">${won ? 'Champion' : "You're out"}</span><b>${esc(words[0])}</b><p>${esc(words[1])}</p></div><div class="tn-bt">${won ? btn('prize', 'See your prize', 'tn-dk') : ''}${btn('new', run.kind === 'chips' ? 'New game' : 'New tournament')}</div></div>`; }
    else { const o = run.ppl[T.oppOf(run)], m = run.m, sided = m && run.bo === 3;
      const me = `<div class="tn-a tn-sh tn-me${isCard(run.fmt, run.you) ? ' tn-cd' : ''}" style="${art(run.fmt, run.you)}"><div><small>You</small><b>${esc(run.you.name)}</b></div></div>`, op = `<div class="tn-a tn-sh tn-op${fc(o)}" style="${face(o)}"><div><small>Opponent</small><b>${esc(o.n)}</b><small class="tn-un">${o.met ? esc(o.deck.name) : run.kind === 'draft' ? 'Drafted deck' : 'Deck unknown'}</small></div></div>`, rn = T.inTable(run) ? `Round ${run.sw.r + 1} of ${T.roundsIn(run)}` : roundName(run);
      const go = sided ? `${btn('side', 'Side Deck', 'tn-dk')}${btn('duel', `Game ${m.w + m.l + 1}`)}` : btn('duel', T.openDuel(run) ? 'Continue duel' : 'Duel'), sub = sided ? `You ${m.w}, ${esc(o.n)} ${m.l}` : bo;
      strip = P ? `<div class="tn-p tn-strip"><div class="tn-k">${rn}, ${sided ? `game ${m.w + m.l + 1}. ${sub}` : 'your match'}</div><div class="tn-two">${me}${op}<div class="tn-vs">VS</div></div><div class="tn-bt${sided ? ' tn-duo' : ''}">${go}</div></div>`
        : `<div class="tn-p tn-strip">${me}${op}<div class="tn-act"><div><span class="tn-k">${rn}</span><div class="tn-bo">${sub}</div></div><div class="tn-bt${sided ? ' tn-duo' : ''}">${go}</div></div><div class="tn-vs">VS</div></div>`; }
    return P ? strip + (tbl ? tableB(run) : bracketPhone(run)) : (tbl ? tableB(run) : bracketWeb(run)) + strip;
  }
  // the prize as won: a picture, what it is and its name
  function prizeOf(run) {
    const g = run.got || {}; if (g.card) { const [id, r] = g.card.split('.'); return { img: G.cardImg(id), scan: id, k: ['', 'Rare', 'Epic', 'Legendary', 'Mythic'][+r] + ' card', n: G.cardName(run.fmt, id), r: +r }; }
    if (g.sleeve) return { img: G.sleeveUrl(g.sleeve), k: 'Legendary sleeve', n: (SET_SLEEVES[g.sleeve] || [])[0] || 'Sleeve', r: 3 };
    if (g.board) return { img: G.boardPic(g.board), k: 'New board', n: G.boardName(g.board), r: 3, wide: 1 };
    const b = boosters[g.pack] || boosters[0]; return { pack: b, k: 'Card pack', n: b.name, r: 0 };
  }
  function winH(run) {
    const head = `<div class="tn-rays"></div><div class="tn-in"><div class="tn-k">${event(run)}, ${esc(levelName(run.level))}</div><h2>${run.kind === 'chips' ? 'You won Star Chips' : 'You won the tournament'}</h2>`, keys = `<div class="tn-bt">${btn('bracket', 'Bracket', 'tn-dk')}${btn('new', P ? 'Play again' : 'Enter another')}</div></div>`;
    if (!run.got) return `<div class="tn-p tn-win">${head}<div class="tn-wait"><svg viewBox="0 0 24 24" fill="none" stroke="#ffb52e" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${CUP}</svg><p>${!signed() ? 'Prizes need a free account. Sign in before your next tournament and the winner\'s drop is yours to keep.' : gone(run) ? "Your final duel couldn't be saved online, so this win has no prize. Check your connection before your next final."  : run.kept && V.fail ? "Your final duel isn't saved online yet. The game keeps it and sends it again, and your prize opens after that." : V.fail ? "Your prize couldn't be opened. Your win is saved, so you can try again." : 'Opening your prize…'}</p>${signed() && V.fail && !gone(run) ? btn('claim', 'Try again') : ''}</div>${keys}</div>`;
    const z = prizeOf(run), g = run.got, cell = [...(g.title ? [[BADGES[g.title][0], 'New title']] : []), ...(g.pack != null && !z.pack ? [['+1', 'Card pack']] : []), ['+' + g.tickets, 'Tickets'], ['+' + g.xp, 'XP']];
    const pic = z.pack ? `<div class="tn-pic tn-pack" style="--c:${z.pack.col};background-image:linear-gradient(#0000 55%,#0a0605e0),url(assets/art/${z.pack.art}.webp)"><b>${esc(z.pack.name)}</b></div>` : z.scan ? `<span class="tn-pic tn-foil"><img src="${z.img}" alt="${esc(z.n)}"></span>` : `<img class="tn-pic${z.wide ? ' tn-wide' : ''}" src="${z.img}" alt="${esc(z.n)}">`;
    return `<div class="tn-p tn-win tn-r${z.r}">${head}${pic}<div class="tn-k tn-what">${z.k}</div><b class="tn-nm">${esc(z.n)}</b><div class="tn-cells" style="--n:${cell.length}">${cell.map(([a, b]) => `<div><b>${esc(a)}</b><small>${b}</small></div>`).join('')}</div>${keys}</div>`;
  }
  // no prize can come: the final never reached the server. Not so for a duel the game still holds (kept), or on Dec 27's gap, until the server says no
  const gone = run => !!run.lost && (!inGap(run) || !!run.no);
  /* ---------- drawing and moving around ---------- */
  function draw() {
    if (HELD || G.cur() !== 'tourn') return; const h = host(); if (!h) return; const o = pick(), run = now(o.at);
    if (V.scr !== 'setup' && !run) V.scr = 'setup'; if (V.scr === 'win' && run.over !== 'won') V.scr = 'bracket';
    const list = h.querySelector('.tn-ms'), tm0 = h.querySelector('.tn-tm'), at = [tm0 ? tm0.scrollTop : 0, list ? list.scrollTop : 0], at0 = V.kind + V.scr + V.tab, same = V.was === at0;
    h.innerHTML = `${self.lrBar({ title: chips() ? 'Star Chips' : 'Tournament', key: P ? 'tickets' : undefined })}<div class="tn-tm${P ? ' tn-tph' : ''}">${V.scr === 'setup' ? setupH() : V.scr === 'win' ? winH(run) : bracketH(run)}</div>`;
    const foil = h.querySelector('.tn-foil'); if (foil) hand(foil, prizeOf(run));   // the card in the rarity you won, like in Collection (Zack, 2026-12-26)
    h.querySelectorAll('.tn-lk.tn-locked button').forEach(b => { b.disabled = true; });
    if (same) { h.querySelector('.tn-tm').scrollTop = at[0]; const l = h.querySelector('.tn-ms'); if (l) l.scrollTop = at[1]; } V.was = at0;
    document.querySelector('#s-tourn').dataset.step = V.scr; document.querySelector('#s-tourn').dataset.kind = chips() ? 'chips' : 'cup';
  }
  const go = (scr, x = {}) => { Object.assign(V, { scr, tab: null, ...x }); if (G.cur() !== 'tourn') G.show('tourn'); else draw(); };
  // from the Tournament tile: straight to an open bracket, else the setup screen
  /* a won tournament whose prize hasn't arrived: the page closed or restarted right after the final, or the server couldn't be reached. The tile used
     to open the setup screen, which has no way back to it, and the next tournament wrote over the win (a player's report, 2026-12-27: 6 of 327 wins
     were never paid). It opens on the prize instead and asks again; a win older than the server's 7 days doesn't. Guard: tools/test_tourney_ui.mjs, owed */
  const owed = run => !!run && run.over === 'won' && !run.got && !gone(run) && signed() && Date.now() - (run.at || 0) < 6 * 864e5;
  const owedNow = () => { const r = now(); if (!owed(r)) return false; go('win'); claim(); return true; };
  const enter = (f, k) => { if (f) keep(k === 'draft' ? { pool: f } : { fmt: f }); const last = (G.SEL.tour || {}).type || 'cup', on = k => { V.kind = k; const r = now(); return r && !r.over || owed(r); }; V.kind = k || [last, 'cup', 'points', 'draft', 'chips'].find(on) || last; const live = now(); V.scr = live && !live.over ? 'bracket' : owed(live) ? 'win' : 'setup'; V.tab = null; if (V.scr === 'win') setTimeout(claim, 0); };
  /* ---------- your matches ---------- */
  function start(dk) {   // dk: the deck you drafted
    const o = pick(), d = dk || deckOf(o), bad = d && !dk && G.problem(o.fmt, d); if (!d || bad) return G.toast(bad || 'Pick a deck first.');
    const run = (chips() ? T.newChips : dk ? T.newDraft : V.kind === 'points' ? T.newPoints : T.newRun)({ ...o, ...(dk ? { wk: dk.wk, drafted: () => G.rivalDraft(o.pool, dk.wk) } : {}), you: { key: d.key, name: d.name, poster: d.poster, ...(dk ? { pool: o.pool } : {}), main: [...d.main], extra: [...(d.extra || [])], side: [...(d.side || [])] }, decks: G.field(o.fmt), guests: (self.GAUNTLET_CAST || []).filter(c => T.CAST.includes(c.name)).map(c => [c.name, c.deck[o.fmt]]) });
    if (!run) return G.toast('This format has no tournament yet.'); if (!T.save(run)) return G.toast('Storage full. The tournament could not be saved.'); S.play('summon'); go('bracket');
  }
  function duel(run) {
    if (run.paused) { delete run.paused; T.save(run); }
    const room = T.inRoom(run), tbl = T.inTable(run), sr = tbl ? run.sw.r : 0; if (room) { T.sit(run); T.save(run); }
    const i = room ? run.live.o : T.oppOf(run), bet = room ? run.live.bet : 0, n = run.n, kind = run.kind, opp = run.ppl[i], m = run.m, g = m ? m.w + m.l + 1 : 1, need = run.bo === 3 ? 2 : 1, id = run.id, r = run.r, snap = T.openDuel(run), fresh = () => { const x = T.load(T.at(run), kind); if (tbl) return x && x.id === id && T.inTable(x) && x.sw.r === sr && !x.over && (x.m ? x.m.w + x.m.l : 0) === g - 1 ? x : null; if (room) return x && x.id === id && T.inRoom(x) && x.n === n && x.live && !x.over ? x : null; return x && x.id === id && x.draw.length && x.r === r && !x.over && (x.m ? x.m.w + x.m.l : 0) === g - 1 ? x : null; };
    if (run.seed == null) { run.seed = Math.floor(Math.random() * 2 ** 31); run.coin = Math.random() < .5; T.save(run); }   // the same shuffle and coin if the game closes before your first play
    let won = false, warned = false;
    const put = s => { const x = fresh(); if (!x) return false; const ok = T.saveDuel(x, s); if (!ok && !warned) { warned = true; G.toast('Storage full. Your latest turn could not be saved.'); } return ok; };
    G.startDuel(null, { fmt: run.fmt, you: { key: run.you.key, name: run.you.name, poster: run.you.poster, main: [...run.you.main], extra: [...run.you.extra] }, cpu: { name: opp.deck.name, main: [...opp.deck.main], extra: [...opp.deck.extra] },
      gx: { tour: true, chips: kind === 'chips', hide: { name: opp.n, sleeve: opp.sl, face: faceUrl(opp) }, level: run.level, seed: run.seed, label: room ? `Star Chips, ${bet} chip bet` : tbl ? `Round ${sr + 1} of ${T.roundsIn(run)}` : roundName(run), quitText: room ? `Give up this duel? ${opp.n} takes your ${chipN(bet)}.` : run.bo === 3 ? `Give up game ${g}? ${opp.n} wins it.` : tbl ? `Give up this duel? ${opp.n} wins it and takes the ${T.WIN_PTS} points.` : `Give up this duel? ${opp.n} wins it and you are out of the tournament.`,
        toss: g > 1 ? { game: g, you: m.last === 1 } : { coin: true, won: run.coin }, score: run.bo === 3 ? { you: m ? m.w : 0, them: m ? m.l : 0, game: g } : null,
        kind: kind || 'cup', at: T.at(run), rec: { run: id, size: kind === 'points' ? T.cutOf(run) === 8 ? 'points8' : ptsKey(run.ppl.length) : own(run) ? kind : run.size, round: room ? Math.min(n + 1, 100) : tbl ? sr + 1 : own(run) ? CHIP_SEMI + r : r + 1, bo: run.bo, dec: (m ? m.w : 0) + 1 >= need ? 1 : 0 },
        checkpoint: put, pause: s => !s || put(s), redeal: () => { const x = fresh(); if (x) T.closeDuel(x); V.scr = 'bracket'; }, ...(snap ? { resume: snap } : {}),
        done: (win, over, x) => { won = !!win && !x.draw; after(fresh, won, x); },
        // the saved duel's number: the ones that won your matches are what the prize is checked against
        mark: { kind: kind || null, at: T.at(run), id, dec: (m ? m.w : 0) + 1 >= need ? 1 : 0 },
        saved: (no, kept) => { const x = T.load(T.at(run), kind); if (!x || x.id !== id || !won) return; if ((m ? m.w : 0) + 1 >= need) { if (no) { x.duels.push(no); T.save(x); } if (x.over === 'won') { x[no ? 'sent' : kept ? 'kept' : 'lost'] = 1; if (kept) V.fail = 1; T.save(x); no ? claim() : draw(); } } } } });
  }
  function after(fresh, win, x) {
    const run = fresh(); if (!run) return; T.closeDuel(run);
    if (T.inRoom(run)) { V.scr = 'bracket'; V.tab = null; if (x.draw) { T.unsit(run); T.save(run); V.next = 'Back to the room'; G.toast('A draw. You keep your bet.', 3600); return; }
      const end = T.settle(run, win); T.save(run); V.next = end === 'finals' ? 'On to the semifinal' : end === 'out' ? 'See the room' : 'Back to the room'; if (end === 'finals') G.toast(`${T.GOAL} star chips. You're in the finals.`, 3600); return; }
    const opp = run.ppl[T.oppOf(run)];
    if (x.draw) { delete run.seed; T.save(run); V.scr = 'bracket'; V.next = 'Duel again'; G.toast('A draw. You duel again.', 3600); return; }
    const end = T.game(run, win); if (!end) { T.save(run); V.scr = 'bracket'; V.next = `On to game ${run.m.w + run.m.l + 1}`; V.side = run.you.side.length ? 1 : 0; return; }
    if (T.inTable(run)) { const res = T.finishPoints(run); T.save(run); V.tab = null; V.scr = 'bracket'; V.met = opp.n; V.next = res === 'next' ? `On to round ${run.sw.r + 1}` : res === 'finals' ? `On to the ${roundName(run).toLowerCase()}` : 'See the standings'; if (res === 'finals') G.toast(`You finished ${NTH(run.sw.place)}. You're in the ${T.cutOf(run) === 8 ? 'quarterfinals' : 'finals'}.`, 3600); return; }
    T.finish(run); T.save(run); V.tab = null; V.fail = 0; V.scr = run.over === 'won' ? 'win' : 'bracket'; V.next = run.over === 'won' ? 'See your prize' : run.over ? 'See the bracket' : 'On to the ' + roundName(run).toLowerCase(); V.met = opp.n;
  }
  async function claim() {
    const f = pick().at, run = now(f), kind = V.kind; if (!run || run.over !== 'won' || run.got || gone(run) || V.busy || !signed()) return;
    V.busy = 1; V.fail = 0; draw(); let got = null; try { if (run.kept) await G.sendUnsent(); const r = T.load(f, kind) || run; if (!r.kept) got = await window.lrCards.tourney({ run: run.id, duels: r.duels.slice(-8), final: !!r.lost }); } catch (e) { /* offline, or the server hasn't counted it: Try again */ if (run.lost && e?.status === 422) { const r = T.load(f, kind); if (r && r.id === run.id) { r.no = 1; T.save(r); } } }
    V.busy = 0; const mine = T.load(f, kind); if (mine && mine.id === run.id && got) { mine.got = got; T.save(mine); self.lrXpFresh?.(); if (G.cur() === 'tourn' && !HELD && V.scr === 'win') S.play('win'); } else V.fail = 1; draw();
  }
  // a duel of yours that saved late (js/duel-outbox.js). t: its mark above. A won final opens its prize the next time it's asked for
  function late(t, no) { const x = t && T.load(t.at, t.kind || undefined); if (!x || x.id !== t.id || !t.dec) return; if (!x.duels.includes(no)) x.duels.push(no); if (x.kept) { delete x.kept; x.sent = 1; } T.save(x); if (V.scr === 'win' && !V.busy) claim(); }
  async function side(run) {
    const m = run.m; if (!m) return; const n = m.w + m.l, o = run.ppl[T.oppOf(run)], id = run.id, who = m.last === 1 ? `You lost game ${n}, so you pick who goes first.` : `You won game ${n}, so ${o.n} picks who goes first.`, base = JSON.stringify([m.base.main, m.base.extra, m.base.side].map(a => [...a].map(String).sort()));
    const r = await G.sideDeck(run.fmt, { id: 'tr' + id, name: run.you.name, main: [...run.you.main], extra: [...run.you.extra], side: [...run.you.side] }, { game: n + 1, score: [m.w, m.l], them: o.n, who,
      gx: { back: 'Back', dirty: JSON.stringify([run.you.main, run.you.extra, run.you.side].map(a => [...a].map(String).sort())) !== base, plan: 'vs ' + o.n } });
    const x = T.load(T.at(run), run.kind); if (!r || G.cur() !== 'tourn' || !x || x.id !== id || !x.m || x.m.w + x.m.l !== n) return;
    if (r.reset) { Object.assign(x.you, JSON.parse(JSON.stringify(x.m.base))); T.save(x); G.toast("Back to game 1's deck."); return side(x); }
    x.you.main = r.main.map(Number); x.you.side = r.side.map(Number); if (r.extra) x.you.extra = r.extra.map(Number); T.save(x); duel(x);
  }
  // back to Home with the tournament saved; its Resume there has no time limit while it is paused
  function pause(k, f) { const run = T.load(f || pick().at, k || V.kind); if (!run || run.over) return false; run.paused = Date.now();
    if (!T.save(run)) { G.toast('Could not save. Free some browser storage and try again.'); return false; }
    G.show('title'); G.toast(`${run.kind === 'chips' ? 'Star Chips' : 'Tournament'} paused. Pick it back up from Home or Tournaments.`); return true; }
  async function leave(f, k) { const run = T.load(f || pick().at, k || V.kind); if (!run || run.over || !(await G.ask(run.kind === 'chips' ? 'Leave Star Chips? This game ends here and can\u2019t be picked back up. XP and tickets you already earned stay yours.' : 'Leave this tournament? It ends here and can\u2019t be picked back up. XP and tickets you already earned stay yours.', run.kind === 'chips' ? 'Leave Star Chips' : 'Leave tournament', 'Keep playing'))) return false; T.drop(T.at(run), run.kind); if (!f) go('setup'); return true; }
  document.querySelector('#s-tourn').addEventListener('click', async e => {
    const b = e.target.closest('[data-t]'); if (!b || b.disabled) return; const [a, x] = b.dataset.t.split(':'), run = now(); S.unlock(); S.play('click');
    if (a === 'kind') { V.kind = x; if (owedNow()) return; const r = now(); return go(r && !r.over ? 'bracket' : 'setup'); } if (a === 'opp') { if (run && T.inRoom(run) && !run.live && run.ppl[+x].c) { run.sel = +x; run.bet = Math.min(Math.max(1, run.bet), T.maxBet(run, +x)); T.save(run); draw(); } return; }
    if (a === 'tab') { V.tab = +x; return draw(); } if (a === 'part') { V.part = x; return draw(); } if (a === 'deck') { const o = pick(); return G.pickDeck(o.fmt, deckOf(o), b.querySelector('.tn-chg') || b, (f, d) => { keep({ fmt: f, you: { ...pick().you, [f]: d.key } }); go('setup'); }); }
    if (a === 'enter') return start(); if (a === 'draft') return G.draft(pick().pool); if (a === 'bracket') return go('bracket'); if (a === 'prize') { go('win'); if (!run.got) claim(); return; } if (a === 'claim') return claim(); if (a === 'pause') return pause(); if (a === 'leave') return leave();
    if (a === 'new') { T.drop(pick().at, V.kind); return go('setup'); }
    if (!run || run.over) return; if (a === 'side') return side(run); if (a === 'duel') return duel(run);
  });
  bindRanks(document.querySelector('#s-tourn'), (k, v) => { S.play('click'); if (k === 'tr-fmt') { keep({ fmt: v }); if (owedNow()) return; } else if (k === 'tr-pool') { keep({ pool: v }); if (owedNow()) return; } else if (k === 'tr-type') { V.kind = v; keep({ type: v }); if (owedNow()) return; } else if (k === 'tr-size') keep({ [SZ()]: +v }); else if (k === 'tr-lv') keep({ level: v }); else if (k === 'tr-bet') { const r = now(); if (r && T.inRoom(r) && !r.live) { r.bet = +v; T.save(r); } } draw(); });
  /* the result was left another way than Continue (a drop's See your sleeves or Go to Cards): HELD stayed on, so the bracket never drew again and the
     Side Deck step was skipped, and the finals looked like they had to be played over (R-2638, 2026-12-26). tools/test_tourney_ui.mjs, away */
  function open() {
    if (!HELD) return draw();
    HELD = false; const s = V.side; V.side = 0; draw(); const r = now(); if (!r) return;
    if (V.scr === 'win') { if (!r.got && r.sent) claim(); } else if (s && r.m) queueMicrotask(() => side(r));
  }
  // the draft is done (js/game.js): your opponents draft from the same cards, then the bracket
  const drafted = (pool, d) => { V.kind = 'draft'; keep({ type: 'draft', pool }); T.drop(pool, 'draft'); G.show('tourn'); start(d); };
  return { open, enter, leave, pause, drafted, late, claim,
    back() { if (V.scr === 'win') { go('bracket'); return true; } if (V.scr === 'bracket') { go('setup'); return true; } if (chips()) { V.kind = (G.SEL.tour || {}).type || 'cup'; go('setup'); return true; } return false; },
    // a tournament touched in the last day, for Home's Resume
    live() { let best = null; for (const [f, k] of [...G.formats().flatMap(([f]) => ['cup', 'chips', 'points'].map(k => [f, k])), ...G.pools().map(p => [p[0], 'draft'])]) { const r = T.load(f, k); if (r && !r.over && (r.paused || Date.now() - (r.at || 0) < 864e5) && (!best || r.at > best.at)) best = r; } return best && { fmt: best.fmt, at: T.at(best), you: best.you, line: `${best.kind === 'draft' ? poolOf(best.pool)[1] + ' draft' : G.fmtName(best.fmt)} · ${best.kind === 'chips' ? 'Star Chips, ' + where(best).toLowerCase().replace(' star chips', '') : where(best)}`, kind: best.kind || 'cup', tour: 1 }; },
    // the duel screen keeps the result up until Continue, then this screen comes in
    hold: { hold() { HELD = true; }, next: () => V.next || 'Continue', release() { HELD = false; const s = V.side; V.side = 0; G.show('tourn'); if (V.scr === 'win') { const r = now(); if (r && !r.got && r.sent) claim(); } if (s) { const r = now(); if (r && r.m) side(r); } } },
    T, V, draw };
}
