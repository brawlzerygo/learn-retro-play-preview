/* The enter page in slow, smooth motion (Zack, 2026-12-27: "the current amount of movement, but smooth"). The old picture was a loop of 12 drawings, 3 a second.
   Here every moving thing is its own cut-out of the same Blender art, moved as far and as fast as before (a 4-second loop), at the screen's own speed.
   The smoke banks, the light and the sparks only change transform and opacity, so the graphics chip does the work. The souls and the arches in the doorway wave,
   which needs their rows drawn one by one: seven small canvases.
   p: [left, top, width, height, left in the sheet, top in the sheet] for six souls, three arches and the front smoke; sky: [top, height, top in the sheet]. All in the picture's own pixels. */
import { PARTS, PLACES } from './adventure-parts.js?v=1277&b=1798868486';
const P = {
  web: {u: 3, k: 1.7, size: [320, 360], door: [119, 212], w: 384, h: 160, p: [[50, 94.4, 19, 45, 2, 2], [91.2, 41, 16, 31, 25, 2], [247.4, 68.6, 26, 48, 45, 2], [219.6, 26, 11, 28, 75, 2], [295.8, 145, 13, 35, 90, 2], [12.2, 161, 11, 29, 107, 2], [127, 95, 66, 108, 122, 2], [133, 107, 54, 85, 192, 2], [140, 118, 40, 64, 250, 2], [-30, 316, 380, 44, 2, 114]], far: [82, 106], sw: 344, sh: 1335, sky: [[0, 49, 1], [0, 43, 52], [0, 52, 97], [0, 47, 151], [0, 78, 200], [0, 81, 280], [0, 80, 363], [0, 85, 445], [13, 105, 532], [26, 86, 639], [21, 101, 727], [31, 83, 830], [53, 105, 915], [64, 94, 1022], [59, 103, 1118], [72, 90, 1223], [174, 19, 1315]]},
  phone: {u: 2, k: 1, size: [195, 211], door: [73, 113], w: 260, h: 95, p: [[32.5, 54.5, 11, 27, 2, 2], [57.5, 23.5, 9, 18, 17, 2], [148.5, 40.5, 16, 28, 30, 2], [132.5, 15.5, 7, 15, 50, 2], [177.5, 84.5, 7, 20, 61, 2], [10.5, 94.5, 7, 17, 72, 2], [78, 46, 39, 61, 83, 2], [82, 52, 31, 49, 126, 2], [86, 59, 23, 36, 161, 2], [-30.5, 185, 256, 26, 2, 67]], far: [41, 62], sw: 219, sh: 712, sky: [[0, 17, 1], [0, 14, 20], [0, 19, 36], [0, 16, 57], [0, 35, 75], [0, 37, 112], [0, 37, 151], [0, 39, 190], [0, 60, 231], [5, 51, 293], [2, 60, 346], [8, 50, 408], [22, 62, 460], [29, 55, 524], [26, 60, 581], [33, 54, 643], [93, 12, 699]]}
};
const Z = 6, PAD = 6, S_ = [.9, .62, .95, .55, .7, .6];   // the parts sheet is 6 times its size, so a row can sit between two pixels; S_: each soul's size
/* sparks: [across, how far down it starts, seconds, seconds in], the first six in the doorway, then two over each crack, in the picture's pixels from its middle */
const SPARK = [[.12, .9, 5, 2], [.34, 1, 4.4, 1], [.62, .94, 5.4, 3], [.88, 1, 4.8, .4], [.22, .8, 5.8, 4], [.76, .84, 4.6, 2.6]], CRACK = [[-74, 43, 5, 1], [-54, 49, 5.6, 3.4], [56, 50, 4.8, 2.2], [76, 56, 5.4, .3]];
export const aliveNames = v => ['near', 'hi', 'far', 'sky', 'parts'].map(k => `start-${k}-${v}`);
export function alive(v, ic, x, y, flip) {
  const q = P[v], u = q.u, [W, H] = q.size, bg = n => `background-image:url(${ic(`start-${n}-${v}`)})`, box = (l, t, w, h) => `left:${l * u}px;top:${t * u}px;width:${w * u}px;height:${h * u}px`;
  const bank = ([t, h, sy], i) => `<i class="m" style="${box((W - q.sw) / 2, t, q.sw, h)};${bg('sky')};background-size:${q.sw * u}px ${q.sh * u}px;background-position:0 ${-sy * u}px;--d:${i > 15 ? -.7 : -[0, 2.3, 1.1, 3.4][(i >> 2) % 4] - (i % 2 ? 1.6 : 0)}s"></i>`;   // neighbours in a bank drift at different times; the rim and body of one move as one
  const c = q.size[0] - q.door[0] * 2, dh = c * 1.3, spark = (l, t, s, at, c2) => `<i class="k${c2}" style="${box(l, t, 1, 1)};--s:${s}s;--d:${-at}s"></i>`;
  const wave = (i, l, t, w, h) => `<canvas data-w="${i}" style="${box(l - PAD, t, w + PAD * 2, h)}"></canvas>`, d = q.p.slice(6, 9), dl = Math.min(...d.map(e => e[0])), dt = Math.min(...d.map(e => e[1])), dr = Math.max(...d.map(e => e[0] + e[2])), db = Math.max(...d.map(e => e[1] + e[3])), f = q.p[9];
  return `<div class="alv${flip ? ' flip' : ''}" data-v="${v}" style="--u:${u}px;left:${x}px;top:${y}px;width:${W * u}px;height:${H * u}px">${q.sky.slice(0, 16).map(bank).join('')}<i style="${box(0, q.far[0], W, q.far[1])};${bg('far')};background-size:100% 100%"></i>${bank(q.sky[16], 16)}<i class="n" style="${bg('near')}"></i><i class="n hi" style="${bg('hi')}"></i>`
    + wave('door', dl, dt, dr - dl, db - dt) + SPARK.map(([a, b, s, at]) => spark(q.door[0] + c * a, q.door[1] - dh * (1 - b), s, at, '')).join('') + CRACK.map(([a, b, s, at]) => spark(W / 2 + a * q.k, H / 2 + b * q.k, s, at, ' c')).join('')
    + q.p.slice(0, 6).map((e, i) => wave(i, e[0], e[1], e[2], e[3])).join('') + `<i class="f" style="${box(f[0], f[1], f[2], f[3])};${bg('parts')};background-size:${q.w * u}px ${q.h * u}px;background-position:${-f[4] * u}px ${-f[5] * u}px"></i></div>`;
}
/* a soul bobs, and the wave runs down its tail. s: its size, t0: where in the loop it was drawn */
function soul(c, s, t0, T, u, h, row) {
  const t = T + t0; for (let y = 0; y < h; y++) { const f = Math.min(1, Math.max(0, (y - 5 * s) / (25 * s))); row(y, 1.7 * s * f * (Math.sin(t - f * 4.6) - Math.sin(t) - Math.sin(t0 - f * 4.6) + Math.sin(t0))); }
  c.style.transform = `translate3d(0,${(-1.3 * s * (Math.sin(t) - Math.sin(t0)) * u).toFixed(3)}px,0)`;
}
/* one drawing of the waving parts, `ms` into the loop */
function wave(box, sheet, ms) {
  const q = P[box.dataset.v], u = q.u, r = Math.max(1, Math.round(u * Math.min(3, self.devicePixelRatio || 1))), T = ms / 4000 * Math.PI * 2;
  for (const c of box.querySelectorAll('canvas')) {
    const i = c.dataset.w, door = i === 'door', w = Math.round(parseFloat(c.style.width) / u) * r, h = Math.round(parseFloat(c.style.height) / u) * r; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } const g = c.getContext('2d'); g.clearRect(0, 0, w, h);
    const row = (e, y, x, top) => g.drawImage(sheet, e[4] * Z, (e[5] + y) * Z, e[2] * Z, Z, (PAD + x) * r, (top + y) * r, e[2] * r, r);
    if (door) { const d = q.p.slice(6, 9), l = Math.min(...d.map(e => e[0])), t = Math.min(...d.map(e => e[1])), s = q.k * .96; d.forEach((e, k) => { for (let y = 0; y < e[3]; y++) row(e, y, e[0] - l + 1.2 * s * Math.sin(T + k - (e[1] + y - t) * .02 / s), e[1] - t); }); continue; }
    const e = q.p[i]; soul(c, S_[i] * q.k, i * 1.3, T, u, e[3], (y, x) => row(e, y, x, 0));
  }
}
/* ---- a room's own movement over its still picture: what is behind the flames and clouds, lights that breathe, clouds and fish that drift, flames that sway.
   Same distances and pace as the 12 drawings it replaces. The monster never moves. Flames are the only thing drawn each frame ---- */
