/* The Shadow Realm's screens: the choice of Classic or Shadow Realm, setting up a run, choosing a deck type and drafting, the town, the rooms, and every moment between them, up to the
   choice of the next realm. One layer stays on screen for the whole run, so you never leave the place you are in: the road, a door, the room, the duel,
   and back into the same room. Positions are the approved pictures' own, on a 390x844 phone or a 1920x1080 computer; a shorter phone moves the lower
   half up. The rules are in adventure.js, the cards in adventure-cards.js. */
import * as A from './adventure.js?v=1277&b=1798868486';
import { alive, aliveNames, place, placeNames, room as living, roomParts, still, waves } from './adventure-alive.js?v=1277&b=1798868486';
import * as X from './adventure-cards.js?v=1277&b=1798868486';
import * as RUN from './gauntlet-run.js?v=1277&b=1798868486';
import { POOLS, poolOf } from './adventure-pools.js?v=1277&b=1798868486';
import { own, earned, GX_BOARDS } from './owned.js?v=1277&b=1798868486';
import { safeArea } from './safe-area.js?v=1277&b=1798868486';
import { button as redKey } from './road-kit.js?v=1277&b=1798868486';   // the Road to Nationals' red button (Zack, 2026-12-28: "the play button on it should be red")
import { guide } from './adventure-guide.js?v=1277&b=1798868486';
import { tr, pieces } from './i18n.js?v=1277&b=1798868486';
import { foreign, halves, duo, fill, fitted, ask, spoken, roomy } from './adventure-words.js?v=1277&b=1798868486';
import { TOP, FOOT, DOORX, EDGE, LAND, TOWN, SPOT } from './adventure-map.js?v=1277&b=1798868486';

let C = null, G = null, root = null, busy = false, skip = null, note = null, noteT = 0;
/* S: what is on screen beyond the run itself. mode gate, setup or run; sub: a step inside the same place; sel: what is picked in it */
let S = { mode: null, fmt: null, sub: null, sel: null, set: null };
let L = { m: false, H: 1080, t: 0, s: 1, side: 0 };   // the layout: phone or not, its height, how far a short phone moves up, scale, art past each side
/* what the realm you are in looks like: TH its labels, MAP its road picture. Outside a realm the labels are plain iron */
let TH = 'coffin', MAP = 'town';
const INK = { coffin: '#5a0a14', ocean: '#06343f', sky: '#0f2454', tomb: '#4a1d06', pand: '#4a070c', rune: '#2a1258', toon: '#4a1028', harp: '#3a0c26', drac: '#0e2348', sogen: '#14240c' }, dark = () => INK[TH] || '#000';
const wear = r => { const R = r && A.realmOf(r) || A.realms.vampire; TH = R.kit; MAP = R.map; for (const t of ['ocean', 'sky', 'tomb', 'pand', 'rune', 'toon', 'harp', 'drac', 'sogen']) root?.classList.toggle('t-' + t, TH === t); };
const URLS = 'assets/adventure/', ic = n => `${URLS}${n}.webp`, sleep = ms => new Promise(r => setTimeout(r, ms)), frame = () => new Promise(r => requestAnimationFrame(r));
/* a card's text, in the player's language when it has one (an English card text stays as it was) */
const txt = (q, id) => String(foreign() && G.cText ? G.cText(S.fmt, q, id) : C.G.TX ? C.G.TX(q) : q.tx || ''), words = (q, id) => `<span data-noi18n>${esc(txt(q, id))}</span>`;
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches, snd = (k, o) => G.S.play(k, o), esc = s => C.esc(s), up = s => String(s).toUpperCase(), num = n => (+n).toLocaleString('en-US');
const inSlot = n => { const r = RUN.load(n, true); return A.current(r) ? r : null; }, load = () => { const r = inSlot(S.slot || 1); if (r) S.fmt = r.fmt; return r; };
const saved = () => RUN.SLOTS.map(inSlot).filter(Boolean).sort((a, b) => (b.adventure.at || 0) - (a.adventure.at || 0));

/* ---------- labels. Every size and offset is the approved kit's: x and y are the middle, w and h half the size ---------- */
const SZ = { tag: [72, 34], menu: [24, 24], key: [24, 24], stat: [126, 21], panel: [160, 204], row: [136, 23], main: [136, 23], title: [146, 36], go: [176, 30], back: [176, 23], risk: [116, 38], perk: [172, 46], end: [184, 196], realm: [88, 94], sheet: [186, 330], line: [168, 28], pick: [168, 46] };
const px = (t, s, c = '#fff3df', d = '#000', max = 0) => `<canvas class="px" role="img" aria-label="${esc(t)}" data-t="${esc(t)}" data-s="${s}" data-c="${c}" data-d="${d}"${max ? ` data-m="${max}"` : ''}></canvas>`;
const K = (theme, kind, x, y, html, o = {}) => { const [w, h] = SZ[kind], z = (L.m ? 1 : 1.5) * (o.z || 1), T = o.v ? 'button' : 'div';
  return `<${T}${o.v ? ` type="button" data-v="${o.v}"${o.off ? ' disabled' : ''}${o.say ? ` aria-label="${esc(o.say)}"` : ''}` : ''} class="lp k-${kind} ${o.c || ''}${o.off ? ' off' : ''}" style="left:${x - w}px;top:${y - h}px;width:${w * 2}px;height:${h * 2}px;transform:scale(${z})">${o.red ? `<img src="${redKey(w, h, o.red === 2 ? 2 : 1)}" style="position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated" alt="">` : `<img class="lb_" src="${ic(`${theme}-${kind}`)}" style="width:${(w + 56) * 2}px" alt="">`}<div class="kli">${html}</div></${T}>`; };
const gold = t => `<b style="color:#ffc74a">${t}</b>`, icon = n => `<img src="${ic('icon-' + n)}" alt="">`, faceOf = d => ic('face-' + A.monsters[d].id);
const go = (a, va, b, vb, o = {}) => { const m = L.m, H = L.H, f = (t, s) => px(t, s, '#fff3df', s === 20 ? dark() : '#000', 288);
  return K(TH, 'go', m ? 195 : 1560, m ? (b ? H - 92 : H - 50) : b ? 880 : 920, f(a, 20), { v: va, off: o.off, c: o.c }) + (b ? K(TH, 'back', m ? 195 : 1560, m ? H - 30 : 980, f(b, 18), { v: vb }) : ''); };
const mid = (a, va, b, vb, y = 830, o = {}) => L.m ? go(a, va, b, vb, o) : K(TH, 'go', 960, y, px(a, 20, '#fff3df', dark(), 288), { v: va, off: o.off }) + (b ? K(TH, 'back', 960, y + 100, px(b, 18, '#fff3df', '#000', 288), { v: vb }) : '');
const title = (y, t, line, s = 25) => K(TH, 'title', L.m ? 195 : 960, y, px(t, s, '#fff3df', '#000', foreign() ? 236 : 268) + `<span>${line}</span>`);
const perkLab = (x, y, i, n, lines, o) => { if (foreign() && lines.length > 1) lines = [lines.join(' ')]; return K(TH, 'perk', x, y, icon(i) + `<div><b class="n">${n}</b>${lines.map(q => `<span>${q}</span>`).join('')}</div>`, o); };
const bar = r => { const n = r.mode === 'hardcore' ? 1 : 3; return K('plain', 'menu', L.m ? 36 : 64, L.m ? 38 : 62, '', { v: 'menu', say: 'Menu' }) + K('plain', 'stat', L.m ? 252 : 308, L.m ? 38 : 62, `<b>Duel ${A.duelNo(r)} of ${A.TOTAL}</b><i></i>${Array.from({ length: n }, (_, i) => `<img src="${ic('mini-heart')}" alt=""${i < r.lives ? '' : ' class="gone"'}>`).join('')}<i></i><img src="${ic('mini-coin')}" alt="Credits"><b>${r.tickets}</b>`); };
const backKey = v => K('plain', 'key', L.m ? 36 : 64, L.m ? 38 : 62, '', { v, say: 'Back' });
/* two lines of about the same length */
/* what a character says fills its box and sits in the middle: one line when that reads well, or two lines of about the same length, broken after a sentence where it can (Zack, 2026-12-26) */
let QC; const quote = t => { t = tr(t); const c = QC ||= document.createElement('canvas').getContext('2d'), m = L.m, W1 = m ? 116 : 196, cap = m ? 14.5 : 18, one = m ? 12.5 : 15.5; c.font = "600 100px 'Space Grotesk'"; c.lrRaw = true; const fs = x => Math.min(cap, W1 / c.measureText(x).width * 100), w = `“${t}”`.split(' ');
  let l = [`“${t}”`], f = fs(l[0]); if (f < one) { let top = 0; for (let i = 1; i < w.length; i++) { const a = [w.slice(0, i).join(' '), w.slice(i).join(' ')], z = Math.min(...a.map(fs)), v = z * (z >= (m ? 11.6 : 15) && /[.?!,]$/.test(w[i - 1]) ? 1.2 : 1); if (v > top) { top = v; l = a; f = z; } } }
  if (foreign() && f < (m ? 11.6 : 15)) for (let i = 1; i < w.length - 1; i++) for (let j = i + 1; j < w.length; j++) { const a = [w.slice(0, i).join(' '), w.slice(i, j).join(' '), w.slice(j).join(' ')], z = Math.min(m ? 13 : 16.5, ...a.map(fs)); if (z > f) { l = a; f = z; } }   // a longer language may need a third line
  pieces(l);
  return l.map(x => `<b style="font-size:${f.toFixed(1)}px" data-noi18n data-q="${esc(x)}">${esc(x)}</b>`).join(''); };
/* it is typed out once each time you walk in, and when they say something new. It waits for the doors to open, and a tap anywhere shows all of it (Zack, 2026-12-26) */
let TY = null; const covered = () => busy || !!root.querySelector('.dr.shut,.fd.on') || !!document.querySelector('.avcover'), QB = () => [...root.querySelectorAll('.say b[data-q]')];
function typed(l) { let n = TY.n; for (const b of l) { const w = b.dataset.q, k = Math.max(0, Math.min(w.length, n)); b.innerHTML = esc(w.slice(0, k)) + (k < w.length ? `<i>${esc(w.slice(k))}</i>` : ''); n -= w.length; } }
function speak(at) {   // after every draw: the room you are in, or null
  if (at !== TY?.at) TY = at ? { at, t: '', n: 0 } : null; const l = at ? QB() : [], t = l.map(b => b.dataset.q).join(' '); if (!t) return;
  if (TY.t !== t) { const me = TY = { at, t, n: calm() || root.classList.contains('shot') ? 1e3 : 0 }; let next = 0;
    const tick = now => { if (TY !== me || me.n >= t.length || !root) return; if (covered()) next = now + 160; else if (now >= next && QB().length) { const c = t[me.n++]; typed(QB()); next = now + (/[.?!,]/.test(c) && t[me.n] === ' ' ? 220 : 30); } requestAnimationFrame(tick); }; requestAnimationFrame(tick); }
  typed(l); }

/* Night Assailant (js/adventure-guide.js). S.g: the welcome screen he is on; S.then: what the player asked for before it */
const GD = guide({ L: () => L, root: () => root, px, ic, snd, calm, covered: () => covered(), img: id => C.IMG(id), sleep, frame }), backFor = r => r && !r.over && !S.sub ? r.adventure.ph === 'cross' ? A.lastGate(r) ? 'gate' : A.nextRealms(r).length > 1 ? 'two' : null : r.adventure.ph === 'lost' && r.lives > 0 && !r.adventure.saved ? 'lost' : null : null, back_ = r => { const k = backFor(r); return k && GD.want(k) ? k : null; };

/* big words: Space Grotesk drawn as whole pixels with a two-pixel shadow */
let FIT = 0;
function letters(el) {
  if (foreign() && !FIT) FIT = requestAnimationFrame(() => { FIT = 0; roomy(root, L.m); });   // the words are in by then, and nothing is painted yet
  for (const c of el.querySelectorAll('canvas.px:not([data-ok])')) { const x = c.getContext('2d', { willReadFrequently: true }), t = c.dataset.t, max = +c.dataset.m || 0; let s = +c.dataset.s, w, F;
    for (;; s--) { F = `700 ${s}px 'Space Grotesk'`; x.font = F; x.letterSpacing = '.6px'; w = Math.ceil(x.measureText(t).width) + 2; if (!max || w <= max || s < (foreign() ? 9 : 12)) break; }
    const h = Math.round(s * 1.32); c.width = w; c.height = h; x.font = F; x.letterSpacing = '.6px'; x.fillText(t, 1, s);
    const d = x.getImageData(0, 0, w, h), on = new Uint8Array(w * h), hx = q => q.length === 4 ? [1, 2, 3].map(i => parseInt(q[i] + q[i], 16)) : [1, 3, 5].map(i => parseInt(q.slice(i, i + 2), 16)), a = hx(c.dataset.c), b = hx(c.dataset.d);
    for (let i = 0; i < w * h; i++) on[i] = d.data[i * 4 + 3] > 105 ? 1 : 0;
    for (let i = 0; i < w * h; i++) { const k = on[i] ? a : on[i - w] || on[i - 2 * w] ? b : null; d.data.set(k ? [...k, 255] : [0, 0, 0, 0], i * 4); }
    x.putImageData(d, 0, 0); { const z = +c.dataset.z || 1; c.style.width = w * z + 'px'; c.style.height = h * z + 'px'; } c.dataset.ok = 1; }
}

addEventListener('lrlang', () => { if (!root) return; if (!busy && S.mode && G.cur() === 'gauntlet') return draw(); root.querySelectorAll('canvas.px[data-ok]').forEach(c => { delete c.dataset.ok; }); letters(root); });   // the language file came in after these words were drawn (a reload on this page)

/* ---------- the layer and its layout ---------- */
function mount() {
  const host = document.querySelector('#s-gauntlet .gx'); if (!host) return null;
  if (!root || root.parentElement !== host) { host.innerHTML = ''; host.classList.add('bare'); host.dataset.screen = 'adventure'; root = document.createElement('div'); root.className = 'av'; root.innerHTML = '<div class="zb"></div><div class="zw"></div><div class="zo"></div><div class="top" hidden></div><div class="dr"><i></i><i></i></div><div class="fd"></div>'; host.append(root); root.addEventListener('click', click); SC = {}; }
  const st = document.getElementById('stage'); st.classList.remove('gx-main-tabs'); st.classList.add('srm'); layout(); return root;
}
function unmount() { const host = document.querySelector('#s-gauntlet .gx'); if (host) { host.classList.remove('bare'); if (root) host.innerHTML = ''; } root = null; SC = {}; }
function layout() {
  const host = root.parentElement, m = !!C.PHONE(), w = host.clientWidth || 390, h = host.clientHeight || 844, { sat, sab } = m ? safeArea() : { sat: 0, sab: 0 };
  const s = m ? Math.min(w / 390, Math.max((h - sat - sab) / 690, S.mode === 'gate' ? Math.min(1, (h - sat - sab) / 540) : 0)) : 1, H = m ? Math.round((h - sat - sab) / s) : 1080, x = m ? Math.max(0, (w - 390 * s) / 2) : 0, wide = document.documentElement.classList.contains('wide') && !m;
  const stage = document.getElementById('stage'), k = stage.getBoundingClientRect().width / (stage.offsetWidth || 1) || 1;
  L = { m, H, s, px: s * k, sat: sat / s, sab: sab / s, t: m ? Math.max(0, Math.min(1.32, (844 - H) / 154)) : 0, side: m ? Math.ceil(x / s) : wide ? Math.max(0, Math.ceil((innerWidth / k - 1920) / 2)) : 0 };
  root.className = `av${m ? ' m' : ''}${wide ? '' : ' clip'}${root.classList.contains('shot') ? ' shot' : ''}${TH === 'coffin' ? '' : ' t-' + TH}${root.classList.contains('over') ? ' over' : ''}`;
  root.style.cssText = `width:${m ? 390 : 1920}px;height:${H}px;left:${x}px;top:${sat}px;transform:${s === 1 && !sat ? 'none' : `scale(${s})`};--u:${m ? 1 : 3}px${m && (sat || x || sab) ? ';overflow:visible' : ''}`;
}
const V = () => L.m ? 'phone' : 'web', W = () => L.m ? 390 : 1920;

/* ---------- pictures: loaded when their place is near, kept decoded while the run is open ---------- */
const PIC = new Map();
/* done: every pixel is here. An image knows its size (naturalWidth) long before that, and a map drawn then stays black (the same fix as js/road-ui.js, 2026-12-30) */
const pic = n => { if (!PIC.has(n)) { const i = new Image(), o = { i, done: false }; i.src = ic(n); o.ok = i.decode().then(() => o.done = true, () => { if (i.complete && i.naturalWidth) return o.done = true; PIC.delete(n); return false; }); PIC.set(n, o); } return PIC.get(n); };
const ready = names => Promise.race([Promise.all(names.map(n => pic(n).ok)), sleep(6000)]);
/* every room's flames, lamps, stars, clouds and fish move over its still picture (js/adventure-alive.js). The monster itself never moves (Zack, 2026-12-26) */
/* the Shadow Realm's own places move too. Anyone who asked for less motion gets the still picture */
const PLACE = n => [`${n}-${V()}`, ...(calm() ? [] : placeNames(n, V()))];
const roomPics = at => [`${at}-${V()}`, ...(A.places[at].rest ? [] : [`${at}-${V()}-m`, `${at}-${V()}-hl`]), ...(calm() || !roomParts(at, V()) ? [] : [roomParts(at, V())])];
const SIGN = () => TH === 'coffin' ? 'map-sign' : TH + '-sign', PAST = { coffin: ['#120809', '#0d060780'], ocean: ['#04121c', '#030d1580'], sky: ['#3f74b4', '#0a183880'], tomb: ['#2a1420', '#1c0c1480'], pand: ['#1a0709', '#12040680'], rune: ['#24265e', '#0c0a2480'], toon: ['#5a2446', '#1a0c1c80'], harp: ['#1e4862', '#14121c80'], drac: ['#ca6c3e', '#24120c80'], sogen: ['#3a74c8', '#10201680'] };   // PAST: past the picture's top and bottom, and the shade over its mirrored sides
const KIT = () => [...['perk', 'title', 'go', 'back', 'risk', 'tag'].map(k => `${TH}-${k}`), SIGN(), 'plain-menu', 'plain-stat', 'mini-heart', 'mini-coin'];

