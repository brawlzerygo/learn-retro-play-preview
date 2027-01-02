/* The rooms on the Road to Nationals: before a duel, between the games of a match, the prize after a win and a lost life. The person never leaves their seat;
   only the words and the lower half change. Drawn on js/road-ui.js; the rules are gauntlet.js's own. */
import * as RUN from './gauntlet-run.js?v=1277&b=1798868486';
import * as RC from './road-cast.js?v=1277&b=1798868486';
import { RM } from './road-map.js?v=1277&b=1798868486';
import * as K from './road-kit.js?v=1277&b=1798868486';
import { api as A, screens, acts, bar, payOf } from './road-ui.js?v=1277&b=1798868486';
const { T, P, B, COL, esc } = K;
let C = null, G = null;
const own = run => run.start === 'own', pt = (v, w) => A.L.m ? v : w;

export const roomKey = (run, i = run.stop) => { const x = RUN.way(run)[i]; return x.d === -1 ? RC.PLACES[x.n][RUN.sideAt(run, i) ?? 0] : RC.PLACES[x.n][0]; };
export function roomPics(run, i = run.stop) { const k = roomKey(run, i); return [`room-${k}-${A.V()}.webp`, `front-${k}-${A.V()}.webp`]; }
/* the picture, the person at the table and what stands in front of them. dark: where the lower half starts to go dark and where it is darkest */
export function roomBack(k, c, dark) {
  const L = A.L, m = L.m, z = A.Z(), [ty, , fx, fy, fx1, fy1] = RM[A.V()].rooms[k] || [], w = m ? 430 : 1920, h = m ? 470 : 1080, x0 = m ? -20 : 0, y0 = m ? -Math.round(L.U * .45) : 0, s = 192 * z, img = (n, x, y, W, H, more = '') => `<img src="${A.url(n)}" style="position:absolute;left:${x}px;top:${y}px;width:${W}px;height:${H}px;${more}" alt="">`;
  const back = `room-${k}-${A.V()}.webp`, side = !L.side ? '' : m ? [1 - w, w - 1].map(x => img(back, x0 + x, y0, w, h, 'transform:scaleX(-1)' + A.L.dim)).join('') : [-1919, 1919].map(x => img(back, x, 0, w, h, 'transform:scaleX(-1)')).join(''), f = A.root()?.dataset.duel;
  return `<div class="rk" style="background:#0e0912"></div>${side}${m && L.sat ? img(back, x0, y0 - h + 1, w, h, 'transform:scaleY(-1);filter:brightness(.45)') : ''}${img(back, x0, y0, w, h)}${c ? `<img class="who" src="${RC.faceOf(c)}" style="position:absolute;left:${x0 + (w - s) / 2}px;top:${y0 + ty * z - s}px;width:${s}px;height:${s}px;filter:drop-shadow(${2 * z}px ${2 * z}px 0 rgba(30,18,48,.3))" alt="${esc(c.name)}">${img(`front-${k}-${A.V()}.webp`, x0 + fx * z, y0 + fy * z, (fx1 - fx) * z, (fy1 - fy) * z)}` : ''}`
    + `<div class="rk" style="background:linear-gradient(transparent ${dark[0] - (m ? L.U * .45 : 0)}px,rgba(14,9,18,${m ? 1 : .957}) ${dark[1] - (m ? L.U * .45 : 0)}px)"></div>`;
}
/* what they say. In two lines the lines come out about the same length */
function lines(t, size, max) { t = K.tr(t); let l = K.wrap(t, size, max); if (l.length === 2) { const w = t.split(' '); let top = 1e9; for (let i = 1; i < w.length; i++) { const a = [w.slice(0, i).join(' '), w.slice(i).join(' ')], d = Math.abs(K.wide(a[0], size) - K.wide(a[1], size)); if (d < top && a.every(q => K.wide(q, size) <= max)) { top = d; l = a; } } } return l.length > 1 ? K.pieces(l) : l; }
function quote(k, t, mid) {
  const m = A.L.m, s = m ? 15 : 25, l = lines(`“${t}”`, s, m ? 318 : 262), w = Math.max(...l.map(q => K.wide(q, s)));
  if (m) { const W = Math.round(w) + 26, H = l.length * 20 + 18, y = mid - A.L.U; return A.box(195 - Math.round(W / 2), y - H / 2, W, H, P(K.frame(W, H), 0, 0, W, H, 1) + l.map((q, i) => T(W / 2, H / 2 + (i - (l.length - 1) / 2) * 20, q, s, { at: 'mm', shadow: 0, cls: 'say', attr: `data-say="${esc(q)}"` })).join('')); }
  const W = Math.round((w + 56) / 3), H = Math.round((l.length * 34 + 40) / 3), qy = mid ? Math.min(RM.web.rooms[k][1], mid) : RM.web.rooms[k][1]; return A.box(702 - W * 3, qy - H * 3, W * 3, H * 3, P(K.frame(W, H), 0, 0, W, H, 3) + l.map((q, i) => T(28, 20 + 34 * i, q, s, { shadow: 0, cls: 'say', attr: `data-say="${esc(q)}"` })).join(''));
}
export const facts = (x, y, l, s) => l.map(([t, col]) => { const h = T(x, y, t, s, { col, medium: 1 }); x += K.wide(K.tr(t), s, 1); return h; }).join('');
const name2 = (c, y = 792) => { const w = c.name.split(' '), b = w.pop(); K.pieces([w.join(' '), b]); return T(70, y, w.join(' '), 88, { max: 560 }) + T(70, y + 90, b, 88, { max: 560 }); };
/* the buttons: on the right of a computer's screen, at the foot of a phone's. [what it does, text, main one?, off?] */
export function btns(l) {
  const m = A.L.m, ys = m ? l.length > 2 ? [656, 722, 786] : l.length > 1 ? [722, 786] : [754] : l.length > 2 ? [796, 884, 980] : l.length > 1 ? [838, 946] : [890];
  return l.map(([v, t, red, off], i) => { const w = m ? red ? 330 : 290 : red ? 170 : 150, h = m ? red ? 54 : 46 : red ? 30 : 26; return B(v, t, m ? 195 - w / 2 : 1560 - w * 1.5, A.low(ys[i]), w, h, A.Z(), m ? red ? 21 : 18 : red ? 32 : 27, { red, off }); }).join('');
}
const cardImg = (f, id, x, y, w, o = {}) => { const h = Math.round(w * 614 / 421), z = A.Z(), g = 6 / (A.L.m ? 3 : 1), a = Math.round((w + 2 * g) / z), b = Math.round((h + 2 * g) / z);
  return (o.on ? P(K.halo(a, b), x - g - 5 * z, y - g - 5 * z, a + 10, b + 10, z) + A.rect(x - g, y - g, w + 2 * g, h + 2 * g, COL.gold2) : '') + `<button type="button" class="rcard" data-v="${o.v || 'read:' + id}" aria-label="${esc(C.NM(f, id))}"${o.on != null ? ` aria-pressed="${!!o.on}"` : ''} style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"><img src="${C.IMG(id)}" alt=""></button>`; };