export const roomParts = (at, v) => PARTS[`${at}-${v}`] ? `${at}-parts-${v}` : '';
export function room(at, v, ic, x, y, w) {
  const q = PARTS[`${at}-${v}`]; if (!q) return ''; const u = w / SIZE[v][0], [W, H] = SIZE[v], box = (l, t, a, b) => `left:${l * u}px;top:${t * u}px;width:${a * u}px;height:${b * u}px`, bg = `background-image:url(${ic(`${at}-parts-${v}`)});background-size:${q.w * u}px ${q.h * u}px`;
  const cut = (c, e, x2 = '') => `<i class="${c}" style="${box(e[0], e[1], e[2], e[3])};${bg};background-position:${-e[4] * u}px ${-e[5] * u}px${x2}"></i>`, all = (k, f) => (q[k] || []).map(f).join('');
  return `<div class="alv rm" data-r="${at}-${v}" data-u="${u}" style="--u:${u}px;left:${x}px;top:${y}px;width:${W * u}px;height:${H * u}px">${all('still', e => cut('b', e))}${all('light', e => cut('l', e, `;--s:${e[6] / 2 * (e[6] === 2 ? FIRE : 1)}s;--d:${e[7] * (e[6] === 2 ? FIRE : 1)}s`))}${all('star', e => cut('s', e, `;--d:${e[7]}s`))}`
    + all('cloud', (e, i) => `<canvas class="c" data-k="cloud" data-i="${i}" style="${box(e[0], e[1], e[2], e[3])};--a:${e[6]};--d:${(-(((e[7] + Math.PI / 2) / Math.PI / 2) % 1) * 4).toFixed(2)}s"></canvas>`) + all('over', e => cut('b', e))
    + all('flame', (e, i) => { const p = Math.ceil(e[6] * 1.7) + 1; return `<canvas data-k="flame" data-i="${i}" style="${box(e[0] - p, e[1], e[2] + p * 2, e[3])};transform-origin:50% 100%"></canvas>`; }) + all('film', (e, i) => `<canvas data-k="film" data-i="${i}" style="${box(e[0], e[1], e[2], e[3])};image-rendering:pixelated"></canvas>`) + '</div>';
}
const FIRE = 1.4;   // flames sway 1.4 times slower than the old drawings did, 2.8 seconds a sway (Zack, 2026-12-27: "the fire should be a little bit slower")
const SIZE = { web: [640, 360], phone: [430, 464] };
/* ---- the camp and the crossings: the same way as the enter page, from their own cut-outs ---- */
export const placeNames = (n, v) => ['near', 'hi', 'far', 'sky', 'parts'].map(k => `${n}-${k}-${v}`);
/* The stone wall of the camp covers the smoke on a phone, all but a band at the top. Android browsers give a page a fixed amount of graphics memory (about 20
   screens), and every moving strip is a picture of its own: with all 17 of them this screen used 18, so a tap left most of the menu undrawn (a player's report,
   DuckDuckGo, 2027-01-01). Strips behind the wall are left out; the still picture under them shows the same smoke. tools/test_realm_layers.mjs counts it. */