/* ---------- the scene behind the labels. It is only rebuilt when the place changes ---------- */
let SC = {};
function scene(o) {   // { map: camera } | { room: at, beat } | { cross } | { gate }, dim
  const zb = root.querySelector('.zb'), key = JSON.stringify([o.map != null ? MAP : o.room || (o.cross ? 'cross:' + o.cross : o.camp ? 'camp' : o.hello ? 'hello' : 'gate'), !!o.dim, L.m, L.H, L.side]), base = key.replace(/,(true|false),/, ','); if (SC.key && SC.key !== key && base === SC.base) { SC.key = key; zb.querySelector('.veil')?.remove(); if (o.dim) zb.insertAdjacentHTML('beforeend', '<div class="veil"></div>'); }   // only the shade changed: the picture stays up
  zb.classList.toggle('duel', !!o.room); zb.classList.toggle('rs', !!o.room && !!A.places[o.room].rest); zb.classList.remove('push'); zb.style.transform = '';   // back from a duel: no longer walked up to them
  if (SC.key !== key) { SC = { key, base }; const p = L.m ? 1 : 3;
    if (o.map != null) { const c = document.createElement('canvas'), e = Math.ceil(L.side / p), sa = Math.ceil(L.sat || 0), sb = Math.ceil(L.sab || 0); c.width = W() / p + e * 2; c.height = Math.ceil((L.H + sa + sb) / p) + 1; c.style.cssText = `left:${-e * p}px;top:${-sa}px;width:${c.width * p}px;height:${c.height * p}px`; zb.replaceChildren(c); Object.assign(SC, { c, x: c.getContext('2d'), p, e, sa }); }
    else if (o.room) { const { ox, oy, w } = where(o.room), rest = A.places[o.room].rest, n = `${o.room}-${V()}`, st = `left:${ox}px;top:${oy}px;width:${w}px`, side = L.side > 0 ? [ox - w, ox + w].map(x => `<img class="flip" src="${ic(n)}" style="left:${x}px;top:${oy}px;width:${w}px" alt="">`).join('') : ''; zb.innerHTML = `${side}<img src="${ic(n)}" style="${st}" alt="">${calm() ? '' : living(o.room, V(), ic, ox, oy, w)}${rest ? '' : `<img class="mon" src="${ic(n + '-m')}" style="${st}" alt="">`}`; if (!calm() && roomParts(o.room, V())) { const p = roomParts(o.room, V()), b = zb.querySelector('.alv'); pic(p).ok.then(() => { const i = pic(p).i; if (b?.isConnected && i.naturalWidth) waves(zb, () => i); }); } }
    else if (o.cross || o.camp || o.hello) { const k = o.hello ? 'crossone' : o.cross ? o.cross.length > 1 ? 'cross' : 'crossone' : 'camp', n = ic(`${k}-${V()}`), move = !calm(), h = L.m ? 844 : 1080, y = L.m ? -Math.round((844 - L.H) * (o.cross ? .2 : .5)) - (o.hello ? 190 : 0) : 0, at = (x, c) => `<img${c} src="${n}" style="left:${x}px;top:${y}px;width:${W()}px;height:${h}px" alt="">`; zb.innerHTML = (L.side > 0 ? [-W(), W()].map(x => at(x, ' class="flip"') + (move ? place(k, V(), ic, x, y, true) : '')).join('') : '') + at(0, '') + (move ? place(k, V(), ic, 0, y) : '') + (o.cross ? GATES(o.cross).map(q => at(0, '').replace(n, ic(q))).join('') : ''); if (L.m) zb.style.background = o.hello ? '#1a1036' : '#0d0818'; if (move) { const b = zb.querySelector('.alv'); ready(placeNames(k, V())).then(() => { const i = pic(`${k}-parts-${V()}`).i; if (b.isConnected && i.naturalWidth) waves(zb, () => i); }); } }
    else zb.innerHTML = '';
    if (!(o.cross || o.camp || o.hello)) zb.style.background = '';
    if (o.dim) zb.insertAdjacentHTML('beforeend', '<div class="veil"></div>'); }
  if (o.map != null) paint(o.map);
  zb.querySelector('.mon')?.classList.toggle('beat', !!o.beat);
}
const GATES = l => l.map((k, i) => `gate-${A.realms[k].kit}-${l.length > 1 ? 'lr'[i] : 'c'}-${V()}`), crossPics = r => { const l = A.nextRealms(r); return [...PLACE(l.length > 1 ? 'cross' : 'crossone'), ...GATES(l), ...l.map(k => A.realms[k].kit + '-realm'), 'plain-pick', 'plain-main', 'plain-row']; };
/* the town: one small picture at its true size, drawn again as the camera moves */
/* it slides in whole art pixels while it moves, and stops exactly on its mark */
function paint(cam) {
  const im = pic(MAP + '-' + V()).i, { x, c, p, e, sa } = SC; const dp = self.devicePixelRatio || 1; SC.cam = cam = Math.round(cam * dp) / dp; if (!pic(MAP + '-' + V()).done) { pic(MAP + '-' + V()).ok.then(ok => ok && SC.x === x && paint(cam)); return; }
  const at = (cam - sa) / p, y = Math.floor(at); c.style.transform = `translateY(${(y - at) * p}px)`; const w = im.naturalWidth, h = c.height; x.imageSmoothingEnabled = false; x.fillStyle = PAST[TH][0]; x.fillRect(0, 0, c.width, h); x.drawImage(im, 0, y, w, h, e, 0, w, h); for (const g of SC.glow || []) x.drawImage(g.c, e + g.x, g.y - y);
  if (e) { x.save(); x.scale(-1, 1); x.drawImage(im, 0, y, e, h, -e, 0, e, h); x.drawImage(im, w - e, y, e, h, -(e + w + e), 0, e, h); x.restore(); x.fillStyle = PAST[TH][1]; x.fillRect(0, 0, e, h); x.fillRect(e + w, 0, e, h); }
  const zw = root.querySelector('.zw'); zw.style.transform = `translate3d(0,${-cam}px,0)`;
}
/* where a room's picture sits, and its object in it */
const LOW = new Set(['graves', 'gate', 'cata', 'cove', 'cave']);   // their object lies on the floor, so its label stands above it
const OXM = { graves: -40, gate: -40, cata: -40, parlor: -31, chapel: -31 }, OYW = { gate: -190, parlor: -40, market: -14, bazaar: -14, goldcrest: -50, threeroosts: -20, spikedfort: -40, tyranthall: -20, silverspire: -20, whitekeep: -30, captaintent: -20, elvenlodge: -40, ironforge: -50, lancestable: -10, slayershall: -30, blacklustergate: -30 };   // phone: how far left a room sits; computer: how far up
const where = at => { const m = L.m; return { ox: m ? OXM[at] ?? -16 : 0, oy: m ? Math.min(Math.round(-90 * L.t), -Math.ceil(L.sat || 0)) : A.places[at].rest ? -170 : OYW[at] ?? -90, w: m ? 430 : 1920 }; };
const long = l => l.filter(Boolean).join(' ').length;   // a phone keeps a monster's name on one line
const spot = at => { const { ox, oy } = where(at), q = SPOT[`${at}-${V()}`]; return [ox + q[0], oy + q[1], ox + q[2], oy + q[3]]; };

/* ---------- the road: where you stand, where each house is, what the camera shows ---------- */
/* every realm's road has the same six stops: a fork, a place at the side, a fork, a fork, a place at the side, the boss. k is a stop's place in its realm (A.local) */
const T = () => TOWN[MAP][V()], OFF = { phone: [566, 566, 566, 566, 566, 590], web: [716, 690, 716, 716, 690, 890] }, BOSS = 5, SIDE = k => k === 1 || k === 4;
const camAt = k => { const t = T(); return Math.max(0, Math.min(t.H - L.H, t.D[k] - (OFF[V()][k] - (L.m ? (844 - L.H) * (k === BOSS ? .7 : .55) : 0)))); };
const LEFT = new Set(Object.values(A.realms).flatMap(R => (R.road || []).filter(Array.isArray).map(f => f[0]))), sideOf = at => LEFT.has(at) ? 'L' : 'R';
const door = (k, at) => k === BOSS ? T().cen[BOSS].at(-1) : SIDE(k) ? T().side[k][0] : T().br[k + sideOf(at)].at(-1);
const upto = (p, y) => p.filter(q => q[1] >= y), from = (p, y) => p.filter(q => q[1] <= y);
function stand(k) { const t = T(); return SIDE(k) ? t.side[k][2] : k === BOSS ? t.cen[BOSS].find(q => q[1] <= camAt(BOSS) + L.H - (L.m ? 150 : 210)) || t.cen[BOSS].at(-1) : t.br[k + 'L'][0]; }
/* the way from this stop to a house, and from a house to the next stop */
const wayIn = (k, at) => SIDE(k) ? T().side[k].slice().reverse() : k === BOSS ? [stand(k), ...from(T().cen[BOSS], stand(k)[1])] : T().br[k + sideOf(at)];
const wayOn = (k, at, past) => { const t = T(), e = stand(k + 1); return [...(past ? [stand(k)] : SIDE(k) ? t.side[k] : [door(k, at)]), ...upto(t.cen[k + 1], e[1]), e]; };
/* Light on the road (Zack, 2026-12-25: "the lighting for moving should better fit the maps"): the town's own stones, warmed as if by a torch, with a stepped
   pixel edge. Each lit pixel knows how far along the way it is, so a walk can light them in order. on 0 is the road behind you, only faintly lit */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], REACH = 17;
function light(path, on = 1, dark) {
  const im = pic(MAP + '-' + V()).i, p = L.m ? 1 : 3, P = path.map(q => [q[0] / p, q[1] / p]), xs = P.map(q => q[0]), ys = P.map(q => q[1]), R = REACH, x0 = Math.max(0, Math.floor(Math.min(...xs) - R)), y0 = Math.floor(Math.min(...ys) - R), w = Math.min(im.naturalWidth, Math.ceil(Math.max(...xs) + R)) - x0, h = Math.ceil(Math.max(...ys) + R) - y0;
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, -x0, -y0); const src = x.getImageData(0, 0, w, h), D = new Float32Array(w * h).fill(1e9), A_ = new Float32Array(w * h); let len = 0;
  for (let i = 1; i < P.length; i++) { const [ax, ay] = P[i - 1], [bx, by] = P[i], dx = bx - ax, dy = by - ay, n = Math.hypot(dx, dy) || 1e-6, t0 = Math.max(0, Math.floor(Math.min(ay, by) - R - y0)), t1 = Math.min(h - 1, Math.ceil(Math.max(ay, by) + R - y0)), l0 = Math.max(0, Math.floor(Math.min(ax, bx) - R - x0)), l1 = Math.min(w - 1, Math.ceil(Math.max(ax, bx) + R - x0));
    for (let v = t0; v <= t1; v++) for (let u = l0; u <= l1; u++) { const qx = u + x0 - ax, qy = v + y0 - ay, f = Math.max(0, Math.min(1, (qx * dx + qy * dy) / (n * n))), d = Math.hypot(qx - f * dx, qy - f * dy), k = v * w + u; if (d < D[k]) { D[k] = d; A_[k] = len + f * n; } } len += n; }
  const px = []; for (let k = 0; k < w * h; k++) { if (D[k] >= R || !src.data[k * 4 + 3]) continue; const u = k % w, v = k / w | 0, f = Math.min(1, (1 - D[k] / R) * 1.35), l = Math.floor(f * 4 + BAYER[((v + y0) & 3) * 4 + ((u + x0) & 3)] / 16) / 4; if (l > 0) px.push([A_[k], k, l]); } px.sort((a, b) => a[0] - b[0]);
  const out = x.createImageData(w, h), o = out.data, s = src.data, set = (q, m) => { const i = q[1] * 4, l = q[2] * (on ? 1 : .3) * m; o[i] = s[i] * (1 + .75 * l) + 74 * l; o[i + 1] = s[i + 1] * (1 + .5 * l) + 38 * l; o[i + 2] = s[i + 2] * (1 - .15 * l) + 4 * l; o[i + 3] = 255; };
  let a = 0, b = 0; const G_ = { c, x: x0, y: y0, len, to(d) { while (b < px.length && px[b][0] <= d) b++; for (let i = a; i < b; i++) { const back = d - px[i][0]; set(px[i], back > 46 ? 1 : 1 + .85 * (1 - back / 46)); } while (a < b && d - px[a][0] > 46) a++; x.putImageData(out, 0, 0); } };
  if (dark) x.putImageData(out, 0, 0); else { for (const q of px) set(q, 1); x.putImageData(out, 0, 0); } return G_;
}
const LIT = new Map();   // the last roads lit, so picking things on the map doesn't light them again
function road(r) { const t = T(), k = A.local(r.stop), b = A.baseOf(r), was = i => r.road[b + i]?.at, key = [MAP, V(), k, was(0), was(2), was(3)].join(); if (LIT.has(key)) return LIT.get(key);
  const back = k ? [...(SIDE(k - 1) ? [] : [door(k - 1, was(k - 1)), t.cen[k][0]]), ...t.cen[k]] : t.cen[0].slice(L.m ? 6 : 10);
  const l = SIDE(k) ? [[back, 0], [t.side[k]], [t.cen[k + 1]]] : k === BOSS ? [[back]] : [[back], [t.br[k + 'L']], [t.br[k + 'R']]];
  const g = l.map(q => light(q[0], q[1] ?? 1)); LIT.clear(); LIT.set(key, g); return g; }
function world(r, o = {}) {   // the road's light and what became of each house, in the town's own place
  const t = T(), zw = root.querySelector('.zw'); let h = ''; const im = pic(MAP + '-' + V()); if (!im.done) im.ok.then(ok => ok && root && SC.x && !busy && draw()); else { SC.glow = o.line ? road(r) : []; paint(SC.cam); }
  const b0 = A.baseOf(r); for (let i = 0; i <= Math.min(BOSS, A.local(r.stop)); i++) { const k = b0 + i, s = r.road[k], won = r.done[k]?.won; if (!s?.n || !won) continue; for (const at of s.fork || [s.at]) { const b = t.box[at], ty = b[1] + (b[3] - b[1]) * .42; if (r.road[r.stop].rest && ty - camAt(A.local(r.stop)) > L.H - (L.m ? 190 : 330)) continue; h += K(TH, 'tag', Math.max(L.m ? 76 : 0, Math.min(L.m ? 314 : 1920, (b[0] + b[2]) / 2)), b[1] + (b[3] - b[1]) * .42, `<b>${at === s.at ? 'Beaten' : 'Closed'}</b><span>${places(at)}</span>`, { c: at === s.at ? '' : 'off' }); } }
  zw.innerHTML = h;
}
const places = at => A.places[at].name;
/* travel a road: its stones light up from here to there, brightest where you are, and the camera follows. No figure on the map (Zack, 2026-12-25). A tap finishes it */
async function walk(path, cam0, cam1) {
  const g = light(path, 1, true); (SC.glow ||= []).push(g); const p = L.m ? 1 : 3, ms = calm() ? 0 : Math.max(650, Math.min(L.m ? 2200 : 2400, g.len * p / (L.m ? .34 : .85))), t0 = performance.now(); let done = false; skip = () => { done = true; };
  for (;;) { const f = done ? 1 : Math.min(1, (performance.now() - t0) / (ms || 1)), e = f < .5 ? 2 * f * f : 1 - 2 * (1 - f) * (1 - f); g.to(e * (g.len + 1)); paint(cam0 + (cam1 - cam0) * e); if (f >= 1) break; await frame(); if (!root || !SC.x) return; }
  skip = null;
}
async function glide(a, b, ms) { if (calm()) return paint(b); const t0 = performance.now(); let done = false; skip = () => { done = true; }; for (;;) { const f = done ? 1 : Math.min(1, (performance.now() - t0) / ms); paint(a + (b - a) * (f < .5 ? 4 * f * f * f : 1 - Math.pow(-2 * f + 2, 3) / 2)); if (f >= 1) break; await frame(); if (!root) return; } skip = null; }

/* ---------- moving between places ---------- */
const clear = () => { root.querySelectorAll('.zo>:not(.k-menu,.k-stat)').forEach(e => e.remove());   // your lives and Credits stay up while you travel
  root.querySelector('.top').hidden = true; };
const DOOR = () => (TH === 'coffin' ? '' : TH + '-') + 'door-' + V();
async function doors(fn) {   // two leaves close over the place you leave and open on the next one
  const d = root.querySelector('.dr'), w = (L.m ? 1 : 3), i = d.querySelectorAll('i'), [dw, dh] = L.m ? [110, 440] : [322, 360]; if (calm()) { await fn(); return; } await ready([DOOR()]);
  const k = Math.max(w, Math.ceil((L.H + 400) / dh * 2) / 2); for (const e of i) { e.style.backgroundImage = `url(${ic(DOOR())})`; e.style.backgroundSize = `${dw * (L.m ? 2 : k)}px ${dh * (L.m ? 2 : k)}px`; e.style.backgroundPosition = `right ${L.m ? 200 - (880 - L.H) / 2 : 200}px`; }
  d.style.left = d.style.right = `${-L.side - 12}px`; void d.offsetWidth;   // as wide as the screen and no wider: a leaf far wider than that is off screen for most of its slide and seems to snap shut
  d.classList.add('shut'); snd('nav'); await sleep(430); await fn(); await sleep(90); d.classList.remove('shut'); await sleep(300);
}
async function fade(fn, hold = 60) { const f = root.querySelector('.fd'); f.classList.add('on'); await sleep(calm() ? 0 : 390); await fn(); await sleep(hold); f.classList.remove('on'); }
/* one move at a time: taps wait until it is over, and an error never leaves the screen locked */
async function step(fn) { if (busy) return; busy = true; try { await fn(); } catch (e) { console.error('adventure', e); } finally { busy = false; skip = null; if (root && G.cur() === 'gauntlet') draw(); } }

