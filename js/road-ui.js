/* The Road to Nationals' screens. One layer stays on screen for the whole run: the street, a door, the room behind it, the duel, and back out on the street.
   Positions are the approved pictures' own: 1920x1080 on a computer, 390x844 on a phone, where a shorter phone pulls the lower half up.
   This file draws and moves; every rule stays in gauntlet.js, gauntlet-run.js and gauntlet-stops.js. */
import * as RUN from './gauntlet-run.js?v=1277&b=1798868486';
import * as RC from './road-cast.js?v=1277&b=1798868486';
import { RM } from './road-map.js?v=1277&b=1798868486';
import * as K from './road-kit.js?v=1277&b=1798868486';
import { safeArea } from './safe-area.js?v=1277&b=1798868486';
const { T, P, B, COL, esc } = K;

let C = null, G = null, root = null, busy = false, skip = null, again = false, SC = {}, L = { m: false, H: 1080, U: 0, side: 0, sat: 0, sab: 0 };
export const S = { menu: null, tips: null, from: null, saidAt: null };
const MAPS = ['locals', 'mall', 'convention'], STAGE = ['Locals', 'Regionals', 'Nationals'], REST = ['Lemonade', 'Pretzels', 'Coffee'], BOSSAT = ['locals', 'mall', 'center'];
const TRIM = ['plain-menu', 'plain-stat', 'mini-heart', 'mini-coin'];
const sleep = ms => new Promise(r => setTimeout(r, ms)), frame = () => new Promise(r => requestAnimationFrame(r)), calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const press = () => L.m || matchMedia('(pointer:coarse)').matches ? 'Tap' : 'Click';   // a tablet held sideways has the computer layout and a finger
const V = () => L.m ? 'phone' : 'web', W = () => L.m ? 390 : 1920, Z = () => L.m ? 1 : 3, AW = () => L.m ? 390 : 640, R_ = () => RM[V()], url = n => `assets/road/${n}`, snd = (k, o) => G.S.play(k, o);
const low = y => L.m && y > 300 ? y - L.U : y;   // on a shorter phone everything under the picture moves up

/* ---------- the layer ---------- */
function mount() {
  const host = document.querySelector('#s-gauntlet .gx'); if (!host) return null;
  if (!root || root.parentElement !== host) {
    host.innerHTML = ''; host.classList.add('bare'); root = document.createElement('div'); root.className = 'av rd';
    root.innerHTML = '<div class="zb"></div><div class="zg"></div><div class="zo"></div><div class="zt"></div><div class="top" hidden></div><div class="dr"><i></i><i></i></div><div class="fd"></div>';
    host.append(root); listen(); SC = {}; host.onscroll = () => { host.scrollTop = 0; };   // older Safari has no overflow:clip
  }
  document.getElementById('stage').classList.remove('gx-main-tabs'); layout(); return root;
}
function unmount() { const host = document.querySelector('#s-gauntlet .gx'); if (host) { host.classList.remove('bare'); if (root) host.innerHTML = ''; } root = null; SC = {}; busy = false; skip = null; S.at = null; S.menu = null; S.said = null; S.hello = null; S.turn = null; TIP = null; }
function layout() {
  const host = root.parentElement, m = !!C.PHONE(), w = host.clientWidth || 390, h = host.clientHeight || 844, { sat, sab } = m ? safeArea() : { sat: 0, sab: 0 };
  const s = m ? Math.min(w / 390, (h - sat - sab) / 760) : 1, H = m ? Math.min(844, Math.round((h - sat - sab) / s)) : 1080, x = m ? Math.max(0, (w - 390 * s) / 2) : 0, y = m ? sat + Math.max(0, (h - sat - sab - H * s) / 2) : 0;
  const wide = document.documentElement.classList.contains('wide') && !m, stage = document.getElementById('stage'), k = stage.getBoundingClientRect().width / (stage.offsetWidth || 1) || 1;
  L = { m, H, U: m ? 844 - H : 0, s, sat: y / s, sab: m ? (h - y - H * s) / s : 0, side: m ? Math.ceil(x / s) : wide ? Math.max(0, Math.ceil((innerWidth / k - 1920) / 2)) : 0 }; L.dim = m && L.side > 60 ? ';filter:brightness(.55)' : '';   // beside a picture on a tablet; a sliver beside a phone in its browser stays plain
  K.small(s * k); root.className = `av rd${m ? ' m' : ''}${wide || m ? '' : ' clip'}`;
  root.style.cssText = `width:${W()}px;height:${H}px;left:${x}px;top:${y}px;transform:${s === 1 ? 'none' : `scale(${s})`}`;
}
const PIC = new Map();
/* done: every pixel is here. An image knows its size (naturalWidth) long before that, and a building copied then stayed black for the whole visit (2026-12-30) */
function pic(n) { if (!PIC.has(n)) { const i = new Image(), o = { i, done: false }; i.src = url(n); o.ok = i.decode().then(() => o.done = true, () => { if (i.complete && i.naturalWidth) return o.done = true; PIC.delete(n); return false; }); PIC.set(n, o); } return PIC.get(n); }
/* a slow connection: after most of a second a small note says why nothing is happening, and after 6 seconds the screen opens anyway */
const ready = async names => { const at = root, t = setTimeout(() => { if (at && root === at && !at.querySelector('.ldg')) at.insertAdjacentHTML('beforeend', '<div class="ldg">Loading</div>'); }, 800); await Promise.race([Promise.all(names.map(n => pic(n).ok)), sleep(6000)]); clearTimeout(t); at?.querySelector('.ldg')?.remove(); };

/* ---------- where things are on the street, in art pixels ---------- */
const stageOf = (run, i = run.stop) => RUN.way(run)[Math.min(i, RUN.way(run).length - 1)].stage;
const mapName = (st) => `map-${MAPS[st]}-${V()}.webp`, idName = st => `id-${MAPS[st]}-${V()}.png`, bld = (st, k) => R_().maps[MAPS[st]].b[k];
const KEY = { icecream: 'ice', conv: 'center' };
export function stopKeys(run, i = run.stop) { const x = RUN.way(run)[i]; return !x ? [] : x.s === 'rest' ? ['rest'] : x.s ? ['arcade', 'cshop'] : x.boss ? [BOSSAT[x.stage]] : RC.PLACES[x.n].map(k => KEY[k] || k); }
function viewY(st, ks) {   // the camera for a stop, in screen pixels
  const b = ks.map(k => bld(st, k)), door = Math.max(...b.map(q => q[6])), M = R_().maps[MAPS[st]]; let y;
  if (L.m) y = door - 590 + L.U * .55; else if (BOSSAT.includes(ks[0])) y = door - 318; else y = Math.max(Math.min(...b.map(q => q[2])) - 37, door - 287);
  return Math.max(-M.sky, Math.min(M.h - L.H / Z(), Math.round(y))) * Z();
}
/* one still street at its true size, drawn again as the camera moves. It slides in whole art pixels and stops exactly on its mark */
function street(st) {
  const key = `map${st}${L.m}${L.H}${L.side},${L.sat | 0},${L.sab | 0}`; if (SC.key === key) return; const p = Z(), e = Math.ceil(L.side / p), a = Math.ceil(L.sat), b = Math.ceil(L.sab), c = document.createElement('canvas');
  c.width = AW() + e * 2; c.height = Math.ceil((L.H + a + b) / p) + 1; c.style.cssText = `position:absolute;left:${-e * p}px;top:${-a}px;width:${c.width * p}px;height:${c.height * p}px`;
  root.querySelector('.zb').replaceChildren(c); root.querySelector('.zg').innerHTML = ''; SC = { key, st, c, x: c.getContext('2d'), e, a, lit: [], img: mapName(st), sky: R_().maps[MAPS[st]].sky };
}
function paint(cam) {
  if (SC.x && SC.look) return paintAll(cam); const { i: im, ok, done } = pic(SC.img), { x, c, e, a, sky } = SC, p = Z(); if (!x) return; SC.cam = cam; if (!done) { ok.then(() => SC.x === x && root && paint(SC.cam)); return; }
  const at = (cam - a) / p + sky, y = Math.floor(at), w = im.naturalWidth, h = c.height; c.style.transform = `translateY(${(y - at) * p}px)`; x.imageSmoothingEnabled = false; x.fillStyle = '#0e0912'; x.fillRect(0, 0, c.width, h); const up = Math.min(h, Math.max(0, -y)); if (up) x.drawImage(im, 0, 0, w, 1, e, 0, w, up);   // above the picture's own sky, behind the clock
  x.drawImage(im, 0, y, w, h, e, 0, w, h); for (const g of SC.lit) x.drawImage(g.c, e + g.x, g.y + sky - y);
  if (e) { x.save(); x.scale(-1, 1); if (up) { x.drawImage(im, 0, 0, e, 1, -e, 0, e, up); x.drawImage(im, w - e, 0, e, 1, -(e + w + e), 0, e, up); } x.drawImage(im, 0, y, e, h, -e, 0, e, h); x.drawImage(im, w - e, y, e, h, -(e + w + e), 0, e, h); x.restore(); if (L.side > 60) { x.fillStyle = 'rgba(14,9,18,.45)'; x.fillRect(0, 0, e, h); x.fillRect(e + w, 0, e, h); } }   // a sliver beside a phone in its browser stays plain: darkened, it read as a broken edge (2026-12-28)
  root.querySelector('.zg').style.transform = `translate3d(0,${-cam}px,0)`;
}
/* ---------- looking around (a player's idea, I-2937, 2026-12-31): on the map you can scroll the whole run, from the Locals up to Nationals ----------
   The opening's picture is the three streets joined, pixel for pixel, but it starts halfway up the Locals, so the rest comes from that street's own picture.
   JOIN: the row of the opening's picture where each street begins. The camera keeps counting from the street you are on, so signs and gold light stay on their buildings */
