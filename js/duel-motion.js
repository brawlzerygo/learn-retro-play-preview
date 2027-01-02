/* Learn Retro Play: the small duel animations (Zack, 2026-12-24: "it's about being subtle"). A card sent to the Graveyard lifts off its zone and
   flies into the pile with a soft tail of light; a destroyed card breaks into pieces that stream to the pile, where the card forms again and drops in.
   Tributes turn to light that goes into the new monster, and a pile glows when something enters or leaves it. The rift under a banished card and
   the ring under a heavy landing are in table.js, since cards lie on top of them.
   All of it is skipped at Instant speed, with reduced motion, on Board animations: Basic and in a hidden tab. Nothing here can hold up a duel:
   every wait is a plain timer, and nothing loops. */
import { cam, cardAt, spot, BREAK_AT } from './boardfx.js?v=1277&b=1798868486';
const drop = e => { e.remove(); if (e.getContext) e.width = e.height = 0; };   // the canvas gives its memory back now (R-2754)
let T = null, pileBox = null, artUrl = null, MOBILE = false, ok = () => false;
export function init(o) { ({ table: T, pileBox, artUrl, MOBILE, ok } = o); }
export const on = () => !!T && !T.dead && !document.hidden && ok();
const wait = ms => new Promise(r => setTimeout(r, ms)), sp = () => T.speed || 1;
const TONE = { gy: ['#ff8a3d', '#ffd49a', '#fffaf0'], ban: ['#7a5cff', '#b9a6ff', '#f3eeff'], gold: ['#ffab1f', '#ffe08f', '#fffdf2'] };   // glow, body, core
const div = css => { const d = document.createElement('div'); d.className = 'dmo'; d.style.cssText = css; return d; };

const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), sm = v => { v = cl(v); return v * v * (3 - 2 * v); }, mix = (a, b, k) => a + (b - a) * k;
const rgba = (h, a) => `rgba(${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)},${cl(a).toFixed(3)})`;
const pics = new Map(), pic = id => { if (id == null) return null; let i = pics.get(id); if (!i) { i = new Image(); i.src = artUrl(id); pics.set(id, i); if (pics.size > 40) pics.delete(pics.keys().next().value); } return i; };
/* one trip across the board, drawn on a single canvas. a and b: { x, y, w (card width), rot }. art: the card's id, or null for a ball of light.
   from 'card': the card lifts off its zone. from 'light': the light gathers first and the card comes out of it. Resolves as it arrives; the picture
   stays a moment longer, until the pile shows the card. ms and at are at Normal pace. */
