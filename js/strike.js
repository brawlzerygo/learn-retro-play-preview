/* Learn Retro Play: how cards hit the table and each other (Zack, 2026-12-27: "normal summons should also lift up and smack on the table",
   "playing spells/traps should be distinct as well", "a premium AAA title feeling"; his picks: attack A, Spell 2, Trap 2).
   A monster from the hand smacks down (smack), a Spell opens above its zone and lies down (pour), a Set Spell or Trap rises and turns over
   (reveal), an attacker pulls back and drives through its target (strike). Off at Instant speed, Basic effects and reduced motion, where
   js/table.js keeps its plain moves. Every move puts the card back exactly where it was, whatever happens on the way.
   Guard: tools/test_strike.mjs */
import * as THREE from '../vendor/three.module.min.js';
import { cam, launch, setBare } from './boardfx.js?v=1277&b=1798868486';
let T = null, MOBILE = false; let ok = () => false, life = () => null;
export function init(o) { ({ table: T, MOBILE, ok, life } = o); setBare(on); }
export const on = () => !!T && !T.dead && !document.hidden && ok();
export const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lin = k => k, out = k => 1 - Math.pow(1 - k, 3), io = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2, inn = k => k * k * k * k;
export const rgba = (h, a) => `rgba(${h[0]},${h[1]},${h[2]},${cl(a).toFixed(3)})`, HOT = [255, 250, 238], TONE = [[255, 138, 48], [96, 168, 255]];
export const cardW = p => { const v = p.clone(); v.x += T.CW / 2; return Math.abs(T.project(v).x - T.project(p).x) * 2; };
/* one canvas over the board for ms; fn(g, k, ms so far) draws a frame. Effects at the same time share it: each used to make its own full-screen canvas
   (6 MB on a phone, five at once), and phones low on memory drop the board's graphics (R-2754, 2026-12-27). A card or anything else put on top since keeps
   its place: the next effect then gets a second canvas. One canvas is kept for the next effect, and let go 4 s after the last one. Guard: tools/test_effect_canvas.mjs */
export const drop = e => { e.remove(); e.width = e.height = 0; };   // the memory goes now, not whenever the browser tidies up
const LAYERS = []; let spare = null, spareT = 0;
function layer(V, q) {
  const w = Math.floor(V.w * q), h = Math.floor(V.h * q), c = cam(), same = L => L.e.isConnected && c.lastElementChild === L.e && L.e.width === w && L.e.height === h && L.V.ox === V.ox && L.V.oy === V.oy && L.V.w === V.w && L.V.h === V.h;
  let L = LAYERS.find(same); if (L) return L;
  clearTimeout(spareT); const e = spare || document.createElement('canvas'); spare = null; e.className = 'dmo'; if (e.width !== w) e.width = w; if (e.height !== h) e.height = h;
  e.style.cssText = `left:${V.ox}px;top:${V.oy}px;width:${V.w}px;height:${V.h}px`; const g = e.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); c.appendChild(e);
  L = { e, V: { ox: V.ox, oy: V.oy, w: V.w, h: V.h }, fns: new Set() }; LAYERS.push(L);
  const end = () => { const i = LAYERS.indexOf(L); if (i < 0) return; LAYERS.splice(i, 1); if (spare) return drop(e); e.remove(); spare = e; clearTimeout(spareT); spareT = setTimeout(() => { if (spare) { drop(spare); spare = null; } }, 4000); };
  L.end = end;
  const f = now => { if (!LAYERS.includes(L)) return; if (!e.isConnected) return end();
    g.setTransform(q, 0, 0, q, -V.ox * q, -V.oy * q); g.clearRect(V.ox, V.oy, V.w, V.h);
    for (const x of L.fns) { const k = (now - x.t0) / x.dur; if (k >= 1) { L.fns.delete(x); continue; } g.save(); g.globalCompositeOperation = 'lighter'; try { x.fn(g, Math.max(0, k), now - x.t0); } catch (er) { L.fns.delete(x); console.error(er); } g.restore(); }
    if (!L.fns.size) return end(); requestAnimationFrame(f); };
  requestAnimationFrame(f); return L; }
export function paint(ms, fn) { const V = T.V, q = Math.min(MOBILE ? 2 : 1, devicePixelRatio || 1) || 1, dur = ms * T.speed, L = layer({ ox: V.ox, oy: V.oy, w: V.w, h: V.h }, q), x = { fn, dur, t0: performance.now() }; L.fns.add(x);
  setTimeout(() => { L.fns.delete(x); if (!L.fns.size) L.end(); }, dur + 400); }