const JOIN = { web: [4355, 2566, 0], phone: [5602, 3326, 112] }, openName = () => `open-${V()}.webp`;
const homeY = run => viewY(stageOf(run), stopKeys(run));
function ends(st) { const j = JOIN[V()], p = Z(), top = j[st] + R_().maps[MAPS[st]].sky, all = j[0] + pic(mapName(0)).i.naturalHeight; return [-top * p, (all - top) * p - L.H - Math.ceil(L.sab)]; }
/* where the key goes: the final boss, or the first street when that is where you already are */
function far(home) { const [lo, hi] = ends(SC.st), j = JOIN[V()], row = i => j[i] + R_().maps[MAPS[i]].sky, y = Math.max(lo, viewY(2, ['center']) + (row(2) - row(SC.st)) * Z()); return Math.abs(y - home) > (L.m ? 60 : 120) ? y : hi; }
/* A street's own sky lies where the next street begins, so scrolling past its hall takes you through a bank of clouds: the skyline fades, the clouds part and the road goes on
   (Zack, 2026-12-31: "maybe there's some clouds above the screen that then fades into the road"). All of it follows the camera, never a timer, so it can't snap and it runs backwards too.
   LAND: how far down the clouds sweep, to the roofs of the skyline. The clouds are the skies' own, cut out of the street pictures. Areas you haven't reached are grey (Zack, the same day). EDGE: where the grey starts, on the crossroad between two areas */
const CLOUDS = [[[0, 0, 81, 26], [83, 0, 124, 31], [209, 0, 68, 14], [279, 0, 87, 36]], [[0, 38, 83, 21], [85, 38, 124, 32], [211, 38, 85, 39]]], BANK = Array.from({ length: 78 }, (_, i) => { const r = n => { const v = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); }, row = i / 26 | 0; return { x: (i % 26 - 12.5) * 34 + (r(1) - .5) * 26, y: [-46, -31, -14][row] + (r(2) - .5) * 10, k: r(3), v: .7 + r(4) * .9 }; });
const EDGE = { web: [[108, 171], [73, 136]], phone: [[74, 153], [33, 115]] }, SKY = 330, LAND = { web: [205, 165], phone: [255, 195] }, ramp = (x, a, b) => Math.max(0, Math.min(1, (x - a) / (b - a)));
function paintAll(cam) {
  const { x, c, e, a, sky, st } = SC, p = Z(), j = JOIN[V()], at = (cam - a) / p + sky + j[st], y = Math.floor(at), h = c.height, w = AW(), W_ = w + 2 * e, A = pic(openName()).i, B_ = pic(mapName(0)).i, cut_ = A.naturalHeight; SC.cam = cam;
  c.style.transform = `translateY(${(y - at) * p}px)`; x.imageSmoothingEnabled = false; x.fillStyle = '#0e0912'; x.fillRect(0, 0, c.width, h);
  const put = (im, from, dy, n) => { if (dy < 0) { from -= dy; n += dy; dy = 0; } n = Math.min(n, h - dy, im.naturalHeight - from); if (n <= 0) return; x.drawImage(im, 0, from, w, n, e, dy, w, n); if (e) { x.save(); x.scale(-1, 1); x.drawImage(im, 0, from, e, n, -e, dy, e, n); x.drawImage(im, w - e, from, e, n, -(e + w + e), dy, e, n); x.restore(); } };
  for (let i = 0; i < Math.min(h, -y); i++) put(A, 0, i, 1); put(A, 0, -y, cut_); put(B_, cut_ - j[0], cut_ - y, B_.naturalHeight);
  const skies = s => { const im = pic(mapName(s)).i, up = Math.ceil(a / p) + 26, t = (viewY(s, [BOSSAT[s]]) / p + R_().maps[MAPS[s]].sky + j[s]) - (cam / p + sky + j[st]), H = L.H / p, top = j[s] - y, k = 1 - ramp(t, H * .5, H * .72), E = Math.round(-up + (up + LAND[V()][s]) * ramp(t, H * .08, H * .66)); if (t > H * 1.25 || top > h + up || top + SKY < 0 || !pic(mapName(s)).done) return;   // t: how far past the hall's own view you are, in picture rows
    /* the clouds sweep down over the sky faster than the street moves: road above them, sky below, and the soft edge stays behind them */
    if (k > 0) for (let i = E; i < SKY;) { const n = i < 0 || i < E + 24 ? 1 : SKY - i, q = Math.min(1, (i - E + 1) / 24); x.globalAlpha = k * (t > 0 ? q : 1); put(im, Math.max(0, i), top + i, n); i += n; }
    const o = ramp(t, H * .2, H * .9), f = 1 - ramp(t, H * .45, H * .8), n = CLOUDS[s], cl = pic('clouds.webp').i; if (f > 0) { x.globalAlpha = f; for (const b of BANK) { const [sx, sy, sw, sh] = n[b.k * n.length | 0]; x.drawImage(cl, sx, sy, sw, sh, Math.round(W_ / 2 + b.x + Math.sign(b.x) * o * o * 420 * b.v - sw / 2), Math.round(top + E + 36 + b.y - sh / 2 - 24 * (1 - ramp(t, 0, 24))), sw, sh); } } x.globalAlpha = 1; };
  for (let s = 1; s > st; s--) skies(s);
  if (st < 2) { const [g0, g1] = EDGE[V()][st].map(q => q + j[st] - y); if (g1 > 0) { const wash = (col, alpha) => { const g = x.createLinearGradient(0, g0, 0, g1); g.addColorStop(0, `rgba(${col},${alpha})`); g.addColorStop(1, `rgba(${col},0)`); x.fillStyle = g; x.fillRect(0, 0, c.width, Math.min(h, g1)); }; x.globalCompositeOperation = 'saturation'; wash('128,128,128', 1); x.globalCompositeOperation = 'source-over'; wash('24,20,32', .42); } }
  for (let s = Math.min(1, st); s >= 0; s--) skies(s);
  /* the very bottom of a street is drawn a little differently where it stands alone, so that part fades with the first steps too */
  if (st) { const im = pic(mapName(st)).i, near = 1 - ramp(Math.abs(cam - homeY(C.load(C.V().fmt))) / p, 0, 60), from = im.naturalHeight - 190; if (near > 0) { x.globalAlpha = near; put(im, from, from + j[st] - y, 190); x.globalAlpha = 1; } }
  if (e && L.side > 60) { x.fillStyle = 'rgba(14,9,18,.45)'; x.fillRect(0, 0, e, h); x.fillRect(e + w, 0, e, h); }
  root.querySelector('.zg').style.transform = `translate3d(0,${-cam}px,0)`;
}
const canLook = () => root && !busy && !TIP && !S.menu && SC.x && SC.st != null && C.V().scr === 'map' && S.shown === 'map';
let FLY = 0, OPENING = 0;
const swap = on => { if (!!SC.look !== on) { SC.look = on; paint(SC.cam); } };
async function look() { if (SC.look) return true; if (OPENING) return false; OPENING = 1; const me = root, x = SC.x, n = [openName(), 'clouds.webp', mapName(0), mapName(1)]; try { await ready(n); } finally { OPENING = 0; } if (root !== me || SC.x !== x || !canLook() || !n.every(k => pic(k).done)) return false; swap(true); return true; }
const look0 = () => { pic(openName()); pic('clouds.webp'); pic(mapName(0)); pic(mapName(1)); };   // a finger is down: start loading
const place = cam => { const [lo, hi] = ends(SC.st), run = C.load(C.V().fmt), home = homeY(run), y = Math.max(lo, Math.min(Math.max(hi, home), cam)); paint(y); const q = root.querySelector('.zs'); if (q) q.style.transform = `translate3d(0,${home - y}px,0)`; foot(run, home); return y; };
/* the plate says which part of the run you are looking at, and the key takes you back to where you are */
function foot(run, home) {
  const p = root.querySelector('.zp'); if (!p) return; const away = Math.abs(SC.cam - home) > (L.m ? 60 : 120), j = JOIN[V()], row = (SC.cam + L.H * .5) / Z() + SC.sky + j[SC.st], st = row >= j[0] + (L.m ? 30 : 0) ? 0 : row >= j[1] + (L.m ? 50 : 30) ? 1 : 2, key = away ? `a${st}` : 'home'; if (p.dataset.k === key) return; p.dataset.k = key;
  p.innerHTML = away ? plate(STAGE[st], [st > SC.st && 'Locked', DUELS[st]].filter(Boolean).join(' · ')) + lookKey(1) : p.home;
}
const DUELS = ['Duels 1 to 3', 'Duels 4 to 6', 'Duels 7 to 10'];
const lookKey = back => { const m = L.m, w = m ? 54 : 88, h = m ? 50 : 22, z = Z(), t = m ? back ? 'BACK' : 'MAP' : back ? 'GO BACK' : 'WHOLE MAP'; return box(m ? 326 : 1164, m ? L.H - 66 : 954, w * z, h * z, P(K.key(w, h), 0, 0, w, h, z) + T(w * z / 2, h * z / 2, t, m ? 14 : 26, { at: 'mm', max: w * z - (m ? 6 : 24), shadow: 0 }), 'look', back ? 'Back to where you are' : 'See the whole run'); };
/* the key: up to the end of the run, or back to you. Dragging or the wheel takes over at any time */
async function fly(to, then) { const id = ++FLY, me = root, a = SC.cam, ms = calm() ? 0 : Math.max(350, Math.min(2600, Math.abs(to - a) / Z() * .9)), t0 = performance.now(); for (;;) { const f = ms ? Math.min(1, (performance.now() - t0) / ms) : 1, e = f < .5 ? 4 * f ** 3 : 1 - (2 - 2 * f) ** 3 / 2; place(a + (to - a) * e); if (f >= 1) break; await frame(); if (id !== FLY || root !== me || !SC.look) return; } then?.(); }
async function lookBtn() { if (!canLook()) return; snd('click'); const home = homeY(C.load(C.V().fmt)), away = Math.abs(SC.cam - home) > (L.m ? 60 : 120); if (!await look()) return; fly(away ? home : far(home), away ? () => swap(false) : null); }
/* before you walk into a door the camera comes back to you first */
async function come(run) { FLY++; drag = null; if (!SC.look) return; const me = root, a = SC.cam, b = homeY(run), t0 = performance.now(), ms = calm() || Math.abs(a - b) < 2 ? 0 : 320; for (;;) { const f = ms ? Math.min(1, (performance.now() - t0) / ms) : 1; place(a + (b - a) * f * (2 - f)); if (f >= 1) break; await frame(); if (root !== me || !SC.x) return; } swap(false); }
let drag = null, MOVED = 0;
const scaleY = () => root.getBoundingClientRect().height / L.H || 1;
function lookers() {
  root.addEventListener('wheel', e => { if (!canLook()) return; e.preventDefault(); const d = e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? L.H * .8 : 1) / scaleY(); look().then(ok => { if (ok && canLook()) { FLY++; place(SC.cam + d); } }); }, { passive: false });
  root.addEventListener('pointerdown', e => { MOVED = 0; drag = canLook() && e.isPrimary && !e.button ? (look0(), { id: e.pointerId, y: e.clientY, last: e.clientY, t: performance.now(), v: 0, on: 0 }) : null; if (drag && SC.look) FLY++; });
  root.addEventListener('pointermove', e => { const d = drag; if (!d || e.pointerId !== d.id) return; if (!d.on) { if (Math.abs(e.clientY - d.y) < 8) return; d.on = 1; MOVED = 1; d.last = e.clientY; try { root.setPointerCapture(e.pointerId); } catch { /* the finger is already up */ } look(); return; }
    if (!SC.look || !canLook()) { d.last = e.clientY; return; } const now = performance.now(), dy = (d.last - e.clientY) / scaleY(); d.v = .7 * dy / Math.max(1, now - d.t) + .3 * d.v; d.last = e.clientY; d.t = now; place(SC.cam + dy); });
  const up = e => { const d = drag; if (!d || e.pointerId !== d.id) return; drag = null; if (!d.on || !SC.look || calm() || performance.now() - d.t > 90) return; const id = ++FLY, me = root; let v = Math.max(-4, Math.min(4, d.v)), t = performance.now(); (async () => { while (Math.abs(v) > .02) { await frame(); if (id !== FLY || root !== me || !SC.look || !canLook()) return; const n = performance.now(), dt = Math.min(50, n - t); t = n; const y = SC.cam; if (Math.abs(place(y + v * dt) - y) < .01) return; v *= Math.exp(-dt / 320); } })(); };
  root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up);
}
/* gold light round a building you can go to: the faint and the full light lie over each other, and the full one breathes */
const GLOW = new Map(), B8 = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21];
const pixels = (im, x, y, w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, -x, -y); return g.getImageData(0, 0, w, h).data; };
function maskOf(st, k) {   // the building's own outline, holes filled
  const [n, x0, y0, x1, y1] = bld(st, k), q = 20, X = x0 - q, Y = y0 - q, w = x1 - x0 + 2 * q, h = y1 - y0 + 2 * q, d = pixels(pic(idName(st)).i, X, Y, w, h); let m = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) m[i] = Math.round(d[i * 4] / 20) === n ? 1 : 0;
  const grow = (a, v) => { const o = a.slice(); for (let i = w; i < w * (h - 1); i++) if (a[i] !== v && (a[i - 1] === v || a[i + 1] === v || a[i - w] === v || a[i + w] === v)) o[i] = v; return o; };
  m = grow(grow(grow(grow(m, 1), 1), 0), 0); const out = new Uint8Array(w * h), go = [0]; out[0] = 1; while (go.length) { const i = go.pop(), x = i % w; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && !out[j] && !m[j]) { out[j] = 1; go.push(j); } }
  for (let i = 0; i < w * h; i++) m[i] = out[i] ? 0 : 1; return { m, X, Y, w, h };
}
function glowOf(st, k) {
  const id = `${st}${k}${V()}`; if (GLOW.has(id)) return GLOW.get(id); const { m, X, Y, w, h } = maskOf(st, k), D = new Float32Array(w * h).fill(99), src = pixels(pic(mapName(st)).i, X, Y + R_().maps[MAPS[st]].sky, w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (!m[i] || x && x < w - 1 && y && y < h - 1 && m[i - 1] && m[i + 1] && m[i - w] && m[i + w]) continue; for (let v = Math.max(0, y - 19); v <= Math.min(h - 1, y + 19); v++) for (let u = Math.max(0, x - 19); u <= Math.min(w - 1, x + 19); u++) { const d = Math.hypot(u - x, v - y), j = v * w + u; if (d < D[j]) D[j] = d; } }
  const make = p => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), o = g.createImageData(w, h), q = o.data;
    for (let i = 0; i < w * h; i++) { const j = i * 4, x = i % w, y = i / w | 0; if (m[i]) { for (let n = 0; n < 3; n++) q[j + n] = Math.min(255, src[j + n] * (1 + .1 * p) + 6 * p); q[j + 3] = 255; continue; }
      if (D[i] <= 2.3) { [[255, 255], [246, 206], [196, 90]].forEach(([a, b], n) => { q[j + n] = a * (.55 + .45 * p) + b * (.45 - .45 * p); }); q[j + 3] = 255; continue; }
      const t = Math.pow(Math.max(0, Math.min(1, 1 - (D[i] - 2) / 17)), 1.35) * (st === 2 ? .8 : .92) * p, l = Math.floor(t * 5 + B8[((y + Y) & 7) * 8 + ((x + X) & 7)] / 64 * .98) / 5; if (l > 0) { q[j] = 255; q[j + 1] = 214; q[j + 2] = 96; q[j + 3] = l * 255; } }
    g.putImageData(o, 0, 0); return c.toDataURL(); };
  const g = { a: make(.3), b: make(1), X, Y, w, h }; GLOW.set(id, g); return g;
}
function glows(st, ks) {
  const p = Z(); root.querySelector('.zg').innerHTML = ks.map(k => { const g = glowOf(st, k), at = `left:${g.X * p}px;top:${g.Y * p}px;width:${g.w * p}px;height:${g.h * p}px`; return `<img class="gl" src="${g.a}" style="${at}" alt=""><img class="gl pulse" src="${g.b}" style="${at}" alt="">`; }).join('');
}

