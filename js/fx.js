/* Learn Retro Play: duel effect styles (Zack, 2026-11-25: "the dueling experience absolutely needs to deliver").
   Three styles to compare, picked with ?fx=a|b|c (no ?fx is today's look):
     a  Broadcast Pro: today's Broadcast look sharpened into a TV tournament: lower-third callouts with the card art, a light streak on
        every attack, a shatter for every destroy, a rewind sweep between turns. Fast and clean.
     b  Cinematic: the camera pushes in on the action, letterbox bars on big moments, a full-width art cut-in for big summons,
        a brief hit-stop and flash on impact, a warm lamp and drifting dust around the table.
     c  Arcade: punchy comic stamps (SUMMON!, DIRECT HIT!, DESTROYED!), speed-line bursts in the card's color, bouncing damage
        numbers and a combo counter for attacks in a row.
   Every style shares the same core: the shatter (the card's own art breaks into pieces), the attack streak and impact, the summon callout.
   Performance rule (play/CLAUDE.md): only transform and opacity animate; nothing loops while off screen. */
import * as THREE from '../vendor/three.module.min.js';
import { boss, isBig, setCuts } from './boss.js?v=1277&b=1798868486';
import { cropUrl } from './alternate-art.js?v=1277&b=1798868486';

export const STYLE = (() => { const v = new URLSearchParams(location.search).get('fx'); return v === 'off' ? null : ['a', 'b', 'c'].includes(v) ? v : 'b'; })();   // Cinematic by default (Zack, 2026-11-26: "B duel"); ?fx=off is the old look
let T = null, L = null, artUrl = null, rec = null, fmt = () => 'goat', MOBILE = false, REDUCED = false, sleep = ms => new Promise(r => setTimeout(r, ms)), B = null;   // B: the board's own effects (boardfx.js)
export function init(o) { ({ table: T, layer: L, artUrl, rec, MOBILE, REDUCED } = o); fmt = o.fmt; sleep = o.sleep || sleep; B = o.board || null; if (STYLE) document.getElementById('s-duel').dataset.fx = STYLE; ambient(); }
export const on = () => !!STYLE && !REDUCED;
/* the duel is on a board: its own material draws this moment. Only the look changes: every wait below is the same as the old effect's, so plays
   keep their pace (Zack, 2026-12-15: "actions happen way too fast", "QOL changes should just be visual and performance") */
const bd = () => STYLE === 'b' && !!B && B.on();

/* ---------- mock-up options (Zack, 2026-11-30: "mock up some other variations of the card being shattered effect, so not the red digital
   look but more of the card exploding, and same with that red line that goes over the field... more subtle and match the ui").
   ?shat=1|2|3 picks a destroy effect, ?aline=1|2|3 an attack line. ---------- */