/* ---------- what each moment shows ---------- */
const cardBtn = (f, id, cap, o = {}) => `<button type="button" class="${o.on ? 'on' : ''}${o.out ? ' out' : ''}" data-v="${o.v || 'read:' + id}" title="${esc(C.NM(f, id))}"><img src="${C.IMG(id)}" alt="${esc(C.NM(f, id))}">${cap}</button>`;
const people = d => A.monsters[d]?.they || ['he', 'his'];
const FROM = { extra: () => 'Extra Deck', once: () => 'Once per run', deck: () => foreign() ? pieces([tr('Fits your deck@realm')])[0] : 'Fits your deck', realm: () => 'From this realm', them: d => ({ his: 'From his deck', her: 'From her deck', its: 'From its deck', their: 'From their deck' })[people(d)[1]] };
/* whole sentences, so every language can word its own: to win the run, for a card, for a card and a perk */
const BEAT = { him: ['Beat him to win the run', 'Beat him, keep 1 card', 'Beat him, keep 1 card + 1 perk'], her: ['Beat her to win the run', 'Beat her, keep 1 card', 'Beat her, keep 1 card + 1 perk'], it: ['Beat it to win the run', 'Beat it, keep 1 card', 'Beat it, keep 1 card + 1 perk'], them: ['Beat them to win the run', 'Beat them, keep 1 card', 'Beat them, keep 1 card + 1 perk'] };
const short = d => A.monsters[d].short || A.monsters[d].name;
function roomTop(r, at, o = {}) {   // the words, the object and what it holds
  const p = A.places[at], d = p.who, m = L.m, t = L.t, h = p.hot, s = quote(o.say || A.monsters[d].say), low = LOW.has(at), q = spot(at), cx = (q[0] + q[2]) / 2, cy = (q[1] + q[3]) / 2, why = A.hotWhy(r), { ox, oy, w } = where(at);
  let H = m ? K(TH, 'tag', 76, 376 - 96 * t, s, { c: 'say' }) : K(TH, 'risk', at === 'chapel' ? 210 : at === 'bazaar' ? 1060 : at === 'threeroosts' || at === 'whitekeep' ? 1160 : 240, 210, s, { c: 'say' });
  if (!o.quiet && why !== 'used') H = (why ? '' : `<img class="hl" src="${ic(`${at}-${V()}-hl`)}" style="left:${ox}px;top:${oy}px;width:${w}px" alt="">`) + H + `<button type="button" class="spot" data-v="hot" aria-label="${esc(h.t)}" style="left:${q[0]}px;top:${q[1]}px;width:${Math.min(q[2], W()) - q[0]}px;height:${q[3] - q[1]}px"></button>`
    + K(TH, 'risk', m ? 268 : low || at === 'chapel' ? cx : at === 'parlor' ? 1040 : at === 'castle' ? 1738 : 1756, m ? 372 - 96 * t : low || at === 'chapel' ? q[1] - 72 : at === 'parlor' ? 290 : cy, `<b>${h.t}</b>${why ? `<span>${why}</span>` : `<span><b style="color:#8fe0a0">Get</b> ${h.get}</span><span><b style="color:#ff9b8a">Risk</b> ${h.risk}</span>`}`, { z: m || low || at === 'chapel' || at === 'parlor' || at === 'castle' ? 1 : .9, v: 'hot', off: !!why });
  return H;
}
/* the big name of a place or an opponent. In another language it is measured: one line on a phone, two on a computer */
const bigName = (name, lg) => { const m = L.m, l = m ? [name.filter(Boolean).map(s => tr(s)).join(' ')] : name.filter(Boolean).map(s => tr(s)); return `<h1 class="${lg ? 'lg' : ''}" style="font-size:${fitted(l, m ? lg ? 32 : 38 : lg ? 80 : 92, m ? 352 : 596)}px;white-space:nowrap">${pieces(l).map(esc).join('<br>')}</h1>`; };
function under(name, sub, lb, cr, cards, o = {}) {   // the lower half: a name, a line, and cards
  const m = L.m, t = L.t, wide = Math.max(...name.map(q => q.length)); return `<div class="nm"${m ? ` style="top:${426 - 108 * t}px"` : ''}>${foreign() ? bigName(name, o.lg) : `<h1 class="${o.lg ? 'lg' : ''}"${m && !o.lg && long(name) > 17 ? ` style="font-size:${Math.floor(38 * 17 / long(name))}px"` : wide > 13 && !m ? ` style="font-size:${Math.floor(92 * 12 / wide)}px"` : ''}>${name.filter(Boolean).map(esc).join(m ? ' ' : '<br>').replace(/- /, '-')}</h1>`}<p>${sub}</p></div><div class="avpz" style="${m ? `top:${508 - 124 * t}px;` : ''}--pad:${cards.length > 3 ? 4 + 6 * t : (o.pad || 12) + 18 * t}px;--n:${cards.length || 3}"><div class="lb">${lb}<span>${cr}</span></div><div class="cs${cards.length > 3 ? ' four' : o.pad && t0() > 0 ? ' wide' : ''}">${cards.join('')}</div></div>`;
}
const two2 = mo => duo(mo.two, A.nameOf(mo));
const m0 = mo => L.m || mo.name.length < 30 ? mo.name : mo.short || mo.name;   // on a computer the line ends before the cards
/* the last boss leaves no card behind, so its room shows what beating the realm is worth: its two boards */
const twoBoards = r => { const m = L.m, w = m ? 172 : 250; return `<div style="${m ? `position:absolute;z-index:3;left:18px;top:${546 - 124 * L.t}px` : 'flex:none;width:524px'};display:flex;gap:${m ? 10 : 24}px">${Object.entries(A.realmOf(r).boards).map(([k, n]) => `<div style="width:${w}px;text-align:center;font:600 ${m ? 13 : 18}px/1.3 'Space Grotesk'"><img src="assets/gallery/${GX_BOARDS[k]}-web.jpg?v=3&b=1798868486" alt="" style="display:block;width:100%;height:${w * 9 / 16}px;object-fit:cover;outline:2px solid var(--edge);margin-bottom:${m ? 6 : 8}px">${esc(n.split(': ')[1])}</div>`).join('')}</div>`; };
const HARD = s => s.boss ? 'Boss' : s.elite ? 'Hard' : 'Normal';
const t0 = () => L.m ? L.t : 0;
function room(r) {
  const at = A.atOf(r), p = A.places[at], s = r.road[r.stop], d = p.who, f = r.fmt, mo = A.monsters[d]; if (s.rest) return rest(r, p);
  if (S.sub === 'hot') return risk(r);   /* before the shop: in a shop the object never opened (a player's report, 2027-01-01) */
  if (s.s) { const l = X.shop(r), a = r.adventure, can = x => r.tickets >= x.cost; if (S.sel == null || !l[S.sel]) S.sel = Math.max(0, can(l[1] || l[0]) ? Math.min(1, l.length - 1) : l.findIndex(can)); const x = l[S.sel], done = a.bought?.stop === r.stop;
    return roomTop(r, at, done ? { say: mo.lose } : {}) + under(two2(mo), `${mo.two.join(' ').replace('- ', '-') === mo.name ? p.name : m0(mo)} · No duel here`, done ? 'Sold' : 'Buy 1 card', `You have ${r.tickets} Credits`, l.map((q, i) => cardBtn(f, q.id, `${FROM[q.from](d)}<br><b>${q.cost} Credits</b>`, { on: !done && i === S.sel, out: done && q.id !== a.bought.id, v: done ? '' : 'pick:' + i })), { pad: 26 + 6 * t0() })
      + (done ? go('BACK TO THE ROAD', 'leave') : go(can(x) ? fill('BUY {0}', btn(f, x.id)) : 'NOT ENOUGH CREDITS', 'buy', 'LEAVE THE SHOP', 'leave', { off: !can(x) })) + bar(r); }
  if (S.sub === 'bet') return bet(r);
  if (r.match) { const q = r.match; const fin = A.lastBoss(r, s); return roomTop(r, at, { quiet: 1 }) + (fin && L.m ? twoBoards(r) : '') + under(two2(mo), `${p.name} · <b>${HARD(s)}</b> · Best of three`, `Game ${q.w + q.l + 1}`, people(d)[0] === 'it' ? `You ${q.w}, it ${q.l}` : `You ${q.w}, them ${q.l}`, fin ? L.m ? [] : [twoBoards(r)] : X.prizes(r).map(c => cardBtn(f, c.id, FROM[c.from](d))), { lg: at === 'watch' }) + go(`START GAME ${q.w + q.l + 1}`, 'duel', spares(r).length ? 'CHANGE YOUR CARDS' : '', 'side') + bar(r); }
  const open = X.prizes(r), nm = { she: 'her', it: 'it', they: 'them' }[people(d)[0]] || 'him';
  const fin = A.lastBoss(r, s);
  return roomTop(r, at) + (fin && L.m ? twoBoards(r) : '') + under(two2(mo), `${p.name} · <b>${HARD(s)}</b> · ${A.boOf(r, s) === 3 ? 'Best of three' : 'Single duel'}`, BEAT[nm][fin ? 0 : s.elite || s.boss ? 2 : 1], `+${A.payOf(r)} Credits`, fin ? L.m ? [] : [twoBoards(r)] : open.map(q => cardBtn(f, q.id, FROM[q.from](d))), { lg: at === 'watch' })
    + (s.shut || !s.fork && s.boss && r.adventure.used[at] ? go(fill('DUEL {0}', up(tr(short(d)))), 'duel') : go(fill('DUEL {0}', up(tr(short(d)))), 'duel', 'GO BACK', 'back')) + bar(r);
}
/* Sogen's helmets and Dragon Ravine's skulls stand taller on their frames, so on a phone stacked panels sit further apart: a crest never covers the words above it */
const tall = () => L.m && ['sogen', 'drac'].includes(TH) ? 14 : 0;
/* the stop before a boss: three things you can do there, and you get one of them */
function rest(r, p) { const m = L.m, H = L.H, f = r.fmt, l = X.shop(r), low = Math.min(...l.map(q => q.cost)), n = r.deck.main.length;
  if (S.sub === 'drop') { const on = S.cut ||= [], two2 = on.length === 2, last = on.length ? C.rec(f, r.deck.main[on.at(-1)]) : null;
    return title(m ? 112 : 170, 'Drop 2 cards', last ? esc(C.NM(f, last.id)) : `Your deck goes from ${n} cards to ${n - 2}.`) + `<div class="grid" style="${m ? 'left:12px;right:12px;top:158px;bottom:126px;grid-template-columns:repeat(5,1fr);gap:8px' : 'left:360px;right:360px;top:250px;bottom:230px;grid-template-columns:repeat(10,1fr);gap:16px'}"><div class="cs">${r.deck.main.map((c, i) => [c, i]).sort((x, y) => (C.mon(C.rec(f, y[0]) || {}) - C.mon(C.rec(f, x[0]) || {})) || C.NM(f, x[0]).localeCompare(C.NM(f, y[0]))).map(([c, i]) => cardBtn(f, c, '', { on: on.includes(i), v: 'cutc:' + i })).join('')}</div></div>` + mid(two2 ? 'DROP THESE 2' : `PICK ${2 - on.length} MORE`, 'drop2', 'GO BACK', 'cancel', 905, { off: !two2 }) + bar(r); }
  if (S.sub === 'trade') { const x = l[S.sel] || l[0], can = r.tickets >= x.cost;
    return under(duo(p.two, p.name), 'Buy 1 of these, or go back and do something else', 'Buy 1 card', `You have ${r.tickets} Credits`, l.map((q, i) => cardBtn(f, q.id, `${FROM[q.from]()}<br><b>${q.cost} Credits</b>`, { on: l[i] === x, v: 'pick:' + i })), { pad: 26 + 6 * t0() }) + go(can ? fill('BUY {0}', btn(f, x.id)) : 'NOT ENOUGH CREDITS', 'restbuy', 'GO BACK', 'cancel', { off: !can }) + bar(r); }
  const ks = Object.keys(A.RESTS), why = k => A.restWhy(r, k, low); if (!ks.includes(S.sel) || why(S.sel)) S.sel = ks.find(k => k === 'life' && !why(k)) || ks.find(k => !why(k)) || null; const st = m ? Math.max(94, 104 - (844 - H) * .06) + tall() : 0, y0 = m ? H - 92 - 82 - st * 2 : 800;
  return title(m ? y0 - 108 - tall() / 2 : 190, p.name, 'Do one thing before the boss.') + ks.map((k, i) => { const q = A.RESTS[k], w = why(k); return perkLab(m ? 195 : [400, 960, 1520][i], m ? y0 + st * i : y0, q[2], q[0], w ? [w] : q[1].filter(Boolean), { v: 'sel:' + k, c: S.sel === k ? 'sel' : '', off: !!w }); }).join('') + (m ? go({ shop: 'SEE THE CARDS', drop: 'CHOOSE 2 CARDS', life: 'REST' }[S.sel] || 'NOTHING TO DO HERE', 'restgo', 'KEEP WALKING', 'leave', { off: !S.sel }) : mid({ shop: 'SEE THE CARDS', drop: 'CHOOSE 2 CARDS', life: 'REST' }[S.sel] || 'NOTHING TO DO HERE', 'restgo', 'KEEP WALKING', 'leave', 930, { off: !S.sel })) + bar(r); }
function bet(r) { const o = A.betOffer(r) || [], m = L.m, y = m ? [L.H - 352 - tall(), L.H - 252] : [920, 920], goal = A.betGoal(r); if (!S.sel) S.sel = o[0];
  return title(m ? L.H - 448 - tall() * 2 : 772, 'Make a side bet?', `Put up ${A.STAKE} Credits. Win it, get ${A.payout(r)} back.`).replace('left:814px', m ? 'left:49px' : 'left:464px') + o.map((k, i) => { const b = A.BETS[k]; return perkLab(m ? 195 : [335, 885][i], y[i], b[2], b[0], [b[1](goal)], { v: 'sel:' + k, c: S.sel === k ? 'sel' : '' }); }).join('') + go('DUEL WITH THIS BET', 'bet', 'NO BET', 'nobet') + bar(r); }
const ICON = { card: 'cards', equip: 'cards', rare: 'gem', realm: 'skull', perk: 'eye', hand: 'cards', lp: 'heart' };
function risk(r) { const h = A.placeOf(r).hot, m = L.m, full = h.risk.replace(/1 extra$/, '1 extra card');
  return title(m ? L.H - 340 : 772, ask(h.t), 'You can do this once.').replace('left:814px', m ? 'left:49px' : 'left:464px') + perkLab(m ? 195 : 610, m ? L.H - 230 : 920, h.kind === 'realm' && TH !== 'coffin' ? 'cards' : ICON[h.kind], '<i style="font-style:normal;color:#8fe0a0">Get</i> ' + h.get, [`<b style="color:#ff9b8a">Risk</b> ${full}`], {}) + go(h.do, 'use', 'LEAVE IT', 'cancel') + bar(r); }
function win(r) { if (r.adventure.boards) return boards(r); const s = r.road[r.stop], d = s.d, f = r.fmt, l = X.prizes(r), a = r.adventure, m = L.m, x = a.xp ? `<br>+${num(a.xp)} XP` : '';
  const lines = (a.lines || []).map(q => `${q[0]} <b>${q[1] < 0 ? '−' : '+'}${Math.abs(q[1])}</b>`).join(' · ');
  if (A.lastBoss(r)) return roomTop(r, A.atOf(r), { quiet: 1, say: A.monsters[d].lose }) + title(m ? L.H - 150 : 800, 'You win the run', `${A.monsters[d].name} is beaten.`) + mid('SEE YOUR RUN', 'none', '', '', 930) + bar(r);
  return roomTop(r, A.atOf(r), { quiet: 1, say: A.monsters[d].lose }) + under([s.boss ? 'Boss beaten' : 'You win'], lines + x, 'Keep 1 card', `You have ${r.tickets} Credits`, l.map((q, i) => cardBtn(f, q.id, FROM[q.from](d), { on: S.sel === i, v: 'pick:' + i })), { lg: 1 })
    + go(S.sel == null ? 'PICK A CARD' : fill('TAKE {0}', btn(f, l[S.sel].id)), 'take', 'TAKE NOTHING', 'none', { off: S.sel == null }) + bar(r); }
/* the first time a realm's boss is beaten: its two duel boards are yours, in any duel */
function boards(r) { const m = L.m, H = L.H, b = r.adventure.boards, y = m ? 190 - (844 - H) * .18 : 330, w = m && H < 760 ? 260 : 320;
  return title(m ? 112 - (844 - H) * .02 : 190, b.length > 1 ? '2 new boards' : 'New board', 'Yours to use in any duel.') + `<div class="nb" style="${m ? `left:${195 - w / 2}px;width:${w}px;top:${y}px` : `left:300px;width:1320px;top:${y}px`}">${b.map(id => `<figure><img src="assets/gallery/${GX_BOARDS[id]}-web.jpg?v=3&b=1798868486" alt=""><figcaption>${esc(A.realms[r.road[r.stop].realm].boards[id])}</figcaption></figure>`).join('')}</div>` + mid('CONTINUE', 'boards', '', '', 900) + bar(r); }
