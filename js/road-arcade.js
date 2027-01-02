/* The Arcade's machines on the Road to Nationals, moving: a die that rolls, the wheel, the clock and its coin. Every part is a few flat shapes seen by the same camera
   as the finished picture and takes its tones from that picture, so at rest the machine is the picture itself. One small canvas, drawn only while something moves. */
const pi = Math.PI, cos = Math.cos, sin = Math.sin;
let D = null, AW = 640, AH = 360, PM = 640, HZ = 90; const EYE = 1.35, SETS = {};
const P3 = (x, y, z) => [AW / 2 + PM * x / y, HZ + PM * (EYE - z) / y], E = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
class Lay {   // a patch of the picture where each pixel holds the number of the part on top of it
  constructor(x0, y0, x1, y1) { this.x = x0; this.y = y0; this.w = x1 - x0; this.h = y1 - y0; this.a = new Uint8Array(this.w * this.h); }
  poly(p, id) { let lo = 1e9, hi = -1e9; for (const q of p) { lo = Math.min(lo, q[1]); hi = Math.max(hi, q[1]); } const n = p.length, a = Math.max(0, Math.ceil(lo - this.y - .5)), b = Math.min(this.h - 1, Math.floor(hi - this.y - .5));
    for (let r = a; r <= b; r++) { const y = r + this.y + .5, xs = []; for (let i = 0, j = n - 1; i < n; j = i++) { const A = p[i], B = p[j]; if ((A[1] > y) !== (B[1] > y)) xs.push((B[0] - A[0]) * (y - A[1]) / (B[1] - A[1]) + A[0]); } xs.sort((u, v) => u - v);
      for (let i = 0; i + 1 < xs.length; i += 2) { const s = Math.max(0, Math.ceil(xs[i] - this.x - .5)), e = Math.min(this.w - 1, Math.floor(xs[i + 1] - this.x - .5)); if (e >= s) this.a.fill(id, r * this.w + s, r * this.w + e + 1); } } }
  put(o, pal) { for (let r = 0; r < this.h; r++) { const y = r + this.y; if (y < 0 || y >= AH) continue; for (let c = 0; c < this.w; c++) { const i = this.a[r * this.w + c], x = c + this.x; if (!i || x < 0 || x >= AW) continue; const q = pal[i], k = (y * AW + x) * 4; if (q) { o[k] = q[0]; o[k + 1] = q[1]; o[k + 2] = q[2]; } } } return o; }
}
const cir = (x, z, r, n = 16) => Array.from({ length: n }, (_, w) => [x + cos(2 * pi * w / n) * r, z + sin(2 * pi * w / n) * r]);
function learn(l, o, n) { const c = Array.from({ length: n }, () => new Map()); for (let r = 0; r < l.h; r++) for (let q = 0; q < l.w; q++) { const i = l.a[r * l.w + q], x = q + l.x, y = r + l.y; if (!i || i >= n || x < 0 || y < 0 || x >= AW || y >= AH) continue; const k = (y * AW + x) * 4, v = o[k] << 16 | o[k + 1] << 8 | o[k + 2]; c[i].set(v, (c[i].get(v) || 0) + 1); } return c.map(m => { let b = 0, t = 0; for (const [v, k] of m) if (k > t) { t = k; b = v; } return [b >> 16, b >> 8 & 255, b & 255]; }); }
/* ---------- the wheel ---------- */
const WY = 4.1, ORD = [0, 4, 2, 1, 3, 2, 1, 4, 2, 1, 3, 2], ICO = ['star', 'moon', 'card', 'coin', 'skull', 'bolt', 'coin', 'mask', 'card', 'coin', 'skull', 'card'];
function wheel(an, flick = 0, lit = 0, own = 0) {
  const ph = D === 'phone', ZC = ph ? 1.30 : 1.19, R = ph ? .60 : .53, [cx, cy] = P3(0, WY, ZC), rr = PM * R / WY, L = new Lay(Math.trunc(cx - rr - 4), Math.max(0, Math.trunc(cy - rr - 22)), Math.trunc(cx + rr + 5), Math.trunc(cy + rr + 5)), W = (x, z, y = WY - .05) => P3(x, y, ZC + z), h = pi / 12;
  const swap = i => own && ICO[i] === 'card';
  ORD.forEach((k0, i) => { const k = swap(i) ? 1 : k0, a = pi / 2 - 2 * pi * i / 12 + an, p = [W(0, 0)]; for (let j = 0; j < 9; j++) { const q = a + h - 2 * h * j / 8; p.push(W(cos(q) * R, sin(q) * R)); } L.poly(p, i === lit - 1 ? 12 + k + 11 : 1 + k); });
  for (let i = 0; i < 12; i++) { const q = pi / 2 - 2 * pi * i / 12 + an + pi / 12; L.poly([[.1, -.007], [R, -.007], [R, .007], [.1, .007]].map(([r, e]) => W(cos(q) * r - sin(q) * e, sin(q) * r + cos(q) * e)), 6); }
  ICO.forEach((k0, i) => { const k = swap(i) ? 'coin' : k0, a = pi / 2 - 2 * pi * i / 12 + an, X = cos(a) * R * .68, Z = sin(a) * R * .68, u = R * .105, ro = a - pi / 2, p = (l, m) => L.poly(l.map(([x, z]) => W(X + (x * cos(ro) - z * sin(ro)) * u, Z + (x * sin(ro) + z * cos(ro)) * u)), m);
    if (k === 'star') p(Array.from({ length: 10 }, (_, j) => [cos(pi / 2 + pi * j / 5) * (j % 2 ? .52 : 1.25), sin(pi / 2 + pi * j / 5) * (j % 2 ? .52 : 1.25)]), 7);
    if (k === 'moon') { p(cir(0, 0, 1), 8); p(cir(.42, .2, .82), 5); }
    if (k === 'card') { p([[-.78, -1.1], [.78, -1.1], [.78, 1.1], [-.78, 1.1]], 9); p([[-.56, -.85], [.56, -.85], [.56, .85], [-.56, .85]], 10); p(cir(0, 0, .34, 10), 8); }
    if (k === 'coin') { p(cir(0, 0, 1), 11); p(cir(0, 0, .84), 8); p(cir(0, 0, .42, 10), 2); }
    if (k === 'skull') { p(cir(0, .25, .92), 9); p([[-.5, -1], [.5, -1], [.5, 0], [-.5, 0]], 9); for (const e of [-1, 1]) p(cir(e * .36, .15, .27, 8), 11); p([[-.07, -1], [.07, -1], [.07, -.62], [-.07, -.62]], 11); }
    if (k === 'bolt') p([[.25, 1.2], [-.75, -.15], [-.05, -.15], [-.3, -1.2], [.75, .25], [.05, .25]], 8);
    if (k === 'mask') { p([[-1.15, .5], [1.15, .5], [1, -.35], [.35, -.5], [0, -.15], [-.35, -.5], [-1, -.35]], 9); for (const e of [-1, 1]) p([[e * .75, .15], [e * .25, .05], [e * .3, -.15], [e * .7, -.1]], 11); } });
  L.poly(cir(0, 0, .155, 30).map(q => W(...q)), 17); L.poly(cir(0, 0, .12, 30).map(q => W(...q)), 18); L.poly(Array.from({ length: 10 }, (_, j) => W(cos(pi / 2 + pi * j / 5 + an) * (j % 2 ? .04 : .095), sin(pi / 2 + pi * j / 5 + an) * (j % 2 ? .04 : .095), WY - .14)), 19);
  const pz = R + .17, c = cos(flick), s = sin(flick), t = (x, z) => W(x * c - (z - pz) * s, pz + x * s + (z - pz) * c, WY - .15); L.poly([t(-.075, R + .17), t(.075, R + .17), t(0, R - .03)], 20); L.poly([t(-.095, R + .19), t(.095, R + .19), t(.07, R + .15), t(-.07, R + .15)], 21); return L;
}
function wframe(an, flick, lit, bulbs, own) {
  const q = SETS[D], o = q.wheelb.slice(), ph = D === 'phone', ZC = ph ? 1.30 : 1.19, R = ph ? .60 : .53;
  if (bulbs != null) for (let i = 0; i < 24; i++) { const [x, y] = P3(cos(2 * pi * i / 24) * (R + .045), WY - .05, ZC + sin(2 * pi * i / 24) * (R + .045)).map(Math.trunc), c = (i + Math.floor(bulbs * 9)) % 2 ? [150, 92, 44] : [255, 240, 150]; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const k = ((y + b) * AW + x + a) * 4; if (k >= 0) { o[k] = c[0]; o[k + 1] = c[1]; o[k + 2] = c[2]; } } }
  return wheel(an, flick, lit, own).put(o, q.wpal);
}
export const SPIN = 5; const angle = (t, k0, k1) => { const a0 = 2 * pi * k0 / 12, a1 = 2 * pi * k1 / 12 - 12 * pi, u = Math.min(1, t / SPIN), w = .07, e = u < w ? u * u / (2 * w) / (1 - w / 2) : (u - w / 2) / (1 - w / 2); return a0 + (a1 - a0) * (1 - (1 - Math.min(1, e)) ** 2.9); };
/* ---------- the clock ---------- */
const CY = 3.6, H0 = pi / 2 + .95, M0 = pi / 2 - .62;
function clock(h, m, g) {
  const ph = D === 'phone', CZ = ph ? 1.40 : 1.34, CR = ph ? .46 : .43, G = ph ? .92 : .86, [cx, cy] = P3(0, CY, CZ), GE = [[-.64 * G, -.34 * G, .2 * G, 9, .24, 0], [.66 * G, -.26 * G, .25 * G, 11, .26, 1], [.52 * G, .2 * G, .13 * G, 7, .28, 2], [-.56 * G, .12 * G, .16 * G, 8, .28, 2]];
  const L = new Lay(Math.trunc(cx - PM * .98 / CY), Math.max(0, Math.trunc(cy - PM * .62 / CY)), Math.trunc(cx + PM * .98 / CY), Math.trunc(cy + PM * .72 / CY)), W = (x, z, y) => P3(x, y, CZ + z), cut = (p, y, i = 0) => L.poly(p.map(q => W(q[0], q[1], y)), i);
  GE.reverse().forEach(([x, z, r, n, dy, p0], j) => { const an = g * (x * z > 0 ? 1 : -1) * (.2 / r), y = CY + dy; cut(Array.from({ length: 4 * n }, (_, i) => { const a = 2 * pi * (i + p0) / (4 * n) + an, R = i % 4 < 2 ? r : r * .82; return [x + cos(a) * R, z + sin(a) * R]; }), y, 10 + 3 * j); cut(cir(x, z, r * .52, 24), y, 11 + 3 * j); cut(cir(x, z, r * .34, 20), y, 12 + 3 * j); });
  cut(cir(0, 0, CR + .004, 60), CY + .04); cut([[-.68, -CR - .22], [.68, -CR - .22], [.68, -CR - .115], [-.68, -CR - .115]], CY); cut([[-.62, -2], [.62, -2], [.62, -CR - .2], [-.62, -CR - .2]], CY + .05); cut([[-.3, -CR - .14], [.3, -CR - .14], [.3, -CR - .06], [-.3, -CR - .06]], CY + .06);
  for (const s of [-1, 1]) cut([[s * .3, -CR - .06], [s * .52 * G, -CR + .2], [s * .46 * G, -CR + .24], [s * .2, -CR - .02]], CY + .1);
  for (const [a, l, e, i] of [[h, .19, .02, 1], [m, .27, .014, 2]]) cut([[-.05, -e], [l * .8, -e], [l, 0], [l * .8, e], [-.05, e]].map(([r, q]) => [cos(a) * r - sin(a) * q, sin(a) * r + cos(a) * q]), CY - .012, i);
  cut(cir(0, 0, .038, 20), CY - .014, 3); return L;
}
/* ---------- a die and a coin in the air ---------- */
const mul = (a, b) => a.map(r => [0, 1, 2].map(j => r[0] * b[0][j] + r[1] * b[1][j] + r[2] * b[2][j])), app = (m, v) => m.map(r => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], ID = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
function rot(ax, a) { const n = Math.hypot(...ax), [x, y, z] = ax.map(q => q / n), K = [[0, -z, y], [z, 0, -x], [-y, x, 0]], K2 = mul(K, K); return ID.map((r, i) => r.map((v, j) => v + sin(a) * K[i][j] + (1 - cos(a)) * K2[i][j])); }
const LT = [-.25, -.42, .87], EYV = [0, 0, EYE], DIEP = [0, [122, 113, 124], [168, 158, 170], [222, 214, 214], [255, 252, 239], [85, 72, 79]];
const pair = (a, b) => a.flatMap(x => b.map(y => [x, y])), PP = { 1: [[0, 0]], 2: [[-.25, .25], [.25, -.25]], 3: [[-.27, .27], [0, 0], [.27, -.27]], 4: pair([-.25, .25], [-.25, .25]), 5: [...pair([-.27, .27], [-.27, .27]), [0, 0]], 6: pair([-.25, .25], [-.28, 0, .28]) };
const FC = [(u, v) => [u, v, -.5], (u, v) => [u, v, .5], (u, v) => [u, -.5, v], (u, v) => [u, .5, v], (u, v) => [-.5, u, v], (u, v) => [.5, u, v]], FN = [[0, 0, -1], [0, 0, 1], [0, -1, 0], [0, 1, 0], [-1, 0, 0], [1, 0, 0]], REN = mul(rot([1, 0, 0], .92), rot([0, 0, 1], .16));
const layAt = (c, r) => { const [x, y] = P3(...c), q = PM * r / c[1] + 3; return new Lay(Math.trunc(x - q), Math.trunc(y - q), Math.trunc(x + q), Math.trunc(y + q)); };
function die(o, c, R, face, k = .33) {
  const A = [1, 2, 3, 4, 5, 6].filter(x => x !== face && x !== 7 - face), nums = [7 - face, face, A[0], 7 - A[0], A[1], 7 - A[1]], L = layAt(c, k * .9);
  FC.forEach((f, i) => { const N = app(R, FN[i]), p = c.map((q, j) => q + N[j] * k / 2); if (dot(N, EYV.map((q, j) => q - p[j])) <= 0) return; const w = (u, v) => { const q = app(R, f(u, v).map(t => t * k)); return P3(c[0] + q[0], c[1] + q[1], c[2] + q[2]); }, s = dot(N, LT); L.poly([w(-.5, -.5), w(.5, -.5), w(.5, .5), w(-.5, .5)], s > .62 ? 4 : s > .3 ? 3 : s > 0 ? 2 : 1); for (const [u, v] of PP[nums[i]]) L.poly(cir(u, v, .085, 10).map(q => w(...q)), 5); });
  return L.put(o, DIEP);
}
const COP = [0, [120, 62, 26], [190, 110, 34], [236, 168, 58], [255, 214, 104], [255, 240, 170], [178, 50, 40], [92, 54, 128]];
function coin(o, c, R, r = .145, th = .03, big = 1) {   // a star on one side (heads), a moon on the other (tails)
  const L = layAt(c, r * 1.15), w = (a, b, z) => { const q = app(R, [a, b, z]); return P3(c[0] + q[0], c[1] + q[1], c[2] + q[2]); }, n = app(R, [0, 0, 1]), s = dot(n, EYV.map((q, j) => q - c[j])) > 0 ? 1 : -1, t = dot(n, LT) * s, lv = t > .93 ? 5 : t > .35 ? 4 : 3;
  for (let i = 0; i < 4; i++) { const z = -s * th / 2 + s * th * i / 4; L.poly(cir(0, 0, r, 28).map(q => w(...q, z)), z * s < 0 ? 2 : big ? 1 : 2); } const z = s * th / 2; L.poly(cir(0, 0, r, 28).map(q => w(...q, z)), lv > 3 ? 3 : 2); L.poly(cir(0, 0, r * .84, 26).map(q => w(...q, z)), lv);
  if (s > 0) L.poly(Array.from({ length: 10 }, (_, j) => w(cos(pi / 2 + pi * j / 5) * r * (j % 2 ? .26 : .6), sin(pi / 2 + pi * j / 5) * r * (j % 2 ? .26 : .6), z)), 6); else { L.poly(cir(0, 0, r * .52, 20).map(([a, b]) => w(a, -b, z)), 7); L.poly(cir(r * .24, r * .12, r * .42, 20).map(([a, b]) => w(a, -b, z)), lv); }
  return L.put(o, COP);
}
function shade(o, x, y, r, k) { const L = new Lay(0, 0, AW, AH); L.poly(cir(0, 0, r, 24).map(([a, b]) => P3(x + a, y + b * .8, .757)), 1); for (let i = 0; i < L.a.length; i++) if (L.a[i]) for (let c = 0; c < 3; c++) o[i * 4 + c] *= k; return o; }
const TOSS = 1.02, REST = [0, 2.5, 1.02];
export const ROLL = TOSS + .48;
function dframe(t, from, face) {   // up out of the tray, over and over, back in with two small bounces
  const q = SETS[D]; if (t >= ROLL) return q['dice' + face];
  for (const [t0, d, h, ph0, a1] of [[0, TOSS, .4, 4.35 * pi, .42], [TOSS, .3, .115, .42, .13], [TOSS + .3, .18, .035, .13, 0]]) if (t < t0 + d) { const u = (t - t0) / d, z = h * 4 * u * (1 - u), f = ph0 + (a1 - ph0) * (t0 ? E(u) : u), pull = t0 ? 0 : .34 * sin(pi * u), sx = t0 ? 0 : -.1 * sin(pi * u), o = q.dice0.slice(); if (z > .05) shade(o, sx * .6, REST[1] - pull * .4, .17 * (1 - .45 * Math.min(1, z)), .8); return die(o, [REST[0] + sx, REST[1] - pull, REST[2] + z], mul(rot([1, .28, .16], f), REN), t0 || u > .35 ? face : from); }
}
const CRE = rot([1, 0, 0], 1.02), CP = [0, 2.5, .95], TAILS = rot([1, 0, 0], pi), ZT = 1.15; export const FLIP = ZT + .4;
function zframe(h = H0, m = M0, g = 0, c = CP, R = CRE) { const q = SETS[D], o = clock(h, m, g).put(q.wizb.slice(), q.zpal); if (c[2] - CP[2] > .05) shade(o, c[0], c[1], .12, .8); return coin(o, c, R); }
function zflip(t, from, to) {   // the coin goes up in front of the clock and the hands race while it turns
  const e = E(Math.min(1, t / (ZT + .35))), h = H0 - e * 2 * pi, m = M0 - e * 10 * pi, g = e * 9, half = from === to ? 0 : pi, side = to ? CRE : mul(CRE, TAILS);
  if (t < ZT) { const u = t / ZT, a = (from ? 0 : pi) + (10 * pi + half) * u; return zframe(h, m, g, [0, CP[1] - .3 * sin(pi * u), CP[2] + 1.92 * u * (1 - u)], mul(rot([1, 0, 0], -a), CRE)); }
  if (t < ZT + .22) { const u = (t - ZT) / .22; return zframe(h, m, g, [0, CP[1] - .02, CP[2] + .28 * u * (1 - u) + .001], mul(rot([1, 0, 0], .3 * sin(pi * u)), side)); } return zframe(h, m, g, CP, side);
}
/* ---------- loading and playing ---------- */
const NEED = { dice: ['dice0', 'dice1', 'dice2', 'dice3', 'dice4', 'dice5', 'dice6'], wheel: ['wheel', 'wheelb'], wiz: ['wiz', 'wizb'] };
export const pics = (g, dev) => (NEED[g] || [g]).map(n => `game-g${n}-${dev}.webp`);
export function setup(g, dev, pic) {   // the pictures are loaded; read their pixels once
  D = dev; [AW, AH, PM, HZ] = dev === 'phone' ? [430, 470, 660, 150] : [640, 360, 640, 90]; const q = SETS[dev] ||= {};
  for (const n of NEED[g]) if (!q[n]) { const { i, done } = pic(`game-g${n}-${dev}.webp`); if (!done) return false; const c = document.createElement('canvas'); c.width = AW; c.height = AH; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0, AW, AH); q[n] = x.getImageData(0, 0, AW, AH).data; }
  if (g === 'wheel' && !q.wpal) { q.wpal = learn(wheel(0), q.wheel, 40); for (let i = 0; i < 5; i++) q.wpal[23 + i] = q.wpal[1 + i].map(v => Math.min(255, Math.floor(v * 1.3) + 38)); } if (g === 'wiz' && !q.zpal) q.zpal = learn(clock(H0, M0, 0), q.wiz, 24); return true;
}
/* one frame: g, seconds since it began (null at rest), what it moves from and to */
export function frame(g, t, { from, to, own, lit, bulbs } = {}) {
  if (g === 'dice') return t == null ? SETS[D]['dice' + to] : dframe(t, from, to);
  if (g === 'wiz') return t == null ? zframe(H0, M0, 0, CP, to ? CRE : mul(CRE, TAILS)) : zflip(t, from, to);
  if (t == null) return wframe(2 * pi * to / 12, 0, lit ? to + 1 : 0, bulbs, own); const a = angle(t, from, to), v = (a - angle(Math.min(SPIN, t + .01), from, to)) / .01, p = (((a / (2 * pi) * 12) - .5) % 1 + 1) % 1; return wframe(a, v > 2.2 ? .3 * (1 - p) : .34 * Math.max(0, 1 - Math.abs(p - .12) * 5) * Math.min(1, v * 4), 0, t, own);
}
export const slice = (t, from, to) => Math.floor(angle(t, from, to) / (2 * pi) * 12 - .5);   // a new number each time a peg passes the pointer
export function show(cv, d) { if (cv.width !== AW) { cv.width = AW; cv.height = AH; } cv.getContext('2d').putImageData(new ImageData(d instanceof Uint8ClampedArray ? d : new Uint8ClampedArray(d), AW, AH), 0, 0); }
let SPR = {};
export function coinStrip(dev) {   // a small prize coin, eight turns of it, side by side
  if (SPR[dev]) return SPR[dev]; D = dev; [AW, AH, PM, HZ] = dev === 'phone' ? [430, 470, 660, 150] : [640, 360, 640, 90]; const r = dev === 'phone' ? .03 : .032, k = Math.ceil(PM * r / 2.4) * 2 + 2, c = document.createElement('canvas'); c.width = k * 8; c.height = k; const x = c.getContext('2d'), [mx, my] = P3(0, 2.4, EYE);
  for (let i = 0; i < 8; i++) { const o = new Uint8ClampedArray(AW * AH * 4), im = x.createImageData(k, k); coin(o, [0, 2.4, EYE], mul(rot([0, 1, 0], pi * i / 8), rot([1, 0, 0], pi / 2)), r, .012, 0); for (let b = 0; b < k; b++) for (let a = 0; a < k; a++) { const s = ((Math.round(my - k / 2) + b) * AW + Math.round(mx - k / 2) + a) * 4, d = (b * k + a) * 4; for (let q = 0; q < 3; q++) im.data[d + q] = o[s + q]; im.data[d + 3] = o[s] | o[s + 1] | o[s + 2] ? 255 : 0; } x.putImageData(im, i * k, 0); }
  return SPR[dev] = { src: c.toDataURL(), k };
}