const placeLine = (run, i, tail) => { const x = RUN.way(run)[i], k = roomKey(run, i); return [[RC.PLACE[k] + ' · ', COL.cream], [x.boss ? 'Boss' : A.STAGE[x.stage], COL.gold], [' · ' + tail, COL.cream]]; };

/* ---------- before a duel ---------- */
function intro(run, v) {
  const m = A.L.m, i = run.stop, x = RUN.way(run)[i], c = C.cast(run, i), k = roomKey(run, i), n = RC.shortName(c), hard = RUN.hardAt(run, i), p = RUN.pairOf(run, i), three = RUN.boAt(run, i) === 3, mt = run.match?.stop === i ? run.match : null, f = run.fmt;
  const back = roomBack(k, c, m ? mt ? [290, 372] : [345, 440] : [742, 890]), key = `room:${i}:${k}`; let h = quote(k, v.drew ? 'A draw? Deal them again.' : RC.quoteOf(c, k), m ? mt ? 330 : 372 : mt ? 0 : 372);
  h += m && mt ? T(17, A.low(372), `${mt.w} to ${mt.l}`, 40, { max: 356 }) + facts(17, A.low(424), [[c.name + ' · ', COL.cream], ...placeLine(run, i, 'Best of 3').slice(1)], 14) : m ? T(17, A.low(412), c.name, 40, { max: 356 }) + facts(17, A.low(466), placeLine(run, i, three ? 'Best of 3' : (v.drew ? 'No life lost' : 'Single duel')), 14) : (mt ? T(72, 760, 'Boss', 30, { col: COL.gold }) : '') + name2(c) + facts(72, 994, placeLine(run, i, three ? 'Best of 3' : (v.drew ? 'No life lost' : 'Single duel')), 26);
  if (hard && !mt) { const tw = A.TW[p.tw]?.[1].replace('at 10000 LP', 'with 10000 Life Points').replace('at 4000 LP', 'with 4000 Life Points') || ''; h += m ? A.chip(17, A.low(487), 'HARD', 1, COL.hard, 13) + T(17 + K.wide(K.tr('HARD'), 13) + 18, A.low(488), tw, 14, { col: COL.gold, max: 290 }) : P(K.frame(173, 17, 1), 66, 728, 173, 17, 3) + A.chip(78, 738, 'HARD', 3, COL.hard, 23) + T(78 + K.wide(K.tr('HARD'), 23) + 44, 754, tw, 24, { at: 'lm', col: COL.gold, max: 390 }); }
  const dn = hard && m && !mt ? 6 : 0;
  if (mt) h += m ? games(mt, n) + T(195, A.low(580), say3(mt), 19, { at: 'mm' }) + T(195, A.low(606), run.side.length ? 'Swap cards with your Side Deck first if you like.' : 'Your Side Deck is empty.', 14, { at: 'mm', col: COL.dim, medium: 1 }) : games(mt, n) + T(718, 942, say3(mt), 30) + T(718, 986, run.side.length ? 'Swap cards with your Side Deck first if you like.' : 'Your Side Deck is empty.', 21, { col: COL.dim, medium: 1, max: 500 });
  else {
    const goal = x.final ? 'win the run' : own(run) ? 'earn a bonus' : hard ? 'keep 2 cards' : 'keep 1 card', pay = `+${payOf(run, hard, x.boss)} Credits`;
    h += m ? T(17, A.low(506 + dn), `Beat ${n}, ${goal}`, 17, { max: K.foreign() ? 346 - K.wide(K.tr(pay), 14) : 250 }) + T(373, A.low(508 + dn), pay, 14, { at: 'r', col: COL.gold }) : T(718, 826, `Beat ${n}, ${goal}`, 26, { max: K.foreign() ? 470 - K.wide(K.tr(pay), 23) : 360 }) + T(1202, 829, pay, 23, { at: 'r', col: COL.gold });
    if (x.final) { const q = m ? 2.27 / 3 : 1, y = m ? A.low(538) : 868, X = m ? 17 : 718; h += `<img class="rimg" src="assets/gallery/nationals-web.jpg" style="left:${X}px;top:${y}px;width:${326 * q}px;height:${183 * q}px" alt="The Nationals board"><img class="rimg" src="assets/sleeves/gauntlet-dr-yoru-shinsei.webp" style="left:${X + 342 * q}px;top:${y}px;height:${183 * q}px" alt="The final boss's sleeve">`; }
    else if (own(run)) h += T(m ? 17 : 718, m ? A.low(546) : 880, `${hard ? 60 : 30} Credits or ${RUN.coinAward(run, hard ? 40 : 20)} Arcade Coins.`, m ? 15 : 25, { medium: 1 }) + T(m ? 17 : 718, m ? A.low(570) : 918, 'Your own deck stays as it is.', m ? 14 : 23, { col: COL.dim, medium: 1 });
    else { const l = C.offer(run), w = m ? l.length > 3 ? Math.floor((356 - 8 * (l.length - 1)) / l.length) : 112 : l.length > 3 ? Math.floor((484 - 14 * (l.length - 1)) / l.length) : 136, g = m ? l.length > 3 ? w + 8 : 122 : l.length > 3 ? w + 14 : 174; h += l.map((q, j) => cardImg(f, q.id, (m ? 17 : 718) + g * j, m ? A.low(538 + dn) : 868, w)).join(''); }
  }
  h += extras(run) + btns(mt ? [['duel', `START GAME ${mt.w + mt.l + 1}`, 1], ...(run.side.length ? [['seeside', 'SIDE DECK', 0]] : [['map', 'GO BACK', 0]])] : [['duel', `DUEL ${n.toUpperCase()}`, 1], ['map', 'GO BACK', 0]]);
  return { key, back, html: h, say: 'in' + i + (mt ? mt.w + mt.l : '') + (v.drew ? 'd' : '') };
}
const say3 = q => q.w && q.l ? 'Game 3 decides it.' : q.w ? 'One more win takes it.' : 'You need the next two games.';
function games(q, n) {   // one box for each game. The last one played is known, so the first two are too
  const m = A.L.m, res = q.w + q.l === 1 ? [q.w ? 1 : 0] : q.last === 0 ? [0, 1] : [1, 0];
  return [0, 1, 2].map(i => { const r = res[i], t = r === 1 ? 'You won' : r === 0 ? `${n} won` : i === res.length ? 'Up next' : 'If needed', c = r === 1 ? COL.won : r === 0 ? COL.rose : i === res.length ? COL.gold : COL.dim;
    return m ? A.box(17 + 122 * i, A.low(478), 112, 72, P(K.frame(112, 72, 1), 0, 0, 112, 72, 1) + T(56, 24, `Game ${i + 1}`, 15, { at: 'mm', shadow: 0 }) + T(56, 48, t, 14, { at: 'mm', col: c, max: 100, shadow: 0 })) : A.box(718 + 165 * i, 832, 156, 90, P(K.frame(52, 30, 1), 0, 0, 52, 30, 3) + T(78, 30, `Game ${i + 1}`, 22, { at: 'mm', shadow: 0 }) + T(78, 60, t, 21, { at: 'mm', col: c, max: 146, shadow: 0 })); }).join('');
}
/* power-ups and curses: a key under the bar, only when there are any. The preview's own Skip keys stand beside it */
function extras(run) {
  const m = A.L.m, n = C.bag(run), on = C.powersOn(run), cu = C.curses(run).length, dev = C.DEV; let h = '';
  if (n || on || cu) h += B('panel:pu', cu ? 'POWER-UPS, CURSE' : on ? `POWER-UPS: ${on} ON` : 'POWER-UPS', m ? 236 : 1560 - 195, m ? 68 : 736, m ? 142 : 130, m ? 30 : 22, A.Z(), m ? 12 : 22, { red: 0 });
  if (dev) h += B('devwin', 'Skip: win', m ? 12 : 1700, m ? 68 : 30, m ? 66 : 32, m ? 26 : 12, A.Z(), m ? 11 : 16, { small: 1 }) + B('devlose', 'Skip: lose', m ? 82 : 1804, m ? 68 : 30, m ? 66 : 32, m ? 26 : 12, A.Z(), m ? 11 : 16, { small: 1 });
  return h;
}