function lostScr(r) { const d = r.road[r.stop].d, n = r.mode === 'hardcore' ? 1 : 3, a = r.adventure; if (r.over) return endScr(r);
  return roomTop(r, A.atOf(r), { quiet: 1, say: A.monsters[d].win }) + `<div class="nm"${L.m ? ` style="top:${426 - 108 * L.t}px"` : ''}><h1>Defeat</h1><p>${a.saved === 'safe' ? 'Your Safety net held. No life lost.' : a.saved ? 'Last light kept you in the run.' : `You lost a life. <b>${r.lives} left</b>`}${(a.lines || []).map(q => `<br>${q[0]} <b>−${Math.abs(q[1])}</b>`).join('')}</p></div><div class="avpz" style="${L.m ? `top:${528 - 124 * L.t}px` : 'bottom:90px'}"><div class="lifes">${Array.from({ length: n }, (_, i) => `<img src="${ic('icon-heart')}" alt="" class="${i < r.lives ? '' : i === r.lives && a.saved !== 'safe' ? 'now' : 'gone'}">`).join('')}</div></div>`
    + go('TRY AGAIN', 'retry', 'END THE RUN', 'quit') + bar(r); }
function swap(r) { const f = r.fmt, a = r.adventure, id = a.take, l = X.weakest(r, id), m = L.m, full = r.deck.main.length >= 60, n = r.deck.main.length;
  return `<div class="col" style="top:${m ? (note ? 128 : 66) : 110}px;bottom:${m ? 126 : 190}px"><div class="new"><button type="button" data-v="read:${id}" style="width:100%"><img src="${C.IMG(id)}" alt=""></button><b>${esc(C.NM(f, id))}</b></div><div class="old"><div class="lb">Trade a card out for it?</div><div class="note">${full ? 'Your deck is full at 60 cards.' : `Or keep both. Your deck has ${n} cards.`}</div><div class="cs">${l.map((q, i) => cardBtn(f, q, esc(C.NM(f, q)), { on: S.sel === i, v: 'pick:' + i })).join('')}</div></div></div>`
    + (S.sel == null ? go(full ? 'PICK A CARD' : 'KEEP BOTH', 'both', '', '', { off: full }) : go('TRADE IT OUT', 'trade', full ? '' : 'KEEP BOTH', 'both')) + bar(r); }
function perk(r) { const a = r.adventure, m = L.m, H = L.H, o = a.offer || []; if (!o.includes(S.sel)) S.sel = o[0]; const st = Math.max(98, 114 - (844 - H) * .1), y0 = m ? 322 - (844 - H) * .42 : 430, y = i => m ? y0 + st * i : [430, 600, 770][i];
  return K(TH, 'title', m ? 195 : 960, m ? 176 - (844 - H) * .3 : 240, px('Pick a perk', 25, '#fff3df', '#000', foreign() ? 236 : 0) + '<span>You keep it for the whole run.</span>') + o.map((k, i) => { const p = A.perks[k]; return perkLab(m ? 195 : 960, y(i), p[2], p[0], p[1], { v: 'sel:' + k, c: S.sel === k ? 'sel' : '' }); }).join('')
    + (m ? go(fill('TAKE {0}', up(tr(A.perks[S.sel][0]))), 'perk') : K(TH, 'go', 960, 950, px(fill('TAKE {0}', up(tr(A.perks[S.sel][0]))), 20, '#fff3df', dark(), 288), { v: 'perk' })) + bar(r); }
/* a card's name on a button: a very long one drops its second title or its number, so the letters stay a readable size */
function btn(f, id) { const n = tr(C.NM(f, id)); return up(n.length > 24 ? n.replace(/^Number \S+: /, '').replace(/ - .+$/, '') : n); }
function perkCard(r) { note = null; const a = r.adventure, k = a.want, f = r.fmt, m = L.m, l = X.perkCards(r, k), p = A.perks[k];
  return title(m ? 112 : 170, p[0], k === 'sig' ? 'Which card opens in your hand?' : 'Which card do you get another of?').replace('z-index', 'z-index') + `<div class="grid" style="${m ? `left:12px;right:12px;top:158px;bottom:92px;grid-template-columns:repeat(${Math.min(4, l.length)},81px);justify-content:center;gap:9px` : `left:460px;right:460px;top:250px;bottom:200px;grid-template-columns:repeat(${Math.min(7, l.length)},125px);justify-content:center;gap:18px`}"><div class="cs">${l.map(id => cardBtn(f, id, '', { on: S.sel === id, v: 'sel:' + id })).join('')}</div></div>` + mid(S.sel ? btn(f, S.sel) : 'PICK A CARD', 'give', '', '', 960, { off: !S.sel }) + bar(r); }
const REALM = { vampire: '#ffc74a', ocean: '#ffd0b0', sky: '#ffd766', necro: '#ffcf6a', pande: '#ffb070', citadel: '#dcc4ff', toon: '#ffc4a0', harpie: '#ffd98a', dragon: '#9fd4ff', sogen: '#c4f08a' };
/* between realms the labels are plain iron: no realm's own wood */
const plate2 = (big, line, y) => K('plain', 'pick', L.m ? 195 : 960, y, `${big}<span>${line}</span>`, { c: 'np' }), two = (a, va, b, vb) => K('plain', 'main', L.m ? 195 : 960, L.m ? L.H - 104 : 900, px(a, 17, '#fff6e4', '#000', 250), { v: va, z: 1.1 }) + K('plain', 'row', L.m ? 195 : 960, L.m ? L.H - 44 : 990, px(b, 17, '#fff6e4', '#000', 250), { v: vb, z: 1.1 });
/* two gates to choose from, or the one that is left: the final realm, where there is nothing to choose */
function cross(r) { const m = L.m, H = L.H, o = A.nextRealms(r), solo = o.length < 2, last = A.lastGate(r), y = m ? solo ? Math.min(606, H - 176) : 186 - (844 - H) * .12 : 560, xs = solo ? [m ? 195 : 500] : m ? [98, 292] : [400, 1520];
  const h = o.map((k, i) => { const R = A.realms[k], c = REALM[k]; return K(R.kit, 'realm', xs[i], y, duo(R.two, R.name).map(q => px(q, 19, c, '#000', 152)).join('') + `<div class="rr${tr(R.rule.t).length > (foreign() ? 64 : 90) ? ' long' : ''}">${R.rule.t}.</div>`, solo ? {} : { c: S.sel === k ? 'sel ice' : '', v: 'realm:' + k }); }).join('') + bar(r);
  const say = last ? ['The final realm', 'Only one gate is left.'] : ['Where to next?', solo ? 'Only one gate is open.' : 'Each has its own rule, cards and boss.'], enter = k => fill('ENTER {0}', up(tr(A.realms[k].name)), 'realm'), one = (t, v, y) => K('plain', 'main', m ? 195 : 960, y, px(t, 17, '#fff6e4', '#000', 250), { v, z: 1.1 });
  if (solo) return h + (m && H < 740 ? '' : plate2(px(say[0], 24), say[1], m ? 122 : 800)) + one(enter(o[0]), 'enter', m ? H - 48 : 940);
  if (S.sel) return h + two(enter(S.sel), 'enter', 'GO BACK', 'sel:');
  return h + plate2(px(say[0], 24), say[1], m ? H - 104 : 906);
}
/* the end of a run. d: { t, faces: [[src, name]], h, rows: [[label, value]], sum: [label, value] } */
function endView(d) { const m = L.m; return K(TH, 'end', m ? 195 : 960, m ? 410 - (844 - L.H) * .52 : 410, px(d.t, 30, '#ffc74a', '#000', foreign() ? 330 : 0) + `<div class="fs">${d.faces.map(q => `<div><img src="${q[0]}" alt="">${esc(q[1])}</div>`).join('')}</div><div class="nw"><b class="h">${d.h}</b>${d.rows.map(q => `<div><span>${esc(q[0])}</span><b>${esc(q[1])}</b></div>`).join('')}<div style="margin-top:6px"><span>${d.sum[0]}</span>${gold(d.sum[1])}</div></div>`) + (m ? go('RUN IT AGAIN', 'fresh', 'DONE', 'home') : mid('RUN IT AGAIN', 'fresh', 'DONE', 'home')); }
function endScr(r) { const a = r.adventure, wins = Object.keys(r.done).filter(k => r.done[k].won), last = r.adventure.won ? null : r.road[r.stop].d, faces = [...wins.map(k => r.road[k].d), last].filter(Boolean).slice(-3);
  const R = A.realms[r.adventure.realm], n2 = !r.adventure.won && !Object.keys(R.boards || {}).every(b => earned('board', b)) ? [`Beat ${short(A.places[R.road[5]].who)} for`, 'The realm’s 2 duel boards'] : null, all = A.duelists(), beat = A.book().beat;
  return endView({ t: r.adventure.won ? 'You win the run' : 'Run over', faces: faces.map(d => [faceOf(d), short(d).replace('the ', '').split(' - ')[0]]), h: 'Your run', rows: [['Duels won', `${wins.length} of ${A.TOTAL}`], ['Cards won', String((a.got || []).length)], ['Credits earned', num(r.earned || 0)], ['Perks', String(a.items.length)]], sum: n2 || ['Monsters beaten', `${all.filter(d => beat[d]).length} of ${all.length}`] }); }
function plate(r) { const R = A.realmOf(r), b = A.monsters[R.boss], m = L.m; return K(TH, 'end', m ? 195 : 960, m ? L.H * .47 : 500, duo(R.two, R.name).map(q => px(q, 34, '#ffc74a', '#000', foreign() ? 330 : 0)).join('') .replace('</canvas><canvas', '</canvas><canvas style="margin-top:-8px"') + `<div class="ru${tr(R.rule.t).length > (R.two.length > 1 ? 60 : 70) ? ' long' : ''}"><i>Realm rule</i><b>${R.rule.t}.</b></div><div class="rl">${A.lpOf(r).toLocaleString('en-US')} Life Points each<br>Win ${R.win} cards</div><div class="fs"><img src="${faceOf(R.boss)}" alt=""><div>${gold(R.final ? 'Final boss' : 'Boss')}<br><b>${esc(b.short || b.name)}</b><br>${R.final ? 'Beat him to win the run' : '+1 perk'}</div></div>`, { c: 'plate' }) + mid(ENTER[MAP], 'town', '', '', 850); }
const ENTER = { town: 'ENTER THE TOWN', reef: 'ENTER THE OCEAN', isles: 'ENTER THE SANCTUARY', 'valley-map': 'ENTER THE VALLEY', 'keep-map': 'ENTER PANDEMONIUM', 'citadel-map': 'ENTER THE CITADEL', 'toon-map': 'ENTER TOON WORLD', 'harpie-map': 'ENTER THE GROUNDS', 'ravine-map': 'ENTER THE RAVINE', 'sogen-map': 'ENTER THE FIELD' };
const TT = { town: [['Where to first?', 'Pick a road. The other one closes.'], ['The square', 'Stop at the shop, or keep walking.'], ['Where to next?', 'Pick a road. The other one closes.'], ['Almost there', 'Pick a road. The other one closes.'], ['The campfire', 'Stop at the fire, or keep walking.'], ['Last stop', 'Beat him to clear the kingdom.']],
  reef: [['Where to first?', 'Pick a road. The other one closes.'], ['The ice shop', 'Stop at the shop, or keep walking.'], ['Where to next?', 'Pick a road. The other one closes.'], ['Almost there', 'Pick a road. The other one closes.'], ['The old rotunda', 'Stop at the coral, or keep walking.'], ['Last stop', 'Beat him to clear the ocean.']],
  isles: [['Where to first?', 'Pick a road. The other one closes.'], ['The orb market', 'Stop at the shop, or keep walking.'], ['Where to next?', 'Pick a road. The other one closes.'], ['Almost there', 'Pick a road. The other one closes.'], ['The old temple', 'Stop at the fire, or keep walking.'], ['Last stop', 'Beat him to clear the sanctuary.']],
  'valley-map': [['Where to first?', 'Pick a road. The other one closes.'], ['The tomb market', 'Stop at the shop, or keep walking.'], ['Where to next?', 'Pick a road. The other one closes.'], ['Almost there', 'Pick a road. The other one closes.'], ['The oasis', 'Stop at the water, or keep walking.'], ['Last stop', 'Beat him to clear the valley.']],
  'keep-map': [['Where to first?', 'Pick a road. The other one closes.'], ['The lamp shop', 'Stop at the shop, or keep walking.'], ['Where to next?', 'Pick a road. The other one closes.'], ['Almost there', 'Pick a road. The other one closes.'], ['The rib cage', 'Stop at the fire, or keep walking.'], ['Last stop', 'Beat him to win the run.']],
  'citadel-map': [['Where to first?', 'Pick a road. The other one closes.'], ['The moon shop', 'Stop at the shop, or keep walking.'], ['Where to next?', 'Pick a road. The other one closes.'], ['Almost there', 'Pick a road. The other one closes.'], ['The library', 'Stop to rest, or keep walking.'], ['Last stop', 'Beat him to win the run.']],
  'toon-map': [['Where to first?', 'Pick a road. The other one closes.'], ['The egg shop', 'Stop at the shop, or keep walking.'], ['Where to next?', 'Pick a road. The other one closes.'], ['Almost there', 'Pick a road. The other one closes.'], ['The reading corner', 'Stop to rest, or keep walking.'], ['Last stop', 'Beat him to clear Toon World.']],
  'harpie-map': [['Where to first?', 'Pick a road. The other one closes.'], ['The owl’s shop', 'Stop at the shop, or keep walking.'], ['Where to next?', 'Pick a road. The other one closes.'], ['Almost there', 'Pick a road. The other one closes.'], ['The quiet nest', 'Stop to rest, or keep walking.'], ['Last stop', 'Beat the dragon to clear the realm.']],
  'ravine-map': [['Where to first?', 'Pick a road. The other one closes.'], ['The flute shop', 'Stop at the shop, or keep walking.'], ['Where to next?', 'Pick a road. The other one closes.'], ['Almost there', 'Pick a road. The other one closes.'], ['The hot spring', 'Stop to rest, or keep walking.'], ['Last stop', 'Beat the white dragon to clear the realm.']],
  'sogen-map': [['Where to first?', 'Pick a road. The other one closes.'], ['The weapon stall', 'Stop at the shop, or keep walking.'], ['Where to next?', 'Pick a road. The other one closes.'], ['Almost there', 'Pick a road. The other one closes.'], ['The barracks', 'Stop to rest, or keep walking.'], ['Last stop', 'Beat the soldier to clear the realm.']] };
/* a sign's three lines: the place, who is there, and what kind of stop it is */
const NICK = { patrician: 'Patrician', fisher: 'Fisherman', orca: 'Orca Fortress', levia: 'Levia-Dragon', harp: 'The Harp', mars: 'Mars', venus: 'Venus', dunames: 'Dunames', saturn: 'Saturn', joan: 'Joan', parshath: 'Parshath', gkspy: 'The Spy', gkspear: 'Spear Soldier', wdjatman: 'Wdjat', mkjackal: 'Jackal Knight', spharaoh: 'The Pharaoh', chief: 'The Chief', pawn: 'Vilepawn', desrook: 'Desrook', lajinn: 'La Jinn', bishop: 'Darkbishop', shknight: 'Shadowknight', queen: 'Infernalqueen', terror: 'Terrorking', swhite: 'White Magician', sdark: 'Skilled Magician', faith: 'Faith', dmgirl: 'Magician Girl', breaker: 'Breaker', smagician: 'Silent Magician', blackchaos: 'Black Chaos', dmagician: 'Dark Magician', tgator: 'Alligator', tmermaid: 'The Mermaid', ryuran: 'Ryu-Ran', tsorcerer: 'The Sorcerer', tcannon: 'Cannon Soldier', tgemini: 'Gemini Elf', tgoblin: 'The Goblins', tdragon: 'Toon Dragon', birdface: 'Birdface', luckowl: 'The Owl', cyberharpie: 'Cyber Harpie', hsisters: 'The Sisters', petdragon: 'Pet Dragon', redeyes: 'Red-Eyes', armedd: 'Armed Dragon', horusd: 'Horus', blueeyes: 'Blue-Eyes', mcaptain: 'The Captain', hunter7: 'The Hunter', gearfried: 'Gearfried', gaiak: 'Gaia', blsoldier: 'The Soldier' };
const TAG = at => { const p = A.places[at]; return [p.name, p.rest ? 'Rest stop' : NICK[p.who] || A.monsters[p.who].name, p.rest ? 'Pick 1 of 3' : p.boss ? A.realms[p.realm]?.final ? 'Final boss' : 'Boss, +1 perk' : p.hard ? 'Hard, +1 perk' : A.monsters[p.who].deck ? 'Normal' : 'Buy 1 card']; };
/* in another language each line of a sign is measured against the sign's own width */
const signWords = t => t.map((s, i) => { s = tr(s); return i === 1 ? `<span style="font-size:${fitted([s], 11, 88)}px">${s}</span>` : `<b${i ? ' class="d"' : ''} style="font-size:${fitted([s], i ? 11 : 12, i ? 83 : 90)}px">${s}</b>`; }).join('');
function msign(at, x, y) { const z = L.m ? 1 : 1.5, t = TAG(at), p = A.places[at]; return `<img src="${ic(SIGN())}" style="position:absolute;max-width:none;image-rendering:pixelated;width:${228 * z}px;left:${x - 114 * z}px;top:${y - 113 * z}px;pointer-events:none" alt=""><button type="button" data-v="to:${at}" class="ms lp" style="left:${x - 58}px;top:${y - 61}px;width:116px;height:122px;transform:scale(${z})">${p.rest ? `<img src="${ic('face-' + at)}" alt="">` : `<img src="${faceOf(p.who)}" alt="">`}<div class="kli">${foreign() ? signWords(t) : `<b${t[0].length > 18 ? ' class="tt"' : ''}>${t[0]}</b><span>${t[1]}</span><b class="d">${t[2]}</b>`}</div></button>`; }
const CREST = { coffin: 110, ocean: 106, sky: 134, tomb: 134, pand: 136, rune: 124, toon: 154, harp: 154, drac: 152, sogen: 152 };   // computer: from a sign's middle up to the very top of its crest or horns, so it touches the foot of its building
/* a sign never covers the art: above its building on a phone, at its doorstep or beside it on a computer, and on the landing at the boss's door */
function map(r) { const m = L.m, k = A.local(r.stop), t = T(), s = r.road[r.stop], y = t.D[k] - camAt(k); return (s.fork || [s.at]).map(at => { const l = t.roof[at][0] < (m ? 195 : 960); return s.boss ? msign(at, m ? 195 : 960, LAND[at][m ? 0 : 1] - camAt(k)) : m ? msign(at, l ? 66 : 324, Math.max(132, TOP[at] - camAt(k) - 78)) : EDGE[at] ? msign(at, EDGE[at][0] + (l ? -126 : 126), y - EDGE[at][1]) : msign(at, t.roof[at][0] + (DOORX[at] || 0), y - FOOT[at] - 6 + CREST[TH]); }).join('')
  + title(m ? L.H - 54 : 985, ...TT[MAP][k]) + (s.s || s.rest ? K(TH, 'back', m ? 195 : 960, m ? L.H - 122 : 880, px('KEEP WALKING', 18), { v: 'past' }) : '') + bar(r); }