/* ---------- the way you go: the road lights up from you to a door, and from that door to the next stop ---------- */
const FOUNT = { web: [1172, 41], phone: [1433, 46] };
function path(st, ks, k) { const [, , , , , dx, dy] = bld(st, k), cx = AW() / 2, lowY = Math.max(...ks.map(j => bld(st, j)[6])) + (L.m ? 24 : 20), back = L.m ? 150 : 90; return Math.abs(dx - cx) > 12 ? [[cx, lowY + back], [cx, lowY], [dx, lowY], [dx, dy - 2]] : [[cx, dy + (L.m ? 150 : 110)], [cx, dy - 2]]; }
function onward(st, ks, k, ks2) { const p = path(st, ks, k).reverse(), q = path(st, ks2, ks2[0]); return [...(p.length > 3 ? p.slice(0, 3) : [p[0]]), [AW() / 2, q[1][1]]]; }
function round(st, P) {   // at the Locals the road goes round the fountain
  if (st) return P; const [fy, R] = FOUNT[V()], cx = AW() / 2, o = [];
  P.forEach((a, i) => { const b = P[i + 1]; o.push(a); if (b && Math.abs(a[0] - cx) < 2 && Math.abs(b[0] - cx) < 2 && Math.min(a[1], b[1]) < fy && fy < Math.max(a[1], b[1])) { const s = b[1] < a[1] ? 1 : -1; for (let n = 0; n < 14; n++) { const t = Math.PI * (.5 - n / 13); o.push([cx + R * Math.cos(t), fy + s * R * Math.sin(t)]); } } }); return o;
}
function light(st, way) {
  const Q = round(st, way), R = L.m ? 17 : 15, xs = Q.map(q => q[0]), ys = Q.map(q => q[1]), X = Math.max(0, Math.floor(Math.min(...xs) - R)), Y = Math.max(0, Math.floor(Math.min(...ys) - R)), w = Math.min(AW(), Math.ceil(Math.max(...xs) + R)) - X, h = Math.min(R_().maps[MAPS[st]].h, Math.ceil(Math.max(...ys) + R)) - Y;
  const D = new Float32Array(w * h).fill(1e9), A = new Float32Array(w * h); let len = 0;
  for (let i = 1; i < Q.length; i++) { const [ax, ay] = Q[i - 1], [bx, by] = Q[i], dx = bx - ax, dy = by - ay, n = Math.hypot(dx, dy) || 1e-6;
    for (let v = Math.max(0, Math.floor(Math.min(ay, by) - R - Y)); v < Math.min(h, Math.ceil(Math.max(ay, by) + R - Y)); v++) for (let u = Math.max(0, Math.floor(Math.min(ax, bx) - R - X)); u < Math.min(w, Math.ceil(Math.max(ax, bx) + R - X)); u++) { const qx = u + X - ax, qy = v + Y - ay, f = Math.max(0, Math.min(1, (qx * dx + qy * dy) / (n * n))), d = Math.hypot(qx - f * dx, qy - f * dy), j = v * w + u; if (d < D[j]) { D[j] = d; A[j] = len + f * n; } } len += n; }
  const id = pixels(pic(idName(st)).i, X, Y, w, h), ends = [Q[0], Q.at(-1)], px = [];
  for (let j = 0; j < w * h; j++) { if (D[j] >= R) continue; const x = j % w, y = j / w | 0; if (id[j * 4] > 9 && !ends.some(q => Math.hypot(x + X - q[0], y + Y - q[1]) < 9)) continue; const l = Math.floor(Math.pow(1 - D[j] / R, .8) * .8 * 4 + B8[(y & 7) * 8 + (x & 7)] / 64 * .98) / 4 * .8; if (l > 0) px.push([A[j], j, l]); }
  px.sort((a, b) => a[0] - b[0]); const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), o = g.createImageData(w, h); let n = 0;
  return { c, x: X, y: Y, len, to(d) { while (n < px.length && px[n][0] <= d) { const [, j, l] = px[n++]; o.data.set([255, 206, 104, l * 255], j * 4); } g.putImageData(o, 0, 0); } };
}
async function walk(st, way, cam1) {
  const me = root;
  await ready([mapName(st), idName(st)]); const cam0 = SC.cam, g = light(st, way), ms = calm() ? 0 : Math.max(900, Math.min(2300, g.len * Z() / (L.m ? .34 : .85))), t0 = performance.now(); SC.lit = [g]; let done = false; skip = () => { done = true; };
  for (;;) { const f = done || !ms ? 1 : Math.min(1, (performance.now() - t0) / ms), e = f < .5 ? 2 * f * f : 1 - 2 * (1 - f) ** 2; g.to(e * (g.len + 1)); paint(cam0 + (cam1 - cam0) * e); if (f >= 1) break; await frame(); if (root !== me || !SC.x) return; } skip = null;
}
async function glide(a, b, ms) { if (calm()) return paint(b); const me = root; const t0 = performance.now(); let done = false; skip = () => { done = true; }; for (;;) { const f = done ? 1 : Math.min(1, (performance.now() - t0) / ms); paint(a + (b - a) * (f < .5 ? 4 * f ** 3 : 1 - (2 - 2 * f) ** 3 / 2)); if (f >= 1) break; await frame(); if (root !== me || !SC.x) return; } skip = null; }
function hang(st) { const d = root.querySelector('.dr'), z = L.m ? 2 : 3, k = (W() + 2 * L.side) / W(), hh = (L.m ? 422 : 360) * z; d.style.cssText = `left:${-L.side - 12}px;right:${-L.side - 12}px`;
  d.querySelectorAll('i').forEach((e, i) => { const w = W() / 2 + L.side + 12; e.style.cssText = `background:#0e0912 url(${url(`door-${st}-${V()}.webp`)}) ${i ? -W() * k / 2 : w - W() * k / 2}px ${200 - (L.m ? L.U / 2 : 0) - hh * (k - 1) / 2}px / ${W() * k}px ${hh * k}px no-repeat`; }); }   // wide enough for the edges beside the picture too
