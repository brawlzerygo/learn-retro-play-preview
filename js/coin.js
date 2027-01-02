/* The coin (Zack, 2026-12-22): Time Wizard on one side, the Learn Retro mark on the other, in metal that turns and catches the light. Heads is Time
   Wizard up. One small mesh (3,200 triangles, 3 draws) with its own small canvas, made for a toss and thrown away right after. A device that can't
   give it a 3D canvas, or that has dropped the board's before, gets two still pictures that turn (assets/coin/still-*.webp). Struck by tools
   (mockups/duel-entrance/coin.py); Time Wizard comes from our own card art. */
import * as THREE from '../vendor/three.module.min.js';
import { COINS, coinNow } from './coin-box.js?v=1277&b=1798868486';
const A = f => new URL(`../assets/coin/${f}.webp?v=2&b=1798868486`, import.meta.url).href;
const MAPS = ['heads-m', 'heads-n', 'tails-m', 'tails-n'];
/* The coin you picked in Collection, or the deck's own from Deck look (Zack, 2026-12-31). Its own front: relief, metal and color (<id>-n, -m, -c); the back is the Learn Retro mark in its metal */
const mine = () => { const id = coinNow(); return id === 'gold' ? null : id; };
const maps = id => id ? [id + '-m', id + '-n', 'tails-m', 'tails-n', id + '-c'] : MAPS;
let kept = null, keptId;   // the pictures, asked for while the deck screen is open
export const stills = (id = mine()) => id ? [A(id + '-heads'), A(id + '-tails')] : [A('still-heads'), A('still-tails')];
export function preloadCoin(still) { const id = mine(), key = (id || '') + !!still; if (kept && keptId === key) return; keptId = key; kept = (still ? stills(id) : maps(id).map(A)).map(u => { const i = new Image(); i.src = u; return i; }); }

// makeCoin(canvas) -> { draw(px, rx, ry, rz), free() }, or null when this device can't
export async function makeCoin(canvas, id = mine()) {
  let r; try { r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'default' }); } catch (e) { return null; }
  const junk = [r], keep = x => { junk.push(x); return x; };
  const free = () => { for (const x of junk.reverse()) try { x.dispose(); } catch (e) {} try { r.forceContextLoss(); } catch (e) {} };
  try {
    r.setPixelRatio(1); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = id ? 1.18 : 1.12;
    // a studio of soft lights, seen only in the metal
    const st = new THREE.Scene(); st.background = new THREE.Color(0x0b0705);
    const box = (x, y, z, w, h, c, k) => { const m = new THREE.Mesh(keep(new THREE.PlaneGeometry(w, h)), keep(new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: 2 }))); m.position.set(x, y, z); m.lookAt(0, 0, 0); st.add(m); };
    if (id) for (const l of [[-5, 6, 5, 5, 3, 0xfff3dc, 15], [6, 1, 4, 1.3, 7, 0xffeedd, 11], [-7, -1, 2, 1, 8, 0xbcd0ff, 7], [0, -7, 3, 9, 1.4, 0xffd0a0, 4], [1, 3, 9, 7, .7, 0xffffff, 6], [3, -3, 9, 5, .35, 0xffffff, 5], [0, 8, -3, 8, 3, 0xffffff, 5], [0, 0, 11, 24, 16, 0xd8d0c4, .75], [2.4, -1.6, 10, 5, 1.1, 0xffffff, 3.4]]) box(...l);   // whiter light: silver stays silver
    else {
    box(-5, 6, 5, 5, 3, 0xfff3dc, 15); box(6, 1, 4, 1.3, 7, 0xffd9a8, 11); box(-7, -1, 2, 1, 8, 0xbcd0ff, 7); box(0, -7, 3, 9, 1.4, 0xff9a4a, 5); box(1, 3, 9, 7, .7, 0xffffff, 6);
    box(3, -3, 9, 5, .35, 0xfff0d0, 5); box(0, 8, -3, 8, 3, 0xffe6c0, 5); box(0, 0, 11, 24, 16, 0xc9ab78, .62); box(2.4, -1.6, 10, 5, 1.1, 0xfff0d2, 3.4); }
    const pm = new THREE.PMREMGenerator(r), sc = new THREE.Scene(); sc.environment = keep(pm.fromScene(st, .015, .1, 50)).texture; pm.dispose();
    const cam = new THREE.PerspectiveCamera(28, 1, .1, 50); cam.position.z = 5.2;
    const L = new THREE.TextureLoader(), [hm, hn, tm, tn, hc] = await Promise.all(maps(id).map(async (f, i) => { const t = keep(await L.loadAsync(A(f))); t.anisotropy = 4; if (i === 4) t.colorSpace = THREE.SRGBColorSpace; return t; })), tint = id && COINS[id][3];
    const metal = (m, n) => { const k = keep(new THREE.MeshStandardMaterial({ color: tint || 0xffc65e, metalness: 1, roughness: 1, normalMap: n, roughnessMap: m, envMapIntensity: 1.15 }));
      k.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float cav = texture2D(roughnessMap, vRoughnessMapUv).r; diffuseColor.rgb *= mix(vec3(.42,.26,.13), vec3(1.), cav);\n#include <roughnessmap_fragment>'.replace(tint ? 'vec3(.42,.26,.13)' : '', tint ? 'vec3(.3)' : '')).replace('#include <opaque_fragment>', 'outgoingLight *= mix(.42, 1., cav);\n#include <opaque_fragment>'); }; return k; };
    const T = .085, g = new THREE.Group(), disc = keep(new THREE.CircleGeometry(1, 160)), front = () => keep(new THREE.MeshStandardMaterial({ map: hc, normalMap: hn, roughnessMap: hm, metalnessMap: hm, roughness: 1, metalness: 1, envMapIntensity: 1.25 })), a = new THREE.Mesh(disc, id ? front() : metal(hm, hn)), b = new THREE.Mesh(disc, metal(tm, tn));
    a.position.z = T; b.position.z = -T; b.rotation.x = Math.PI; g.add(a, b); sc.add(g);
    // the reeded edge
    const n = 1440, pos = [], nor = [], ix = [];
    for (let i = 0; i <= n; i++) { const t = i / n * Math.PI * 2, rr = 1 - .008 + .008 * Math.sin(t * 180), s = Math.cos(t * 180) * 1.1, nx = Math.cos(t) + s * Math.sin(t), ny = Math.sin(t) - s * Math.cos(t), q = Math.hypot(nx, ny);
      for (const z of [T, -T]) { pos.push(Math.cos(t) * rr, Math.sin(t) * rr, z); nor.push(nx / q, ny / q, 0); } if (i < n) { const j = i * 2; ix.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); } }
    const eg = keep(new THREE.BufferGeometry()); eg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); eg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); eg.setIndex(ix);
    g.add(new THREE.Mesh(eg, keep(new THREE.MeshStandardMaterial({ color: tint || 0xf0b650, metalness: 1, roughness: .24, side: 2 }))));
    if (id) { const k = new THREE.DirectionalLight(0xfff6ea, 1.6); k.position.set(-3, 4, 6); sc.add(k); }
    let size = 0; const c = { el: canvas, info: r.info, free, lost: () => r.getContext().isContextLost(),
      draw(px, rx, ry = 0, rz = 0) { if (px !== size) { size = px; r.setSize(px, px, false); } g.rotation.set(rx, ry, rz); r.render(sc, cam); } };
    c.draw(64, 0); return c;   // the first draw builds everything, before anything moves
  } catch (e) { free(); return null; }
}