/* ---------- before a run: the choice of mode, and setting up ---------- */
/* until the Shadow Realm is out, a sticker says the Gauntlet was redone (Zack, 2026-12-28: "V2 LIVE!", tilted down to the right) */
const sticker = (m, top, z) => `<div class="stk" role="img" aria-label="V2 live" style="left:${m ? 376 - 80 * z : 660}px;top:${top}px;--z:${z}"><div><b>V2</b><span>LIVE!</span></div></div>`;
function gate() {
  /* HD the header's height; low how far the buttons sit from the bottom of their half; up how far the art slides up on a short phone, so THE LOCALS stays clear of the title */
  const m = L.m, H = L.H, HD = m ? 60 : 112, h = m ? (H - HD) / 2 : H - HD, ART = m ? 0 : -72, w = m ? 390 : 960, soon = C.soon, run = soon ? null : saved()[0], cl = C.classicRun(), z = m ? 1 : 1.5, cx = m ? 195 : 480, big = m ? 40 : 64, by = m ? h - Math.max(saved().length && !C.soon ? 90 : 74, Math.min(118, h * .3)) : 688, up = m ? Math.min(0, by - 92 - 198) : 0, room = by - 92, tz = m ? Math.max(1, 44.5 / (46 * L.px)) : 1;   // tz: on the smallest phones the keys grow back to a full fingertip
  const half = (c, x, y, art, name, line, run, go2, more) => `<div class="half ${c}${go2 ? '' : ' soon'}" style="left:${!x || m ? x - L.side : x}px;top:${y}px;width:${w + L.side * (m ? 2 : 1)}px;height:${h + (m && y > HD ? Math.ceil(L.sab) + 1 : 0)}px">${art}</div>` + `<div class="gt" style="position:absolute;z-index:3;left:${x}px;top:${y + by - (m ? 92 : 150) - (more ? (m ? 30 : 34) : 0)}px;width:${w}px;display:flex;flex-direction:column;align-items:center;gap:${m ? 3 : 10}px;text-align:center;text-shadow:0 1px 6px #000;font:500 ${m ? 14 : 22}px/1.35 'Space Grotesk'">${px(name, big, !go2 ? '#d6d6da' : c === 'a' || C.road ? '#ffc74a' : '#fff3df')}<span>${line}</span></div>`
    + K('plain', 'main', x + cx, y + by + (more ? 0 : m ? 34 : 40), px(!go2 ? 'COMING SOON' : run ? 'CONTINUE' : 'PLAY', 17, go2 ? '#fff6e4' : '#e4e4e6', '#000'), !go2 ? { c: 'soon', z: tz } : { v: go2, z: tz, red: !rn ? 0 : go2 === 'classic' ? 1 : 2, say: `${run ? 'Continue' : 'Play'} ${name}` }) + (more ? K('plain', 'row', x + cx, y + by + (m ? 56 : 84), px('SAVE SLOTS', 17, '#fff6e4', '#000'), { v: more }) : '');
  const st = run ? poolOf(run.fmt).n : '';
  const sw = m ? 390 : 960, a1 = (x, c) => `<img${c} src="${ic('start-' + V())}" style="width:${sw}px;height:${m ? 422 : 1080}px;left:${x}px;top:${ART}px" alt="">${calm() || soon ? '' : alive(V(), ic, x, ART, !!c)}`, rn = C.road, o = rn && !m ? 0 : L.side, A1 = a1(o, '') + (L.side ? (rn && !m ? '' : a1(o - sw, ' class="flip"')) + (m || rn ? a1(o + sw, ' class="flip"') : '') : ''), c1 = (x, c) => `<img${c} src="assets/gauntlet-art/stage3-web.png?v=1277&b=1798868486" style="width:${m ? 779 : 1947}px;left:${x}px;top:0" alt="">`, C1 = c1(m ? L.side - 194 : -493, '') + (m && L.side > 190 ? c1(L.side - 194 - 779, ' class="flip"') + c1(L.side - 194 + 779, ' class="flip"') : '');
  /* with the Road to Nationals on, it takes Classic's place and comes first (Zack, 2026-12-27: "road on the left, shadow on the right") */
  const r1 = (x, c) => `<img${c} src="assets/road/map-locals-${V()}.webp?v=1277&b=1798868486" style="width:${m ? 390 : 1920}px;left:${x}px;top:${m ? -238 + up : -384 + ART}px" alt="">`, R0 = m ? r1(L.side, '') + (L.side ? r1(L.side - 390, ' class="flip"') + r1(L.side + 390, ' class="flip"') : '') : r1(L.side - 480, ''), R1 = R0 + '<div style="position:absolute;inset:0;background:linear-gradient(#0b0d1800 56%,#0b0d18 76%)"></div>';
  const X2 = m ? 0 : 960, Y1 = HD, Y2 = m ? HD + h : HD, realm = (x, y) => half('a', x, y, A1, 'Shadow Realm', run ? `Duel ${A.duelNo(run)} of ${A.TOTAL} · ${st}` : 'Win duels and build your deck as you go.', run, soon ? '' : 'cont', run ? 'slots' : ''), line = cl ? `Run in progress · ${C.fmtN(cl)}` : '';
  return (rn ? half('f', 0, Y1, R1, 'Road to Nationals', line || '10 duels from the Locals to Nationals.', cl, 'classic', '') + (soon ? sticker(m, m ? HD + (room < 160 ? 5 : 14) : 358, m ? Math.max(.75, Math.min(1.3, (room - 12) / 80)) : 3.3) : '') + realm(X2, Y2) : realm(0, Y1) + half('f', X2, Y2, C1, 'Classic', line || '10 duels from the Locals to the championship.', cl, 'classic', ''))
    + `<div class="bar_" style="${m ? `left:${-10 - L.side}px;right:${-10 - L.side}px;top:${HD + h - 5}px;height:10px;border-width:2px 0` : 'left:951px;width:18px;top:112px;bottom:-10px;border-width:0 3px'}"></div>`
    /* the header (Zack, 2026-12-28: "we should prob have a gauntlet header at the top") */
    + `<div class="ghd" style="left:${-L.side}px;right:${-L.side}px;top:${-Math.ceil(L.sat)}px;padding-top:${Math.ceil(L.sat)}px;height:${HD + Math.ceil(L.sat)}px">${px('GAUNTLET', m ? 26 : 48, '#fff3df', '#000')}</div>` + K('plain', 'key', m ? 36 : 64, HD / 2 - (m ? 1 : 2), '', { v: 'out', say: 'Back', z: Math.min(tz, 1.16) }); }
/* three save slots (Zack, 2026-12-27) on the same stone wall as the deck type: pick one, then go on with it, start a run in it or empty it */
const slotArt = () => ['tile-stone', 'tile-stone-on', 'mini-heart', 'mini-coin', ...PLACE('camp'), ...saved().map(r => 'type-' + typeIcon(r))], typeIcon = r => (X.types(r.fmt).find(t => t.name === r.theme) || X.types(r.fmt)[0]).icon;
const whereAt = r => r.over ? r.adventure.won ? 'Run won' : 'Run over' : r.adventure.realm && r.adventure.ph !== 'cross' ? A.realms[r.adventure.realm].name : r.adventure.realm ? 'Choosing a realm' : r.adventure.ph === 'cross' ? 'Choosing a realm' : 'Building your deck';
const slotName = n => named(LV, n) || '';
function slots() { const m = L.m, H = L.H, short_ = m && H < 760, sq = m ? short_ ? 64 : 76 : 170, h = m ? short_ ? 116 : 138 : 440, n = S.sel, r = n && inSlot(n), pl = (b, t) => short_ ? plinth(b, t).replace(/top:\d+px/, 'top:466px') : plinth(b, t);
  const tile = i => { const q = inSlot(i), on = n === i, hearts = q ? Array.from({ length: q.mode === 'hardcore' ? 1 : 3 }, (_, j) => `<img src="${ic('mini-heart')}" alt=""${j < q.lives ? '' : ' class="gone"'}>`).join('') : '';
    return `<button type="button" class="${on ? 'on' : ''}${q ? '' : ' none'}" data-v="slot:${i}" aria-pressed="${on}" aria-label="Slot ${i}: ${q ? esc(`${q.theme}, duel ${A.duelNo(q)} of ${A.TOTAL}`) : 'empty'}"><span class="sq" style="width:${sq}px;height:${sq}px"><img class="fr" src="${ic(on ? 'tile-stone-on' : 'tile-stone')}" alt="">${q ? `<img class="ic" src="${ic('type-' + typeIcon(q))}" alt="">` : ''}</span><span class="tt"><small>Slot ${i}</small>${q ? `<b>${esc(q.theme)}</b><i>${esc(poolOf(q.fmt).n)}, ${esc(slotName(q.level))}</i><i>${q.over ? '' : `Duel ${A.duelNo(q)} of ${A.TOTAL}, `}${esc(whereAt(q))}</i><u>${hearts}<img src="${ic('mini-coin')}" alt="Credits"><em>${q.tickets}</em></u>` : '<b>Empty</b><i>Start a new run here.</i>'}</span></button>`; };
  return backKey('gate') + head('Save slots', '') + `<div class="slo${m ? '' : ' w'}" style="${m ? `left:24px;width:342px;top:${short_ ? 88 : 96}px` : 'left:260px;width:1400px;top:206px'};--h:${h}px">${RUN.SLOTS.map(tile).join('')}</div>`
    + (r ? pl(r.over ? 'This run is finished' : `${r.deck.main.length} cards in your deck`, r.over ? 'Look at it once more, or delete it.' : `${r.adventure.items.length} ${r.adventure.items.length === 1 ? 'perk' : 'perks'}`) : n ? pl('This slot is empty', 'Pick a card pool, a difficulty and a deck type.') : pl('Pick a slot', 'Each one keeps its own run.'))
    + (r ? K('plain', 'row', m ? 195 : 960, m ? H - 112 : 990, px('DELETE', 17, '#fff6e4', '#000'), { v: 'slotdel', say: `Delete slot ${n}` }) : '') + campBtn(!n ? 'PICK A SLOT' : r ? r.over ? 'OPEN' : 'CONTINUE' : 'NEW RUN', 'slotgo', !n); }
/* the computer's four levels, easiest first. The tiles show the name alone, so it has to say how hard it is (Zack, 2026-12-25) */
const LV = [['beginner', 'Beginner', ''], ['intermediate', 'Intermediate', ''], ['advanced', 'Advanced', ''], ['tournament', 'Nightmare', '']], LIVES = [['casual', '3 lives', 'Lose a duel and keep going.'], ['hardcore', '1 life', 'One loss ends the run.']];
/* nothing is picked for the player (Zack, 2026-12-25): every line starts empty and BEGIN waits for all of them */
const SET = () => S.set || (S.set = {}), named = (l, k) => l.find(x => x[0] === k)?.[1];
const ROWS = { fmt: ['Choose your card pool', () => POOLS.map(f => [f.k, f.n, f.line])], level: ['Difficulty', () => LV], mode: ['Lives', () => LIVES], perk: ['Starting perk', () => A.deal().map(k => [k, A.perks[k][0], A.perks[k][1].join(' '), A.perks[k][2]])] };
const picked = (k, s) => ROWS[k][1]().find(o => o[0] === s[k]), SETTLED = s => Object.keys(ROWS).every(k => picked(k, s));
function sheet(head, body, foot) { const m = L.m, z = Math.min(1, m ? (L.H - 12) / 660 : 1), x = m ? 195 : 960, y = m ? L.H / 2 : 540; return K('plain', 'sheet', x, y, px(head, 28) + body, { z }) + foot(x, y, z * (m ? 1 : 1.5), z); }
/* one screen on the same stone wall as the deck type (Zack, 2026-12-25): four columns on a computer, four rows on a phone (the card pools one under the other, with their lines, when there's room), where the shelf explains what you tapped last */
function setup() { const s = SET(), m = L.m, short_ = m && L.H < 760, last = S.last && picked(S.last, s), ok = SETTLED(s);
  const tile = (k, [v, t, line, icon], x, y, w, h) => `<button type="button" class="rtile r-${k}${m && icon && tr(t).length > 12 ? ' two' : ''}${s[k] === v ? ' on' : ''}" data-v="opt:${k}:${v}" aria-pressed="${s[k] === v}" aria-label="${esc(line ? spoken('{0}: {1}. {2}', ROWS[k][0], t, line) : spoken('{0}: {1}.', ROWS[k][0], t))}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px">${icon && !short_ ? `<em><img src="${ic('icon-' + icon)}" alt=""></em>` : ''}<span><b>${esc(t)}</b>${!line || m && !(k === 'fmt' && !short_) ? '' : `<i>${k === 'fmt' && !m ? esc(line).replace('. ', '.<br>') : esc(line)}</i>`}</span></button>`;
  const lab = (k, x, y, w) => `<div class="rhead" style="left:${x}px;top:${y}px;width:${w}px">${ROWS[k][0]}</div>`; let body = '', y = m ? short_ ? 84 : 86 : 0;
  /* columns on a computer: [left, tile width, tiles side by side, tile height, step]. On a phone: tiles side by side; the rows share the height, the perk row is taller for its icons */
  if (!m) for (const [k, x, w, n, h, st] of [['fmt', 262, 436, 1, 126, 146], ['level', 718, 334, 1, 96, 107], ['mode', 1072, 230, 1, 126, 146], ['perk', 1322, 334, 1, 126, 146]]) body += lab(k, x, 200, w * n + (n - 1) * 12) + ROWS[k][1]().map((o, i) => tile(k, o, x + i % n * (w + 12), 248 + Math.floor(i / n) * st, w, h)).join('');
  else { const room = L.H - y - (short_ ? 138 : 211), g = short_ ? 7 : 9, lh = short_ ? 18 : 19, tall = short_ ? 0 : 28, h = Math.floor((room - 4 * lh - (short_ ? 5 : 7) * g - tall) / (short_ ? 5 : 7));
    for (const [k, n] of [['fmt', short_ ? 3 : 1], ['level', 2], ['mode', 2], ['perk', 3]]) { const l = ROWS[k][1](), w = Math.floor((342 - (n - 1) * 10) / n), hh = h + (k === 'perk' ? tall : 0); body += lab(k, 24, y, 342); y += lh; l.forEach((o, i) => { body += tile(k, o, 24 + i % n * (w + 10), y + Math.floor(i / n) * (hh + g), w, hh); }); y += Math.ceil(l.length / n) * (hh + g); } }
  return backKey(saved().length ? 'slots' : 'gate') + head('New run', '') + body + (m && last?.[2] && (short_ || S.last !== 'fmt') ? plinth(esc(last[1]), esc(last[2])) : plinth('16 opponents in 4 realms', 'The last one in each realm is its boss.')) + campBtn(ok ? 'CHOOSE YOUR DECK' : 'PICK ONE OF EACH', 'types', !ok); }