export function glow(g, x, y, r, c, a) { if (r <= 0 || a <= 0) return; const f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, rgba(c, a)); f.addColorStop(.4, rgba(c, a * .45)); f.addColorStop(1, rgba(c, 0)); g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2); }
/* the hit: a hard white flash, spikes of light thrown the way the blow was going, a ring across the table and chips of light that fall */
export function impact(p, w, ang, col, size = 1, spread = 1.25) {
  const spikes = Array.from({ length: 18 }, (_, i) => { const r = Math.sin(i * 78.2) * .5 + .5, s = Math.cos(i * 41.7); return { a: ang + s * spread * Math.PI * .8, l: (.7 + r * 1.5) * (1.15 - Math.abs(s) * .5), t: .035 + r * .05, d: r * .06 }; });
  const bits = Array.from({ length: 22 }, (_, i) => { const r = Math.sin(i * 53.1) * .5 + .5, s = Math.cos(i * 19.3); return { a: ang + s * 1.7, v: 1.1 + r * 2.4, z: .012 + (i % 4) * .007, sp: s * 9, up: .5 + r }; });
  paint(560, (g, k) => { const W = w * size;
    glow(g, p.x, p.y, W * (1.1 + k * 1.2), col, .75 * (1 - cl(k / .7))); glow(g, p.x, p.y, W * .85 * (1 - k * .4), HOT, 1 - cl(k / .24));
    const R = W * (.35 + 2 * out(cl(k / .8))), ra = 1 - cl(k / .75); for (const [lw, c, a] of [[.2, col, .3], [.07, col, .7], [.028, HOT, .95]]) { g.strokeStyle = rgba(c, a * ra); g.lineWidth = W * lw * (1 - k * .75); g.beginPath(); g.ellipse(p.x, p.y, R, R * .66, 0, 0, 7); g.stroke(); }
    for (const s of spikes) { const u = cl((k - s.d) / .5); if (u <= 0 || u >= 1) continue; const h = W * s.l * out(u) * 1.35, b = W * s.l * 1.35 * Math.pow(u, 1.5), c = Math.cos(s.a), n = Math.sin(s.a), t = W * s.t * (1 - u); for (const [m, cc, a] of [[2.1, col, .55], [1, HOT, .95]]) { g.fillStyle = rgba(cc, a); g.beginPath(); g.moveTo(p.x + c * h, p.y + n * h); g.lineTo(p.x + c * b - n * t * m, p.y + n * b + c * t * m); g.lineTo(p.x + c * b * .8, p.y + n * b * .8); g.lineTo(p.x + c * b + n * t * m, p.y + n * b - c * t * m); g.fill(); } }
    for (const b of bits) { const d = W * b.v * out(k), x = p.x + Math.cos(b.a) * d, y = p.y + Math.sin(b.a) * d + W * (k * k * 1.1 - Math.sin(Math.PI * cl(k * 1.4)) * .25 * b.up), z = W * b.z * (1 - k * .6); g.save(); g.translate(x, y); g.rotate(b.sp * k); g.fillStyle = rgba(k < .3 ? HOT : col, 1 - Math.pow(k, 2.5)); g.beginPath(); g.moveTo(-z, -z * .5); g.lineTo(z * 1.3, 0); g.lineTo(-z * .4, z); g.fill(); g.restore(); } }); }
/* the light behind a moving card */
export function trail(c, ms, col) { const P = []; paint(ms + 220, (g, k, at) => { const v = c.g.position.clone(), q = T.project(v), w = cardW(v); if (at < ms * T.speed + 20) P.push({ ...q, w, t: at }); while (P.length && at - P[0].t > 190 * T.speed) P.shift(); if (P.length < 2) return; const end = 1 - cl((at - ms * T.speed) / (200 * T.speed));
    for (const [m, cc, a] of [[.82, col, .16], [.55, col, .22], [.26, col, .35], [.09, HOT, .7]]) { g.beginPath(); const n = P.length, S = P.map((p, i) => { const A = P[Math.max(0, i - 1)], B = P[Math.min(n - 1, i + 1)], dx = B.x - A.x, dy = B.y - A.y, l = Math.hypot(dx, dy) || 1, z = p.w * m * .5 * Math.pow(i / (n - 1), 1.2); return [p.x - dy / l * z, p.y + dx / l * z, p.x + dy / l * z, p.y - dx / l * z]; }); S.forEach((s, i) => g[i ? 'lineTo' : 'moveTo'](s[0], s[1])); for (let i = n - 1; i >= 0; i--) g.lineTo(S[i][2], S[i][3]); g.fillStyle = rgba(cc, a * end); g.fill(); } }); }