async function trip(a, b, tone, { ms = 520, at = 0, art = null, from = 'card' } = {}) {
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy), im = pic(art); if (!(len > 4)) return wait((ms + at) * sp());
  if (at) await wait(at * sp()); if (!on()) return;
  const bow = Math.min(len * .16, a.w * .8) * (dx < 0 ? -1 : 1), c = { x: a.x + dx / 2 + dy / len * bow, y: a.y + dy / 2 - dx / len * bow }, P = t => ({ x: (1 - t) * (1 - t) * a.x + 2 * t * (1 - t) * c.x + t * t * b.x, y: (1 - t) * (1 - t) * a.y + 2 * t * (1 - t) * c.y + t * t * b.y });
  const pad = Math.max(a.w, b.w) * 1.5, x0 = Math.min(a.x, b.x, c.x) - pad, y0 = Math.min(a.y, b.y, c.y) - pad, w = Math.max(a.x, b.x, c.x) + pad - x0, h = Math.max(a.y, b.y, c.y) + pad - y0, q = Math.min(2, devicePixelRatio || 1, 2400 / w);
  const e = document.createElement('canvas'); e.className = 'dmo'; e.width = Math.ceil(w * q); e.height = Math.ceil(h * q); e.style.cssText = `left:${x0}px;top:${y0}px;width:${w}px;height:${h}px`; const g = e.getContext('2d'); if (!g) return wait(ms * sp()); cam().appendChild(e);
  const [C0, C1, C2] = TONE[tone], light = !art, r0 = a.rot || 0, turn = ((((b.rot || 0) - r0) % 360) + 540) % 360 - 180, dur = Math.max(80, ms * sp()), t0 = performance.now(), hold = from === 'light' ? .26 : art ? .2 : 0;
  const bits = Array.from({ length: light ? 5 : 11 }, (_, i) => ({ t: .06 + i / 12, s: Math.sin(i * 12.9) * .5, v: Math.cos(i * 7.3), r: .02 + (i % 3) * .011 }));
  const frame = now => {
    if (!e.isConnected) return; const k = (now - t0) / dur; if (k > 1.42) return drop(e);
    const u = cl((k - hold) / (1 - hold)), mv = u * u * (2.2 - 1.2 * u), pt = P(mv), n = cl(k), up = Math.sin(Math.PI * cl(k < hold ? k / hold * .3 : .3 + u * .7)), cw = mix(a.w, b.w, mv) * (1 + up * .16), out = 1 - cl((k - 1) / .42);
    g.setTransform(q, 0, 0, q, -x0 * q, -y0 * q); g.clearRect(x0, y0, w, h); g.globalCompositeOperation = 'lighter';
    // the tail: a ribbon that starts at nothing and is widest behind the card. It catches up with the pile after the card lands
    const tail = cl(mv - .46 + cl((k - 1) / .36) * .46), N = 22;
    if (mv - tail > .01) { const pts = []; for (let i = 0; i <= N; i++) { const t = mix(tail, mv, i / N), p1 = P(t), p2 = P(Math.min(1, t + .01)), p0 = P(Math.max(0, t - .01)), l = Math.hypot(p2.x - p0.x, p2.y - p0.y) || 1; pts.push([p1, -(p2.y - p0.y) / l, (p2.x - p0.x) / l, i / N]); }
      const A = pts[0][0], B = pts[N][0], F = (col, o) => { const f = g.createLinearGradient(A.x, A.y, B.x, B.y); f.addColorStop(0, rgba(col, 0)); f.addColorStop(.55, rgba(col, o * .4)); f.addColorStop(1, rgba(col, o)); return f; };
      for (const [wd, col, o] of [[.62, C0, .09], [.52, C0, .1], [.42, C0, .12], [.33, C0, .14], [.24, C1, .14], [.16, C1, .2], [.09, C1, .28], [.035, C2, .5]]) { const H = cw * wd * (light ? .55 : 1); g.beginPath(); pts.forEach(([p1, nx, ny, t], i) => { const z = H * Math.pow(t, 1.25); g[i ? 'lineTo' : 'moveTo'](p1.x + nx * z, p1.y + ny * z); }); for (let i = N; i >= 0; i--) { const [p1, nx, ny, t] = pts[i], z = H * Math.pow(t, 1.25); g.lineTo(p1.x - nx * z, p1.y - ny * z); } g.closePath(); g.fillStyle = F(col, o * (.35 + .65 * out)); g.fill(); } }
    // sparks left behind along the way
    for (const s of bits) { const age = mv - s.t; if (age <= 0) continue; const o = Math.sin(Math.PI * cl(.15 + age * 1.5 + cl((k - 1) / .42) * .6)) * .85; if (o <= .02) continue; const p1 = P(s.t), z = s.r * a.w * 1.1, X = p1.x + s.s * cw * .5, Y = p1.y + s.v * cw * .3 + age * a.w * .22; for (const [m, c, o2] of [[2.6, C0, .22], [1, C1, 1]]) { g.fillStyle = rgba(c, o * o2); g.beginPath(); g.arc(X, Y, z * m, 0, 7); g.fill(); } }
    if (light) { const R = cw * .42 * out; if (R > .5) { const f = g.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, R); f.addColorStop(0, rgba(C2, 1)); f.addColorStop(.28, rgba(C1, .8)); f.addColorStop(1, rgba(C0, 0)); g.fillStyle = f; g.fillRect(pt.x - R, pt.y - R, R * 2, R * 2); } }
    else {
      const born = from === 'light' ? sm(k / hold) : 1, z = cw * (from === 'light' ? .5 + .5 * sm(k / (hold + .35)) : 1), H = z * 614 / 421, hot = from === 'light' ? 1 - .82 * sm((k - hold * .7) / .5) : .3 * up, land = k > .9 ? Math.sin(Math.PI * cl((k - .9) / .4)) : 0;
      g.save(); g.translate(pt.x, pt.y); g.rotate((r0 + turn * sm(mv)) * Math.PI / 180);
      const G = z * (.95 + land * .35), f = g.createRadialGradient(0, 0, z * .2, 0, 0, G); f.addColorStop(0, rgba(C1, (.3 + .3 * hot + .35 * land) * born * out)); f.addColorStop(1, rgba(C0, 0)); g.fillStyle = f; g.fillRect(-G, -G, G * 2, G * 2);
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = born * (k > 1 ? 1 - cl((k - 1.08) / .16) : 1);
      if (im && im.complete && im.naturalWidth) { if (up > .05 && k < 1) { g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = cw * .16 * up * q; g.shadowOffsetY = cw * .1 * up * q; } g.drawImage(im, -z / 2, -H / 2, z, H); g.shadowColor = 'transparent'; }
      g.globalCompositeOperation = 'lighter'; g.fillStyle = rgba(C1, hot * .8 + land * .3); g.fillRect(-z / 2, -H / 2, z, H); g.restore(); g.globalAlpha = 1;
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame); setTimeout(() => drop(e), dur * 1.42 + 200); return wait(dur);
}
/* a destroyed card: it breaks into the same pieces on every board, and they stream to the pile, the card forms again above the pile and drops in
   (Zack, 2026-12-24: "the card can shatter, but then the pieces need to look like they're going to the graveyard"). The pieces are cut once
   onto a sheet, so a frame only stamps them. Resolves as the card lands. */