const BAND = { 'camp-phone': 44 };
export function place(n, v, ic, x, y, flip) {
  const band = BAND[`${n}-${v}`];
  const q = PLACES[`${n}-${v}`], u = q.u, [W, H] = q.size, bg = k => `background-image:url(${ic(`${n}-${k}-${v}`)})`, box = (l, t, w, h) => `left:${l * u}px;top:${t * u}px;width:${w * u}px;height:${h * u}px`;
  const bank = ([t, h, sy], i) => !h || band && i < 17 && t >= band ? '' : `<i class="${i > 16 ? 'f' : 'm'}" style="${box((W - q.sw) / 2, t, q.sw, band && i < 17 ? Math.min(h, band - t) : h)};${bg('sky')};background-size:${q.sw * u}px ${q.sh * u}px;background-position:0 ${-sy * u}px;--d:${i > 16 ? -.4 - (i - 17) * 1.7 : i > 15 ? -.7 : -[0, 2.3, 1.1, 3.4][(i >> 2) % 4] - (i % 2 ? 1.6 : 0)}s"></i>`;
  return `<div class="alv${flip ? ' flip' : ''}" data-r="${n}-${v}" data-place="${n}" data-u="${u}" style="--u:${u}px;left:${x}px;top:${y}px;width:${W * u}px;height:${H * u}px${band ? ';background:none' : ''}">${band ? `<i style="${box(0, 0, W, band)};background:#0a0513"></i>` : ''}${q.sky.slice(0, 16).map(bank).join('')}${q.far && !band ? `<i style="${box(0, q.far[0], W, q.far[1])};${bg('far')};background-size:100% 100%"></i>` : ''}${bank(q.sky[16], 16)}<i class="n" style="${bg('near')}"></i><i class="n hi" style="${bg('hi')}"></i>`
    + (q.torch || []).map((e, i) => `<canvas data-k="torch" data-i="${i}" style="${box(e[0] - 4, e[1], e[2] + 8, e[3])};transform-origin:50% ${(1 - 4 * e[6] / e[3]) * 100}%"></canvas>`).join('') + q.drift.map(([l, t, p, up, c]) => `<i class="k d" style="${box(l, t, 1, 1)};background:#${c};--s:4s;--up:${-up};--d:${-p * 4}s"></i>`).join('')
    + q.soul.map((e, i) => `<canvas data-k="soul" data-i="${i}" style="${box(e[0] - 6, e[1], e[2] + 12, e[3])}"></canvas>`).join('') + q.sky.slice(17).map((e, i) => bank(e, i + 17)).join('') + (flip ? '<i class="dk"></i>' : '') + '</div>';
}
/* a cut-out at the screen's own size, so a row can sit between two of the art's pixels */
const big = (sheet, e, r) => { const c = document.createElement('canvas'); c.width = e[2] * r; c.height = e[3] * r; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(sheet, e[4], e[5], e[2], e[3], 0, 0, c.width, c.height); return c; };
function flames(b, sheet, ms) {
  const q = (b.dataset.place ? PLACES : PARTS)[b.dataset.r], u = +b.dataset.u, r = Math.max(1, Math.round(u * Math.min(3, self.devicePixelRatio || 1))), T = ms / 4000 * Math.PI * 2, F = T / FIRE;
  b.cut ||= [...b.querySelectorAll('canvas')].map(c => { const e = q[c.dataset.k][c.dataset.i], k = c.dataset.k; if (k === 'film') { c.width = e[2]; c.height = e[3]; return { c, e, k }; } const im = big(sheet, e, r), p = k === 'flame' ? Math.ceil(e[6] * 1.7) + 1 : k === 'soul' ? 6 : k === 'torch' ? 4 : 0; c.width = im.width + p * 2 * r; c.height = im.height; if (k === 'cloud') c.getContext('2d').drawImage(im, 0, 0); return { c, e, k, im, p, g: c.getContext('2d') }; });
  for (const { c, e, k, im, p, g } of b.cut) {
    if (k === 'cloud') continue;
    if (k === 'film') { const x = c.getContext('2d'), n = ms / 4000 * 12 % 12, f = Math.floor(n), one = (i, a) => { x.globalAlpha = a; x.drawImage(sheet, e[4] + (i % e[6]) * e[2], e[5] + Math.floor(i / e[6]) * e[3], e[2], e[3], 0, 0, e[2], e[3]); }; one(f, 1); one((f + 1) % 12, n - f); continue; }   // steam and water: each drawing melts into the next
    const h = e[3], ph = e[7]; g.clearRect(0, 0, c.width, c.height);
    if (k === 'soul') { soul(c, e[6], ph, T, u, h, (y, x) => g.drawImage(im, 0, y * r, im.width, r, (p + x) * r, y * r, im.width, r)); continue; }
    if (k === 'torch') { for (let y = 0; y < h; y++) g.drawImage(im, 0, y * r, im.width, r, (p + .9 * e[6] * (Math.sin(2 * F + ph) - Math.sin(ph)) * Math.max(0, h - y - 4 * e[6]) / 9 / e[6]) * r, y * r, im.width, r); c.style.transform = `scale3d(1,${(1 + .1 * Math.sin(2 * F + ph + 1.1)).toFixed(4)},1)`; continue; }
    for (let y = 0; y < h; y++) { const t = (e[8] - 1 - e[1] - y) / h; g.drawImage(im, 0, y * r, im.width, r, (p + e[6] * Math.max(0, t) ** 1.25 * (Math.sin(2 * F + ph - t * 3.4) + .45 * Math.sin(3 * F + ph * 2 - t * 6)) / 1.3) * r, y * r, im.width, r); }
    c.style.transform = `scale3d(1,${(1 + (h > 6 ? .1 : .5 / h) * Math.sin(2 * F + ph)).toFixed(4)},1)`;
  }
}
/* one drawing of a box's moving parts, `ms` into the loop */
export const still = (e, sheet, ms) => (e.dataset.r ? flames : wave)(e, sheet, ms);
/* runs only while the picture is up. sheetOf: the loaded sheet for a box */
export function waves(root, sheetOf) { const l = [...root.querySelectorAll('.alv:not(.on)')], one = (e, ms) => still(e, sheetOf(e), ms), t0 = performance.now(); l.forEach(e => { one(e, 0); e.classList.add('on'); }); let last = 0; const top = root.closest?.('.av') || root;
  if (!l.some(e => e.querySelector('canvas:not(.c)'))) return;
  const go = now => { if (!l[0].isConnected) return; if (now - last > 12 && !top.classList.contains('shot')) { last = now; for (const e of l) one(e, now - t0); } requestAnimationFrame(go); }; requestAnimationFrame(go); }