/* a direct attack: the hit runs on into the player's Life Points */
function toLife(p, w, who, col) { const q = life(who); if (!q) return; const dx = q.x - p.x, dy = q.y - p.y, D = Math.hypot(dx, dy);
  const S = Array.from({ length: 26 }, (_, i) => ({ d: (i % 13) * .02, o: Math.sin(i * 33.3), z: .02 + (i % 5) * .009 })); paint(620, (g, k) => { for (const s of S) { const at = u => { u = cl(u); const e = u * u * (3 - 2 * u), b = Math.sin(Math.PI * e) * s.o * D * .13; return [p.x + dx * e - dy / D * b, p.y + dy * e + dx / D * b]; }, u = (k - s.d) / .62; if (u <= 0 || u >= 1.12) continue; const [x, y] = at(u), [x2, y2] = at(u - .11); for (const [m, c, a] of [[2.6, col, .35], [1, HOT, .95]]) { g.strokeStyle = rgba(c, a * (1 - cl((u - 1) / .12))); g.lineWidth = w * s.z * m; g.lineCap = 'round'; g.beginPath(); g.moveTo(x2, y2); g.lineTo(x, y); g.stroke(); } } const l = cl((k - .55) / .45); if (l > 0) glow(g, q.x, q.y, w * 1.9, col, .8 * Math.sin(Math.PI * l)); }); }
/* cards near a heavy hit jump a little, the nearest ones first */
export function jolt(pos, amt = .1, reach = 2.2, skip = []) { for (const [u, c] of T.cards) { if (skip.includes(u)) continue; const d = c.g.position.distanceTo(pos), f = 1 - d / (T.CH * reach); if (f <= 0 || d < T.CW * .3 || c.g.position.y > .1) continue; const y = c.g.position.y, r = c.g.rotation.z, t = (c.g.position.x - pos.x) / (d || 1) * .12 * f; T.wait(d * 45).then(() => T.tween(230, k => { if (!T.cards.has(u)) return; const s = Math.sin(Math.PI * k); c.g.position.y = y + s * amt * f; c.g.rotation.z = r - t * s; }, lin)).then(() => { c.g.position.y = y; c.g.rotation.z = r; }); } }
/* the target takes the blow: knocked back and tipped, then it falls flat again */
function knock(u, dir, amt, ms = 330) { const c = u != null && T.cards.get(u); if (!c) return; const p = c.g.position.clone(), r = c.g.rotation.x, z = c.g.rotation.z; T.tween(ms, k => { if (!T.cards.has(u)) return; const s = k < .22 ? out(k / .22) : 1 - io((k - .22) / .78); c.g.position.set(p.x + dir.x * amt * s, p.y + s * .1, p.z + dir.z * amt * s); c.g.rotation.z = z + s * .16 * (dir.x < 0 ? 1 : -1); c.g.rotation.x = r + s * .1; }, lin).then(() => { c.g.position.copy(p); c.g.rotation.x = r; c.g.rotation.z = z; }); }
/* the card's own outline on the board, z times its size */
export function box4(pos, z = 1, def = false) { const a = (def ? T.CH : T.CW) / 2 * z, b = (def ? T.CW : T.CH) / 2 * z; return [[-a, -b], [a, -b], [a, b], [-a, b]].map(([x, y]) => T.project(new THREE.Vector3(pos.x + x, .012, pos.z + y))); }
export const loop = (g, P) => { g.beginPath(); P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p.x, p.y)); g.closePath(); };
/* a monster landing from the hand: dust, a jolt and its own outline thrown outward as light. The face stays clear */
export function smack(pos, p, big = false, def = false) { const q = T.project(pos), w = cardW(pos), col = TONE[p ? 1 : 0]; if (T.thud) T.thud(pos); jolt(pos, big ? .12 : .08, big ? 2.4 : 1.8);
  paint(380, (g, k) => { const a = 1 - k, in0 = box4(pos, 1, def); g.save(); g.beginPath(); g.rect(-50, -50, 5000, 5000); in0.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p.x, p.y)); g.closePath(); g.clip('evenodd');
    glow(g, q.x, q.y, w * 1.7, col, .8 * (1 - cl(k / .55))); const P = box4(pos, 1.02 + out(k) * .62, def); g.lineJoin = 'round'; for (const [lw, c, o] of [[.2, col, .3], [.08, col, .6], [.03, HOT, 1]]) { loop(g, P); g.strokeStyle = rgba(c, o * a); g.lineWidth = w * lw * (1 - k * .75); g.stroke(); }
    for (let i = 0; i < 16; i++) { const e = i % 4, t = .12 + .76 * ((i * .37) % 1), A = P[e], B = P[(e + 1) % 4], x = A.x + (B.x - A.x) * t, y = A.y + (B.y - A.y) * t, dx = x - q.x, dy = y - q.y, l = Math.hypot(dx, dy) || 1, L = w * (.25 + (i % 5) * .09) * (1 - k); g.strokeStyle = rgba(i % 3 ? col : HOT, .9 * a); g.lineWidth = w * .02; g.beginPath(); g.moveTo(x, y); g.lineTo(x + dx / l * L, y + dy / l * L); g.stroke(); } g.restore(); }); }