async function stream(a, b, tone, { ms = 860, at = 0, art = null, fall = false } = {}) {
  const im = pic(art); if (at) await wait(at * sp()); if (!on()) return; if (!(im && im.complete && im.naturalWidth)) return fall ? wait(ms * sp()) : trip(a, b, tone, { ms: ms * .7, art, from: 'light' });
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len, bow = Math.min(len * .15, a.w * .8) * (dx < 0 ? 1 : -1), H0 = a.w * 614 / 421;
  const pad = Math.max(a.w, b.w) * 1.7, x0 = Math.min(a.x, b.x) - pad, y0 = Math.min(a.y, b.y) - pad, w = Math.abs(dx) + pad * 2, h = Math.abs(dy) + pad * 2, q = Math.min(2, devicePixelRatio || 1, 2400 / w);
  const [C0, C1, C2] = TONE[tone], cols = MOBILE ? 4 : 6, rows = MOBILE ? 6 : 8, G = []; for (let j = 0; j <= rows; j++) { G.push([]); for (let i = 0; i <= cols; i++) { const e = !i || !j || i === cols || j === rows; G[j].push([(i + (e ? 0 : (Math.random() - .5) * 1.05)) / cols * a.w - a.w / 2, (j + (e ? 0 : (Math.random() - .5) * 1.05)) / rows * H0 - H0 / 2]); } }
  const r0 = (a.rot || 0) * Math.PI / 180, cs = Math.cos(r0), sn = Math.sin(r0), P = []; for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const [A, B, C, D] = [G[j][i], G[j][i + 1], G[j + 1][i + 1], G[j + 1][i]]; for (const t of (i + j) % 2 ? [[A, B, C], [A, C, D]] : [[A, B, D], [B, C, D]]) { const ox = (t[0][0] + t[1][0] + t[2][0]) / 3, oy = (t[0][1] + t[1][1] + t[2][1]) / 3; P.push({ t, ox, oy, x: ox * cs - oy * sn, y: ox * sn + oy * cs }); } }
  // the sheet: every piece as printed, and beside it the same piece as pure light
  const cell = Math.ceil(Math.max(a.w / cols, H0 / rows) * 2.1), n = Math.ceil(Math.sqrt(P.length * 2)) + 1 & ~1, sh = document.createElement('canvas'); sh.width = Math.ceil(n * cell * q); sh.height = Math.ceil(Math.ceil(P.length * 2 / n) * cell * q); const s = sh.getContext('2d'); if (!s) return wait(ms * sp());
  P.forEach((p, k) => { for (const hot of [0, 1]) { const m = k * 2 + hot, X = (m % n + .5) * cell, Y = (Math.floor(m / n) + .5) * cell; s.setTransform(q, 0, 0, q, X * q, Y * q); s.beginPath(); p.t.forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x - p.ox, y - p.oy)); s.closePath(); s.save(); s.clip(); if (hot) { s.fillStyle = C2; s.fillRect(-cell, -cell, cell * 2, cell * 2); } else { s.drawImage(im, -a.w / 2 - p.ox, -H0 / 2 - p.oy, a.w, H0); s.strokeStyle = rgba(C2, .35); s.lineWidth = Math.max(.6, a.w * .008); s.stroke(); } s.restore(); p[hot ? 'h' : 'c'] = [X - cell / 2, Y - cell / 2]; } });
  const far = Math.max(...P.map(p => Math.abs(p.x * dx + p.y * dy) / len)) || 1;
  for (const p of P) { const l = Math.hypot(p.x, p.y) || 1, o = Math.random(); p.t0 = .06 + .2 * (1 - (p.x * dx + p.y * dy) / len / far) / 2 * 1.4 + o * .1; p.bx = p.x / l * a.w * (.16 + Math.random() * .34); p.by = p.y / l * a.w * (.16 + Math.random() * .34); p.side = (Math.random() - .5) * a.w * .75; p.spin = (Math.random() - .5) * 9; p.z = .85 + Math.random() * .3; }
  const e = document.createElement('canvas'); e.className = 'dmo'; e.width = Math.ceil(w * q); e.height = Math.ceil(h * q); e.style.cssText = `left:${x0}px;top:${y0}px;width:${w}px;height:${h}px`; const g = e.getContext('2d'); cam().appendChild(e);
  const dur = Math.max(80, ms * sp()), t0 = performance.now(), LIFE = .42, FORM = .56, DROP = .84, hB = b.w * 614 / 421, up = b.w * .16;
  let blow = 0; const place = fall ? (p, v) => [a.x + p.x + p.bx * blow * 1.7, a.y + p.y + p.by * blow * 1.7 + v * v * a.w * .8] : (p, v) => { const u = v * v * (2.3 - 1.3 * v), m = 1 - u, sx = a.x + p.x + p.bx * blow, sy = a.y + p.y + p.by * blow, cx = a.x + dx * .45 + nx * (bow + p.side), cy = a.y + dy * .45 + ny * (bow + p.side), ex = b.x + p.x * .22, ey = b.y - up + p.y * .22; return [m * m * sx + 2 * u * m * cx + u * u * ex, m * m * sy + 2 * u * m * cy + u * u * ey]; };
  const frame = now => {
    if (!e.isConnected) return; const k = (now - t0) / dur; if (k > 1.3) return drop(e); blow = 1 - Math.pow(1 - cl(k / .3), 3);
    g.setTransform(q, 0, 0, q, -x0 * q, -y0 * q); g.globalAlpha = 1; g.clearRect(x0, y0, w, h);
    g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    for (const p of P) { const v = (k - p.t0) / LIFE; if (v <= .12 || v >= 1.1) continue; const A = place(p, cl(v)), B = place(p, cl(v - .13)), o = Math.sin(Math.PI * cl(v / 1.1)); const f = g.createLinearGradient(B[0], B[1], A[0], A[1]); f.addColorStop(0, rgba(C0, 0)); f.addColorStop(1, rgba(C0, .34 * o)); g.strokeStyle = f; g.lineWidth = a.w * .085 * p.z; g.beginPath(); g.moveTo(B[0], B[1]); g.lineTo(A[0], A[1]); g.stroke(); }
    for (const p of P) { const v = cl((k - p.t0) / LIFE); if (v >= 1) continue; const [x, y] = place(p, v), z = p.z * mix(1, .42, sm(v * 1.15)), r = r0 + p.spin * (blow * .12 + v * v), o = sm(k / .1) * cl((1 - v) / (fall ? .5 : .1)), hot = .12 + .75 * sm((v - .35) / .55), c = Math.cos(r) * z * q, d = Math.sin(r) * z * q;
      g.setTransform(c, d, -d, c, (x - x0) * q, (y - y0) * q); g.globalCompositeOperation = 'source-over'; g.globalAlpha = o; g.drawImage(sh, p.c[0] * q, p.c[1] * q, cell * q, cell * q, -cell / 2, -cell / 2, cell, cell);
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = o * hot; g.drawImage(sh, p.h[0] * q, p.h[1] * q, cell * q, cell * q, -cell / 2, -cell / 2, cell, cell); }
    g.setTransform(q, 0, 0, q, -x0 * q, -y0 * q);
    // the card forms out of the pieces' light above its pile, then drops in
    const F = fall ? 0 : sm((k - FORM) / (DROP - FORM)); if (F > 0) { const D = cl((k - DROP) / (1 - DROP)), d2 = D * D, z = 1.16 - .16 * d2, land = k > 1 ? 1 - cl((k - 1) / .3) : 0, out = 1 - cl((k - 1.1) / .16), y = b.y - up * (1 - d2), hot = 1 - .9 * sm((k - FORM - .1) / .24);
      g.save(); g.translate(b.x, y); g.rotate((b.rot || 0) * Math.PI / 180); g.globalCompositeOperation = 'lighter'; const Q = b.w * (1.05 + land * .35), f = g.createRadialGradient(0, 0, b.w * .2, 0, 0, Q); f.addColorStop(0, rgba(C1, (.55 * F * (1 - d2 * .5) + .3 * land) * out)); f.addColorStop(1, rgba(C0, 0)); g.globalAlpha = 1; g.fillStyle = f; g.fillRect(-Q, -Q, Q * 2, Q * 2);
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = F * out; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = b.w * .16 * (1 - d2) * q; g.shadowOffsetY = b.w * .12 * (1 - d2) * q; g.drawImage(im, -b.w / 2 * z, -hB / 2 * z, b.w * z, hB * z); g.shadowColor = 'transparent';
      g.globalCompositeOperation = 'lighter'; g.fillStyle = C2; g.globalAlpha = F * out * cl(hot + land * .35); g.fillRect(-b.w / 2 * z, -hB / 2 * z, b.w * z, hB * z); g.restore(); }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame); setTimeout(() => drop(e), dur * 1.3 + 200); return wait(dur);
}
// a destroyed card that goes to no pile (a Token): the same pieces, which fall and fade where it was
export const fall = (a, art) => on() && a ? stream(a, { x: a.x, y: a.y + a.w, w: a.w }, 'gy', { at: BREAK_AT, ms: 760, art, fall: true }) : null;
// where a card on the board is on screen, for trip()
export const seat = u => { const a = cardAt(u); return a && { x: a.x, y: a.y, w: a.z * 112, rot: a.rot || 0 }; };
// a pile lights up for a moment
export function glow(side, kind, tone = kind === 'ban' ? 'ban' : 'gy', k = 1) {
  if (!on()) return; const b = pileBox(side, kind), h = b.w * 614 / 421, s = MOBILE ? .5 : 1, c = TONE[tone];
  const e = div(`left:${b.cx - b.w / 2}px;top:${b.cy - h / 2}px;width:${b.w}px;height:${h}px;border-radius:${4 * s}px;box-shadow:0 0 0 ${2 * s}px ${c[1]},0 0 ${22 * s}px ${5 * s}px ${c[0]},inset 0 0 ${18 * s}px ${c[0]}`);
  cam().appendChild(e); e.animate([{ opacity: 0 }, { opacity: .95 * k, offset: .2 }, { opacity: 0 }], { duration: 620 * sp(), easing: 'ease-out', fill: 'both' }); setTimeout(() => drop(e), 620 * sp() + 40);
}
// a card goes from its seat on the board into a pile, and the pile glows as it lands
export async function toPile(a, side, kind, o = {}) { if (!on() || !a) return; const b = pileBox(side, kind), tone = kind === 'ban' ? 'ban' : 'gy', ms = o.ms || 520; setTimeout(() => glow(side, kind), ((o.at || 0) + ms * .93) * sp()); await (o.from === 'break' ? stream : trip)(a, { x: b.cx, y: b.cy, w: b.w, rot: side === 1 ? 0 : 180 }, tone, o); }
// a Tributed monster lights up gold as it fades; its place is kept for the lights that go into the new monster
export function tribute(u) {
  if (!on()) return null; const a = cardAt(u); if (!a) return null; const g = spot(cam(), a, true), e = div('left:-56px;top:-81.5px;width:112px;height:163px;border-radius:4px;background:radial-gradient(#fffdf2,#ffe08f 55%,#ffab1f);box-shadow:0 0 26px 6px #ffab1f'); g.appendChild(e);
  e.animate([{ opacity: 0, transform: 'none' }, { opacity: .9, transform: 'none', offset: .4 }, { opacity: 0, transform: 'scale(.55)' }], { duration: 420 * sp(), easing: 'ease-in-out', fill: 'both' }); setTimeout(() => g.remove(), 420 * sp() + 40);
  return { x: a.x, y: a.y, w: a.z * 112 };
}
export const gather = (list, to) => Promise.all(list.map((a, i) => trip(a, { ...to, w: a.w }, 'gold', { ms: 380, at: 90 + i * 70 })));