/* ---------- a win: one card, or two after a hard duel, or Credits or Arcade Coins ---------- */
const need = (run, l) => Math.min(l.length, RUN.hardAt(run, run.stop) ? 2 : 1);
function prize(run, v) {
  const m = A.L.m, i = run.stop, x = RUN.way(run)[i], c = C.cast(run, i), k = roomKey(run, i), f = run.fmt, l = own(run) ? [] : run.pend['prize:' + i] || [], res = run.done[i], hard = RUN.hardAt(run, i), n = need(run, l), on = (v.pks ||= []).filter(j => l[j]), mul = hard ? 2 : 1, coins = RUN.coinAward(run, 20 * mul), kind = x.boss ? 'Boss' : hard ? 'Hard duel' : (v.drew ? 'No life lost' : 'Single duel');
  let h = quote(k, C.after(c)[1], m ? 330 : 546); const got = [[kind + ' · ', COL.cream], [`+${res.tix} Credits`, COL.gold]];
  h += m ? T(17, A.low(372), 'You beat ' + RC.shortName(c), 36, { max: 356 }) + facts(17, A.low(420), got, 15) : T(72, 760, 'You beat', 30, { col: COL.gold }) + name2(c) + facts(72, 994, got, 26);
  if (!l.length) { h += T(m ? 17 : 702, m ? A.low(466) : 740, 'Pick your bonus', m ? 19 : 32) + T(m ? 17 : 702, m ? A.low(498) : 796, 'Your own deck stays as it is.', m ? 15 : 25, { col: COL.dim, medium: 1 }) + btns([['cash:tickets', `${30 * mul} Credits`, 0], ['cash:coins', `${coins} Arcade Coins`, 0]]); return { key: `room2:${i}:${k}`, back: roomBack(k, c, m ? [290, 372] : [560, 720]), html: h, say: 'win' + i }; }
  h += m ? T(17, A.low(456), n > 1 ? `Keep ${n} cards` : 'Keep 1 card', 19) + T(373, A.low(459), `${on.length} of ${n} picked`, 14, { at: 'r', col: COL.gold }) : T(702, 672, n > 1 ? `Keep ${n} cards` : 'Keep 1 card', 32) + T(1332, 676, `${on.length} of ${n} picked`, 24, { at: 'r', col: COL.gold });
  const many = l.length > 3, g = m ? 6.5 : 14, w = many ? Math.min(m ? 70 : 122, Math.floor(((m ? 356 : 630) - g * (l.length - 1)) / l.length)) : m ? 112 : 198, x0 = many && m ? 195 - (l.length * w + g * (l.length - 1)) / 2 : m ? 17 : 702, st = many ? w + g : m ? 122 : 216, y = m ? A.low(491) : 738;
  h += l.map((q, j) => cardImg(f, q.id, Math.round(x0 + st * j), y, w, { v: 'pk:' + j, on: on.includes(j) })).join('');
  const s = l[on.at(-1)]; if (many) { const tag = s && `${s.fl === 'fit' ? 'Fits your deck · ' : s.fl === 'ace' ? 'Ace · ' : s.fl === 'extra' ? 'Extra Deck · ' : ''}${C.RN[s.r]}`, a = s ? C.NM(f, s.id) : `${m ? 'Tap' : 'Click'} a card to pick it`, hint = `${m ? 'Tap' : 'Click'} it again to read it.`; h += m ? T(195, A.low(607), a, 17, { at: 'mm', col: s ? COL.gold2 : COL.dim, max: 350 }) + (s ? T(195, A.low(630), tag, 14, { at: 'mm', medium: 1 }) + T(195, A.low(651), hint, 13, { at: 'mm', col: COL.dim, medium: 1 }) : '') : T(702, 930, a, 30, { col: s ? COL.gold2 : COL.dim, max: 630 }) + (s ? T(702, 972, tag, 24, { medium: 1 }) + T(702, 1008, hint, 21, { col: COL.dim, medium: 1 }) : ''); }
  const full = on.length === n, t = full ? n > 1 ? 'KEEP BOTH' : 'KEEP THIS CARD' : n > 1 ? on.length ? 'PICK 1 MORE' : 'PICK 2 CARDS' : 'PICK A CARD', alt = [['cash:tickets', `${30 * mul} Credits`], ['cash:coins', `${coins} Arcade Coins`]];
  h += m ? B('keep', t, 30, A.low(674), 330, 54, 1, 21, { off: !full }) + T(195, A.low(744), 'Or take this instead:', 14, { at: 'mm', col: COL.dim, medium: 1 }) + alt.map(([a, b], j) => B(a, b, 17 + 181 * j, A.low(758), 175, 42, 1, 15, { red: 0 })).join('')
    : B('keep', t, 1365, 758, 170, 32, 3, 32, { off: !full }) + T(1620, 884, 'Or take this instead:', 22, { at: 'mm', col: COL.dim, medium: 1 }) + alt.map(([a, b], j) => B(a, b, 1425, 906 + 70 * j, 130, 20, 3, 24, { red: 0 })).join('');
  return { key: `room2:${i}:${k}`, back: roomBack(k, c, m ? [290, 372] : [560, 720]), html: h, say: 'win' + i };
}