async function doors(st, fn) {   // the stage's own doors close over the place you leave and open on the next one
  if (calm()) return fn(); const me = root, d = root.querySelector('.dr'); await ready([`door-${st}-${V()}.webp`]); hang(st);
  void d.offsetWidth; d.classList.add('shut'); snd('nav'); await sleep(430); if (root !== me) return; await fn(); await sleep(90); d.classList.remove('shut'); await sleep(450);
}
async function fade(fn) { const me = root, f = root.querySelector('.fd'); f.classList.add('on'); await sleep(calm() ? 0 : 390); if (root !== me) return; await fn(); await sleep(60); f.classList.remove('on'); }
/* one move at a time: taps wait until it is over, and an error never leaves the screen locked */
/* leaving the screen in the middle of a move ends it: what is left of it must not touch the screen that opened since (2026-12-28) */
async function step(fn) { if (busy) return; busy = true; const me = root; try { await fn(); } catch (e) { if (root === me) console.error('road', e); } finally { if (root === me) { busy = false; skip = null; S.menu = null; if (root) { root.querySelector('.res')?.remove(); root.querySelector('.dr').classList.remove('shut'); root.querySelector('.fd').classList.remove('on'); if (G.cur() === 'gauntlet') draw(); } } } }
const quiet = async () => { const o = root.querySelector('.zo'); o.classList.add('gone'); await sleep(calm() ? 0 : 280); o.innerHTML = ''; o.classList.remove('gone'); root.querySelector('.zg').innerHTML = ''; };

/* ---------- the bar and the signs ---------- */
export function bar(run) {
  const m = L.m, x = m ? 126 : 120, y = m ? 16 : 30, w = m ? 252 : 375, h = m ? 45 : 64, n = run.mode === 'hardcore' ? 1 : 3, k = m ? 20 : 28, big = run.tickets >= 100, no = Math.max(1, Math.min(10, C.duelNo(run))), A = 'assets/adventure/', c = big ? .735 : .765, mid = y + h / 2;
  return `<button type="button" class="rm" data-v="menu" aria-label="Menu" style="left:${m ? 12 : 27}px;top:${m ? 14 : 26}px;width:${m ? 48 : 72}px;height:${m ? 48 : 72}px"><img src="${K.trimmed(A + 'plain-menu.webp')}" alt=""></button><div class="rs" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"><img src="${K.trimmed(A + 'plain-stat.webp')}" alt=""></div>`
    + `<div class="rst">${T(x + w * .06, mid, `Duel ${no} of 10`, m ? 15 : 22, { at: 'lm', max: w * .355 })}${Array.from({ length: n }, (_, i) => `<img class="hrt${i < run.lives ? '' : ' lost'}" src="${K.trimmed(A + 'mini-heart.webp' + (i < run.lives ? '' : ':lost'))}" style="left:${x + w * (.44 + .095 * i)}px;top:${mid - k / 2}px;width:${k}px;height:${k}px" alt="">`).join('')}<img class="hrt" src="${K.trimmed(A + 'mini-coin.webp')}" style="left:${x + w * c}px;top:${mid - k / 2}px;width:${k}px;height:${k}px" alt="Credits">${T(x + w * .94, mid, String(run.tickets), m ? 15 : 22, { at: 'rm' })}</div>`;
}
const chip = (x, y, t, z, col, fs) => `<b class="rc" style="left:${x}px;top:${y}px;height:${Math.round(fs * 1.32)}px;padding:0 ${5 * z}px;font-size:${fs}px;line-height:${Math.round(fs * 1.32)}px;background:${col};--z:${z}px">${t}</b>`;
const TW = { oppLp: ['10000 LP', 'They start at 10000 LP'], hand4: ['You start with 4', 'You start with 4 cards'], oppHand6: ['They start with 6', 'They start with 6 cards'], lowLp: ['4000 LP each', 'You both start at 4000 LP'] };
const face = (c, x, y, w, h, k) => `<i class="rf" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;background-color:${K.hue(c.name)}"><img src="${RC.faceOf(c)}" decoding="sync" style="width:${k}px;height:${k}px" alt=""></i>`;
const box = (x, y, w, h, html, v, say) => `<${v ? 'button type="button"' : 'div'} class="rx"${v ? ` data-v="${v}" aria-label="${esc(say || '')}"` : ''} style="left:${x}px;top:${y}px;width:${w}px;height:${h}px">${html}</${v ? 'button' : 'div'}>`;
const rect = (x, y, w, h, c) => `<i class="rr" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;background:${c}"></i>`;
export function payOf(run, hard, boss) { return Math.round((boss ? RUN.TICKETS.boss : hard ? RUN.TICKETS.twist : RUN.TICKETS.win) * (run.mode === 'hardcore' ? RUN.TICKETS.hardcore : 1)); }
function personSign(run, c, side, k, st, y0) {
  const p = RUN.pairOf(run, run.stop), hard = p.hard === side, tw = TW[p.tw] || ['', ''], [, , top, , , dx, dy] = bld(st, k), own = run.start === 'own', pay = payOf(run, hard), kp = hard ? '2 cards' : '1 card', col = hard ? COL.gold : COL.cream, tag = hard ? 'HARD' : 'NORMAL', tc = hard ? COL.hard : COL.normal;
  if (!L.m) { const x = Math.round(Math.min(1611, Math.max(15, dx * 3 - 147))), y = Math.round(dy * 3 - y0 - 60), w = K.wide(K.tr(tag), 16) + 20;
    return box(x, y, 294, 117, P(K.frame(98, 39, 1), 0, 0, 98, 39, 3) + face(c, 6, 6, 64, 66, 64) + rect(70, 6, 3, 66, COL.gold) + rect(6, 72, 282, 3, '#844e30') + T(82, 21, c.name, 22, { at: 'lm', max: 200, shadow: 0 }) + chip(82, 39, tag, 2, tc, 16) + (hard ? T(82 + w + 8, 50, tw[0], 17, { at: 'lm', col: COL.gold, max: 190 - w, shadow: 0 }) : '')
      + T(18, 94, own ? `${pay} Credits` : `${pay} Credits · ${kp}`, 19, { at: 'lm', col, max: 176, shadow: 0 }) + P(K.key(27, 11), 201, 78, 27, 11, 3) + T(242, 94, 'DUEL', 20, { at: 'mm', max: 72, shadow: 0 }), `side:${side}`, `Duel ${c.name}`); }
  const h = hard ? 109 : 92, x = dx < 195 ? 5 : 235, y = Math.max(66, top - y0 - h - 9), [f, ...l] = c.name.split(' '), e = hard ? 17 : 0, w = K.wide(K.tr(tag), 11) + 10;
  return box(x, y, 150, h, P(K.frame(150, h, 1), 0, 0, 150, h, 1) + face(c, 2, 2, 64, 60, 64) + rect(66, 2, 1, 60, COL.gold) + rect(2, 62, 146, 1, '#844e30') + T(107.5, 11, f, 14, { at: 'mm', max: 76, shadow: 0 }) + T(107.5, 26, l.join(' '), 14, { at: 'mm', max: 76, shadow: 0 }) + chip(107.5 - w / 2, 41, tag, 1, tc, 11)
    + (hard ? rect(2, 63, 146, 16, '#5c182c') + T(75, 71, tw[1], 12, { at: 'mm', col: '#ffe296', max: 138, shadow: 0 }) + rect(2, 79, 146, 1, '#844e30') : '') + T(8, 71 + e, `${pay} Credits`, 12, { at: 'lm', col, max: 84, shadow: 0 }) + (own ? '' : T(8, 83 + e, `Keep ${kp}`, 11, { at: 'lm', col: hard ? COL.gold : '#d6c8de', max: 84, medium: 1, shadow: 0 })) + P(K.key(54, 22), 93, 66 + e, 54, 22, 1) + T(120, 77 + e, 'DUEL', 14, { at: 'mm', max: 48, shadow: 0 }), `side:${side}`, `Duel ${c.name}`);
}
function placeSign(x, y, t, b, v, sub) {   // a stop or a boss. x: the sign's middle
  const m = L.m, z = Z(), w = m ? sub ? 164 : 128 : sub ? 130 : 87, h = m ? sub ? 98 : 62 : sub ? 52 : 31, W_ = w * z, X = Math.round(Math.min((m ? 385 : 1905) - W_, Math.max(m ? 5 : 15, x - W_ / 2))), c = W_ / 2, bw = m ? sub ? 140 : 106 : sub ? 100 : 66, bh = m ? sub ? 32 : 24 : sub ? 18 : 13, by = m ? sub ? 58 : 32 : sub ? 90 : 45;
  return box(X, Math.round(y), W_, h * z, P(K.frame(w, h, 1), 0, 0, w, h, z) + T(c, m ? sub ? 21 : 17 : sub ? 30 : 24, t, m ? sub ? 20 : 16 : sub ? 34 : 24, { at: 'mm', max: W_ - (m ? 8 : 30), shadow: 0 }) + (sub ? T(c, m ? 42 : 66, sub, m ? 14 : 22, { at: 'mm', col: COL.gold, shadow: 0 }) : '') + P(K.key(bw, bh), c - bw * z / 2, by, bw, bh, z) + T(c, by + bh * z / 2, b, m ? sub ? 17 : 14 : sub ? 27 : 21, { at: 'mm', shadow: 0 }), v, `${t}: ${b}`);
}
const plate = (a, b) => L.m ? P(K.frame(250, 66), 70, L.H - 74, 250, 66, 1) + T(195, L.H - 49, a, 26, { at: 'mm' }) + T(195, L.H - 25, b, 14, { at: 'mm', max: 233, medium: 1 }) : P(K.frame(120, 38), 780, 930, 120, 38, 3) + T(960, 970, a, 38, { at: 'mm' }) + T(960, 1010, b, 22, { at: 'mm', max: 330, medium: 1 });
function mapView(run) {
  const st = stageOf(run), ks = stopKeys(run), x = RUN.way(run)[run.stop], y0 = SC.cam, m = L.m, first = !Object.keys(run.done || {}).length; let h = '';
  if (x.d === -1) { C.pair(run, run.stop); const only = run.lock?.[run.stop] ? RUN.sideAt(run, run.stop) : null; ks.forEach((k, i) => { if (only == null || only === i) h += personSign(run, RC.person(run, run.stop, i), i, k, st, y0); });
    return [h, only == null ? plate(first ? 'Where to first?' : 'Where to next?', 'Pick who to duel.') : plate('Rematch', `${RC.shortName(RC.person(run, run.stop))} is waiting for you.`)]; }
  if (x.boss) { const [, , , , , dx, dy] = bld(st, ks[0]); return [placeSign(dx * Z(), m ? dy - y0 - 2 : Math.min(890, dy * 3 - y0 - 60), C.cast(run, run.stop).name, 'DUEL', 'side:0', 'Boss · Best of 3'), '']; }
  for (const k of ks) { const [, x0, top, , , dx, dy] = bld(st, k), r = k === 'rest', t = r ? REST[st] : k === 'arcade' ? 'Arcade' : run.start === 'own' ? 'Between Duels' : 'Card Shop', v = r ? 'stop' : `stop:${k === 'arcade' ? 'arcade' : 'shop'}`; h += m ? placeSign(r ? x0 - 78 : dx, top - y0 + (r ? 52 : -71), t, r ? 'STOP HERE' : 'GO IN', v) : placeSign(dx * 3, dy * 3 - y0 + (r ? 4 : -2), t, r ? 'STOP HERE' : 'GO IN', v); }
  return [h, ks[0] === 'rest' ? plate('Rest stop', 'One free pick before the boss.') : plate('Where to next?', 'Pick one of the two.')];
}