/* ---------- your deck: choose a type, then draft it. Positions are the approved pictures' own ---------- */
const ICE = '#bdf0ff', campBtn = (t, v, off) => K('plain', 'main', L.m ? 195 : 960, L.m ? L.H - 50 : 884, px(t, 17, '#fff6e4', '#000', 250), { v, off, z: L.m ? 1.15 : 1.1 });
const head = (t, line) => `<div class="hd" style="top:${L.m ? 13 : 12}px">${px(t, L.m ? 28 : 46)}${line ? `<span>${line}</span>` : ''}</div>`, plinth = (b, t) => `<div class="pli" style="${L.m ? `left:26px;width:338px;top:${L.H - (L.H < 760 ? 128 : 205)}px` : 'left:260px;width:1400px;top:704px'}"><b>${b}</b><p>${t}</p></div>`;
function types() { const s = SET(), m = L.m, l = X.types(s.fmt), on = l.find(t => t.name === s.type), many = l.length > 12, n = m ? many ? 4 : 3 : many ? 7 : 6, rows = Math.ceil(l.length / n), room = m ? L.H - 98 - (L.H < 760 ? 170 : 215) : 490;
  const a = m ? Math.floor(Math.min(many ? 72 : 96, room / rows - 30)) : 0, web = m ? null : [2, 3].map(q => { const c = Math.ceil(l.length / q); return [Math.floor(Math.min(196, (490 - 20 * (q - 1)) / q - 40, 1440 / c - 22)), c, q]; }).sort((x, y) => y[0] * (y[2] > 2 ? 1.13 : 1) - x[0] * (x[2] > 2 ? 1.13 : 1))[0];   // on a computer the tiles fill the board: the biggest tiles win, and three full rows beat two when it's close
  const side = m ? a : web[0], wide = m ? many || L.H < 760 ? Math.floor(362 / n) : Math.min(a + 18, Math.floor(362 / n)) : Math.floor(1440 / web[1]);
  return backKey('setup') + head('Your deck type', m ? '' : esc(poolOf(s.fmt).n)) + `<div class="tyy${many ? ' many' : ''}" style="${m ? 'left:14px;width:362px;top:98px' : `left:240px;width:1440px;top:${196 + Math.max(0, Math.round((490 - web[2] * (web[0] + 38) - (web[2] - 1) * 20) / 2))}px`}">${l.map(t => `<button type="button" class="tl${t === on ? ' on' : ''}" data-v="type:${esc(t.name)}" aria-pressed="${t === on}" style="width:${wide}px${!m && wide < 170 ? ';font-size:' + (wide < 150 ? 17 : 19) + 'px' : m && t.name.length > 12 ? ';font-size:10.5px' : ''}"><span class="sq" style="width:${side}px;height:${side}px"><img class="fr" src="${ic(t === on ? 'tile-stone-on' : 'tile-stone')}" alt=""><img class="ic" src="${ic('type-' + t.icon)}" alt=""></span>${esc(t.name)}</button>`).join('')}</div>`
    + (on ? plinth(esc(on.name), esc(on.line)) : plinth('Choose a type', 'You start with 8 cards, then draft 12 more.')) + campBtn(on ? 'PLAY ' + up(on.name) : 'PICK A DECK TYPE', 'begin', !on); }
function draft(r) { const m = L.m, H = L.H, f = r.fmt, a = r.adventure, l = X.picks(r), id = l[S.sel], q = id && C.rec(f, id), main = r.deck.main, short_ = m && H < 760, cols = m ? short_ ? 10 : 7 : 5, k = a.picks + 1;
  const slots = Array.from({ length: 20 }, (_, i) => main[i] ? short_ ? `<span><img src="${C.IMG(main[i])}" alt=""></span>` : `<button type="button" data-v="read:${main[i]}" aria-label="${esc(C.NM(f, main[i]))}"><img src="${C.IMG(main[i])}" alt=""></button>` : '<i></i>').join(''), grid = `<${short_ ? 'button type="button" data-v="list" aria-label="See your deck"' : 'div'} class="g" style="width:100%;grid-template-columns:repeat(${cols},1fr)">${slots}</${short_ ? 'button' : 'div'}>`;
  const text = q ? `${C.mon(q) ? `<i>${q.atk} ATK / ${q.def} DEF</i>` : ''}<b>${esc(C.NM(f, id))}</b><p>${words(q, id)}</p>` : '<b>One of these joins your deck</b><p>Tap a card to read it, then take it.</p>', nm = `Your ${esc(r.theme)} deck`;
  return backKey('gate') + head('Pick a card', m ? '' : `${k} of ${A.PICKS}`) + `<div class="p3 cs" style="${m ? 'left:30px;width:330px;top:98px' : 'left:740px;width:890px;top:196px'}">${l.map((c, i) => `<button type="button" class="${S.sel === i ? 'on' : ''}" data-v="pick:${i}" aria-label="${esc(C.NM(f, c))}"><img src="${C.IMG(c)}" alt="">${X.job(f, c)}</button>`).join('')}</div>`.replace('p3 cs"', l.length > 3 ? 'p3 cs four"' : 'p3 cs"')
    + (m ? `<div class="inf" style="left:24px;width:342px;top:276px;height:${short_ ? 92 : 100}px">${text}</div><div class="dkg" style="left:30px;width:330px;top:${short_ ? 378 : 386}px">${grid}</div>` + (a.fresh > 0 ? plinth('', '') + freshKey(a.fresh, 195, H - (short_ ? 101 : 174)) : plinth(nm, `${main.length} of 20 cards. Pick ${k} of ${A.PICKS}.`))
      : `<div class="dkg" style="left:280px;width:362px;top:200px"><div class="t"><b>${nm}</b><span>${main.length} of 20</span></div>${grid}</div><div class="inf nob" style="left:260px;width:1400px;top:700px;height:100px">${text}</div>` + (a.fresh > 0 ? freshKey(a.fresh, 1450, 884) : '')) + campBtn(id ? C.NM(f, id).length > 34 ? 'TAKE THIS CARD' : fill('TAKE {0}', btn(f, id)) : 'PICK A CARD', 'draft', !id); }
const freshKey = (n, x, y) => K('plain', 'row', x, y, px(`CHANGE CARDS: ${n} LEFT`, 17, '#fff6e4', '#000', 250), { v: 'fresh2', z: L.m ? 1 : 1.1, say: `Change these cards. ${n} left` });
/* Clean cut: the draft is done, and two of the starters go. The same stone board as the draft */
function cut(r) { const m = L.m, H = L.H, f = r.fmt, l = r.adventure.core, on = S.cut ||= [], short_ = m && H < 760, n = m && !short_ ? 3 : 4, rows = Math.ceil(8 / n), w = m ? Math.min(330, Math.floor(((H - 98 - (short_ ? 150 : 225)) / rows - 12) / 1.46 * n + 10 * (n - 1))) : 1400, two2 = on.length === 2, last = on.length ? C.rec(f, l[on.at(-1)]) : null;
  return backKey('gate') + head('Drop 2 cards', '') + `<div class="p3 cs eight" style="${m ? `left:${195 - w / 2}px;width:${w}px;top:100px;--n:${n}` : 'left:260px;width:1400px;top:318px'}">${l.map((c, i) => `<button type="button" class="${on.includes(i) ? 'on' : ''}" data-v="cutc:${i}" aria-pressed="${on.includes(i)}" aria-label="${esc(C.NM(f, c))}"><img src="${C.IMG(c)}" alt=""></button>`).join('')}</div>`
    + plinth(last ? esc(C.NM(f, last.id)) + (C.mon(last) ? `, ${last.atk} ATK` : '') : 'Your 8 starter cards', on.length ? `${on.length} of 2 chosen.` : 'Your deck goes from 20 cards to 18.') + campBtn(two2 ? 'DROP THESE 2' : 'PICK 2 CARDS', 'cut', !two2); }
/* a beaten boss leaves three sets. You take one, three times, and the deck grows for the next realm */
function sets(r) { const m = L.m, f = r.fmt, l = X.sets(r), k = A.SETS - r.adventure.sets + 1, on = l[S.sel], y = m ? 178 - (844 - L.H) * .2 : 320;
  return title(m ? 122 - (844 - L.H) * .12 : 210, 'Pick a set', `${k} of ${A.SETS}. Your deck has ${r.deck.main.length} cards.`) + `<div class="mkst" style="${m ? `left:12px;width:366px;top:${y}px` : `left:210px;width:1500px;top:${y}px`}">${l.map((s, i) => `<div class="${S.sel === i ? 'on' : ''}"><button type="button" data-v="pick:${i}"><b>${esc(s.n)}</b><span>${esc(s.line)}</span></button>${s.ids.map(c => `<button type="button" data-v="read:${c}" aria-label="${esc(C.NM(f, c))}"><img src="${C.IMG(c)}" alt=""></button>`).join('')}</div>`).join('')}</div>` + mid(on ? fill('TAKE {0}', up(tr(on.n))) : 'PICK A SET', 'set', '', '', 930, { off: !on }) + bar(r); }

/* your Extra Deck (Zack, 2026-12-27): one of three, right after the draft on the same stone wall, and after a boss in his own room */
const noMat = q => txt(q, q.id).replace(/^[^\n]*\n/, '');
function extra(r) { const m = L.m, H = L.H, short_ = m && H < 760, f = r.fmt, l = X.extras(r), id = l[S.sel], q = id && C.rec(f, id), first = !r.adventure.realm, xyz = f === 'hat', hh = m ? short_ ? first ? 100 : 84 : first ? 130 : 126 : first ? 300 : 268, y = m ? first ? 94 : short_ ? 146 : 172 : first ? 186 : 278, end = y + 3 * (hh + 10) + 2;
  const tiles = `<div class="exo${m ? '' : ' w'}${first ? '' : ' rl'}" style="${m ? 'left:24px;width:342px' : 'left:260px;width:1400px'};top:${y}px;--h:${hh}px">${l.map((c, i) => `<button type="button" class="${S.sel === i ? 'on' : ''}" data-v="pick:${i}" aria-pressed="${S.sel === i}"><img src="${C.IMG(c)}" alt=""><span class="tt"><b>${esc(C.NM(f, c))}</b>${foreign() && xyz ? `<i data-noi18n>${esc(txt(C.rec(f, c), c).split(/\r?\n/)[0])}</i>` : `<i>${esc(X.howTo(r, c))}</i>`}</span></button>`).join('')}</div>`;
  const text = q ? `<i>${q.atk} ATK / ${q.def} DEF</i><b>${esc(C.NM(f, id))}</b><p data-noi18n>${esc(noMat(q))}</p>` : `<b>It goes in your Extra Deck</b><p>Your deck can Summon ${l.length > 1 ? 'any of these' : 'this one'}.</p>`, take = q ? fill('TAKE {0}', btn(f, id)) : 'PICK A CARD', inf = s => `<div class="inf${first ? m ? '' : ' nob' : ' bx'}" style="${s}">${text}</div>`;
  if (first) return backKey('gate') + head(m ? xyz ? 'Pick an Xyz' : 'Pick a Synchro' : xyz ? 'Pick an Xyz Monster' : 'Pick a Synchro Monster', m ? '' : 'Your draft is done. This starts your Extra Deck.') + tiles + inf(m ? `left:24px;width:342px;top:${end}px;height:${short_ ? 154 : 172}px` : 'left:260px;width:1400px;top:700px;height:100px') + campBtn(take, 'extra', !q);
  return title(m ? short_ ? 100 : 118 : 176, 'Boss reward', 'Pick 1 for your Extra Deck.') + tiles + inf(m ? `left:24px;width:342px;top:${end}px;height:${short_ ? 114 : 131}px` : 'left:360px;width:1200px;top:690px;height:148px') + mid(take, 'extra', 'TAKE NOTHING', 'noextra', 890, { off: !q }) + bar(r); }

/* ---------- over everything: the menu, your perks, a question, a line of news ---------- */
function menu() { const x = L.m ? 195 : 960, y = L.m ? L.H / 2 : 540, z = L.m ? 1 : 1.5; return '<div class="mo" data-v="close"></div>' + K('plain', 'panel', x, y, px('Menu', 25)) + [['main', 'BACK TO THE RUN', 'close'], ['row', 'YOUR DECK', 'deck'], ['row', 'YOUR PERKS', 'perks'], ['row', 'SETTINGS', 'settings'], ['row', 'REPORT A BUG', 'report'], ['row', 'SAVE AND LEAVE', 'home']].map(([k, t, v], i) => K('plain', k, x, y + (-114 + i * 54) * z, px(t, 17, '#fff6e4', '#000'), { v })).join(''); }
function perksList(r) { const a = r.adventure; return '<div class="mo" data-v="close"></div>' + sheet('Your perks', `<div class="avpk" style="top:70px;bottom:86px">${a.items.map(k => { const p = A.perks[k], on = a[k]; return `<div class="avpr">${icon(p[2])}<div><b>${p[0]}</b><span>${p[1].join(' ')}</span>${A.needsCard(k) && on ? `<span>${gold(esc(C.NM(r.fmt, on)))}</span>` : ''}${k === 'heart' && a.light ? '<span>Used this run</span>' : ''}</div></div>`; }).join('')}</div>`, (x, y, z, q) => K('plain', 'main', x, y + 288 * z, px('BACK TO THE RUN', 17, '#fff6e4', '#000'), { z: q, v: 'close' })); }
/* one card, big enough to read, and (short phones, in the draft) the deck so far */
function reader(id) { const m = L.m, H = L.H, q = C.rec(S.fmt, id), w = m ? Math.min(230, (H - 330) / 1.46) : 480, h = w * 614 / 421, y = m ? Math.max(20, (H - h - 290) / 2) : (1080 - h) / 2 - 30;
  return '<div class="mo" data-v="close"></div>' + `<img class="rdc" src="${C.IMG(id)}" alt="" style="left:${m ? 195 - w / 2 : 400}px;top:${y}px;width:${w}px"><div class="inf rdt" style="${m ? `left:24px;width:342px;top:${y + h + 16}px;height:${Math.min(180, H - y - h - 110)}px` : `left:930px;width:590px;top:${y}px;height:${h}px`}">${C.mon(q) ? `<i>${q.atk} ATK / ${q.def} DEF</i>` : ''}<b>${esc(C.NM(S.fmt, id))}</b><p>${words(q, id)}</p></div>` + K('plain', 'main', m ? 195 : 960, m ? Math.min(H - 48, y + h + Math.min(180, H - y - h - 110) + 58) : y + h + 70, px('BACK', 17, '#fff6e4', '#000'), { v: 'close' }); }
function listView(r) { const l = inOrder(r.fmt, r.deck.main), H = L.H; return '<div class="mo" data-v="close"></div>' + `<div class="dkg" style="left:30px;width:330px;top:60px"><div class="t"><b>Your ${esc(r.theme)} deck</b><span>${l.length} of 20</span></div><div class="g" style="grid-template-columns:repeat(5,1fr)">${l.map(([c]) => `<button type="button" data-v="read:${c}" aria-label="${esc(C.NM(r.fmt, c))}"><img src="${C.IMG(c)}" alt=""></button>`).join('')}</div></div>` + K('plain', 'main', 195, H - 48, px('BACK', 17, '#fff6e4', '#000'), { v: 'close' }); }
function question(o) { const x = L.m ? 195 : 960, y = L.m ? L.H / 2 : 540, z = L.m ? 1 : 1.5; return '<div class="mo" data-v="no"></div>' + K('plain', 'pick', x, y - 60 * z, `<b style="align-self:center">${esc(o.t)}</b><span style="align-self:center;text-align:center">${esc(o.s)}</span>`) + K('plain', 'main', x, y + 22 * z, px(o.yes, 17, '#fff6e4', '#000'), { v: 'yes' }) + K('plain', 'row', x, y + 78 * z, px(o.no, 17, '#fff6e4', '#000'), { v: 'no' }); }
const top = html => { const t = root.querySelector('.top'); t.innerHTML = html; t.hidden = !html; root.classList.toggle('over', !!html); letters(t); };
const confirm = o => new Promise(res => { S.ask = res; top(question(o)); });
function say(t) { note = t; clearTimeout(noteT); noteT = setTimeout(() => { note = null; root?.querySelector('.nt')?.remove(); }, 3400); }

/* ---------- drawing ---------- */
function draw() {
  if (busy && root) return; if (!mount()) return; G.S.music(music());
  const r = S.mode === 'run' ? load() : null, zo = root.querySelector('.zo'), zw = root.querySelector('.zw'); let h = '', id = S.mode; if (S.mode === 'run' && !r) { S.mode = 'gate'; return draw(); }
  zw.innerHTML = ''; wear(r);
  if (S.mode === 'gate') { scene({ gate: 1 }); h = gate(); if (!calm() && !C.soon) { const v = V(); ready(aliveNames(v)).then(() => { const { i, done } = pic(`start-parts-${v}`); if (root && S.mode === 'gate' && v === V() && done) waves(root, () => i); }); }; }
  else if (S.mode === 'hello') { scene({ hello: 1 }); h = GD.show(S.g) + GD.box(S.g) + GD.skip(); id += S.g; }
  else if (S.mode === 'slots') { scene({ camp: 1, dim: 0 }); h = slots(); }
  else if (S.mode === 'setup') { const ty = S.sub === 'types'; scene({ camp: 1, dim: 0 }); h = ty ? types() : setup(); id += S.sub || ''; }
  else { const ph = r.adventure.ph, at = A.atOf(r); id = [ph, r.stop, S.sub, at].join();
    if (r.over) { scene({ map: camAt(BOSS), dim: 1 }); h = endScr(r); }
    else if (S.sub === 'deck' || S.sub === 'side' && r.match) { scene({ camp: 1 }); h = deckScr(r); }
    else if (ph === 'draft') { scene({ camp: 1 }); h = draft(r); id += r.adventure.picks; }
    else if (ph === 'cut') { scene({ camp: 1 }); h = cut(r); }
    else if (ph === 'extra' && !X.extras(r).length) { A.takeExtra(r, null); return draw(); }   // nothing your deck can Summon: straight on
    else if (ph === 'extra' && !r.adventure.realm) { scene({ camp: 1 }); h = extra(r); }
    else if (ph === 'intro') { scene({ map: 0 }); h = plate(r); }
    else if (ph === 'map') { scene({ map: camAt(A.local(r.stop)) }); world(r, { line: 1 }); h = map(r); ready((r.road[r.stop].fork || [r.road[r.stop].at]).flatMap(roomPics)); }
    else if (ph === 'cross') { scene({ cross: A.nextRealms(r) }); h = cross(r); }
    else { const won = !!r.done[r.stop]?.won; scene({ room: at, dim: ph === 'win' && !!r.adventure.boards || ph === 'perk' || ph === 'sets' || ph === 'extra' || ph === 'swap' || ph === 'perkcard' || S.sub === 'drop', beat: won }); h = { room, win, lost: lostScr, swap, perk, sets, extra, perkcard: perkCard }[ph]?.(r) || room(r); } }
  const bk = S.mode === 'run' ? back_(r) : null; if (bk) h += `<div class="mo gdim${bk === 'two' ? ' lt' : ''}"></div>` + GD.box(bk);
  if (note && !bk) h += `<div class="nt">${K('plain', 'line', L.m ? 195 : 960, L.m ? (L.H < 740 && r?.adventure.ph === 'perk' ? L.H - 120 : 100) : 66, `<b style="font-size:14px">${esc(note)}</b>`).replace('k-line', 'k-nt')}</div>`;
  const pk = zo.querySelector('.grid')?.scrollTop, zk = [...zo.querySelectorAll('.dkz')].map(e => e.scrollTop); zo.innerHTML = h; letters(root); if (bk) for (const e of zo.children) if (!e.matches('.mo,.gd')) e.inert = true; root.classList.toggle('gdup', bk === 'lost' && L.m && L.H < 780); if (S.id !== id) { zo.classList.remove('in'); void zo.offsetWidth; zo.classList.add('in'); } else { zo.classList.remove('in'); if (pk) zo.querySelector('.grid').scrollTop = pk; zo.querySelectorAll('.dkz').forEach((e, i) => { e.scrollTop = zk[i] || 0; }); } S.id = id; speak(S.mode === 'run' && !['deck', 'side'].includes(S.sub) && root.querySelector('.zb.duel') ? A.atOf(r) : null); GD.talk(S.mode === 'hello' ? S.g : bk);
  if (document.fonts && !document.fonts.check("700 25px 'Space Grotesk'")) document.fonts.load("700 25px 'Space Grotesk'").then(() => { root?.querySelectorAll('canvas.px').forEach(c => delete c.dataset.ok); root && letters(root); });
}
const go2 = o => { Object.assign(S, { sub: null, sel: null }, o); draw(); };
const reset = () => { S.sub = S.sel = null; };