const cl = x => Math.max(0, Math.min(1, x)), out = x => 1 - (1 - x) ** 3;
export const PROP = .76;   // the coin's width inside its picture
// where the coin is, f of the way through its toss (0 to 1): the turn, how high, how big. tails lands on the other side
export function tossAt(f, tails) { const e = f < .5 ? .5 * (1 - (1 - 2 * f) ** 1.5) : .5 + .5 * (1 - (2 - 2 * f) ** 1.5), hop = Math.sin(Math.PI * f);
  return { rx: -(1 - (f + e) / 2) * Math.PI * 12 + (tails ? Math.PI : 0), rz: .1 * (1 - f), y: (1 - out(cl(f * 2.2))), hop, sc: .6 + .4 * f + .42 * hop }; }
export const wobble = ld => Math.sin(ld * Math.PI * 3) * (1 - ld) * (ld > 0 ? 1 : 0);

/* tossCoins(hosts, res, { size, still, gap }): one toss in each host element, res[i] true for heads. One 3D coin draws them all, each into its own flat
   canvas. Used by the online toss and by cards that toss coins. Returns { done: a promise when the last one has landed, stop() }. */
export function tossCoins(hosts, res, { size, still = false, gap = 180, dur = 1300 } = {}) {
  let on = true, coin = null, raf = 0, end; const done = new Promise(r => { end = r; }), px = Math.round(size * Math.min(2, devicePixelRatio || 1));
  const stop = () => { if (!on) return; on = false; cancelAnimationFrame(raf); if (coin) coin.free(); coin = null; end(); };
  const flat = () => { const s = stills(); hosts.forEach(h => { h.innerHTML = `<span class="coin2"><img alt="" src="${s[0]}"><img alt="" src="${s[1]}"></span>`; }); };
  const cv = hosts.map(h => { h.textContent = ''; const c = document.createElement('canvas'); c.width = c.height = px; c.style.cssText = `display:block;width:${size}px;height:${size}px`; h.appendChild(c); return c; });
  (async () => {
    if (!still) coin = await makeCoin(document.createElement('canvas')); if (!on) { if (coin) coin.free(); coin = null; return; }
    if (!coin) flat();
    const el = hosts.map(h => h.firstElementChild); let t0 = 0; const last = dur + (hosts.length - 1) * gap;
    const step = now => { if (!on) return; if (!t0) t0 = now; const t = now - t0; if (coin && coin.lost()) { coin = null; flat(); el.splice(0, el.length, ...hosts.map(h => h.firstElementChild)); }
      hosts.forEach((h, i) => { if (!h.isConnected) return; const f = cl((t - i * gap) / dur), ld = cl((t - i * gap - dur) / 700), p = tossAt(f, !res[i]), w = wobble(ld);
        el[i].style.transform = `translateY(${p.y * size * .5 - p.hop * size * .22}px) scale(${.8 * p.sc + .2})`; el[i].style.opacity = t < i * gap ? 0 : 1;
        if (coin) { coin.draw(px, p.rx + w * .16, w * .1 + .22 * ld, p.rz); const x = cv[i].getContext('2d'); x.clearRect(0, 0, px, px); x.drawImage(coin.el, 0, 0); }
        else el[i].style.setProperty('--rx', p.rx + 'rad'); });
      if (t >= last) end(); if (t >= last + 700 || !hosts[0].isConnected) return stop(); raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
  })();
  return { done, stop };
}