const QV = new URLSearchParams(location.search);
// Zack picked option 1 (2026-11-30: "option 1 burst"): the Burst destroy and no attack line or damage sweep are the default; ?shat=0&aline=0
// brings back the old look, and the other options stay reachable by number for comparison
const pick = (k, d) => ['0', '1', '2', '3'].includes(QV.get(k)) ? +QV.get(k) : d;
export const VAR = { shat: pick('shat', 1), line: pick('aline', 1) };
self.__fxv = VAR;
let softTex = null;
function soft() {   // a soft round dot for sparks, dust and flashes
  if (softTex) return softTex; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); softTex = new THREE.CanvasTexture(c); return softTex;
}
function sprite(pos, color, size, additive = true, opacity = 1) {
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft(), color, transparent: true, opacity, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
  m.position.copy(pos); m.scale.setScalar(size); T.scene.add(m); return m;
}
// the card's face cut into uneven triangles, each its own mesh centred on itself so it spins in place
function shards(c, cols, rows, jit) {
  const face = c.up !== false ? c.m.material[2] : T.backMat, map = face && face.map, W = T.CW, H = T.CH, p0 = c.g.position.clone(), rotY = c.g.rotation.y + (c.def ? Math.PI / 2 : 0);
  const P = []; for (let j = 0; j <= rows; j++) { P.push([]); for (let i = 0; i <= cols; i++) { const edge = i === 0 || j === 0 || i === cols || j === rows;
    P[j].push([(i + (edge ? 0 : (Math.random() - 0.5) * jit)) / cols, (j + (edge ? 0 : (Math.random() - 0.5) * jit)) / rows]); } }
  const out = [], ax = new THREE.Vector3(0, 1, 0);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const a = P[j][i], b = P[j][i + 1], cc = P[j + 1][i + 1], d = P[j + 1][i];
    for (const tri of ((i + j) % 2 ? [[a, b, cc], [a, cc, d]] : [[a, b, d], [b, cc, d]])) {
      const xz = tri.map(([u, v]) => [(u - 0.5) * W, -(v - 0.5) * H]), cx = (xz[0][0] + xz[1][0] + xz[2][0]) / 3, cz = (xz[0][1] + xz[1][1] + xz[2][1]) / 3;
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(xz.flatMap(([x, z]) => [x - cx, 0, z - cz]), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(tri.flatMap(([u, v]) => [u, v]), 2));
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: map || null, color: map ? 0xffffff : 0x333333, transparent: true, side: THREE.DoubleSide }));
      const grp = new THREE.Group(); grp.add(m); grp.rotation.y = rotY; const off = new THREE.Vector3(cx, 0, cz).applyAxisAngle(ax, rotY);
      grp.position.copy(p0).add(off); grp.position.y = p0.y + 0.012; T.scene.add(grp); out.push({ grp, m, off });
    }
  }
  return { list: out, p0 };
}
const rnd = (a, b) => a + Math.random() * (b - a);
async function shatterVar(u, drawn) {
  const c = T.cards.get(u); if (!c) return false; const n = VAR.shat;
  const { list, p0 } = drawn ? { list: [], p0: c.g.position.clone() } : shards(c, n === 2 ? 4 : 6, n === 2 ? 5 : 8, n === 2 ? 0.5 : 0.8);
  T.cards.delete(u); T.unglow(u); if (drawn) setTimeout(() => T.scene.remove(c.g), 190 * (T.speed || 1)); else T.scene.remove(c.g);
  const parts = [], g = n === 2 ? -7 : -6;
  for (const s of list) {
    const dir = s.off.clone().setY(0); if (dir.lengthSq() < 1e-6) dir.set(rnd(-1, 1), 0, rnd(-1, 1)); dir.normalize();
    const sp = n === 1 ? rnd(1.6, 3.2) : n === 3 ? rnd(2.6, 4.6) : rnd(0.25, 0.8), up = n === 1 ? rnd(1.0, 2.2) : n === 3 ? rnd(0.6, 1.6) : rnd(0.2, 0.7);
    s.v = dir.multiplyScalar(sp).setY(up); s.spin = new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(n === 2 ? 3 : 9); s.rest = false;
  }
  if (n === 1) {   // Burst: a warm white flash, the card blows apart in shards, a spray of sparks
    const f = sprite(p0.clone().setY(0.25), 0xfff1dc, 0.4); const L2 = new THREE.PointLight(0xfff0d8, 5, 3.2); L2.position.copy(p0).setY(0.6); T.scene.add(L2);
    T.tween(380, k => { f.scale.setScalar(0.4 + k * 2.6); f.material.opacity = 1 - k; L2.intensity = 5 * (1 - k); }).then(() => T.scene.remove(f, L2));
    for (let i = 0; i < (MOBILE ? 14 : 26); i++) { const a = rnd(0, Math.PI * 2), sp = rnd(2.5, 5); parts.push({ m: sprite(p0.clone().setY(0.2), 0xffd9a8, rnd(0.05, 0.1)), v: new THREE.Vector3(Math.cos(a) * sp, rnd(1, 3), Math.sin(a) * sp), life: rnd(0.35, 0.6) }); }
    T.shakeCam(0.035);
  } else if (n === 2) {   // Crumble: the card cracks and shakes for a beat, then breaks into chunks that drop onto the mat, with a dust puff
    const base = list.map(s => s.grp.position.clone());
    await T.tween(220, k => list.forEach((s, i) => { s.grp.position.copy(base[i]).addScaledVector(s.off, 0.06 * k); s.grp.position.x += (Math.random() - 0.5) * 0.012; }), x => x);
    for (let i = 0; i < (MOBILE ? 5 : 9); i++) { const d = sprite(p0.clone().add(new THREE.Vector3(rnd(-0.3, 0.3), 0.08, rnd(-0.4, 0.4))), 0xb9a58c, rnd(0.25, 0.45), false, 0.55);
      parts.push({ m: d, v: new THREE.Vector3(rnd(-0.4, 0.4), rnd(0.15, 0.4), rnd(-0.4, 0.4)), life: rnd(0.8, 1.1), grow: 1.6, dust: true }); }
  } else {   // Shockwave: a bright flash on the card, a cream ring across the mat, fast shards and embers in the card's color
    const f = sprite(p0.clone().setY(0.2), 0xffffff, 1.2); T.tween(200, k => { f.material.opacity = 1 - k; f.scale.setScalar(1.2 + k); }).then(() => T.scene.remove(f));
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.26, 64), new THREE.MeshBasicMaterial({ color: 0xf4e8d4, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.copy(p0).setY(0.02); T.scene.add(ring);
    T.tween(520, k => { ring.scale.setScalar(1 + k * 7); ring.material.opacity = 0.8 * (1 - k); }).then(() => { T.scene.remove(ring); ring.geometry.dispose(); ring.material.dispose(); });
    const col = new THREE.Color(colorOf(c.id != null ? c.id : -1));
    for (let i = 0; i < (MOBILE ? 10 : 18); i++) parts.push({ m: sprite(p0.clone().add(new THREE.Vector3(rnd(-0.3, 0.3), 0.1, rnd(-0.4, 0.4))), col, rnd(0.06, 0.12)), v: new THREE.Vector3(rnd(-0.5, 0.5), rnd(0.8, 1.8), rnd(-0.5, 0.5)), life: rnd(0.6, 0.95), ember: true });
    T.shakeCam(0.05);
  }
  const dur = n === 2 ? 1000 : n === 3 ? 650 : 800; let last = 0;
  await T.tween(dur, k => { const t = k * dur / 1000, dt = t - last; last = t;
    for (const s of list) { if (!s.rest) { s.v.y += g * dt; s.grp.position.addScaledVector(s.v, dt); s.grp.rotation.x += s.spin.x * dt; s.grp.rotation.z += s.spin.z * dt;
      if (n === 2 && s.grp.position.y < 0.012) { s.grp.position.y = 0.012; if (Math.abs(s.v.y) < 0.6) { s.rest = true; } else { s.v.y *= -0.3; s.v.x *= 0.5; s.v.z *= 0.5; s.spin.multiplyScalar(0.4); } } }
      s.m.material.opacity = n === 2 ? (k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4) : 1 - k * k; }
    for (const q of parts) { const a = Math.min(1, t / q.life); q.m.position.addScaledVector(q.v, dt); if (!q.dust && !q.ember) q.v.y += g * dt;
      q.m.material.opacity = (q.dust ? 0.55 : 1) * (1 - a); if (q.grow) q.m.scale.multiplyScalar(1 + dt * q.grow); } });
  for (const s of list) { T.scene.remove(s.grp); s.m.geometry.dispose(); s.m.material.dispose(); }
  for (const q of parts) { T.scene.remove(q.m); q.m.material.dispose(); }
  return true;
}
// attack line options, drawn in screen space over the table
function lineVar(a, t, p) {
  const pa = scr(a), pt = t != null ? scr(t) : T.project(T.directAt(a) || T.screenToWorld(960 + (T.sx || 0), p === 0 ? 90 : 1000, 0.3)); if (!pa || !pt) return;
  const dx = pt.x - pa.x, dy = pt.y - pa.y, len = Math.hypot(dx, dy), ang = Math.atan2(dy, dx) * 180 / Math.PI;
  if (VAR.line === 2) kill(el('vguide', '<i></i><b></b>', `left:${pa.x}px;top:${pa.y}px;width:${len}px;transform:rotate(${ang}deg)`), 900);
  if (VAR.line === 3) kill(el('vbrk', '<i></i><i></i><i></i><i></i>', `left:${pt.x}px;top:${pt.y}px`), 900);
}

const ATTR = { DARK: '#9b5de5', LIGHT: '#ffd86a', EARTH: '#c98a4a', WATER: '#3aa8ff', FIRE: '#ff5a2a', WIND: '#47d47a', DIVINE: '#ffe27a' };
const colorOf = id => { const r = rec(fmt(), id); return r && ATTR[r.a] ? ATTR[r.a] : r && r.k === 'spell' ? '#2fbf8f' : r && r.k === 'trap' ? '#d04fa0' : '#ff8a3d'; };
const nameOf = id => { const r = rec(fmt(), id); return r ? r.n : ''; };
/* a long name in the summon cut-in fits its band (game-design's duel batch 2a, 2026-12-02): at most 2 lines, stepping the size down from
   the normal one to a floor of 60%, the same way fitBtn fits button text */
function fitName(b) {
  if (!b) return; const base = parseFloat(getComputedStyle(b).fontSize); b.style.fontSize = '';
  for (let k = 1; k >= 0.6; k -= 0.04) { b.style.fontSize = (base * k).toFixed(1) + 'px'; const lh = parseFloat(getComputedStyle(b).lineHeight) || base * k * 0.9;
    if (b.scrollWidth <= b.clientWidth + 1 && b.offsetHeight <= lh * 2 + 2) return; }
}
const el = (cls, html = '', style = '') => { const d = document.createElement('div'); d.className = 'fx ' + cls; d.innerHTML = html; if (style) d.style.cssText = style; L.appendChild(d); return d; };
const kill = (d, ms) => setTimeout(() => d.remove(), ms);
const scr = u => T.cardScreen(u) || null;
let comboN = 0, comboT = 0, CUT = 'big';
export function setCutins(v) { CUT = v || 'big'; setCuts(CUT); }
let ZOOM = true; export function setZoom(v) { ZOOM = v !== false; if (!ZOOM) { const d = document.getElementById('s-duel'); if (d) d.classList.remove('lbox'); } }   // Settings > Battle zoom (a player's ask, 2026-12-09: the bars covered card info)   // Settings > Summon cut-ins: big | all | off

/* ---------- the camera push (Cinematic): the backdrop, the 3D table and the badges scale together, so cards stay on the painted mat ---------- */
// the 3D table zooms inside its own renderer (table.zoom): a CSS scale on the WebGL canvas broke the board in Chrome (R-1155, 2026-12-04)
const CAM = () => ['#scene', '#ov'].map(s => document.querySelector(s)).filter(Boolean);
// the overlays follow the table's own zoom tween, set in the same frame the table draws: a separate CSS transition on these big layers
// left Chrome showing half-drawn frames as missing strips across the board (seen in a Practice demo, 2026-12-05)
function camHook() { if (!T || T.onZoom) return; T.onZoom = (k, p) => { const on = Math.abs(k - 1) > 1e-4; for (const e of CAM()) { e.style.transition = ''; e.style.transformOrigin = p ? `${p.x}px ${p.y}px` : ''; e.style.transform = on ? `scale(${k})` : ''; } if (B) B.camSync(on ? `scale(${k})` : '', p ? `${p.x}px ${p.y}px` : ''); }; }
async function push(pt, k = 1.12, ms = 520) {
  if (STYLE !== 'b' || !pt || !ZOOM) return;
  camHook(); if (T && T.zoom) T.zoom(pt, k, ms, 'out');
}
function release(ms = 600) { if (STYLE !== 'b') return; camHook(); if (T && T.zoom) T.zoom(null, 1, ms, 'inOut'); }
function letterbox(onn) { if (STYLE !== 'b' || (onn && !ZOOM)) return; document.getElementById('s-duel').classList.toggle('lbox', onn); }

/* ---------- ambient life around the table ---------- */
function ambient() {
  if (!STYLE || REDUCED) return; const s = document.getElementById('s-duel');
  if (STYLE === 'b' && !s.querySelector('.fx-amb')) { const a = document.createElement('div'); a.className = 'fx-amb'; a.innerHTML = '<i class="lampglow"></i><i class="vign"></i>' + (MOBILE ? '' : Array.from({ length: 14 }, (_, i) => `<b style="left:${8 + (i * 61) % 84}%;top:${10 + (i * 37) % 70}%;animation-delay:${-i * 1.3}s;animation-duration:${9 + (i % 5) * 2}s"></b>`).join('')); s.insertBefore(a, document.getElementById('ov')); }
  if (STYLE === 'c' && !s.querySelector('.fx-amb')) { const a = document.createElement('div'); a.className = 'fx-amb arc'; a.innerHTML = '<i class="vign"></i>'; s.insertBefore(a, document.getElementById('ov')); }
}

/* ---------- summons ---------- */
export async function summon(u, id, how, p) {
  if (!on()) return; const pt = scr(u), name = nameOf(id), col = colorOf(id), r0 = rec(fmt(), id) || {};
  /* the big cut-in (a player's report, 2026-12-03: it covered the board on phones for a Level 3 Test Tiger): by default only the boss
     monsters listed in js/boss.js (Zack, 2026-12-24); Settings > Summon cut-ins can show every summon or none */
  const big = isBig(how, r0);
  const label = { normal: 'Normal Summon', tribute: 'Tribute Summon', special: 'Special Summon', xyz: 'Xyz Summon', synchro: 'Synchro Summon', fusion: 'Fusion Summon', ritual: 'Ritual Summon', flip: 'Flip Summon', gemini: 'Gemini Summon' }[how] || 'Summon';
  if (STYLE === 'a') {   // a lower-third with the card art, and a ring on the card
    const d = el(`l3 ${p ? 'op' : ''}`, `<div class="l3-art" style="background-image:url(${artUrl(id)})"></div><div class="l3-t"><span>${label}</span><b>${name}</b></div>`, `--c:${col}`); kill(d, 2200);
    if (pt) kill(el('ring', '', `left:${pt.x}px;top:${pt.y}px;--c:${col}`), 900);
    return sleep(big ? 520 : 200);
  }
  if (big && await boss(u, id, r0, (p ? (self.__lrOpp || 'Computer') + ' · ' : '') + label)) return;   // its art out of the smack (js/boss.js); below: Basic effects, reduced motion, a picture that didn't load
  if (bd()) {   // the board's own art: a plate over the card, or the full-width plate for a big summon
    if (big) { push(pt, 1.14, 600); B.big(id, (p ? (self.__lrOpp || 'Computer') + ' · ' : '') + label, u); await sleep(1450); release(700); return sleep(250); }
    B.land(u); B.name(pt, label, name);   // no camera push on a plain summon (flicker on phones, Zack 2026-12-15)
    if (how === 'flip') return sleep(120);   // no wait after a Flip Summon
    await sleep(700); return;
  }
  if (STYLE === 'b') {   // big: letterbox, push in, a full-width art cut-in with the name; normal: a gentle push and a name card
    if (big) {
      letterbox(true); push(pt, 1.14, 600);
      /* the cream cut-in (Zack, 2026-12-03: "I love the special summon UI"; play/mockups/duel-2b/BUILD_SPEC.md): stripes, the kind of summon,
         the name and stats, and the monster's art-only crop filling the right side (top of the plate on phones) and fading into the cream */
      const r = rec(fmt(), id) || {}, crop = (self.TILE_ART && self.TILE_ART.includes(+id)) || (self.CUT_ART && self.CUT_ART.includes(+id));
      const art = crop ? `background:none;background-image:url(${cropUrl(id)});background-size:cover;background-position:50% 30%;background-repeat:no-repeat` : `background:url(${artUrl(id)}) 50% 37.7%/132.8% auto no-repeat`;
      const stats = r.atk != null ? `ATK ${r.atk} · DEF ${r.def ?? '?'}${r.lv ? ` · ${r.k === 'xyz' ? 'Rank' : 'Level'} ${r.lv}` : ''}` : '';
      const d = el(`cutin2 ${p ? 'op' : ''}`, `<div class="c2"><div class="c2a" style="${art}"></div><i class="c2s"></i><div class="c2t"><span>${p ? (self.__lrOpp || 'Computer') + ' · ' : ''}${label}</span><b>${name}</b>${stats ? `<small>${stats}</small>` : ''}</div></div>`); kill(d, 1900); fitName(d.querySelector('.c2t b'));
      await sleep(1450); release(700); letterbox(false); return sleep(250);
    }
    /* no camera push on a plain summon: the whole board zoomed in and out on every one, which read as flicker on phones (Zack, 2026-12-15:
       "the screen flickers a lot during duels - when summoning, flip, zooming"); big summons and attacks keep theirs (Settings, Battle zoom) */
    for (const o of L.querySelectorAll('.fx.namecard')) o.remove();   // one name card at a time (Zack's fit rule, 2026-12-03)
    const d = el('namecard', `<span>${label}</span><b>${name}</b>`, `left:${pt ? pt.x : 960}px;top:${pt ? pt.y - 150 : 400}px`); kill(d, 1500);
    if (how === 'flip') return sleep(120);   // the card has already turned over: its name shows while you go on (Zack, 2026-12-15: "the flip summon delay is still there")
    await sleep(700); return;
  }
  // Arcade: a stamp and a speed-line burst in the card's color
  if (pt) { kill(el('lines', '', `left:${pt.x}px;top:${pt.y}px;--c:${col}`), 700); kill(el('stamp', `${big ? label.split(' ')[0] + ' summon!' : 'Summon!'}`, `left:${pt.x}px;top:${pt.y - 40}px;--c:${col}`), 1300); }
  if (how === 'xyz' || how === 'synchro' || how === 'fusion') confetti(pt, col);
  return sleep(big ? 420 : 160);
}

/* ---------- spell, trap and effect activations ---------- */
export async function activate(u, id, p, link) {
  if (!on() || id == null) return; if (bd()) return B.activate(u, id, p, link); const pt = scr(u), name = nameOf(id), col = colorOf(id);
  if (STYLE === 'a') { kill(el(`l3 sm ${p ? 'op' : ''}`, `<div class="l3-art" style="background-image:url(${artUrl(id)})"></div><div class="l3-t"><span>${link > 1 ? 'Chain Link ' + link : 'Activate'}</span><b>${name}</b></div>`, `--c:${col}`), 1800); return; }
  if (STYLE === 'b') { const d = el('showcard', `<div class="sc-card" style="background-image:url(${artUrl(id)})"></div>`, `--c:${col};--x:${pt ? pt.x : 960}px;--y:${pt ? pt.y : 540}px`); kill(d, 1500); await sleep(900); return; }
  if (pt) kill(el('stamp sm', link > 1 ? `Chain ${link}!` : 'Activate!', `left:${pt.x}px;top:${pt.y - 40}px;--c:${col}`), 1100);
}

/* ---------- attacks: before the lunge (wind-up) and at the hit ---------- */
export async function attackStart(a, t, p) {
  if (!on()) return; const pa = scr(a), pt = t != null ? scr(t) : T.project(T.directAt(a) || T.screenToWorld(960 + (T.sx || 0), p === 0 ? 90 : 1000, 0.3)); if (!pa) return;
  if (bd()) { push({ x: (pa.x + pt.x) / 2, y: (pa.y + pt.y) / 2 }, 1.1, 420); return B.attack(a, t, p); }
  /* no cinema bars here: an attack can wait on your response, and the bars covered both players' Life Points until you answered. Only boards
     without their own attack drawing had them, the Gauntlet's three (a player's report, 2026-12-23). Guard: tools/test_pick_reading.mjs */
  if (STYLE === 'b') push({ x: (pa.x + pt.x) / 2, y: (pa.y + pt.y) / 2 }, 1.1, 420);
  if (VAR.line) { lineVar(a, t, p); return; }
  // the streak: a beam of light from attacker to target, drawn on, then gone
  const dx = pt.x - pa.x, dy = pt.y - pa.y, len = Math.hypot(dx, dy), ang = Math.atan2(dy, dx) * 180 / Math.PI;
  kill(el(`streak s${STYLE}`, '', `left:${pa.x}px;top:${pa.y}px;width:${len}px;transform:rotate(${ang}deg);--c:${p === 0 ? '#ff8a3d' : '#7fb8ff'}`), 900);
}
export async function attackHit(a, t, p, direct) {
  if (!on()) return; const pt = t != null ? scr(t) : T.project(T.directAt(a) || T.screenToWorld(960 + (T.sx || 0), p === 0 ? 90 : 1000, 0.3)); if (!pt) return;
  if (bd()) { B.hit(a, t, p); return sleep(140); } if (B.isBare()) return;   // js/strike.js has drawn the hit
  const col = p === 0 ? '#ffb070' : '#9fd0ff';
  kill(el('impact', '<i></i><i></i>', `left:${pt.x}px;top:${pt.y}px;--c:${col}`), 800);
  if (STYLE === 'b') { const f = el('flash'); kill(f, 260); await sleep(140); }   // hit-stop
  if (STYLE === 'c') {
    const now = performance.now(); comboN = now - comboT < 6000 ? comboN + 1 : 1; comboT = now;
    kill(el('stamp big', direct ? 'Direct hit!' : 'Bam!', `left:${pt.x}px;top:${pt.y - 30}px;--c:${col}`), 1100); kill(el('lines', '', `left:${pt.x}px;top:${pt.y}px;--c:${col}`), 700);
    if (comboN >= 2) kill(el('combo', `<b>${comboN}</b> hit combo`), 1400);
  }
}
export function attackEnd() { if (bd()) B.attackEnd(); if (STYLE === 'b') { release(520); letterbox(false); } }

/* ---------- damage ---------- */
export function damage(p, n, lpEl) {
  if (!on() || !lpEl) return; const r = lpEl.getBoundingClientRect(), sr = document.getElementById('stage').getBoundingClientRect(), k = sr.width / (MOBILE ? 390 : 1920);
  const x = (r.left + r.width / 2 - sr.left) / k, y = (r.top + r.height / 2 - sr.top) / k;
  if (STYLE === 'c') kill(el('bignum', `-${n}`, `left:${x}px;top:${y + (p === 0 ? -140 : 140)}px`), 1300);
  if (STYLE === 'b' && n >= 1000 && !bd()) kill(el('flash red'), 380);
  lpEl.classList.remove('fxhit'); void lpEl.offsetWidth; lpEl.classList.add('fxhit');
}

/* ---------- destroy: the card's own art breaks into pieces that fly apart and fall ---------- */
// drawn: the break itself is already being drawn (js/duel-motion.js, the same on every board), so only the board's flash and sparks are added here
export async function shatter(u, drawn) {
  if (on() && bd()) { if (!T.cards.has(u)) return false; const w = T.tween(800, () => {}); await B.destroy(u); await w; return true; }   // each board's own color and extras around the break
  if (VAR.shat && on()) return shatterVar(u, drawn);   // reduced motion keeps the plain fade
  const c = T.cards.get(u); if (!c) return false; if (!on()) return false;
  const face = c.up !== false ? c.m.material[2] : T.backMat, map = face && face.map;
  const p0 = c.g.position.clone(), rotY = c.g.rotation.y, def = !!c.def, cols = 4, rows = 5, W = T.CW, H = T.CH, pieces = [];
  T.burst(p0, 0xff6a3c, 0.9);
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const g = new THREE.PlaneGeometry(W / cols, H / rows), uv = g.attributes.uv;
    for (let v = 0; v < uv.count; v++) uv.setXY(v, (i + uv.getX(v)) / cols, (j + uv.getY(v)) / rows);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: map || null, color: map ? 0xffffff : 0x333333, transparent: true, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2; const grp = new THREE.Group(); grp.add(m); grp.rotation.y = rotY + (def ? Math.PI / 2 : 0);
    const lx = (i + 0.5) / cols * W - W / 2, lz = -((j + 0.5) / rows * H - H / 2); const off = new THREE.Vector3(lx, 0, lz).applyAxisAngle(new THREE.Vector3(0, 1, 0), grp.rotation.y);
    grp.position.copy(p0).add(off); grp.position.y = p0.y + 0.01; T.scene.add(grp);
    pieces.push({ grp, m, v: off.clone().normalize().multiplyScalar(0.9 + Math.random() * 1.1).setY(1.2 + Math.random() * 1.4), spin: new THREE.Vector3(Math.random() * 6 - 3, Math.random() * 6 - 3, Math.random() * 6 - 3) });
  }
  T.cards.delete(u); T.unglow(u); T.scene.remove(c.g);
  const g = -5.5; let last = 0;
  await T.tween(STYLE === 'b' ? 900 : 700, k => { const t = k * (STYLE === 'b' ? 0.9 : 0.7), dt = t - last; last = t;
    for (const s of pieces) { s.v.y += g * dt; s.grp.position.addScaledVector(s.v, dt); s.grp.rotation.x += s.spin.x * dt; s.grp.rotation.z += s.spin.z * dt; s.m.material.opacity = 1 - k * k; } });
  for (const s of pieces) { T.scene.remove(s.grp); s.m.geometry.dispose(); s.m.material.dispose(); }
  if (STYLE === 'c') kill(el('stamp', 'Destroyed!', `left:${T.project(p0).x}px;top:${T.project(p0).y - 30}px;--c:#ff5a3c`), 1100);
  return true;
}