/* ---------- taps ---------- */
function click(e) { e.stopPropagation(); if (TY && !covered()) { TY.n = 1e3; typed(QB()); } if (busy) { skip?.(); return; } if (GD.typing() && !covered() && !e.target.closest('[data-v="gskip"]')) return GD.finish(); const el = e.target.closest('[data-v]'); if (!el || el.disabled || !el.dataset.v) return; act(el.dataset.v); }
async function act(v) {
  if (busy) return; const i = v.indexOf(':'), k = i < 0 ? v : v.slice(0, i), x = i < 0 ? '' : v.slice(i + 1), r = S.mode === 'run' ? load() : null; G.S.unlock?.();
  if (C.soon && k !== 'classic' && k !== 'out') return;   // nothing of the Shadow Realm opens before it is out
  if (S.ask && (k === 'yes' || k === 'no')) { const f = S.ask; S.ask = null; snd('click'); top(''); return f(k === 'yes'); }
  if (k === 'read') return top(reader(x));
  if (!C.G.cardsReady() && ['cont', 'new', 'types', 'begin', 'to'].includes(k)) { G.toast('Cards are still loading. One moment.'); return; }
  snd(k === 'back' || k === 'cancel' || k === 'close' ? 'back' : 'click');
  /* before a run */
  if (k === 'gnext' && S.g < GD.last) { S.g++; return draw(); }
  if (k === 'gnext' || k === 'gskip') { MET = true; return act(S.then || 'new'); }
  if (k === 'gok') { const b = back_(r); if (b) GD.done(b); return draw(); }
  if (k === 'home') { if (r?.over) RUN.clear(r.slot, true); else if (r) touch(r); /* a finished run leaves its slot free */ S.mode = null; unmount(); return G.show('title'); }
  if (k === 'out') { S.mode = null; unmount(); return self.lrBack(C.from()); }   // Back always goes to the screen you came from (Zack, 2026-12-27)
  if (k === 'classic') { S.mode = null; unmount(); document.getElementById('stage').classList.remove('srm'); return C.classic(); }
  if (k === 'slots') { await ready(slotArt()); return go2({ mode: 'slots' }); }
  if (k === 'slot') { S.sel = S.sel === +x ? null : +x; return draw(); }
  if (k === 'slotgo') { const n = S.sel; if (!n) return; S.slot = n; return act(inSlot(n) ? 'cont:' + n : 'new'); }
  if (k === 'slotdel') { const n = S.sel, q = n && inSlot(n); if (!q) return; if (await confirm({ t: `Delete slot ${n}?`, s: q.over ? 'This run is finished.' : `You are at duel ${A.duelNo(q)} of ${A.TOTAL}. Its progress is lost.`, yes: 'DELETE IT', no: 'KEEP IT' })) { RUN.clear(n, true); dropPaused(n); } return go2({ mode: saved().length ? 'slots' : 'gate' }); }
  if (k === 'cont') { const s = x ? inSlot(+x) : saved()[0]; if (S.mode === 'gate') return portal(s); if (hello(s ? 'cont:' + RUN.slotOf(s.slot) : 'new')) return; if (!s) return go2({ mode: 'setup' }); S.slot = RUN.slotOf(s.slot); S.fmt = s.fmt; return step(async () => { await fade(async () => { clear(); Object.assign(S, { mode: 'run', sub: null, sel: null }); await warm(); busy = false; draw(); busy = true; }); resume(); }); }
  if (k === 'new' || k === 'fresh') { if (hello(v)) return; S.set = S.last = null; note = null; if (r?.over) RUN.clear(S.slot || 1, true); return step(async () => { await ready([...KIT(), ...PLACE('camp'), 'plain-main', 'tile-stone', 'tile-stone-on', ...A.deal().map(k => 'icon-' + A.perks[k][2])]); await fade(async () => { clear(); Object.assign(S, { mode: 'setup', sub: null, sel: null }); busy = false; draw(); busy = true; }); }); }
  if (k === 'gate') { if (self.lrRealmFirst) { self.lrRealmFirst = 0; return act('out'); } return go2({ mode: 'gate' }); }   // opened straight from the Duel screen: Back returns there
  if (k === 'done') return go2({});
  if (k === 'opt') { const s = SET(), [f, o] = x.split(':'); if (f === 'fmt' && s.fmt !== o) s.type = null; s[f] = o; S.last = f; return draw(); }
  if (k === 'setup') return go2({ sub: null }); if (k === 'type') { SET().type = x; return draw(); }
  if (k === 'types') { if (SETTLED(SET())) { await ready(['tile-stone', 'tile-stone-on', ...X.types(SET().fmt).map(t => 'type-' + t.icon)]); go2({ sub: 'types' }); } return; }
  if (k === 'begin') return begin();
  if (!r) return; const a = r.adventure;
  /* the menu */
  if (k === 'menu') return top(menu()); if (k === 'close') return top(''); if (k === 'perks') return top(perksList(r));
  if (k === 'deck' || k === 'side') { top(''); S.dk = S.sp = S.lk = null; return step(async () => { await ready([...PLACE('camp'), 'plain-main', 'plain-key']); await fade(async () => { clear(); S.sub = k; S.sel = null; busy = false; draw(); busy = true; }); }); }
  if (k === 'cancel' && ['deck', 'side'].includes(S.sub)) return step(() => fade(async () => { clear(); reset(); busy = false; draw(); busy = true; }));
  if (k === 'dkc' || k === 'spc') { const z = k === 'dkc' ? 'dk' : 'sp', n = +x; if (S[z] === n && S.lk === z) { S[z] = null; return draw(); } S[z] = n; S.lk = z; return draw(); }
  if (k === 'dkswap' || k === 'dkout' || k === 'dkin') { const d = [...r.deck.main], sp = spares(r); if (k !== 'dkin' && !d[S.dk] || k !== 'dkout' && !sp[S.sp]) return; if (k === 'dkswap') [d[S.dk], sp[S.sp]] = [sp[S.sp], d[S.dk]]; else if (k === 'dkout') { if (d.length <= least(r)) return; sp.unshift(...d.splice(S.dk, 1)); } else { if (d.length >= 60) return; d.push(...sp.splice(S.sp, 1)); } return moveCards(r, d, sp); }
  if (k === 'sidego') { reset(); return startDuel(r); }
  if (k === 'settings') { top(''); return G.show('settings'); } if (k === 'report') { top(''); return G.report?.(); }
  if (k === 'pick') { const n = +x; if (S.sel === n && a.ph === 'sets') return; if (S.sel === n) return top(reader(a.ph === 'draft' ? X.picks(r)[n] : a.ph === 'extra' ? X.extras(r)[n] : a.ph === 'win' ? X.prizes(r)[n].id : a.ph === 'swap' ? X.weakest(r, a.take)[n] : X.shop(r)[n].id)); S.sel = n; return draw(); }
  if (k === 'sel') { S.sel = x || null; return draw(); } if (k === 'realm') { S.sel = x; return draw(); }
  /* the draft, and a boss's sets */
  if (k === 'fresh2') { if (A.freshen(r)) { snd('draw'); S.sel = null; } return draw(); }
  if (k === 'cutc') { const n = +x, l = S.cut ||= []; S.cut = l.includes(n) ? l.filter(q => q !== n) : [...l, n].slice(-2); return draw(); }
  if (k === 'restgo') { const o = S.sel; if (A.restWhy(r, o)) return; if (o === 'life') { snd('heal'); return settle(r, () => A.rest(r, 'life')); } S.cut = null; S.sub = o === 'drop' ? 'drop' : 'trade'; S.sel = null; return draw(); }
  if (k === 'drop2') { const c = S.cut; if (c?.length !== 2) return; snd('place'); return settle(r, () => { A.rest(r, 'drop', c); S.cut = null; }); }
  if (k === 'restbuy') { const c = X.shop(r)[S.sel] || X.shop(r)[0]; if (r.tickets < c.cost) return; snd('coin'); return settle(r, () => A.rest(r, 'shop', c)); }
  if (k === 'cut') { if (!A.cutTwo(r, S.cut)) return; S.cut = null; snd('place'); reset(); return step(() => fade(async () => { await ready(crossPics(r)); clear(); busy = false; draw(); busy = true; })); }
  if (k === 'extra' || k === 'noextra') { const c = k === 'extra' ? X.extras(r)[S.sel] : null, first = !a.realm; if (a.ph !== 'extra' || !c && (first || k === 'extra')) return; snd('place'); if (!first) return settle(r, () => A.takeExtra(r, c)); A.takeExtra(r, c); reset(); return step(() => fade(async () => { await ready(crossPics(r)); clear(); busy = false; draw(); busy = true; })); }
  if (k === 'boards') { A.boardsSeen(r); return go2({}); }
  if (k === 'draft') { const c = X.picks(r)[S.sel]; if (!c || !A.draftTake(r, c)) return; snd('place'); reset(); if (r.adventure.ph !== 'cross') return draw(); return step(() => fade(async () => { await ready(crossPics(r)); clear(); busy = false; draw(); busy = true; })); }
  if (k === 'list') return top(listView(r));
  if (k === 'set') { const o = X.sets(r)[S.sel]; if (!o) return; snd('place'); return settle(r, () => A.takeSet(r, o.ids)); }
  /* the road */
  if (k === 'town') return step(() => enterTown(r));
  if (k === 'to') return step(() => goIn(r, x)); if (k === 'past') return step(async () => { A.next(r); clear(); await onward(r, r.stop - 1, null, true); });
  if (k === 'back' || k === 'leave') return step(() => goOut(r));
  /* the room */
  if (k === 'hot') { if (!A.hotWhy(r)) go2({ sub: 'hot' }); return; } if (k === 'cancel') return go2({});
  if (k === 'use') { const h = A.placeOf(r).hot, card = X.found(r), life = h.cost === 'life'; reset(); if (A.useHot(r, card)) { snd(life ? 'lpdrain' : 'open'); if (h.kind === 'hand') say('Next duel: 1 extra card, 1,000 fewer Life Points'); else if (h.kind === 'lp') say('Next duel: 1,000 more Life Points'); else if (life) say('You lost a life'); else if (h.cost === 'lp') say('Next duel: 1,000 fewer Life Points'); else say('They start with 1 extra card'); } return draw(); }
  if (k === 'buy') { const c = X.shop(r)[S.sel]; if (c && A.buy(r, c.id, c.cost, c.ex)) { snd('coin'); reset(); } return draw(); }
  if (k === 'duel') { if (!r.match && A.betOffer(r)) return go2({ sub: 'bet' }); return startDuel(r); }
  if (k === 'bet') { A.setBet(r, S.sel); return startDuel(r); } if (k === 'nobet') { A.setBet(r, null); return startDuel(r); }
  /* after a duel */
  if (k === 'take' || k === 'none') { const c = k === 'take' ? X.prizes(r)[S.sel]?.id : null; if (k === 'take' && !c) return; return settle(r, () => A.takePrize(r, c)); }
  if (k === 'trade' || k === 'both') { const o = k === 'trade' ? X.weakest(r, a.take)[S.sel] : null; if (k === 'trade' && !o) return; snd('place'); return settle(r, () => A.trade(r, o)); }
  if (k === 'perk') { snd('activate'); return settle(r, () => A.claim(r, S.sel)); }
  if (k === 'give') { const c = S.sel; if (!c) return; snd('activate'); return settle(r, () => { A.giveCard(r, c); }); }
  if (k === 'retry') { A.retry(r); return go2({}); }
  if (k === 'quit') { if (await confirm({ t: 'End this run?', s: 'Its progress is lost.', yes: 'END THE RUN', no: 'KEEP GOING' })) { const q = load(); q.over = true; q.adventure.quit = 1; RUN.save(q); go2({}); } return; }
  if (k === 'enter') { snd('summon'); if (!A.choose(r, S.sel || A.nextRealms(r)[0])) return; wear(r); return step(() => doors(async () => { reset(); wear(r); await ready([...KIT(), MAP + '-' + V(), `${TH}-end`]); clear(); busy = false; draw(); busy = true; })); }
}
/* his welcome comes before the first run you start. It is owed until a run has begun: leave the menus and come back, and PLAY falls in and he speaks again (Zack, 2027-01-01).
   MET: he has spoken since you last came in */
let MET = false;
const greet = () => { if (!GD.want('began')) return false; if (saved().length) { GD.done('began'); return false; } return !MET && GD.want('hello', true); };
function hello(then) { if (S.mode === 'hello' || !greet()) return false; step(async () => { await ready(GD.pics()); await fade(async () => { clear(); Object.assign(S, { mode: 'hello', g: 0, then, sub: null, sel: null }); busy = false; draw(); busy = true; }); }); return true; }
/* PLAY or CONTINUE on the first screen: you fall into the portal, to his welcome the first time, or straight to your run or a new one */
function portal(s) { const first = greet(), n = s && RUN.slotOf(s.slot); if (!first && !s) { S.set = S.last = null; note = null; }
  return step(async () => { if (s) { S.slot = n; S.fmt = s.fmt; }
    const need = first ? ready(GD.pics()) : s ? null : ready([...KIT(), ...PLACE('camp'), 'plain-main', 'tile-stone', 'tile-stone-on', ...A.deal().map(k => 'icon-' + A.perks[k][2])]);
    await GD.fall(async () => { clear(); Object.assign(S, { mode: first ? 'hello' : s ? 'run' : 'setup', g: 0, then: s ? 'cont:' + n : 'new', sub: null, sel: null }); await need; if (!first && s) await warm(); busy = false; draw(); busy = true; }, first, f => { skip = f; });
    if (!first && s) resume(); }); }
/* a choice that may send you back out on the road */
function settle(r, fn) { const k = r.stop, at = A.atOf(r); fn(); reset(); if (r.stop === k && r.adventure.ph !== 'cross') return draw(); if (r.adventure.ph === 'cross') return step(() => doors(async () => { await ready(r.over ? [MAP + '-' + V(), TH + '-end'] : crossPics(r)); clear(); busy = false; draw(); busy = true; })); return step(() => onward(r, k, at)); }
/* back out of a room: turned around at a fork, or done with it and on to the next stop */
async function goOut(r) { const n = r.stop, k = A.local(n), at = A.atOf(r); if (!A.leave(r)) return; reset(); if (r.stop !== n) return onward(r, n, at);
  await doors(async () => { clear(); scene({ map: camAt(k) }); world(r); }); await walk(wayIn(k, at).slice().reverse(), camAt(k), camAt(k)); }
async function onward(r, n, at, here) {   // from house `at` of stop n (or straight past it) to where the next choice is
  const k = A.local(n), w = wayOn(k, at, here); await ready([MAP + '-' + V()]);
  const put = () => { clear(); scene({ map: camAt(k) }); world(r); letters(root); }; if (here) put(); else await doors(async () => put()); await walk(w, camAt(k), camAt(k + 1)); }
async function goIn(r, at) { const s = r.road[r.stop], k = A.local(r.stop), w = wayIn(k, at); if (!A.enter(r, at)) return; reset(); if (s.s || s.rest) X.shop(r); else X.prizes(r); const need = ready(roomPics(at)); clear(); world(r); await walk(w, camAt(k), camAt(k)); await need; await doors(async () => { busy = false; draw(); busy = true; }); }
async function enterTown(r) { if (!A.begin(r)) return; reset(); if (r.adventure.ph !== 'map') return; clear(); await ready([MAP + '-' + V(), SIGN()]); const c = camAt(0); await glide(0, c, 4200); }
const warm = () => ready([...KIT(), MAP + '-' + V()]);
async function begin() {
  const s = SET(); if (!SETTLED(s) || !X.types(s.fmt).some(t => t.name === s.type)) return; const n = S.slot || 1, old = inSlot(n); if (old && !old.over && !(await confirm({ t: `Replace the run in slot ${n}?`, s: `You are at duel ${A.duelNo(old)} of ${A.TOTAL}. Its progress is lost.`, yes: 'START OVER', no: 'KEEP IT' }))) return;
  snd('summon'); dropPaused(n); GD.done('began');
  const r = RUN.newRun({ slot: n, expedition: A.create(s.perk), fmt: s.fmt, mode: s.mode, bo: 1, level: s.level, theme: s.type, start: 'starter' }); r.deck.extra = []; r.earned = 0; r.gxId = Date.now(); { const c = X.core(s.fmt, s.type); A.outfit(r, c, A.has(r, 'rare') ? X.rareFor(s.fmt, s.type, c) : null); } S.cut = null; touch(r); RUN.save(r); S.fmt = s.fmt;
  step(async () => { clear(); Object.assign(S, { mode: 'run', sub: null, sel: null }); busy = false; draw(); busy = true; });
}
const touch = r => { r.adventure.at = Date.now(); RUN.save(r); };
/* your deck, on the same stone wall as the draft: the deck, and the spare cards you own beside it. Between a boss's games the same screen only swaps, one for one.
   S.dk and S.sp: the card picked in each. A second tap lets go of it; the picked card's text is on the plate. The deck never goes under the realm's size, or what you have when that is already less */