export const GREEN = [52, 224, 178], PINK = [255, 74, 160];
/* light pours out from under a card that floats, then runs out across the board as it lies down */
export function pour(pos, col, ms = 640, lie = .5) { const w = cardW(pos), q = T.project(pos); paint(ms, (g, k) => { const up = Math.sin(Math.PI * cl(k / (lie * 1.6))); glow(g, q.x, q.y, w * 1.7 * (.6 + .4 * up), col, .6 * up); for (let i = 0; i < 3; i++) { const u = cl((k - lie - i * .07) / .42); if (u <= 0 || u >= 1) continue; loop(g, box4(pos, 1 + out(u) * (1.1 - i * .2))); g.strokeStyle = rgba(i ? col : HOT, .75 * (1 - u)); g.lineWidth = w * .045 * (1 - u); g.stroke(); } }); }
/* a Set Spell or Trap turned face-up: it rises toward you, turns over in the air and lies down in its own light */
export async function reveal(u, id, kind) { const c = T.cards.get(u); if (!c) return; const y = c.g.position.y, z0 = c.g.position.z, z = c.g.scale.x, near = c.side === 1 ? 0 : .5, up = k => { c.g.position.y = y + .7 * k; c.g.position.z = z0 + near * k;   /* theirs comes toward the middle, so it never runs off the top of the screen */ c.g.scale.setScalar(z * (1 + .5 * k)); }; c.ride = true; document.body.classList.add('lifting');
  try { pour(c.g.position.clone(), kind === 'spell' ? GREEN : PINK, 1450, .68); await T.tween(230, up, out); await T.flip(u, id, true); await T.tween(110, () => {}, lin); await T.tween(210, k => up(1 - k), io); }
  finally { up(0); c.ride = false; document.body.classList.remove('lifting'); } }
/* one attack. u: the attacker, t: the target or null for a direct attack, to: where it lands, p: who attacks. o.strike(ms) says how long until contact.
   It pulls back and rears up, drives straight through, holds on the hit, then flies home */
export async function strike(u, t, to, p, o = {}) {
  const c = T.cards.get(u); if (!c) return; const col = TONE[p ? 1 : 0], p0 = c.g.position.clone(), r0 = c.g.rotation.clone(), y0 = r0.y, direct = t == null, dir = to.clone().sub(p0); dir.y = 0; const dist = dir.length() || 1; dir.divideScalar(dist);
  let dy = Math.atan2(-dir.x, -dir.z) - y0; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI; if (c.def) dy = 0;
  const S = T.speed, at = (d, y) => { const v = p0.clone().addScaledVector(dir, d); v.y = y; return v; }, set = (a, b, k, yaw, r1, r2) => { c.g.position.lerpVectors(a, b, k); c.g.rotation.y = y0 + yaw; c.g.rotation.x = r1 + (r2 - r1) * k; };
  const pt = T.project(to.clone().setY(.05)), pa = T.project(p0), ang = Math.atan2(pt.y - pa.y, pt.x - pa.x), w = cardW(to.clone().setY(.05)), back = at(-.42, .62), hit = at(direct ? dist : dist * .84, .2);
  c.g.rotation.order = 'YXZ';
  try {
    if (o.final) { o.final.before(u, to, p); await T.tween(420, k => set(p0, back, k, dy * k, 0, -.55), out); await T.wait(230); } else await T.tween(230, k => set(p0, back, k, dy * k, 0, -.55), out); o.strike && o.strike(195 * S); await T.tween(75, k => { c.g.position.y = back.y + k * .05; c.g.rotation.x = -.55 - k * .08; }, lin);
    launch(); document.body.classList.add('striking'); trail(c, 120, col);   // the arrow, brackets and plates go as the card leaves
    await T.tween(120, k => set(back, hit, k, dy, -.63, .3), inn);
    if (o.final) { o.final.hit(pt, w, ang, col); } else { impact(pt, w, ang, col, direct ? 1.5 : 1.1, .75); T.shakeCam(direct ? .13 : .08); } if (direct) toLife(pt, w, p === 0 ? 1 : 0, col); knock(t, dir, .3); jolt(to, direct ? .16 : .08, direct ? 3 : 1.8, [u, t]); await T.wait(o.final ? 330 : 85);
    const r1 = c.g.rotation.x, y1 = c.g.position.y; await T.tween(300, k => { c.g.position.lerpVectors(hit, p0, io(k)); c.g.position.y = y1 + (p0.y - y1) * k + Math.sin(Math.PI * k) * .32; c.g.rotation.y = y0 + dy * (1 - io(k)); c.g.rotation.x = r1 * (1 - k); }, lin);
  } finally { c.g.position.copy(p0); c.g.rotation.copy(r0); document.body.classList.remove('striking'); o.final?.end(); }
  if (T.settle && T.cards.has(u)) T.settle(c, .03);
}