/* ---------- turn change: no cinema bars on phones, where the bottom one covered your Life Points (Zack, 2026-12-28) ---------- */
export async function turn(mine, n) {
  if (!on()) return false;
  if (bd()) { B.turn(mine, n); await sleep(1250); return true; }
  if (STYLE === 'a') { const d = el(`rewind ${mine ? '' : 'op'}`, `<i><svg class="uiIcon ui-rewind" aria-hidden="true"><use href="#i-rewind"/></svg></i><b>${mine ? (self.__lrMe ? self.__lrMe + "'s turn" : 'Your turn') : (self.__lrOpp || 'Computer') + "'s turn"}</b><span>Turn ${n}</span>`); kill(d, 1500); await sleep(950); return true; }
  if (STYLE === 'b') { if (!MOBILE) letterbox(true); const d = el(`turnc ${mine ? '' : 'op'}`, `<span>Turn ${n}</span><b>${mine ? (self.__lrMe ? self.__lrMe + "'s turn" : 'Your turn') : (self.__lrOpp || 'Computer') + "'s turn"}</b>`); kill(d, 1700); await sleep(1250); letterbox(false); return true; }
  const d = el(`turnarc ${mine ? '' : 'op'}`, `<b>${mine ? 'Your turn!' : 'Their turn!'}</b><span>Turn ${n}</span>`); kill(d, 1300); await sleep(850); comboN = 0; return true;
}

function confetti(pt, col) { if (!pt) return; for (let i = 0; i < (MOBILE ? 12 : 22); i++) { const a = Math.random() * Math.PI * 2, d = 120 + Math.random() * 160; kill(el('cf', '', `left:${pt.x}px;top:${pt.y}px;--x:${Math.cos(a) * d}px;--y:${Math.sin(a) * d - 60}px;--r:${Math.random() * 720 - 360}deg;background:${i % 3 ? col : '#fff'}`), 1300); } }

export function setReduced(value) { REDUCED = value; }