/* ---------- what is on screen ---------- */
const lit = run => { const x = RUN.way(run)[run.stop], ks = stopKeys(run); return x.d === -1 && run.lock?.[run.stop] ? [ks[RUN.sideAt(run, run.stop)]] : ks; };
const DRAWS = {};   // the other screens: rooms, the setup board, stops (added by road-rooms.js and road-board.js)
const ACTS = {}; export const screens = o => Object.assign(DRAWS, o), acts = o => Object.assign(ACTS, o);
const seen = k => { try { return localStorage.getItem('lrplay:rn:' + k); } catch { return 1; } }, mark = k => { try { localStorage.setItem('lrplay:rn:' + k, 1); } catch { /* storage off */ } };
export const takes = (scr, run, v) => scr === 'edit' ? v.eback === 'cutdone' && !!run?.rn : scr === 'map' ? !!run?.rn : !!DRAWS[scr] && (['setup', 'theme', 'starter'].includes(scr) ? C.on : !!run?.rn);
const scrOf = v => v.scr === 'setup' && S.hello != null ? 'hello' : v.scr;
export function draw() {
  if (busy && root && !root.isConnected) { root = null; SC = {}; busy = again = false; skip = null; S.at = S.menu = S.hello = null; S.turn = null; TIP = null; }   // left in the middle of a move: start clean, or the screen stays locked
  if (busy) { again = true; return; } again = false; const v = C.V(), run = v.fmt && !['setup', 'theme', 'starter'].includes(v.scr) ? C.load(v.fmt) : null, was = root?.isConnected ? S.at : null; if (!mount()) return; tip(null);
  if (v.scr === 'setup' && (S.film || !was && !seen('open'))) return film(!!was);
  const scr = scrOf(v), D = DRAWS[scr], kind = scr === 'map' ? 'map' : D.room ? 'room' : D.kind || 'board', at = { kind, stop: run?.stop, k: run && kind === 'room' ? lit(run)[0] : S.at?.k, run: run?.gxId, sub: D?.sub?.(run, v) };
  /* moving to another place takes you there: doors into a room, the road from one stop to the next, a bus between two stages, a fade everywhere else */
  if (v.door) { const d = v.door; v.door = null; S.at = at; return arrive(d); }
  if (kind === 'stage' && v.stg && run.rode !== v.stg) { S.at = at; run.rode = v.stg; RUN.save(run); return bus(run, v.stg - 1); }
  if (was && was.kind !== kind) { S.at = at; if (kind === 'map' && was.kind !== 'stage' && was.kind !== 'board' && was.stop != null && was.k && RUN.way(run)[was.stop]?.stage === stageOf(run)) return leave(run, was); if (kind === 'map' && was.kind === 'board' && was.stop != null && was.k && was.stop !== run.stop && RUN.way(run)[was.stop]?.stage === stageOf(run)) return leave(run, was); if (kind === 'map' && was.kind === 'stage') return step(async () => { root.querySelector('.zo').innerHTML = ''; await toMap(run); }); if (was.kind === 'hello' || kind === 'hello') return step(() => doors(0, async () => show())); return step(() => fade(async () => { if (D?.pics) await ready(D.pics(run, v)); show(); })); }
  if (was && was.sub !== at.sub) { S.at = at; return step(() => fade(async () => { if (D?.pics) await ready(D.pics(run, v)); show(); })); }
  S.at = at; show();
}
const toMap = async run => { const st = stageOf(run); street(st); await ready([mapName(st), idName(st)]); await glide(SC.cam ?? -R_().maps[MAPS[st]].sky * Z(), viewY(st, stopKeys(run)), 4600); };
/* a notice about the last screen does not follow you to the next one. One raised by the very tap that brought you here stays */
const stale = () => { for (const e of document.querySelectorAll('.pn.toast')) if ((BORN.get(e) || 0) < TAP) e.remove(); }, BORN = new WeakMap(); let TAP = 0;
const show = () => { if (!root?.isConnected) return;
  if (S.shown !== scrOf(C.V())) stale(); const v = C.V(), scr = scrOf(v), run = v.fmt && !['setup', 'theme', 'starter', 'hello'].includes(scr) ? C.load(v.fmt) : null; let keep = root.querySelector('.rsc'), live = null; const top = keep && S.shown === scr ? keep.scrollTop : 0; S.shown = scr;
  root.dataset.scr = scr; root.classList.remove('dim');
  if (scr === 'map') { const st = stageOf(run), ks = stopKeys(run); street(st);
    if (!pic(mapName(st)).done || !pic(idName(st)).done) { paint(viewY(st, ks)); ready([mapName(st), idName(st)]).then(() => root && !busy && C.V().scr === 'map' && draw()); return; }
    SC.lit = []; SC.look = false; FLY++; paint(viewY(st, ks)); glows(st, lit(run)); const [signs, pl] = mapView(run); root.querySelector('.zo').innerHTML = `<div class="zs">${signs}</div><div class="zp"></div>`; const zp = root.querySelector('.zp'); zp.home = pl + lookKey(0); zp.dataset.k = 'home'; zp.innerHTML = zp.home; }
  else { const o = DRAWS[scr](run, v); live = o.run || run; root.querySelector('.zg').innerHTML = ''; if (o.dim) root.classList.add('dim'); if (o.street != null) { street(o.street); SC.lit = []; paint(o.cam); } else if (o.key !== SC.key) { SC = { key: o.key }; root.querySelector('.zb').innerHTML = o.back; } root.querySelector('.zo').innerHTML = o.html; S.say = o.say; o.after?.(root); keep = root.querySelector('.rsc'); if (keep) keep.scrollTop = top; }
  root.querySelector('.zt').innerHTML = run && (scr === 'map' || (typeof DRAWS[scr]?.bar === 'function' ? DRAWS[scr].bar(run, v) : DRAWS[scr]?.bar)) ? bar(live || run) : ''; host().dataset.screen = scr; speak(v); if (!busy) tips(run, v);
};
/* ---------- the opening: one road from the Locals up to Nationals, by day, dusk and night. Then the name of the road ---------- */
const soft = (x, q) => { const v = 1 / (1 - q); return x < q ? v * x * x / (2 * q) : x > 1 - q ? 1 - v * (1 - x) ** 2 / (2 * q) : v * (x - q / 2); };
/* every new run starts here (Zack, 2026-12-28: "whenever you start a new run ... it should start you from the intro animation"): PLAY on the menu with no run going, and New run */
function film(from) {
  S.film = 0; S.at = { kind: 'film' }; const me = root; return step(async () => { let turned = false, title = calm(); S.turn = () => { turned = true; skip?.(); };   // turned or resized: straight to the title, laid out again
   for (;; from = false) { if (turned) { turned = false; title = true; layout(); }
    const name = `open-${V()}.webp`, words = ['road', 'to', 'nat'].map(k => `word-${k}-${V()}.webp`); const o = root.querySelector('.zo'), set = async () => { root.classList.remove('dim'); root.querySelector('.zg').innerHTML = ''; street(0); SC.key = 'film'; SC.img = name; SC.sky = 0; root.querySelector('.zt').innerHTML = ''; o.innerHTML = ''; await ready([name, ...words]); G.S.music('rn_title'); if (from) paint(0); }; if (from) await fade(set); else await set();
    const tag = t => { const m = L.m, w = K.wide(K.tr(t), m ? 14 : 23, 1) + 22 * (m ? 1 : 1.6); return `<div class="tapme" style="left:${m ? 195 - w / 2 : 1890 - w}px;top:${m ? L.H - 53 : 1023}px;width:${w}px;height:${m ? 26 : 42}px;font-size:${m ? 14 : 23}px">${t}</div>`; };
    const h = pic(name).i.naturalHeight * Z() - L.H, t0 = performance.now(); let done = title || turned || !pic(name).i.naturalHeight; skip = () => { done = true; }; o.innerHTML = tag(press() + ' to skip');
    for (;;) { const f = done ? 1 : Math.min(1, (performance.now() - t0) / 12400); paint(h * (1 - soft(f, .14))); if (f >= 1) break; await frame(); if (root !== me || !SC.x) return; } mark('open'); if (turned) continue; title = true;
    const z = Z(), [a, b, c] = words.map(n => pic(n).i), x0 = (AW() - c.naturalWidth) / 2, y0 = L.m ? 40 : 4, x1 = (AW() - a.naturalWidth - b.naturalWidth - 4) / 2, put = (n, i, x, y, d) => `<img class="drop" src="${url(n)}" style="left:${x * z}px;top:${y * z}px;width:${i.naturalWidth * z}px;height:${i.naturalHeight * z}px;animation-delay:${d}s" alt="">`;
    o.innerHTML = put(words[0], a, x1, y0, 0) + put(words[1], b, x1 + a.naturalWidth + 4, y0, .14) + put(words[2], c, x0, y0 + a.naturalHeight - 6, .32); skip = null; await sleep(calm() ? 0 : 700); if (root !== me) return; if (!turned) o.insertAdjacentHTML('beforeend', tag(press() + ' to start'));   // the words only show once a tap works (2026-12-28)
    if (!turned) await new Promise(q => { skip = q; }); if (root !== me) return; skip = null; if (!turned) break; }
    S.turn = null; S.hello = 0; await doors(0, async () => { S.at = { kind: 'hello' }; await ready([`room-locals-${V()}.webp`, `front-locals-${V()}.webp`]); show(); }); });
}
/* ---------- the bus to the next stage, then that stage's card ---------- */
function bus(run, r) {
  return step(async () => { const q = await C.ride(run, r); const st = r + 1; if (q) { await fade(async () => { root.querySelector('.zt').innerHTML = ''; root.querySelector('.zo').innerHTML = ''; root.querySelector('.zg').innerHTML = ''; root.querySelector('.zb').replaceChildren(q.el); SC = { key: 'bus' }; }); await q.run(); } await doors(st, async () => { G.S.music(C.music()); await ready([mapName(st), idName(st)]); show(); }); });
}
/* ---------- Kari: a line and a light on what she means, once each ---------- */
const MEET = { oppLp: n => `${n} starts at 10000 Life Points. Plan for a long duel.`, hand4: () => 'You start with 4 cards this time. Make each one count.', oppHand6: n => `${n} starts with 6 cards. Expect a strong first turn.`, lowLp: () => 'You both start at 4000 Life Points. This one can end fast.' };
const BOSSL = ["That's my boss. Beat him and I'll never hear the end of it.", 'Mirai has won this mall two years running. Best of 3, so your Side Deck matters.', 'This is it. Center stage, best of 3, and everything you built on the way here.'];
const STARTL = { 1: "You beat Tetsu! Welcome to Regionals. Mirai's waiting for you at Riverside Mall.", 2: 'This is Nationals. Four duels left, and the last one is on center stage.' };
let TIP = null;
const boxOf = el => { let x = 0, y = 0, e = el; while (e && e !== root) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; } return [x, y, el.offsetWidth, el.offsetHeight]; };
const near = (st, k) => { const [, x0, y0, x1, y1] = bld(st, k), p = Z(), q = 5 * p; return [x0 * p - q, y0 * p - SC.cam - q, (x1 - x0) * p + 2 * q, (y1 - y0) * p + 2 * q]; };
function tips(run, v) {
  if (!run || !C.kari() || !root) return; const m = L.m, st = stageOf(run), x = RUN.way(run)[run.stop], barB = m ? [8, 10, 384, 66] : [15, 15, 510, 108], menuB = m ? [8, 10, 64, 66] : [15, 15, 111, 108], signs = () => [...root.querySelectorAll('.zo [data-v^="side:"],.zo [data-v^="stop"]')].map(e => { const [a, b, c, d] = boxOf(e); return [a - 9, b - 9, c + 18, d + 18]; });
  const once = (k, l) => { if (seen(k)) return false; tip(l.map((q, i) => ({ pips: l.length > 1 ? [i, l.length] : null, ...q })), () => mark(k)); return true; };
  if (v.scr === 'map') { if (st && run.kst !== st) { run.kst = st; RUN.save(run); return tip([{ t: STARTL[st] }]); }
    if (x.d === -1 && !run.lock?.[run.stop]) { const h = RUN.pairOf(run, run.stop)?.hard; if (once('map', [{ t: 'This is the map. The buildings that glow are where you can go next. Pick one.', holes: [...lit(run).map(k => near(st, k)), ...signs()], b: 'NEXT' }, { t: `One of the two is always a hard duel. Something is against you, but a win pays ${payOf(run, 1)} Credits${run.start === 'own' ? '' : ' and you keep 2 cards'}.`, holes: signs().filter((_, i) => i === h), b: 'NEXT' }, { t: "Up here you can see which duel you're on, your lives and your Credits. Your deck is in the menu.", holes: [barB] }])) return; }
    if (x.alt && once('fork', [{ t: `${run.start === 'own' ? 'Between Duels or Arcade? Between Duels is a break where you can scout' : 'Card Shop or Arcade? The Card Shop is the safe spend'}. The Arcade is riskier: bet Credits, win Arcade Coins, and trade them for ${run.start === 'own' ? 'prizes' : 'cards the shop never sells'}.`, holes: [...lit(run).map(k => near(st, k)), ...signs()] }])) return;
    if (x.s === 'rest' && once('rest', [{ t: 'Last stop before the boss. You get one thing here for free.', holes: signs() }])) return; if (x.boss && !run.lock?.[run.stop] && once('boss' + st, [{ t: BOSSL[st], holes: signs() }])) return;
    if (run.start !== 'own' && run.done[0] && !x.boss && once('side', [{ t: "Your deck isn't locked in. Open the menu any time on the map to swap cards with your Side Deck.", holes: [menuB] }])) return; return; }
  if (v.scr === 'intro' && RUN.hardAt(run, run.stop) && !run.match) { const w = RUN.pairOf(run, run.stop)?.tw; if (MEET[w]) once('meet', [{ t: MEET[w](RC.shortName(C.cast(run, run.stop))), top: m ? 205 : 470 }]); return; }
  if (v.scr === 'prize' && RUN.hardAt(run, run.stop) && run.start !== 'own') return once('prize', [{ t: 'You won a hard duel, so you keep 2 cards this time.', top: m ? 180 : 400, over: 1 }]); if (v.scr === 'lost' && !v.chance && run.lives > 1) return once('life', [{ t: "One life down. Shake it off, the next duel's a fresh start.", top: m ? 180 : 400, over: 1 }]);
}
function tip(l, then) {
  root?.querySelector('.kt')?.remove(); TIP = null; if (!l?.length) return; const [q, ...rest] = l, m = L.m, s = m ? 17 : 27, lh = m ? 24 : 37, tx = K.wrap(q.t, s, m ? 266 : 650), z = Z(), W0 = m ? 366 : 292, H0 = m ? Math.max(86, 34 + 24 * tx.length + 46) : Math.ceil(Math.max(66, (76 + 37 * tx.length + 66) / 3)), h = H0 * z, x = m ? 12 : q.over ? 726 : 960 - 438, k = m ? 1 : 2; let y = L.H - h - (m ? 14 : 30);
  if (q.top != null) y = q.over && m ? Math.max(66, low(372) - h - 8) : Math.min(y, q.top); else if (q.holes?.some(b => b[1] + b[3] > y && b[1] < y + h && b[0] < x + W0 * z && b[0] + b[2] > x)) { const up = Math.min(...q.holes.map(b => b[1])), lo = Math.max(...q.holes.map(b => b[1] + b[3])); y = up > h + (m ? 84 : 130) ? up - h - 14 : lo + h + 14 < L.H ? lo + 14 : m ? 74 : 120;
    if (y === (m ? 74 : 120)) { const lap = t => q.holes.reduce((n, b) => n + Math.max(0, Math.min(t + h, b[1] + b[3]) - Math.max(t, b[1])), 0), end = L.H - h - 14; if (lap(end) < lap(y)) y = end; } }   // no room above or below: the side that hides less of what she points at
  const e = Math.max(3000, L.side), d = document.createElement('div'); d.className = 'kt'; const hole = q.holes || [], all_ = `x="${-e}" y="-400" width="${W() + 2 * e}" height="${L.H + 800}"`, box_ = o => hole.map(b => `<rect x="${b[0]}" y="${b[1]}" width="${b[2]}" height="${b[3]}" ${o}/>`).join('');   // a mask, so a building and the sign on its doorstep share one light and one outline
  d.innerHTML = `${hole.length ? `<svg viewBox="0 0 ${W()} ${L.H}" style="width:${W()}px;height:${L.H}px"><mask id="kth" maskUnits="userSpaceOnUse" ${all_}><rect ${all_} fill="#fff"/>${box_('fill="#000"')}</mask><g mask="url(#kth)"><rect ${all_} fill="rgba(14,8,26,.6)"/>${box_(`fill="none" stroke="#ffce5a" stroke-width="${m ? 4 : 10}"`)}</g></svg>` : ''}<div class="kb" style="left:${x}px;top:${y}px;width:${W0 * z}px;height:${h}px">${P(K.frame(W0, H0), 0, 0, W0, H0, z)}${face({ name: 'Kari', portrait: 'assets/road/faces/kari.png' }, m ? 9 : 24, m ? 9 : 24, m ? 68 : 136, m ? 68 : 136, m ? 68 : 136)}${T(m ? 86 : 184, m ? 7 : 22, 'Kari', m ? 15 : 25, { col: COL.gold, shadow: 0 })}${tx.map((a, i) => T(m ? 86 : 184, (m ? 28 : 60) + lh * i, a, s, { cls: 'ksay', shadow: 0 })).join('')}${q.pips ? Array.from({ length: q.pips[1] }, (_, j) => rect((m ? 86 : 184) + j * 7 * k * 1.5, h - (m ? 26 : 42), 6 * k, 6 * k, '#1a0e24') + rect((m ? 86 : 184) + j * 7 * k * 1.5 + k, h - (m ? 26 : 42) + k, 4 * k, 4 * k, j === q.pips[0] ? COL.gold : '#6e5c78')).join('') : ''}<button type="button" class="rx" data-kt style="right:${m ? 9 : 24}px;top:${h - (m ? 41 : 72)}px;width:${m ? 104 : 186}px;height:${m ? 32 : 51}px">${P(K.key(m ? 104 : 62, m ? 32 : 17), 0, 0, m ? 104 : 62, m ? 32 : 17, z)}${T(m ? 52 : 93, m ? 16 : 25, q.b || 'GOT IT', m ? 15 : 24, { at: 'mm', shadow: 0 })}</button></div>`;
  root.append(d); const el = [...d.querySelectorAll('.ksay')], all = tx.join(''); let n = 0, at = 0, heard = 0; const put = () => { let c = n; el.forEach((g, i) => { const a = Math.max(0, Math.min(tx[i].length, c)); g.innerHTML = esc(tx[i].slice(0, a)) + (a < tx[i].length ? `<i style="opacity:0">${esc(tx[i].slice(a))}</i>` : ''); c -= tx[i].length; }); };
  const me = TIP = { next() { if (n < all.length) { n = all.length; put(); return; } snd('click'); then?.(); then = null; if (rest.length) tip(rest); else tip(null); } }; if (calm()) { n = all.length; put(); return; } put();
  requestAnimationFrame(function go(now) { if (TIP !== me || n >= all.length) return; at ||= now; while (now >= at && n < all.length) { const c = all[n++]; if (c.trim() && heard++ % 2 === 0) snd('type'); at = Math.max(at, now - 60) + (/[.?!,]/.test(c) ? 170 : 21); } put(); requestAnimationFrame(go); });
}
/* ---------- the menu: everything that is not the road itself ---------- */
function menu() {
  const run = C.load(C.V().fmt), scr = C.V().scr, m = L.m, on = scr === 'map', perks = (run.upgrades || []).map(k => RUN.UPGRADES[k][0] + (k === 'chance' && run.chanceUsed ? ' (used)' : '')), can = !run.over && !run.champion;
  const l = [['menu', 'BACK TO THE RUN', 1], ...(can && scr !== 'reveal' ? [['m:seedeck', on ? 'YOUR DECK AND SIDE DECK' : 'SEE YOUR DECK']] : []), ...(on && run.back ? [['m:stopback', 'BACK TO THE LAST STOP']] : []), ['panel:pu', 'POWER-UPS AND PERKS'], ['m:settings', 'SETTINGS'], ['m:report', 'REPORT A PROBLEM'], ...(on || scr === 'stop' ? [['m:pause', 'PAUSE RUN AND GO HOME']] : []), ...(can ? [['m:giveup', 'END THIS RUN']] : [])], w = m ? 330 : 200, h = m ? 44 : 24, g = m ? 52 : 86, z = Z(), H0 = l.length * g + (m ? 96 : 150);
  panel(`Duel ${C.duelNo(run)} of 10`, `${C.fmtN(run.fmt)} · ${C.LVN[run.level]} · ${run.bo === 3 ? 'Best of 3' : 'Single duels'}`, l.map(([v, t, r], i) => B(v, t, 0, i * g, w, h, z, m ? 16 : 26, { red: r ? 1 : 0 })).join(''), w * z, l.length * g - (m ? 8 : 14)); void H0; void perks;
}
function panel(a, b, html, w, h) { const m = L.m, z = Z(), pw = Math.round((w + (m ? 28 : 90)) / z), hh = Math.min(h, L.H - (m ? 120 : 260)), ph = Math.round((hh + (m ? 84 : 170)) / z), x = (W() - pw * z) / 2, y = Math.round((L.H - ph * z) / 2), t = root.querySelector('.top'); t.hidden = false; t.innerHTML = `<div class="shade" data-v="menu0"></div><div class="rx" style="left:${x}px;top:${y}px;width:${pw * z}px;height:${ph * z}px">${P(K.frame(pw, ph), 0, 0, pw, ph, z)}${T(pw * z / 2, m ? 26 : 48, a, m ? 22 : 40, { at: 'mm', col: COL.gold, max: w })}${T(pw * z / 2, m ? 50 : 92, b, m ? 13 : 22, { at: 'mm', medium: 1, col: COL.dim, max: w })}<div class="rsc" style="left:${(pw * z - w) / 2}px;top:${m ? 70 : 128}px;width:${w}px;height:${hh}px">${html}</div></div>`; S.menu = 1; }
const shut = () => { const t = root?.querySelector('.top'); if (t) { t.hidden = true; t.innerHTML = ''; } S.menu = null; };
function powers() {   // what you hold, what is on, and what works against you
  const run = C.load(C.V().fmt), m = L.m, w = m ? 330 : 780, room = C.V().scr === 'intro', l = [], q = C.powers(run); let y = 0, h = ''; const rowH = m ? 58 : 96;
  for (const [k, n, tx, st, can] of q) { const c = st ? COL.gold2 : COL.cream; h += `<${can && room ? `button type="button" data-v="pw:${k}" aria-label="${esc(n)}"` : 'div'} class="rx" style="left:0;top:${y}px;width:${w}px;height:${rowH - (m ? 6 : 12)}px">${P(K.tile(w / Z(), Math.floor((rowH - (m ? 6 : 12)) / Z()), st === 'ON' ? 1 : 0), 0, 0, w / Z(), Math.floor((rowH - (m ? 6 : 12)) / Z()), Z())}${T(m ? 10 : 24, m ? 6 : 12, n, m ? 15 : 26, { col: c, max: w * .68, shadow: 0 })}${T(w - (m ? 10 : 24), m ? 7 : 14, st || (can && room ? L.m ? 'TAP TO USE' : 'CLICK TO USE' : ''), m ? 12 : 20, { at: 'r', col: COL.gold, shadow: 0 })}${T(m ? 10 : 24, m ? 28 : 48, tx, m ? 12 : 20, { medium: 1, col: COL.dim, max: w - (m ? 20 : 48), shadow: 0 })}</${can && room ? 'button' : 'div'}>`; y += rowH; } void l;
  if (!q.length) { h = T(w / 2, m ? 40 : 60, 'Nothing yet.', m ? 18 : 30, { at: 'mm' }) + T(w / 2, m ? 66 : 104, 'Perks come after duels 1 and 3. Power-ups come from the Arcade.', m ? 12 : 21, { at: 'mm', medium: 1, col: COL.dim, max: w }); y = m ? 90 : 140; }
  panel('Power-ups and perks', room ? 'Turn them on here, before the duel.' : 'You turn power-ups on in the room, before a duel.', h + B('menu0', 'DONE', (w - (m ? 200 : 390)) / 2, y + (m ? 4 : 12), m ? 200 : 130, m ? 44 : 24, Z(), m ? 16 : 26, { red: 1 }), w, y + (m ? 52 : 90));
}
const host = () => root.parentElement;
function click(e) {
  if (!busy) TAP = performance.now();
  if (HELD) { HELD = 0; return; } if (MOVED) { MOVED = 0; return; } if (busy) { skip?.(); return; } if (TIP) return TIP.next(); if (S.typing) { S.typing(); if (!e.target.closest('[data-v]')) return; }
  const b = e.target.closest('[data-v]'); if (!b || b.disabled || !root.contains(b)) return; const v = b.dataset.v, [k, x, y] = v.split(':'), run = C.V().fmt ? C.load(C.V().fmt) : null;
  if (k === 'menu' || k === 'menu0') { snd('click'); return S.menu ? shut() : menu(); } if (k === 'panel') { snd('click'); return powers(); } if (k === 'pw') { C.act('pu:' + x); shut(); return powers(); }
  if (k === 'look') return lookBtn(); if (k === 'm') { shut(); return x === 'report' ? G.report?.() : C.act(x); }
  if (k === 'side') return goTo(run, +x); if (k === 'stop') return stopAt(run, x); if (k === 'read') return G.cardZoomRead(run?.fmt || C.V().set?.fmt, x); if (ACTS[k]) return ACTS[k](x, y); if (!k) return; C.act(v);
}
/* a right-click or a held finger reads any card, wherever a tap already does something else */
let HELD = 0, hold = 0;
const readAt = e => { const b = e.target.closest?.('[data-id]'); if (!b || busy || TIP) return false; G.cardZoomRead((C.V().fmt && C.load(C.V().fmt)?.fmt) || C.V().set?.fmt, b.dataset.id); return true; };
function listen() { lookers(); root.addEventListener('click', click); root.addEventListener('contextmenu', e => { if (e.target.closest('[data-id]')) { e.preventDefault(); if (e.pointerType !== 'touch') readAt(e); } }); root.addEventListener('pointerdown', e => { clearTimeout(hold); HELD = 0; if (e.pointerType === 'touch') hold = setTimeout(() => { if (readAt(e)) HELD = 1; }, 480); }); for (const k of ['pointerup', 'pointercancel', 'pointermove']) root.addEventListener(k, e => { if (k !== 'pointermove' || Math.abs(e.movementX) + Math.abs(e.movementY) > 6) clearTimeout(hold); }); }
function goTo(run, side) {
  const x = RUN.way(run)[run.stop]; if (x.d === -1 && !run.lock?.[run.stop]) { RUN.meetSide(run, run.stop, side); RUN.save(run); } const st = stageOf(run), ks = stopKeys(run), k = ks[x.d === -1 ? RUN.sideAt(run, run.stop) ?? side : 0];
  snd('click'); return step(async () => { await come(run); await quiet(); await walk(st, path(st, ks, k), SC.cam); await doors(st, async () => { C.meet(run); show();S.at = { kind: 'room', stop: run.stop, k, run: run.gxId }; }); });
}
function stopAt(run, kind) {
  const st = stageOf(run), ks = stopKeys(run), k = kind ? kind === 'arcade' ? 'arcade' : 'cshop' : 'rest'; if (kind && run.pick?.[run.stop] !== kind && run.inStop !== run.stop && !RUN.choose(run, kind)) return;
  snd('click'); return step(async () => { await come(run); await quiet(); await walk(st, path(st, ks, k), SC.cam); S.at = { kind: 'stop', stop: run.stop, k, run: run.gxId }; await ready(DRAWS.stop.pics(run, { kind: kind || 'rest' })); await doors(st, async () => { C.enter(run); const v = C.V(); if (DRAWS[v.scr]) { S.at.sub = DRAWS[v.scr].sub?.(run, v); show(); } }); });
}
/* out of a door and on to the next stop: the camera walks there with you */
function leave(run, was) {
  const i = was.stop, st = stageOf(run, i), ks = stopKeys(run, i), k = ks.includes(was.k) ? was.k : ks[0];
  return step(async () => { await doors(st, async () => { street(st); root.querySelector('.zo').innerHTML = ''; root.querySelector('.zt').innerHTML = bar(run); await ready([mapName(st), idName(st)]); paint(viewY(st, ks)); });
    if (run.stop !== i) { const ks2 = stopKeys(run); await walk(st, onward(st, ks, k, ks2), viewY(st, ks2)); } });
}
/* back from a duel: the doors stand shut with the result on them, then open on the room */
async function arrive({ win, sub }) {
  return step(async () => { const run = C.load(C.V().fmt), st = stageOf(run), n = `door-${st}-${V()}.webp`; await ready([n]); const d = root.querySelector('.dr'), m = L.m; d.style.transition = 'none'; hang(st); d.classList.add('shut', 'now');
    const w = m ? 270 : 180, h = m ? sub ? 84 : 62 : sub ? 56 : 42, z = Z(), p = document.createElement('div'); p.className = 'res'; p.innerHTML = P(K.frame(w, h), 0, 0, w, h, z) + T(w * z / 2, m ? 31 : 63, win ? 'YOU WIN' : 'YOU LOSE', m ? 30 : 64, { at: 'mm', col: win ? COL.gold : COL.lose }) + (sub ? T(w * z / 2, m ? 62 : 122, sub, m ? 17 : 28, { at: 'mm', medium: 1 }) : ''); p.style.cssText = `left:${W() / 2 - w * z / 2}px;top:${L.H / 2 - h * z / 2}px;width:${w * z}px;height:${h * z}px`; root.append(p);
    for (const e of document.querySelectorAll('.pn.toast')) e.remove(); show(); snd(win ? 'win' : 'lose'); let done = false; skip = () => { done = true; }; for (let t = 0; t < 14 && !done; t++) await sleep(100); skip = null; p.remove(); d.classList.remove('now'); void d.offsetWidth; d.classList.remove('shut'); await sleep(450); });
}
/* what a person says is typed out once, with a sound every second letter. A tap shows the rest */
let TYPE = 0;
function speak() {
  const el = [...root.querySelectorAll('.say')], id = S.say; if (!el.length) return; if (S.said === id || calm()) return; const t = el.map(e => e.dataset.say), me = ++TYPE; let n = 0, next = 0, heard = 0, all = t.join('').length;
  const put = () => { let k = n; el.forEach((e, i) => { const q = t[i], a = Math.max(0, Math.min(q.length, k)); e.innerHTML = esc(q.slice(0, a)) + (a < q.length ? `<i style="opacity:0">${esc(q.slice(a))}</i>` : ''); k -= q.length; }); }; put(); S.typing = () => { n = all; put(); S.said = id; TYPE++; S.typing = null; };
  const tick = now => { if (me !== TYPE || !el[0].isConnected) return; if (busy) next = now + 160; else while (now >= next && n < all) { const c = t.join('')[n++]; if (c.trim() && heard++ % 2 === 0) snd('type'); next = Math.max(next, now - 60) + (/[.?!,]/.test(c) && n < all ? 170 : 21); } put(); if (n >= all) { S.said = id; S.typing = null; return; } requestAnimationFrame(tick); }; requestAnimationFrame(tick);
}
export const api = { get L() { return L; }, V, W, Z, low, url, pic, ready, step, onSkip: f => { skip = f; }, bar, doors, fade, glide, sleep, snd, calm, box, rect, face, chip, street, paint, viewY, stageOf, mapName, TW, STAGE, MAPS, REST, root: () => root, busy: () => busy, draw: () => draw() };
export function mountRoad(core) {
  C = core; G = core.G; if (core.on) { new MutationObserver(l => { for (const r of l) for (const e of r.addedNodes) if (e.classList?.contains('toast')) BORN.set(e, performance.now()); }).observe(document.getElementById('stage'), { childList: true }); pic('faces/kari.png'); const again_ = () => { K.remeasure(); if (root?.isConnected && !busy && G.cur() === 'gauntlet') draw(); }; document.fonts?.addEventListener?.('loadingdone', e => { if ([...(e.fontfaces || [])].some(f => /Space Grotesk/.test(f.family))) again_(); }); document.fonts?.load('700 20px "Space Grotesk"').then(K.remeasure, () => {}); } if (core.on) K.trim(TRIM.map(n => `assets/adventure/${n}.webp`)).then(() => root?.isConnected && !busy && G.cur() === 'gauntlet' && draw()); let t = 0; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { if (root && root.isConnected && G.cur() === 'gauntlet') { if (!busy) draw(); else if (S.turn) S.turn(); else skip?.(); } }, 120); });   // a move in progress ends early, and its end draws the new size
  addEventListener('keydown', e => { if (!root?.isConnected || G.cur() !== 'gauntlet' || e.repeat || document.querySelector('.askd,#reportDlg,#sideScr,#czoom')) return; if (e.key === 'Escape') { if (G.closeDeckList()) e.stopImmediatePropagation(); else if (S.menu) { shut(); e.stopImmediatePropagation(); } else if (TIP) { TIP.next(); e.stopImmediatePropagation(); } else if (C.V().scr === 'map' && !busy) { menu(); e.stopImmediatePropagation(); } } else if ((e.key === 'Enter' || e.key === ' ') && (TIP || busy)) { e.preventDefault(); e.stopImmediatePropagation(); busy ? skip?.() : TIP.next(); } }, true);
  return { takes, draw, unmount, fresh: () => { S.film = 1; }, on: () => !!root?.isConnected, busy: () => busy };
}