const spares = r => [...r.side, ...r.binder], KIND = q => C.mon(q) ? 0 : q.k === 'spell' ? 1 : 2, least = r => Math.min(r.deck.main.length, A.sizeOf(r));
const inOrder = (f, l) => l.map((id, i) => [String(id), i]).sort((a, b) => { const x = C.rec(f, a[0]), y = C.rec(f, b[0]); return KIND(x) - KIND(y) || (KIND(x) ? 0 : (+x.lv || 0) - (+y.lv || 0)) || (x.n < y.n ? -1 : x.n > y.n ? 1 : a[1] - b[1]); });
function fitCards(n, W, H, g, min) { let c = 1; for (;; c++) { const w = (W - (c - 1) * g) / c, h = w * 614 / 421; if (Math.ceil(n / c) * (h + g) - g <= H || (W - c * g) / (c + 1) < min) return c; } }
function deckScr(r) { const EX = r.deck.extra.length ? r.deck.extra : null, m = L.m, H = L.H, f = r.fmt, sd = S.sub === 'side', main = r.deck.main, sp = spares(r), a = main[S.dk], b = sp[S.sp], id = S.lk === 'sp' ? b ?? a : a ?? b, q = id && C.rec(f, id), short_ = m && H < 760, lo = least(r), cnt = [0, 0, 0]; for (const c of main) cnt[KIND(C.rec(f, c))]++;
  const tile = (z, on) => ([c, i]) => `<button type="button" class="${on === i ? 'on' : ''}" data-v="${z}:${i}" aria-pressed="${on === i}" aria-label="${esc(C.NM(f, c))}"><img src="${C.IMG(c)}" alt=""></button>`, set = (z, l, on, n, W) => `<div class="g" style="width:${W}px;grid-template-columns:repeat(${n},1fr)">${inOrder(f, l).map(tile(z, on)).join('')}</div>`;
  const bot = m ? H - (short_ ? 194 : 254) : 676, top0 = m ? 90 : 200, spH = m ? EX ? 204 : 2 * 67 + 24 : 0, W1 = m ? 330 : 940, W2 = m ? 330 : 400, y1 = m ? top0 : 246, h1 = m ? bot - top0 - spH - 42 : 430, c1 = m ? 7 : Math.max(10, fitCards(main.length, W1, h1, 10, 58)), c2 = m ? 7 : EX ? 5 : Math.max(4, fitCards(sp.length, W2, h1, 10, 58));
  const lb = (t, n) => `<div class="t"><b>${t}</b><span>${n}</span></div>`, x1 = m ? 30 : 270, x2 = m ? 30 : 1250, y2 = m ? bot - spH : 200, none = `<p class="nosp">${sd ? 'No spare cards to swap in.' : m ? 'Cards you take out wait here.' : 'Cards you take out of your deck wait here.'}</p>`;
  const text = q ? `${C.mon(q) ? `<i>${q.atk} ATK / ${q.def} DEF</i>` : ''}<b>${esc(C.NM(f, id))}</b><p>${words(q, id)}</p>` : `<b>${sd ? 'Swap cards one for one' : `${cnt[0]} Monsters, ${cnt[1]} Spells, ${cnt[2]} Traps`}</b><p>${sd ? 'Pick a card in your deck and a spare card. Your deck goes back after this match.' : 'Pick a card to move it. Pick one on each side to swap them.'}</p>`;
  const both = a && b, v = both ? 'dkswap' : a && !sd ? 'dkout' : b && !sd ? 'dkin' : sd && !a && !b ? 'sidego' : a || b ? '' : 'cancel', off = !v || v === 'dkout' && main.length <= lo || v === 'dkin' && main.length >= 60, mw = r.match;
  const say = both ? 'SWAP THESE 2' : v === 'dkout' ? off ? `THIS REALM NEEDS ${lo} CARDS` : 'TAKE IT OUT' : v === 'dkin' ? off ? 'YOUR DECK IS FULL' : 'PUT IT IN' : v === 'sidego' ? `START GAME ${mw.w + mw.l + 1}` : v === 'cancel' ? 'DONE' : a ? 'PICK A SPARE CARD' : 'PICK A DECK CARD';
  return backKey('cancel') + head(sd ? `Game ${mw.w + mw.l + 1}` : 'Your deck', m ? '' : sd ? `You ${mw.w}, ${esc(A.monsters[r.road[r.stop].d].name)} ${mw.l}` : esc(`${poolOf(f).n} · ${r.theme}`))
    + `<div class="dkg dke" style="left:${x1}px;width:${W1}px;top:${m ? y1 : 200}px">${lb('Your deck', `${main.length} cards`)}<div class="dkz" data-k="dk" style="height:${h1}px">${set('dkc', main, S.dk, c1, W1)}</div></div>`
    + `<div class="dkg dke sp" style="left:${x2}px;width:${W2}px;top:${y2}px">${lb('Spare cards', sp.length)}<div class="dkz" data-k="sp" style="height:${EX ? m ? 72 : 222 : m ? spH - 28 : h1}px">${sp.length ? set('spc', sp, S.sp, c2, W2) : none}</div></div>`
    + (EX ? `<div class="dkg dke ex" style="left:${x2}px;width:${W2}px;top:${m ? y2 + 108 : 502}px">${lb('Extra Deck', EX.length)}<div class="dkz" data-k="ex" style="height:${m ? 72 : 120}px"><div class="g" style="width:${W2}px;grid-template-columns:repeat(${c2},1fr)">${EX.map(c => `<button type="button" data-v="read:${c}" aria-label="${esc(C.NM(f, c))}"><img src="${C.IMG(c)}" alt=""></button>`).join('')}</div></div></div>` : '')
    + `<div class="inf${m ? '' : ' nob'}" style="${m ? `left:24px;width:342px;top:${bot + 10}px;height:${short_ ? 84 : 112}px` : 'left:260px;width:1400px;top:700px;height:100px'}">${text}</div>` + campBtn(say, v || 'cancel', off); }
/* moves are kept in the run at once: spare cards fill the Side Deck's 15, the rest wait in the Binder */
function moveCards(r, main, sp) { r.deck.main = main; r.side = sp.slice(0, 15); r.binder = sp.slice(15); S.dk = S.sp = S.lk = null; snd('place'); RUN.save(r); draw(); }

/* ---------- the duel. The run is saved before it starts and after every turn; a pause or a reload picks it up where it was ---------- */
const PZ = n => RUN.profileKey('lrplay:adventure:duel:slot' + n);
const paused = f => { try { const x = JSON.parse(localStorage.getItem(PZ(f)) || 'null'); return x?.snap?.data ? x : null; } catch { return null; } }, dropPaused = f => { try { localStorage.removeItem(PZ(f)); } catch { /* nothing saved */ } };
function startDuel(r, pz) { const at = A.atOf(r); return step(async () => { reset(); clear(); const q = where(at), zb = root.querySelector('.zb'); snd('attack');
  if (!calm()) { const x = .33; zb.classList.add('push'); zb.style.transformOrigin = `${x * 100}% ${L.m ? (q.oy + 215) / L.H * 100 : 45}%`; zb.style.transform = 'scale(1.5)'; } root.querySelector('.fd').classList.add('on'); await sleep(calm() ? 0 : 620); duel(r, pz); }); }
function duel(r, pz) {
  const stop = r.stop, s = r.road[stop], d = s.d, cpu = X.opponent(r, stop), fx = A.duelStart(r, stop), f = r.fmt, n = RUN.slotOf(r.slot), key = PZ(n); A.shut(r);
  if (!pz) { r.attempt = Date.now() + '-' + RUN.seed(); r.duelSeed = RUN.seed(); dropPaused(n); } r.inDuel = stop; touch(r); const attempt = r.attempt, id = r.gxId; let warned = false;
  const live = () => { const q = RUN.load(n, true); return q && q.gxId === id && q.attempt === attempt && q.inDuel === stop ? q : null; };
  const keep = snap => { if (key !== PZ(n) || !live()) return false; try { localStorage.setItem(key, JSON.stringify({ stop, snap, gxId: id, attempt })); return true; } catch { if (!warned) G.toast('Storage full. Your latest turn could not be saved.'); warned = true; return false; } };
  G.startDuel(null, { fmt: f, you: { name: 'Shadow Realm', main: [...r.deck.main], extra: [...r.deck.extra] }, cpu: { ...cpu }, gx: { rid: r.gxId, flow: 1, room: ic(`${A.atOf(r)}-${V()}`), portrait: faceOf(d), checkpoint: keep, toss: r.match ? { game: r.match.w + r.match.l + 1, you: r.match.last === 1 } : { coin: true }, score: A.boOf(r, s) === 3 ? { you: r.match?.w || 0, them: r.match?.l || 0, game: (r.match ? r.match.w + r.match.l : 0) + 1 } : null, level: X.level(r, stop), seed: r.duelSeed, mat: s.boss ? A.realms[s.realm].bossMat : A.realms[s.realm].mat, mus: duelMus(s), label: 'Shadow Realm', rule: [A.realms[s.realm].name, A.realms[s.realm].rule.t, A.local(stop) ? 0 : 1], ...fx, ...(pz?.snap ? { resume: pz.snap } : {}),
    pause: snap => !!snap?.data && keep(snap), done: (win, over, x) => ended(n, id, attempt, stop, win, x), xp: v => { const q = RUN.load(n, true); if (q?.gxId === id && q.adventure.ph === 'win' && q.stop === stop) { q.adventure.xp = v; RUN.save(q); if (G.cur() === 'gauntlet') draw(); } } } });
}
/* best of three: cards changed between games go back when the match ends (as in Classic), on the deck screen */
const unside = r => { const b = r.match?.base; if (b) { r.deck.main = [...b.main]; r.side = [...b.side]; if (b.binder) r.binder = [...b.binder]; r.deck.extra = [...b.extra]; } };
/* the last hit lands, the board goes dark, and you are back in the room */
let settling = false;
async function ended(slot, id, attempt, stop, win, x) {
  const r = RUN.load(slot, true); if (!r || r.over || r.gxId !== id || r.attempt !== attempt || r.inDuel !== stop || r.stop !== stop) return;
  let more = false; note = null; dropPaused(slot); delete r.attempt; delete r.duelSeed; r.inDuel = null; S.slot = slot; S.fmt = r.fmt; S.mode = 'run'; reset(); delete r.adventure.xp;
  if (x.draw) { r.adventure.ph = 'room'; RUN.save(r); say('A draw. No life lost, duel again'); }
  else {
    if (A.boOf(r, r.road[stop]) === 3) { const m = r.match ||= { stop, w: 0, l: 0, turns: 0, hints: 0, base: { main: [...r.deck.main], side: [...r.side], binder: [...r.binder], extra: [...r.deck.extra] } }; m[win ? 'w' : 'l']++; m.last = win ? 0 : 1; m.turns = Math.max(m.turns, x.turns); m.hints += x.hints;
      if (m.w < 2 && m.l < 2) { more = true; r.adventure.ph = 'room'; RUN.save(r); { const n = m.w + m.l; say(win ? `Game ${n} won` : `Game ${n} lost`); }; } else { x = { ...x, turns: m.turns, hints: m.hints }; unside(r); delete r.match; } }
    if (!more) { const boss = r.road[stop].boss, won = win && boss ? Object.keys(A.realms[r.road[stop].realm].boards || {}).filter(b => own('board', b, 'gauntlet')) : []; A.settle(r, win, x); if (won.length) r.adventure.boards = won; if (win) RUN.save(r); else A.lost(r); } }
  document.querySelectorAll('.pn.toast.tip').forEach(e => e.remove());   // a duel tip never follows you out of the duel
  const v = document.createElement('div'); v.className = 'avcover'; v.style.cssText = 'position:absolute;inset:-200px -3000px;z-index:999;pointer-events:none;background:#0a0709;opacity:0;transition:opacity .45s'; const st = document.getElementById('stage'); st.append(v); await sleep(calm() ? 0 : 500); v.style.opacity = 1; await sleep(calm() ? 0 : 480);
  if (win && !more) { const q = RUN.load(slot, true); X.prizes(q); } await ready(roomPics(A.atOf(r))); settling = true; try { G.show('gauntlet'); } finally { settling = false; } root?.querySelector('.fd').classList.remove('on'); busy = false; draw(); root?.querySelector('.mon')?.classList.toggle('beat', !!win && !more); if (!x.draw) snd(win ? 'win' : 'lpdrain'); await sleep(calm() ? 0 : 290);   // the duel's own screen takes 260 ms to go; lifting sooner shows the board again
  v.classList.remove('avcover'); v.style.opacity = 0; setTimeout(() => v.remove(), 480);
}
/* a duel was on when the game closed: back into it */
function resume() { const r = load(); if (!r || r.inDuel == null || ['load', 'duel'].includes(G.cur())) return false; const p = paused(RUN.slotOf(r.slot)), pz = p && p.gxId === r.gxId && p.attempt === r.attempt && p.stop === r.stop && p.snap.fmt === r.fmt ? p : null; if (!pz) G.toast('Your duel was interrupted. It starts again, with the same lives.');   /* a kept duel needs no note: its loading screen says it */ setTimeout(() => { const q = load(); if (q?.inDuel != null && G.cur() === 'gauntlet') { busy = false; startDuel(q, pz); } }, 350); return true; }
const MOOD = { vampire: 'dark', pande: 'dark', necro: 'ancient', citadel: 'ancient', ocean: 'calm', sky: 'calm', harpie: 'wild', dragon: 'wild', sogen: 'wild', toon: 'toon' }, bossMus = s => A.realms[s.realm].final ? 'gboss_srf' : 'gboss_sr', duelMus = s => s.boss ? bossMus(s) : `sr_${MOOD[s.realm]}_duel`;   // a boss's track has to start with gboss: the duel's XP goes by it
const music = () => { if (C.soon) return 'rn_title'; const r = S.mode === 'run' && load(), a = r && r.adventure, s = r && r.road[r.stop]; if (!r || r.over || !a.realm || a.ph === 'cross' || !s?.realm) return 'sr_camp'; return ['room', 'swap'].includes(a.ph) && (s.s || s.rest) ? 'sr_rest' : s.boss && A.atOf(r) && ['room', 'win'].includes(a.ph) ? bossMus(s) : `sr_${MOOD[s.realm]}_map`; };

/* ---------- the Gauntlet's side of it ---------- */
export function mountAdventure(core) {
  C = core; G = core.G; X.setCards(core); A.configure({ limited: r => X.perkCards(r, 'limit').length > 0 });
  let t = 0; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { if (S.mode && root && G.cur() === 'gauntlet' && !busy) draw(); }, 120); });
  const over = () => document.querySelector('#czoom,#reportDlg,.askd,#layer .dlg,#dlist');
  /* Escape, and the phone's or browser's Back: the same as the Back button on the screen, or the menu where there is none */
  const back = () => { if (!root) return false; const tp = root.querySelector('.top'); act(!tp.hidden ? S.ask ? 'no' : 'close' : S.mode === 'hello' ? 'gate' : back_(S.mode === 'run' && load()) ? 'gok' : root.querySelector('.zo .k-key[data-v], .zo .k-back[data-v="back"]')?.dataset.v || (S.sub ? 'cancel' : 'menu')); return true; };
  addEventListener('keydown', e => { if (!S.mode || !root || G.cur() !== 'gauntlet' || e.key !== 'Escape' || e.repeat || over()) return; e.preventDefault(); back(); });
  return {
    back: () => { if (over()) return false; return back(); },
    on: () => !!S.mode, draw, music, act,
    gate() { self.lrRealmFirst = 0; MET = false; reset(); busy = false; S.mode = 'gate'; draw(); },
    open() { if (settling) return true; if (!S.mode) return false; if (S.mode !== 'run') { this.gate(); return true; } busy = false; draw(); if (root) { root.querySelector('.fd').classList.remove('on'); root.querySelector('.dr').classList.remove('shut'); } if (S.mode === 'run') resume(); return true; },   // back from the duel, Settings or the deck
    leave() { if (root) unmount(); S.mode = null; },
    where: () => { const r = load(); return `adv ${S.mode === 'run' && r ? `${r.adventure.ph} ${A.atOf(r) || r.stop}` : S.mode}`.slice(0, 20); },
    test: { wave: still, S, A, X, RUN, GD, music, duelMus, L: () => L, load, busy: () => busy, end: d => { scene({ map: camAt(BOSS), dim: 1 }); root.querySelector('.zw').innerHTML = ''; root.querySelector('.zo').innerHTML = endView(d) + bar({ ...load(), lives: 3, tickets: d.credits ?? 0, stop: 0, road: [{ n: d.n || 1 }] }); letters(root); }, still: on => root.classList.toggle('shot', on), finish: (win, x) => { const r = load(); r.attempt ||= 'test'; r.inDuel = r.stop; RUN.save(r); return ended(RUN.slotOf(r.slot), r.gxId, r.attempt, r.stop, win, { turns: 6, hints: 0, lp: 7000, ...x }); } }
  };
}