/* ---------- a loss: a life goes, and they wait for you ---------- */
function lost(run, v) {
  const m = A.L.m, i = run.stop, x = RUN.way(run)[i], c = C.cast(run, i), k = roomKey(run, i), n = RC.shortName(c), sec = v.chance, left = run.lives, col = sec ? COL.gold : COL.rose, head = sec ? 'Second Chance' : 'You lost a life', b = sec ? 'Your perk gave you 1 life back. It works once a run.' : left > 1 ? `${left} left. ${n} is waiting for a rematch.` : `Last one. ${n} is waiting for a rematch.`, N = run.mode === 'hardcore' ? 1 : 3;
  const hearts = (X, Y, s, g) => Array.from({ length: N }, (_, j) => `<img class="hrt${j < left ? '' : ' lost'}" src="${K.trimmed('assets/adventure/mini-heart.webp' + (j < left ? '' : ':lost'))}" style="left:${X + j * (s + g)}px;top:${Y}px;width:${s}px;height:${s}px" alt="">`).join(''), at = placeLine(run, i, `Duel ${x.n} of 10`);
  let h = quote(k, C.after(c)[0], m ? 330 : 0);
  h += m ? T(17, A.low(372), `${n} beat you`, 40, { max: 356 }) + facts(17, A.low(424), at, 15) + P(K.frame(356, 176), 17, A.low(470), 356, 176, 1) + hearts(195 - (N * 52 + (N - 1) * 12) / 2, A.low(488), 52, 12) + T(195, A.low(569), head, 24, { at: 'mm', col }) + K.wrap(b, 15, 310, 1).map((q, j) => T(195, A.low(598 + 20 * j), q, 15, { at: 'mm', medium: 1 })).join('')
    : T(72, 760, 'You lost to', 30, { col: COL.gold }) + name2(c) + facts(72, 994, at, 26) + P(K.frame(162, 68), 718, 826, 162, 68, 3) + hearts(752, 858, 54, 12) + T(1178, 866, head, 29, { at: 'r', col }) + K.wrap(b, 25, 420, 1).map((q, j) => T(752, 938 + 33 * j, q, 25, { medium: 1 })).join('');
  return { key: `room3:${i}:${k}`, back: roomBack(k, c, m ? [290, 372] : [690, 850]), html: h + btns([['rematch', 'DUEL AGAIN', 1], ['map', 'BACK TO THE MAP', 0]]), say: 'lose' + i + run.log.length };
}
export function mountRooms(core) {
  C = core; G = core.G; intro.bar = prize.bar = lost.bar = 1; intro.pics = prize.pics = lost.pics = run => roomPics(run); intro.room = prize.room = lost.room = 1; screens({ intro, prize, lost });
  acts({
    pk(j) { const v = C.V(), run = C.load(v.fmt), l = run.pend['prize:' + run.stop] || [], n = need(run, l), a = v.pks ||= [], q = +j; if (!l[q]) return; if (a.includes(q)) return G.cardZoomRead(run.fmt, l[q].id); v.pks = [...a, q].slice(-n); A.snd('click'); A.draw(); },
    keep() { const v = C.V(), run = C.load(v.fmt), l = run.pend['prize:' + run.stop] || []; if (v.pks?.length === need(run, l)) C.take(run, v.pks.map(j => l[j].id)); },
    cash(k) { C.cash(C.load(C.V().fmt), k); }, rematch() { const r = C.load(C.V().fmt); C.V().game = null; Object.values(r.bag || {}).some(n => n > 0) ? C.go('intro') : C.act('duel'); }   // straight back into the duel; with power-ups in the bag the room comes first, to pick them
  });
}
