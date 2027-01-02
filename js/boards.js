/* Learn Retro Play: duel boards (Zack, 2026-11-26: new boards, with Master Duel's Duel Fields as inspiration only; the board itself reacts
   to plays; a new layout; no light ring when a card lands). Everything here is ours: drawn in code, no Konami or Master Duel assets.

   A board is three things:
     1. a layout: where every zone sits (your side; the computer's side is the same turned round). Table.slot() reads it, so cards land
        on the drawn zones;
     2. a world: the mat (painted on a canvas), the floor around it and a few props on its rim, so the board is a diorama in its scene;
     3. reactions: one floor shader per board that lights summons, attacks, destroys, activations, new turns and hits, plus lasting state
        (a glow under every occupied zone in its card's color, the turn player's half, the phase, low Life Points).
   Only transform and opacity animate (and the shader's progress); nothing loops when nothing happens.

   Boards: arena (Arena Lights), rewind (Rewind), rune (Runestone). Pick with ?mat=<id> or Settings (lrplay:set mat). */
import * as THREE from '../vendor/three.module.min.js';
import { ICONS } from './icons.js?v=1277&b=1798868486';
import { tint } from './season-tint.js?v=1277&b=1798868486';

const B = (x, y, z = 0) => new THREE.Vector3(x, z, -y);
const TAPE = new URLSearchParams(location.search).get('tape') !== '0';   // ?tape=0 shows the old den floor, for comparison
const CW = 0.6, CH = 0.875, ZH = CH + 0.08;
// SQUARE ZONES MOCK-UP (Zack, 2026-12-16): Monster and Spell/Trap zones are squares as wide as a card is tall, so a Defense card lies at
// full size; the piles (Field, Extra, GY, Deck, Banished) are PS of a card, in the same rows with the same gap
let GAP = 0.06, ZW = CH + 0.08, PITCH = ZW + GAP, PS = 0.62, PZW = PS * CW + 0.08, PZH = PS * CH + 0.08, BAN = 0;
// computers and tablets (Zack, 2026-12-22, drawing: mockups/big-piles): the piles are as big as the cards on the field. Phones never call this
export function bigPiles() { PS = 1; GAP = 0.04; PITCH = ZW + GAP; PZW = CW + 0.08; PZH = CH + 0.08; BAN = -0.03; TW = 164; }
// wide zones on desktop (Zack, 2026-12-01: "make the card tiles slightly wider, like the reference, so defense position monsters still appear at
// regular size"): every zone is as wide as a card lying sideways, the columns spread to match and the mat grows to hold them
let WIDE = false;
export function wideZones() { WIDE = true; ZW = CH + 0.08; PITCH = ZW + 0.1; MAT_R.x0 = -5.3; MAT_R.x1 = 5.3; }
const YOU = 0xff6a1f, THEM = 0x5aa8ff, DANGER = 0xff2a3a;
const PHASES = ['draw', 'standby', 'main1', 'battle', 'main2', 'end'];
const PH_LABEL = ['DRAW', 'STANDBY', 'MAIN 1', 'BATTLE', 'MAIN 2', 'END'];
const ATTR = { DARK: 0x9b5de5, LIGHT: 0xffd86a, EARTH: 0xd0904c, WATER: 0x3aa8ff, FIRE: 0xff5a2a, WIND: 0x47d47a, DIVINE: 0xffe27a };

/* ---------------------------------------------------------------- layouts: (zone, i) -> [x, y] on your side
   Zones always sit side by side in straight rows, every gap the same, piles on the same rows (Zack, 2026-11-26: "the boards card tiles
   need to always be next to each other exactly and not staggered"). A board changes the lane between the fields and where the piles go. */
// Portrait fits five full Defense cards plus two side stacks in the live camera.
// Reserve a gutter inside the existing outer edge, even with a 60-card stack.
const portraitGrid = { pitch: .900, tile: .884, pile: .46, pileWidth: .294, pileHeight: .45, gap: .016, gutter: .040 };
const grid = (lane, piles, compact = false) => { const M = -(lane + CH / 2), S = M - (CH + 0.1), row = { M, S };
  const layout = (z, i) => {
    const P = compact ? portraitGrid.pitch : PITCH;
    if (z === 'm') return [(i - 2) * P, M];
    if (z === 'st') return [(i - 2) * P, S];
    const [c, r] = piles[z], step = compact ? portraitGrid.pileWidth + portraitGrid.gap : PZW + GAP;
    const edge = compact ? 2.5 * P + portraitGrid.gutter : 2 * P + (ZW + GAP) / 2;
    return [Math.sign(c) * (edge + (Math.abs(c) - (c === 3.9 && !compact ? BAN : 0) - 2.5) * step), row[r]];
  };
  if (compact) layout.metrics = portraitGrid;
  else layout.portrait = grid(lane, piles, true);
  return layout;
};
// Banished sits a little closer to the GY (Zack, 2026-12-17: "move banished pile slightly closer to gy to lessen the overlap" with the card panel): column 3.9, not 4.
// On computers and tablets a gap the size of the one between zones (a player's idea, 2026-12-25: the two piles touched)
const LAYOUTS = {
  // Arena Lights: a narrow lane; Field and Extra on the left, GY and Deck on the right, Banished beside the GY (today's places)
  arc: grid(0.2, { fz: [-3, 'M'], extra: [-3, 'S'], gy: [3, 'M'], deck: [3, 'S'], ban: [3.9, 'M'] }),
  // Rewind: a wide center lane for the dial and reels; Field and Extra on the left, GY and Deck on the right, Banished beside the GY
  // (Zack, 2026-11-26: the Extra Deck "needs to be under field spell")
  rack: grid(0.32, { fz: [-3, 'M'], extra: [-3, 'S'], gy: [3, 'M'], deck: [3, 'S'], ban: [3.9, 'M'] }),
  // Runestone: the rift between the fields; Field and Extra on the left, GY and Deck on the right, Banished beside the GY
  hex: grid(0.3, { fz: [-3, 'M'], extra: [-3, 'S'], gy: [3, 'M'], deck: [3, 'S'], ban: [3.9, 'M'] }),
};

export const MATS = {
  arena: { name: 'Arena Lights', desc: 'A lit stadium court. The floor answers every play.', layout: 'arc', bg: '#05060a',
    light: { sky: 0xf2f4ff, ground: 0x1a1d28, hemi: 1.6, key: 0xffffff, keyI: 1.25 }, under: 0.42 },
  rewind: { name: 'Rewind', desc: 'A tape deck. Phases turn the dial, a new turn rewinds it.', layout: 'rack', bg: '#0e0a09',
    light: { sky: 0xfff1e0, ground: 0x2a1e18, hemi: 1.55, key: 0xffe6cc, keyI: 1.3 }, under: 0.34 },
  rune: { name: 'Runestone', desc: 'Carved stone. Light runs through its channels.', layout: 'hex', bg: '#07090b',
    light: { sky: 0xe8fff8, ground: 0x10181a, hemi: 1.55, key: 0xf4fffb, keyI: 1.3 }, under: 0.4 },
};
export const MAT_IDS = Object.keys(MATS);
export function layoutOf(id, portrait = false) {
  const layout = MATS[id] && LAYOUTS[MATS[id].layout];
  return layout ? (portrait ? layout.portrait : layout) : null;
}
// ?mat=<id> wins (testing; ?mat=shop still shows the old Card Shop scene), then the saved setting, else Rewind
// (Zack, 2026-11-26: "lets retire card shop"; anyone who had Card Shop saved gets Rewind)
export function matChoice(saved) {
  const q = new URLSearchParams(location.search).get('mat');
  if (q != null) return MATS[q] ? q : null;
  return MATS[saved] ? saved : 'rewind';
}

// every zone of a layout, both sides, with its board position
function zonesOf(L) {
  const m = L.metrics;
  const out = [];
  for (const side of [1, -1]) {
    for (const zone of ['m', 'st']) for (let i = 0; i < 5; i++) { const [x, y] = L(zone, i, side); out.push({ side, zone, i, x: x * side, y: y * side, w: m ? m.tile : ZW, h: m ? m.tile : ZH }); }
    for (const zone of ['fz', 'extra', 'gy', 'deck']) { const [x, y] = L(zone, 0, side); out.push({ side, zone, i: 0, x: x * side, y: y * side, w: m ? m.pileWidth : PZW, h: m ? m.pileHeight : PZH, pile: zone !== 'fz' }); }
  }
  return out;
}
const PILE_LABEL = { fz: 'FIELD', extra: 'EXTRA', gy: 'GY', deck: 'DECK', ban: 'BANISHED' };

/* ---------------------------------------------------------------- canvas painting */
const MAT_R = { x0: -4.6, x1: 4.6, y0: -3.0, y1: 3.0 };   // the painted mat's area in board units
class Paper {
  constructor(r, S) { Object.assign(this, r, { S }); this.c = document.createElement('canvas'); this.c.width = Math.round((r.x1 - r.x0) * S); this.c.height = Math.round((r.y1 - r.y0) * S); this.g = this.c.getContext('2d'); }
  X(x) { return (x - this.x0) * this.S; } Y(y) { return (this.y1 - y) * this.S; } U(u) { return u * this.S; }
  rr(cx, cy, w, h, r) { const g = this.g, x = this.X(cx - w / 2), y = this.Y(cy + h / 2), W = this.U(w), H = this.U(h), R = this.U(r); g.beginPath(); g.roundRect(x, y, W, H, R); }
  text(s, x, y, size, rot = 0, font = '700') { const g = this.g; g.save(); g.translate(this.X(x), this.Y(y)); g.rotate(rot); g.font = `${font} ${this.U(size * 0.82)}px "Space Mono", monospace`; if ('letterSpacing' in g) g.letterSpacing = `${this.U(size * 0.12)}px`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, 0, 0); g.restore(); }
  line(pts, w) { const g = this.g; g.beginPath(); pts.forEach(([x, y], k) => k ? g.lineTo(this.X(x), this.Y(y)) : g.moveTo(this.X(x), this.Y(y))); g.lineWidth = this.U(w); g.stroke(); }
  tex(renderer) { const t = new THREE.CanvasTexture(this.c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t; }
}
const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647);
const hex = n => '#' + n.toString(16).padStart(6, '0');
const rgba = (n, a) => `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`;

// a soft card-shaped glow (zone underlights, the phase marker): white, tinted by the material
function glowTex(w, h, blur, r = 18) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.shadowColor = '#fff'; g.shadowBlur = blur; g.fillStyle = '#fff'; g.beginPath(); g.roundRect(blur * 1.1, blur * 1.1, w - blur * 2.2, h - blur * 2.2, r); g.fill(); g.fill();
  const t = new THREE.CanvasTexture(c); return t;
}

/* ---------------------------------------------------------------- the reaction shaders: one per board */
const VERT = 'varying vec2 vB; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vB = vec2(w.x, -w.z); gl_Position = projectionMatrix * viewMatrix * w; }';
const HEAD = `
  uniform float uTime; uniform vec4 uA[8]; uniform vec4 uB[8]; uniform vec3 uC[8]; uniform sampler2D uMask; uniform vec4 uMR;
  varying vec2 vB;
  float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float cheb(vec2 a, vec2 b){ vec2 d = abs(a - b); return max(d.x / 0.36, d.y / 0.5); }   // 1.0 on a zone's frame: card-shaped distance
  float seg(vec2 p, vec2 a, vec2 b, out float h){ vec2 ab = b - a; h = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-4), 0.0, 1.0); return length(p - a - ab * h); }
`;
// kinds: 1 summon, 2 big summon, 3 attack, 4 destroyed, 5 activation, 6 new turn / damage wash, 7 hit
const FRAG = {
  // Arena Lights: an LED court; every reaction lights whole tiles
  arena: HEAD + `
  void main(){
    vec2 g = vB / 0.1; vec2 id = floor(g); vec2 c = (id + 0.5) * 0.1; vec2 f = abs(fract(g) - 0.5);
    float tile = smoothstep(0.48, 0.34, max(f.x, f.y));
    vec3 acc = vec3(0.0);
    for (int i = 0; i < 8; i++) {
      float kind = uA[i].x; if (kind < 0.5) continue;
      float k = uA[i].y; vec2 o = uA[i].zw; vec2 t = uB[i].xy; float sd = uB[i].w; float v = 0.0;
      if (kind < 1.5) { float d = cheb(c, o); v = smoothstep(0.55, 0.0, abs(d - 1.0 - k * 3.2)) * (1.0 - k) + step(d, 1.05) * (1.0 - k) * (1.0 - k) * 0.9; }
      else if (kind < 2.5) { float d = cheb(c, o); v = (smoothstep(0.7, 0.0, abs(d - 1.0 - k * 7.0)) + 0.6 * smoothstep(0.5, 0.0, abs(d - 1.0 - max(k - 0.15, 0.0) * 7.0))) * (1.0 - k) + step(d, 1.05) * (1.0 - k) * 1.1 + step(0.0, -c.y * sd) * 0.16 * sin(3.14159 * k); }
      else if (kind < 3.5) { float h; float dist = seg(c, o, t, h); float head = k * 1.35; v = smoothstep(0.2, 0.05, dist) * step(h, head) * smoothstep(0.5, 0.0, head - h) * (1.0 - smoothstep(0.85, 1.0, k)) * 1.4; }
      else if (kind < 4.5) { float d = cheb(c, o); v = step(d, 1.1) * step(0.45, hash(id + floor(uTime * 22.0))) * (1.0 - k) * 1.3; }
      else if (kind < 5.5) { float d = cheb(c, o); v = (smoothstep(0.25, 0.0, abs(d - 1.05)) * 1.2 + step(d, 1.0) * 0.3) * (0.5 + 0.5 * cos(k * 12.566)) * (1.0 - k); }
      else if (kind < 6.5) { float ay = -c.y * sd; v = step(0.0, ay) * (smoothstep(0.35, 0.0, abs(ay - k * 3.0)) * 0.9 + 0.08) * (1.0 - k); }
      else { float d = cheb(c, o); v = smoothstep(0.4, 0.0, abs(d - 0.8 - k * 2.2)) * (1.0 - k) * 1.4 + step(d, 0.9) * (1.0 - k) * 0.7; }
      acc += uC[i] * v;
    }
    gl_FragColor = vec4(acc * tile * 1.5, 1.0);
  }`,
  // Rewind: scanlines, tracking lines, play arrows and tape glitches, with a slight color split
  rewind: HEAD + `
  float ev(float kind, float k, vec2 o, vec2 t, float sd, vec2 p){
    float v = 0.0;
    if (kind < 2.5) {
      float big = step(1.5, kind); vec2 q = (p - o) * vec2(1.0, sd);
      float inz = step(abs(q.x), 0.38 + big * 0.06) * step(abs(q.y), 0.52);
      v = inz * (0.3 + step(0.55, fract(q.y * 7.0 - k * 5.0))) * (1.0 - k);
      float ly = o.y + sd * k * (3.0 + big * 3.5);
      v += smoothstep(0.05, 0.0, abs(p.y - ly)) * (1.0 - k) * (0.6 + 0.5 * big);
    } else if (kind < 3.5) {
      float h; float dist = seg(p, o, t, h); float L = length(t - o);
      float chev = step(0.5, fract((h * L - abs(dist) * 0.9) * 5.0 - k * 9.0));
      v = step(dist, 0.16) * chev * step(h, k * 1.3) * (1.0 - smoothstep(0.8, 1.0, k)) * 1.3;
    } else if (kind < 4.5) {
      float row = floor(p.y / 0.05); float off = (hash(vec2(row, floor(uTime * 24.0))) - 0.5) * 0.3 * (1.0 - k);
      vec2 q = p - o + vec2(off, 0.0);
      v = step(abs(q.x), 0.36) * step(abs(q.y), 0.5) * step(0.4, hash(vec2(row * 3.1, floor(uTime * 30.0)))) * (1.0 - k) * 1.3;
    } else if (kind < 5.5) {
      vec2 q = abs(p - o);
      float edge = max(smoothstep(0.05, 0.0, abs(q.x - 0.36)) * step(q.y, 0.5), smoothstep(0.05, 0.0, abs(q.y - 0.5)) * step(q.x, 0.36));
      v = edge * (0.5 + 0.5 * cos(k * 12.566)) * (1.0 - k) * 1.5;
    } else if (kind < 6.5) {
      float ay = -p.y * sd; v = step(0.0, ay) * (smoothstep(0.07, 0.0, abs(ay - k * 2.8)) * 1.2 + 0.1 * (1.0 - k)) * (1.0 - 0.6 * k);
    } else {
      float d = length((p - o) * vec2(1.0, 1.4));
      v = step(d, 0.2 + k * 0.8) * step(0.55, hash(floor(p / 0.04) + floor(uTime * 30.0))) * (1.0 - k) * 1.2;
    }
    return v;
  }
  void main(){
    float scan = 0.55 + 0.45 * step(0.5, fract(vB.y / 0.03));
    vec3 acc = vec3(0.0);
    for (int i = 0; i < 8; i++) {
      float kind = uA[i].x; if (kind < 0.5) continue;
      float k = uA[i].y; vec2 o = uA[i].zw; vec2 t = uB[i].xy; float sd = uB[i].w; vec3 col = uC[i];
      float r = ev(kind, k, o, t, sd, vB + vec2(0.022, 0.0)), g = ev(kind, k, o, t, sd, vB), b = ev(kind, k, o, t, sd, vB - vec2(0.022, 0.0));
      acc += vec3(col.r * r, col.g * g, col.b * b) + vec3(0.25) * min(min(r, g), b);
    }
    gl_FragColor = vec4(acc * scan, 1.0);
  }`,
  // Runestone: light runs through the carved channels (mask R), cracks (G) and runes (B) light inside their zones
  rune: HEAD + `
  vec3 M(vec2 p){ return texture2D(uMask, (p - uMR.xy) / uMR.zw).rgb; }
  void main(){
    vec3 m = M(vB); vec3 acc = vec3(0.0);
    for (int i = 0; i < 8; i++) {
      float kind = uA[i].x; if (kind < 0.5) continue;
      float k = uA[i].y; vec2 o = uA[i].zw; vec2 t = uB[i].xy; float sd = uB[i].w; float v = 0.0;
      if (kind < 2.5) {
        float big = step(1.5, kind); float d = length(vB - o);
        v = m.r * smoothstep(0.35, 0.0, abs(d - k * (3.2 + 3.0 * big))) * (1.0 - k) * 1.7 + m.b * step(cheb(vB, o), 1.05) * (1.0 - k) * 1.6 + big * m.r * 0.3 * sin(3.14159 * k);
      } else if (kind < 3.5) {
        float h; float dist = seg(vB, o, t, h); float jit = 0.035 * sin(h * 47.0 + uTime * 40.0) + 0.02 * sin(h * 113.0 - uTime * 55.0);
        float on = step(h, k * 1.25) * (1.0 - smoothstep(0.8, 1.0, k));
        v = smoothstep(0.028, 0.0, abs(dist - jit)) * on * 2.2 + m.r * smoothstep(0.45, 0.0, dist) * on * 0.7;
      } else if (kind < 4.5) {
        float c = cheb(vB, o); v = m.g * step(c, 1.1) * (1.0 - k) * 2.0 + step(c, 1.0) * (1.0 - k) * (1.0 - k) * 0.35;
      } else if (kind < 5.5) {
        v = m.b * step(cheb(vB, o), 1.1) * (0.5 + 0.5 * cos(k * 12.566)) * (1.0 - k) * 1.8;
      } else if (kind < 6.5) {
        v = m.r * (smoothstep(0.4, 0.0, abs(vB.y)) * smoothstep(0.6, 0.0, abs(abs(vB.x) - k * 4.6)) * 1.6 + step(0.0, -vB.y * sd) * 0.25 * sin(3.14159 * k)) * (1.0 - 0.3 * k);
      } else {
        float d = length(vB - o); v = m.r * smoothstep(0.3, 0.0, abs(d - k * 1.6)) * (1.0 - k) * 1.6 + step(d, 0.32) * (1.0 - k) * 0.5;
      }
      acc += uC[i] * v;
    }
    gl_FragColor = vec4(acc, 1.0);
  }`,
};
FRAG.theme = FRAG.rune.replace('gl_FragColor = vec4(acc, 1.0);', 'gl_FragColor = vec4(acc, clamp(max(acc.r, max(acc.g, acc.b)), 0.0, 1.0));');


/* ---------------------------------------------------------------- themed boards (Zack, 2026-11-26: "theme boards that match game themes similar to
   our packs/boosters (dragon theme, spellcaster, toons, fiend, light, dark, etc)... building off the new board engine of rewind and runestone").
   Each theme is Runestone's engine (straight grid, channels the reactions run through, standing props, phase lights on the rift) dressed in its
   own palette, mat texture, lane art, zone marks, props and floor. The art is ours, drawn in code. */
const curve = (P, g, pts, w) => { g.beginPath(); g.moveTo(P.X(pts[0][0]), P.Y(pts[0][1])); for (let i = 1; i + 1 < pts.length; i += 2) g.quadraticCurveTo(P.X(pts[i][0]), P.Y(pts[i][1]), P.X(pts[i + 1][0]), P.Y(pts[i + 1][1])); g.lineWidth = P.U(w); g.stroke(); };
const blobs = (P, g, R, n, cols, SW, SH, r0 = 0.2, r1 = 0.9) => { for (let k = 0; k < n; k++) { const x = (R() - 0.5) * SW, y = (R() - 0.5) * SH, r = r0 + R() * (r1 - r0), c = cols[k % cols.length]; const rg = g.createRadialGradient(P.X(x), P.Y(y), 0, P.X(x), P.Y(y), P.U(r)); rg.addColorStop(0, c); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(P.X(x - r), P.Y(y + r), P.U(2 * r), P.U(2 * r)); } };
const dots = (P, g, R, n, col, SW, SH, s0 = 1, s1 = 3) => { g.fillStyle = col; for (let k = 0; k < n; k++) { const s = s0 + R() * (s1 - s0); g.globalAlpha = 0.2 + R() * 0.8; g.fillRect(P.X((R() - 0.5) * SW) - s / 2, P.Y((R() - 0.5) * SH) - s / 2, s, s); } g.globalAlpha = 1; };
const radial = (P, g, x, y, r, c) => { const rg = g.createRadialGradient(P.X(x), P.Y(y), 0, P.X(x), P.Y(y), P.U(r)); rg.addColorStop(0, c); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(0, 0, P.c.width, P.c.height); };
// a zone's mark: a game-icons.net icon (js/icons.js), the theme's monster icon on Monster and Field zones and its Spell/Trap icon on
// Spell/Trap zones, turned to face the zone's owner, filled in the current stroke color (the mat's ink, or a mask channel)
const PATH2D = {};
function zoneIcon(P, g, z, icons, big = 1) {
  const name = z.zone === 'st' ? icons.st : icons.m, ic = ICONS[name]; if (!ic) return;
  const path = PATH2D[name] || (PATH2D[name] = new Path2D(ic.d)), size = (z.zone === 'st' ? 0.34 : 0.42) * big * Math.min(1, z.w / 0.9 + 0.25), k = P.U(size) / 512;
  g.save(); g.fillStyle = g.strokeStyle; g.translate(P.X(z.x), P.Y(z.y)); if (z.side === -1) g.rotate(Math.PI); g.scale(k, k); g.translate(-256, -256); g.fill(path); g.restore();
}
const RUNE_ICONS = { m: 'rune-stone', st: 'crystal-growth' };
function themeGlyph(P, g, z, lw, icons) { zoneIcon(P, g, z, icons); }
// the corner props share a light (a soft glow that lights for the turn player and flares on big summons) and a beam
function propLight(b, x, y, h, col, sd) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ map: b._round || (b._round = glowTex(128, 128, 30, 64)), color: col, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.position.copy(B(x, y, h)); m.lookAt(b.T.camera.position); b.root.add(m); b.stones[sd].push(m);
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 3.0), new THREE.MeshBasicMaterial({ map: b.beamTex(), color: col, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  beam.position.copy(B(x, y, h + 1.3)); beam.lookAt(b.T.camera.position.x, beam.position.y, b.T.camera.position.z); beam.visible = false; b.root.add(beam); b.flares[sd].push(beam);
}
const corners = (SW, SH, f) => { for (const sx of [-1, 1]) for (const sy of [-1, 1]) f(sx * (SW / 2 + 0.45), sy * (SH / 2 + 0.25), sy < 0 ? 0.65 : 1.25, sy < 0 ? 1 : -1, sx); };
const lam = c => new THREE.MeshLambertMaterial({ color: c });

// hue: what each color goes through. The Dragon board keeps them; a season board moves them onto its rank's colors (js/season-tint.js)
const dragonTheme = hue => ({ name: 'Dragon', desc: 'Scaled stone, claw marks and ember spires.', icons: { m: 'dragon-head', st: 'claw-slashes' },
    base: hue('#1d1311'), slab: hue(0x120c0a), bg: hue('#0d0807'), glow: hue(0xff7a2a), glowCss: hue('#ff7a2a'), hot: hue(0xff8a3a),
    ink: 'rgba(0,0,0,.5)', glowInk: hue('rgba(255,122,42,.34)'), zoneFill: 'rgba(0,0,0,.32)', zoneLine: hue('rgba(232,170,90,.5)'), pileLine: hue('rgba(232,170,90,.26)'), glyphInk: hue('rgba(255,140,60,.2)'), label: hue('rgba(240,190,120,.6)'),
    light: { sky: hue(0xffe9d8), ground: hue(0x2a140c), hemi: 1.55, key: hue(0xfff0e0), keyI: 1.3 }, under: 0.42,
    tex(P, g, R, SW, SH) { g.strokeStyle = hue('rgba(255,160,90,.07)'); g.lineWidth = P.U(0.008); for (let r = 0, y = -SH / 2; y < SH / 2; y += 0.13, r++) for (let x = -SW / 2 + (r % 2) * 0.1; x < SW / 2; x += 0.2) { g.beginPath(); g.arc(P.X(x), P.Y(y), P.U(0.1), 0, Math.PI); g.stroke(); } dots(P, g, R, 500, hue('#ff9a4a'), SW, SH, 1, 3); blobs(P, g, R, 40, ['rgba(0,0,0,.25)', hue('rgba(120,40,10,.12)')], SW, SH); },
    deco(P, g, w) { for (const s of [1, -1]) for (let k = 0; k < 3; k++) { const y0 = -s * (0.7 + k * 0.16); curve(P, g, [[-3.75, y0], [-3.3, y0 - s * 0.55], [-2.72, y0 - s * 1.25]], w); } for (let k = 0; k < 3; k++) { const y0 = 0.5 + k * 0.14; curve(P, g, [[3.42, -y0], [3.6, -y0 - 0.6], [3.82, -y0 - 1.2]], w * 0.8); } },
    lane(P, g, w) { P.line([[-3.7, 0], [3.7, 0]], w); for (let x = -3.6; x <= 3.6; x += 0.24) { if (Math.abs(x) < 1.4) continue; P.line([[x - 0.04, -0.09], [x + 0.04, 0], [x - 0.04, 0.09]], w * 0.8); } },
    floor(P, g, R) { radial(P, g, 0, 0.3, 9, hue('rgba(150,60,20,.42)')); dots(P, g, R, 900, hue('#ff8a3a'), 30, 24, 1, 4); g.strokeStyle = hue('rgba(255,140,60,.05)'); for (let k = 0; k < 30; k++) { const x = (R() - 0.5) * 34, y = (R() - 0.5) * 26; curve(P, g, [[x, y], [x + R() * 2, y + R() * 1.5], [x + 1 + R() * 2, y + R() * 3]], 0.04); } },
    props(b, SW, SH) { corners(SW, SH, (x, y, h, sd, sx) => { const c = new THREE.Mesh(new THREE.ConeGeometry(0.2, h, 5), lam(hue(0x1e1512))); c.position.copy(B(x, y, h / 2)); c.rotation.z = -sx * 0.08; b.root.add(c); const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.11, h * 0.6, 5), lam(hue(0x2a1c17))); c2.position.copy(B(x + sx * 0.22, y + 0.12, h * 0.3)); c2.rotation.z = -sx * 0.25; b.root.add(c2); const tip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 5), new THREE.MeshBasicMaterial({ color: hue(0xff7a2a) })); tip.position.copy(B(x, y, h + 0.02)); b.root.add(tip); propLight(b, x, y, h * 0.9, hue(0xff7a2a), sd); }); } });
const THEMES = {
  dragon: dragonTheme(c => c),
  caster: { name: 'Spellcaster', desc: 'A night sky of arcane lines and floating crystals.', icons: { m: 'wizard-staff', st: 'magic-swirl' },
    base: '#15122c', slab: 0x0d0b1e, bg: '#08071a', glow: 0x9b7bff, glowCss: '#9b7bff', hot: 0xc06bff,
    ink: 'rgba(0,0,0,.45)', glowInk: 'rgba(160,130,255,.34)', zoneFill: 'rgba(10,8,30,.42)', zoneLine: 'rgba(190,175,255,.5)', pileLine: 'rgba(190,175,255,.26)', glyphInk: 'rgba(170,150,255,.22)', label: 'rgba(200,190,255,.62)',
    light: { sky: 0xf0ecff, ground: 0x1a1430, hemi: 1.55, key: 0xf6f2ff, keyI: 1.3 }, under: 0.42,
    tex(P, g, R, SW, SH) { blobs(P, g, R, 26, ['rgba(120,80,255,.14)', 'rgba(60,200,255,.08)'], SW, SH, 0.5, 1.6); dots(P, g, R, 1400, '#ffffff', SW, SH, 1, 3); },
    deco(P, g, w) { for (const s of [1, -1]) { const cy = -s * 1.2; for (const rot of [0, Math.PI]) { g.beginPath(); for (let k = 0; k <= 3; k++) { const a = rot + Math.PI / 2 + k * 2 * Math.PI / 3; const px = Math.cos(a) * 1.55, py = cy + Math.sin(a) * 1.0; k ? g.lineTo(P.X(px), P.Y(py)) : g.moveTo(P.X(px), P.Y(py)); } g.lineWidth = P.U(w * 0.8); g.stroke(); } }
      const st = [[-3.7, 1.9], [-3.35, 1.3], [-3.6, 0.7], [-3.1, 0.45]]; P.line(st, w * 0.6); P.line(st.map(([x, y]) => [x, -y]), w * 0.6); },
    lane(P, g, w) { g.setLineDash([P.U(0.12), P.U(0.08)]); P.line([[-3.7, 0], [3.7, 0]], w); g.setLineDash([]); for (const x of [-3.5, -3.2, 3.2, 3.5]) { g.beginPath(); g.moveTo(P.X(x), P.Y(0.08)); g.lineTo(P.X(x + 0.06), P.Y(0)); g.lineTo(P.X(x), P.Y(-0.08)); g.lineTo(P.X(x - 0.06), P.Y(0)); g.closePath(); g.lineWidth = P.U(w); g.stroke(); } },
    floor(P, g, R) { radial(P, g, 0, 0.3, 10, 'rgba(70,50,160,.5)'); dots(P, g, R, 2200, '#ffffff', 40, 32, 1, 3); blobs(P, g, R, 18, ['rgba(110,70,255,.12)', 'rgba(40,180,255,.07)'], 40, 30, 1.5, 4); },
    props(b, SW, SH) { corners(SW, SH, (x, y, h, sd) => { const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.12, 8), lam(0x26214a)); ped.position.copy(B(x, y, 0.06)); b.root.add(ped); const cr = new THREE.Mesh(new THREE.OctahedronGeometry(0.2), new THREE.MeshLambertMaterial({ color: 0x8f78ff, emissive: 0x3b2a99 })); cr.scale.set(0.8, 1.9, 0.8); cr.position.copy(B(x, y, h * 0.55 + 0.25)); cr.rotation.y = 0.5; b.root.add(cr); propLight(b, x, y, h * 0.55 + 0.25, 0x9b7bff, sd); }); } },
  fiend: { name: 'Fiend', desc: 'Cracked basalt with lava running through it, and thorns.', icons: { m: 'daemon-skull', st: 'thorn-helix' },
    base: '#1c0d0e', slab: 0x100607, bg: '#0c0405', glow: 0xff3a2a, glowCss: '#ff3a2a', hot: 0xff5a2a,
    ink: 'rgba(0,0,0,.55)', glowInk: 'rgba(255,80,40,.42)', zoneFill: 'rgba(0,0,0,.36)', zoneLine: 'rgba(255,110,90,.44)', pileLine: 'rgba(255,110,90,.22)', glyphInk: 'rgba(255,80,60,.2)', label: 'rgba(255,150,130,.58)',
    light: { sky: 0xffe4e0, ground: 0x2a0c0c, hemi: 1.55, key: 0xfff0ec, keyI: 1.3 }, under: 0.42,
    tex(P, g, R, SW, SH) { blobs(P, g, R, 60, ['rgba(0,0,0,.3)', 'rgba(110,20,20,.16)'], SW, SH, 0.1, 0.6); dots(P, g, R, 300, '#ff6a3a', SW, SH, 1, 2); },
    deco(P, g, w) { const R = rnd(41); for (let k = 0; k < 16; k++) { let x = (R() - 0.5) * 7.4, y = (R() - 0.5) * 4.6; const pts = [[x, y]]; let a = R() * 6.28; for (let j = 0; j < 8; j++) { a += (R() - 0.5) * 1.1; x += Math.cos(a) * 0.16; y += Math.sin(a) * 0.16; pts.push([x, y]); } P.line(pts, w * (0.6 + R() * 0.6)); } },
    lane(P, g, w) { const R = rnd(43), pts = []; for (let x = -3.75; x <= 3.75; x += 0.1) pts.push([x, (R() - 0.5) * 0.09]); P.line(pts, w * 1.2); },
    floor(P, g, R) { radial(P, g, 0, 0.3, 9, 'rgba(140,20,15,.45)'); dots(P, g, R, 900, '#ff5a2a', 34, 26, 1, 4); },
    props(b, SW, SH) { corners(SW, SH, (x, y, h, sd, sx) => { for (let k = 0; k < 3; k++) { const hh = h * (1 - k * 0.25); const c = new THREE.Mesh(new THREE.ConeGeometry(0.07, hh, 6), lam(0x231010)); c.position.copy(B(x + (k - 1) * 0.18, y + (k % 2) * 0.12, hh / 2)); c.rotation.z = (k - 1) * 0.35 - sx * 0.05; b.root.add(c); } propLight(b, x, y, h * 0.5, 0xff3a2a, sd); }); } },
  light: { name: 'Light', desc: 'White marble and gold, with rays from the center.', icons: { m: 'barbed-sun', st: 'sparkles' }, bright: true,
    base: '#ddd4c2', slab: 0xb9ad94, bg: '#c9bc9e', glow: 0xffb020, glowCss: '#e0a830', hot: 0xff9a10,
    ink: 'rgba(150,110,40,.32)', zoneFill: 'rgba(255,255,255,.32)', zoneLine: 'rgba(160,120,40,.72)', pileLine: 'rgba(160,120,40,.42)', glyphInk: 'rgba(170,130,50,.28)', label: 'rgba(120,90,30,.8)',
    light: { sky: 0xffffff, ground: 0x8a7a60, hemi: 1.4, key: 0xfff6e6, keyI: 1.05 }, under: 0.3,
    tex(P, g, R, SW, SH) { blobs(P, g, R, 30, ['rgba(255,255,255,.35)', 'rgba(190,170,130,.18)'], SW, SH, 0.4, 1.4); g.strokeStyle = 'rgba(120,110,100,.16)'; for (let k = 0; k < 14; k++) { const x = (R() - 0.5) * SW, y = (R() - 0.5) * SH; curve(P, g, [[x, y], [x + (R() - 0.5) * 2, y + (R() - 0.5) * 1.5], [x + (R() - 0.5) * 3, y + (R() - 0.5) * 2]], 0.008 + R() * 0.01); } },
    deco(P, g, w) { for (let k = 0; k < 20; k++) { const a = k * Math.PI / 10 + 0.08; P.line([[Math.cos(a) * 0.45, Math.sin(a) * 0.3], [Math.cos(a) * 4.4, Math.sin(a) * 2.9]], w * 0.55); } },
    lane(P, g, w) { P.line([[-3.75, 0.06], [3.75, 0.06]], w * 0.7); P.line([[-3.75, -0.06], [3.75, -0.06]], w * 0.7); for (const x of [-3.5, -3.2, 3.2, 3.5]) { g.beginPath(); g.moveTo(P.X(x), P.Y(0.11)); g.lineTo(P.X(x + 0.07), P.Y(0)); g.lineTo(P.X(x), P.Y(-0.11)); g.lineTo(P.X(x - 0.07), P.Y(0)); g.closePath(); g.lineWidth = P.U(w); g.stroke(); } },
    floor(P, g, R) { radial(P, g, 0, 0.3, 10, 'rgba(255,236,190,.55)'); blobs(P, g, R, 24, ['rgba(255,255,255,.4)', 'rgba(230,200,140,.2)'], 40, 30, 1.5, 4); g.strokeStyle = 'rgba(180,140,60,.12)'; for (let k = 0; k < 28; k++) { const a = k * Math.PI / 14; P.line([[Math.cos(a) * 5.5, Math.sin(a) * 4], [Math.cos(a) * 22, Math.sin(a) * 18]], 0.06); } },
    props(b, SW, SH) { corners(SW, SH, (x, y, h, sd) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, h, 18), lam(0xf4eee2)); c.position.copy(B(x, y, h / 2)); b.root.add(c); for (const z of [0.03, h - 0.03]) { const cap = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 0.36), lam(0xd2a845)); cap.position.copy(B(x, y, z)); b.root.add(cap); } propLight(b, x, y, h + 0.1, 0xffc040, sd); }); } },
  dark: { name: 'Dark', desc: 'A void of ink and shadow, with obelisks at the edge.', icons: { m: 'evil-moon', st: 'ink-swirl' },
    base: '#0f0b17', slab: 0x07050c, bg: '#050309', glow: 0x9a5cff, glowCss: '#9a5cff', hot: 0xd04dff,
    ink: 'rgba(0,0,0,.5)', glowInk: 'rgba(150,90,255,.32)', zoneFill: 'rgba(0,0,0,.38)', zoneLine: 'rgba(180,140,255,.42)', pileLine: 'rgba(180,140,255,.22)', glyphInk: 'rgba(160,110,255,.2)', label: 'rgba(190,160,255,.58)',
    light: { sky: 0xf0e8ff, ground: 0x120a20, hemi: 1.55, key: 0xf6f0ff, keyI: 1.3 }, under: 0.42,
    tex(P, g, R, SW, SH) { blobs(P, g, R, 50, ['rgba(70,30,120,.18)', 'rgba(0,0,0,.35)', 'rgba(120,40,160,.08)'], SW, SH, 0.3, 1.3); },
    deco(P, g, w) { for (const s of [1, -1]) for (let k = 0; k < 3; k++) { const pts = []; for (let t = 0; t <= 1.001; t += 0.05) { const a = t * 4.2 + k * 2.1, r = 0.15 + t * 0.75; pts.push([-3.3 + Math.cos(a) * r * 0.6, -s * 1.3 + Math.sin(a) * r]); } P.line(pts, w * (0.9 - t0(k))); } },
    lane(P, g, w) { const pts = []; for (let x = -3.75; x <= 3.75; x += 0.05) pts.push([x, Math.sin(x * 4) * 0.07]); P.line(pts, w); P.line(pts.map(([x, y]) => [x, -y]), w * 0.6); },
    floor(P, g, R) { radial(P, g, 0, 0.3, 9, 'rgba(80,30,150,.4)'); g.strokeStyle = 'rgba(150,90,255,.05)'; for (let k = 0; k < 4; k++) { const pts = []; for (let t = 0; t < 1; t += 0.01) { const a = t * 12 + k * 1.57, r = 4 + t * 14; pts.push([Math.cos(a) * r, Math.sin(a) * r * 0.8]); } P.line(pts, 0.12); } },
    props(b, SW, SH) { corners(SW, SH, (x, y, h, sd, sx) => { const o = new THREE.Mesh(new THREE.BoxGeometry(0.18, h * 1.1, 0.18), lam(0x0e0b14)); o.position.copy(B(x, y, h * 0.55)); o.rotation.y = sx * 0.3; b.root.add(o); const slit = new THREE.Mesh(new THREE.PlaneGeometry(0.03, h * 0.7), new THREE.MeshBasicMaterial({ color: 0xa070ff })); slit.position.copy(B(x, y, h * 0.6)); slit.rotation.y = o.rotation.y; slit.translateZ(0.092); b.root.add(slit); propLight(b, x, y, h * 0.6, 0x9a5cff, sd); }); } },
};
/* ---------------------------------------------------------------- attribute and type boards (2026-12-15): Water, Wind, Earth, Fire, Zombie,
   Machine, Warrior and Beast: Runestone's engine and straight grid like the boards above, each in its own palette, mat texture, lane art, zone
   marks (game-icons.net, js/icons.js), corner props, floor and its own reaction shader (themeFrag: summon, attack and destroy are the board's
   own; activation, new turn and hit stay Runestone's). Their duel effects are the kits in js/boardfx.js. */
const NOISE = `
  float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
  float fbm(vec2 p){ return 0.5 * vnoise(p) + 0.25 * vnoise(p * 2.03 + 7.1) + 0.125 * vnoise(p * 4.1 + 3.3); }
`;
const RX = {   // Runestone's reactions, the default for every part a board leaves out
  sum: 'float d = length(p - o); v = m.r * smoothstep(0.35, 0.0, abs(d - k * (3.2 + 3.0 * big))) * (1.0 - k) * 1.7 + m.b * step(cheb(p, o), 1.05) * (1.0 - k) * 1.6 + big * m.r * 0.3 * sin(3.14159 * k);',
  atk: 'float h; float dist = seg(p, o, t, h); float jit = 0.035 * sin(h * 47.0 + uTime * 40.0) + 0.02 * sin(h * 113.0 - uTime * 55.0); float on = step(h, k * 1.25) * (1.0 - smoothstep(0.8, 1.0, k)); v = smoothstep(0.028, 0.0, abs(dist - jit)) * on * 2.2 + m.r * smoothstep(0.45, 0.0, dist) * on * 0.7;',
  des: 'float c = cheb(p, o); v = m.g * step(c, 1.1) * (1.0 - k) * 2.0 + step(c, 1.0) * (1.0 - k) * (1.0 - k) * 0.35;',
  act: 'v = m.b * step(cheb(p, o), 1.1) * (0.5 + 0.5 * cos(k * 12.566)) * (1.0 - k) * 1.8;',
  turn: 'v = m.r * (smoothstep(0.4, 0.0, abs(p.y)) * smoothstep(0.6, 0.0, abs(abs(p.x) - k * 4.6)) * 1.6 + step(0.0, -p.y * sd) * 0.25 * sin(3.14159 * k)) * (1.0 - 0.3 * k);',
  hit: 'float d = length(p - o); v = m.r * smoothstep(0.3, 0.0, abs(d - k * 1.6)) * (1.0 - k) * 1.6 + step(d, 0.32) * (1.0 - k) * 0.5;',
};
const themeFrag = o => HEAD + NOISE + `
  vec3 M(vec2 p){ return texture2D(uMask, (p - uMR.xy) / uMR.zw).rgb; }
  void main(){
    vec2 p = vB; vec3 m = M(p); vec3 acc = vec3(0.0);
    for (int i = 0; i < 8; i++) {
      float kind = uA[i].x; if (kind < 0.5) continue;
      float k = uA[i].y; vec2 o = uA[i].zw; vec2 t = uB[i].xy; float sd = uB[i].w; float v = 0.0; float big = step(1.5, kind);
      if (kind < 2.5) { ${o.sum || RX.sum} }
      else if (kind < 3.5) { ${o.atk || RX.atk} }
      else if (kind < 4.5) { ${o.des || RX.des} }
      else if (kind < 5.5) { ${o.act || RX.act} }
      else if (kind < 6.5) { ${o.turn || RX.turn} }
      else { ${o.hit || RX.hit} }
      acc += uC[i] * v;
    }
    gl_FragColor = vec4(acc, clamp(max(acc.r, max(acc.g, acc.b)), 0.0, 1.0));
  }`;
// the zone glow every board keeps; the attack's on/off envelope
const ZG = 'm.b * step(cheb(p, o), 1.05) * (1.0 - k) * 1.4';
const ON = 'float h; float dist = seg(p, o, t, h); float L = max(length(t - o), 0.01); float on = step(h, k * 1.25) * (1.0 - smoothstep(0.8, 1.0, k)); float head = k * 1.25 - h;';
FRAG.water = themeFrag({   // ripples rolling out with caustic glints; attacks leave a wake; destroyed cards bubble away
  sum: `float d = length((p - o) * vec2(1.0, 1.2)); float R0 = k * (2.2 + 2.4 * big); float band = smoothstep(0.7, 0.0, abs(d - R0 + 0.3)) * step(d, R0 + 0.05);
    float ring = 0.5 + 0.5 * sin((d - R0) * 30.0); float cs = pow(vnoise(p * 9.0 + uTime * 0.9), 3.0);
    v = (ring * 0.5 + cs * 1.0) * band * (1.0 - k) + m.r * band * (1.0 - k) * 0.5 + ${ZG};`,
  atk: `${ON} float w = 0.03 + max(head, 0.0) * L * 0.12; v = (smoothstep(0.03, 0.0, abs(dist - w)) * 1.4 + smoothstep(0.035, 0.0, dist) * 0.8) * on * smoothstep(0.7, 0.0, head) * 1.6;`,
  des: `vec2 q = (p - o) * vec2(1.0, sd) - vec2(0.0, k * 0.5); vec2 gq = q * 13.0; vec2 f = fract(gq) - 0.5; float b = step(0.78, hash(floor(gq)));
    v = b * smoothstep(0.38, 0.22, length(f)) * smoothstep(0.08, 0.2, length(f)) * step(cheb(p, o), 1.15) * (1.0 - k) * 2.0 + m.g * step(cheb(p, o), 1.1) * (1.0 - k) * 0.8;`,
});
FRAG.wind = themeFrag({   // gusts sweep sideways along the rows; attacks fly as twin ribbons
  sum: `vec2 q = p - o; float row = smoothstep(0.55 + 0.6 * big, 0.0, abs(q.y)); float x = abs(q.x) - k * (4.2 + 2.4 * big);
    float streak = smoothstep(0.62, 0.8, vnoise(vec2(q.x * 1.3 - sign(q.x) * k * 14.0, q.y * 22.0)));
    v = streak * smoothstep(1.6, 0.0, abs(x)) * row * (1.0 - k) * 1.15 + m.r * row * smoothstep(0.3, 0.0, abs(x)) * (1.0 - k) * 0.6 + ${ZG};`,
  atk: `${ON} float sw = 0.07 * sin(h * L * 8.0 - uTime * 18.0); v = (smoothstep(0.022, 0.0, abs(dist - abs(sw))) + 0.7 * smoothstep(0.02, 0.0, abs(dist - 0.1 * abs(cos(h * L * 6.0 + 1.3))))) * on * smoothstep(0.9, 0.0, head) * 1.9;`,
  des: `vec2 q = p - o; float a = atan(q.y, q.x) + k * 5.0; float r = length(q * vec2(1.0, 0.75)); float sp = smoothstep(0.12, 0.0, abs(fract((a / 6.2832) * 3.0 + r * 2.2) - 0.5) - 0.38);
    v = sp * step(r, 0.25 + k * 0.6) * (1.0 - k) * 1.6 + m.g * step(cheb(p, o), 1.1) * (1.0 - k) * 0.8;`,
});
FRAG.earth = themeFrag({   // a dust burst, and the cracks round the zone open up; attacks split the ground
  sum: `float d = length(p - o); float R0 = k * (1.5 + 1.7 * big); float n = fbm(p * 7.0 + 3.0);
    v = smoothstep(0.5, 0.0, abs(d - R0)) * smoothstep(0.35, 0.72, n) * (1.0 - k) * 1.6 + m.g * step(d, R0 + 0.35) * (1.0 - k) * 1.8 + m.r * smoothstep(0.25, 0.0, abs(d - R0)) * (1.0 - k) * 0.7 + ${ZG};`,
  atk: `${ON} float jit = (vnoise(vec2(h * L * 9.0, 1.7)) - 0.5) * 0.12; v = smoothstep(0.024, 0.0, abs(dist - abs(jit))) * on * 2.2 + smoothstep(0.25, 0.0, dist) * step(0.8, hash(floor(p * 30.0))) * on * smoothstep(0.35, 0.0, head) * 1.4;`,
  des: `float c = cheb(p, o); v = m.g * step(c, 1.35) * (1.0 - k) * 2.2 + step(c, 1.0) * smoothstep(0.55, 0.7, fbm(p * 12.0 + k)) * (1.0 - k) * 1.2;`,
});
FRAG.fire = themeFrag({   // heat climbs off the zone toward the lane; attacks leave an ember trail
  sum: `vec2 q = (p - o) * vec2(1.0, sd); float fl = fbm(vec2(q.x * 5.0, q.y * 2.6 - uTime * 3.5)); float col = smoothstep(0.5 + 0.25 * big, 0.0, abs(q.x)) * smoothstep(-0.55, 0.0, q.y) * smoothstep(1.3 + 1.2 * big, 0.0, q.y);
    v = smoothstep(0.5, 0.9, fl * col * 1.4 + (1.0 - k) * 0.15) * (1.0 - k) * 1.0 + m.r * smoothstep(0.35, 0.0, abs(length(p - o) - k * (2.6 + 2.0 * big))) * (1.0 - k) * 1.1 + ${ZG};`,
  atk: `${ON} float fl = vnoise(vec2(h * L * 14.0 - uTime * 12.0, dist * 20.0)); v = smoothstep(0.08, 0.0, dist) * smoothstep(0.35, 0.75, fl) * on * smoothstep(0.8, 0.0, head) * 2.2 + smoothstep(0.02, 0.0, dist) * on * 1.0;`,
  des: `float c = cheb(p, o); float fl = fbm(p * 9.0 - vec2(0.0, uTime * 3.0) * sd); v = step(c, 1.1) * smoothstep(0.45, 0.8, fl + (1.0 - k) * 0.25) * (1.0 - k) * 1.9 + m.g * step(c, 1.1) * (1.0 - k);`,
});
FRAG.zombie = themeFrag({   // a green mist rises and drifts; attacks creep like a tendril
  sum: `float d = length(p - o); float n = fbm(p * 2.6 + vec2(uTime * 0.35, -uTime * 0.22)); float R0 = 0.4 + k * (1.6 + 1.6 * big);
    v = smoothstep(R0, R0 * 0.25, d) * smoothstep(0.32, 0.78, n) * sin(3.14159 * min(1.0, k * 1.5)) * 1.3 + m.g * step(d, R0) * (1.0 - k) * 0.9 + ${ZG};`,
  atk: `${ON} float wob = 0.08 * sin(h * L * 5.0 + uTime * 6.0) * (1.0 - h); v = smoothstep(0.035, 0.0, abs(dist - abs(wob))) * on * 1.8 + smoothstep(0.3, 0.0, dist) * smoothstep(0.45, 0.8, fbm(p * 5.0 + uTime)) * on * 0.9;`,
  des: `float c = cheb(p, o); float n = fbm(p * 4.0 + vec2(0.0, k * 2.0)); v = step(c, 1.2) * smoothstep(0.35, 0.75, n) * sin(3.14159 * k) * 1.6 + m.g * step(c, 1.1) * (1.0 - k) * 1.2;`,
});
FRAG.machine = themeFrag({   // the circuit traces light outward in steps; attacks run as data packets
  sum: `vec2 q = abs(p - o); float d = q.x + q.y; float front = k * (4.2 + 3.0 * big);
    v = m.r * smoothstep(0.22, 0.0, abs(d - front)) * (1.0 - k) * 2.4 + m.r * step(d, front) * (1.0 - k) * 0.3 + ${ZG} + step(cheb(p, o), 1.0) * step(0.85, fract((p.y - o.y) * 12.0 - k * 6.0)) * (1.0 - k) * 0.5;`,
  atk: `${ON} float dash = step(0.55, fract(h * L * 7.0 - uTime * 9.0)); v = smoothstep(0.03, 0.0, dist) * dash * on * 2.1 + smoothstep(0.06, 0.0, dist) * step(abs(head), 0.04) * 2.4;`,
  des: `float c = cheb(p, o); vec2 cell = floor(p * 22.0); v = step(c, 1.1) * step(0.55, hash(cell + floor(uTime * 18.0))) * (1.0 - k) * 1.3 + m.r * step(c, 1.4) * (1.0 - k) * 0.9;`,
});
FRAG.warrior = themeFrag({   // a shield wall rings out from the zone; attacks are one clean sword stroke
  sum: `float c = cheb(p, o); float R0 = 1.0 + k * (2.0 + 2.2 * big);
    v = (smoothstep(0.1, 0.0, abs(c - R0)) + 0.55 * smoothstep(0.07, 0.0, abs(c - R0 + 0.4))) * (1.0 - k) * 1.6 + smoothstep(0.03, 0.0, min(abs(p.x - o.x), abs(p.y - o.y))) * step(c, 0.95) * (1.0 - k) * 1.2 + ${ZG};`,
  atk: `${ON} v = smoothstep(0.016, 0.0, dist) * on * (0.4 + 0.6 * smoothstep(0.4, 0.0, head)) * 2.2 + smoothstep(0.1, 0.0, dist) * step(abs(head), 0.05) * 2.0;`,
  des: `float c = cheb(p, o); vec2 q = (p - o); float x1 = abs(q.x * 1.4 - q.y), x2 = abs(q.x * 1.4 + q.y); v = smoothstep(0.03, 0.0, min(x1, x2)) * step(c, 1.0) * (1.0 - k) * 2.0 + m.g * step(c, 1.1) * (1.0 - k);`,
});
FRAG.beast = themeFrag({   // three claw marks rake the zone; attacks pounce as three parallel slashes
  sum: `vec2 q = p - o; q = mat2(0.84, -0.54, 0.54, 0.84) * q; float s = 0.0; float len = 0.62 * min(1.0, k * 5.0);
    for (int j = 0; j < 3; j++) { float x = q.x - (float(j) - 1.0) * 0.17; float taper = 1.0 - abs(q.y) / max(len, 0.01); s += smoothstep(0.04 * max(taper, 0.0), 0.0, abs(x)) * step(abs(q.y), len); }
    v = s * (1.0 - k) * (1.8 + big) + m.r * smoothstep(0.35, 0.0, abs(length(p - o) - k * (2.4 + 2.4 * big))) * (1.0 - k) * 1.2 + ${ZG};`,
  atk: `${ON} vec2 dir = (t - o) / L; vec2 nrm = vec2(-dir.y, dir.x); float off = dot(p - o, nrm); float s = 0.0;
    for (int j = 0; j < 3; j++) { s += smoothstep(0.018, 0.0, abs(off - (float(j) - 1.0) * 0.09)); }
    v = s * step(h, k * 1.25) * smoothstep(0.5, 0.0, head) * step(abs(off), 0.15) * (1.0 - smoothstep(0.8, 1.0, k)) * 1.9;`,
});

const ATTR_THEMES = {
  water: { name: 'Water', desc: 'Deep sea stone, caustic light and ripples on every summon.', icons: { m: 'wave-crest', st: 'droplets' }, shader: 'water',
    base: '#0c2330', slab: 0x07141c, bg: '#04101a', glow: 0x3ab8ff, glowCss: '#3ab8ff', hot: 0x8fe4ff,
    ink: 'rgba(0,10,20,.5)', glowInk: 'rgba(80,190,255,.3)', zoneFill: 'rgba(0,14,26,.4)', zoneLine: 'rgba(150,215,240,.5)', pileLine: 'rgba(150,215,240,.26)', glyphInk: 'rgba(110,200,255,.22)', label: 'rgba(170,220,245,.62)',
    light: { sky: 0xe6f6ff, ground: 0x0a1c28, hemi: 1.55, key: 0xf2fbff, keyI: 1.3 }, under: 0.42,
    tex(P, g, R, SW, SH) { const lg = g.createRadialGradient(P.X(0), P.Y(0), P.U(0.5), P.X(0), P.Y(0), P.U(4.6)); lg.addColorStop(0, 'rgba(40,110,140,.35)'); lg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = lg; g.fillRect(0, 0, P.c.width, P.c.height);
      blobs(P, g, R, 30, ['rgba(0,0,0,.25)', 'rgba(30,120,150,.12)'], SW, SH, 0.4, 1.3);
      g.lineWidth = P.U(0.008); for (let k = 0; k < 420; k++) { const cx = (R() - 0.5) * SW, cy = (R() - 0.5) * SH, r = 0.08 + R() * 0.16; g.strokeStyle = `rgba(150,230,255,${0.04 + R() * 0.06})`; g.beginPath(); for (let j = 0; j <= 7; j++) { const a = j / 7 * 6.283, rr = r * (0.7 + R() * 0.5); j ? g.lineTo(P.X(cx + Math.cos(a) * rr), P.Y(cy + Math.sin(a) * rr * 0.8)) : g.moveTo(P.X(cx + Math.cos(a) * rr), P.Y(cy + Math.sin(a) * rr * 0.8)); } g.closePath(); g.stroke(); }
      dots(P, g, R, 260, 'rgba(190,240,255,.5)', SW, SH, 1, 2.5); },
    deco(P, g, w) { for (const cx of [-3.9, 3.9]) for (const cy of [-2.45, 2.45]) for (const r of [0.45, 0.78, 1.1]) { g.beginPath(); g.ellipse(P.X(cx), P.Y(cy), P.U(r), P.U(r * 0.8), 0, 0, 6.2832); g.lineWidth = P.U(w * (1.1 - r * 0.4)); g.stroke(); } },
    lane(P, g, w) { const a = [], b = []; for (let x = -3.8; x <= 3.8; x += 0.04) { a.push([x, Math.sin(x * 4.2) * 0.06]); b.push([x, Math.sin(x * 4.2 + 2.1) * 0.05]); } P.line(a, w); P.line(b, w * 0.55); },
    floor(P, g, R) { g.fillStyle = '#04101a'; g.fillRect(0, 0, P.c.width, P.c.height); radial(P, g, 0, 0.3, 10, 'rgba(20,90,130,.5)'); g.lineWidth = P.U(0.025);
      for (let k = 0; k < 260; k++) { const cx = (R() - 0.5) * 40, cy = (R() - 0.5) * 30, r = 0.4 + R() * 0.7; g.strokeStyle = `rgba(120,210,255,${0.03 + R() * 0.04})`; g.beginPath(); g.ellipse(P.X(cx), P.Y(cy), P.U(r), P.U(r * 0.7), R() * 3, 0, 6.28); g.stroke(); }
      dots(P, g, R, 700, '#9fe0ff', 40, 30, 1, 3); },
    props(b, SW, SH) { corners(SW, SH, (x, y, h, sd, sx) => { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, h, 9), lam(0x1b3a48)); post.position.copy(B(x, y, h / 2)); post.rotation.z = -sx * 0.05; b.root.add(post);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.035, 8, 20), lam(0x3c7488)); ring.position.copy(B(x, y, h * 0.42)); ring.rotation.x = Math.PI / 2; b.root.add(ring);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), new THREE.MeshBasicMaterial({ color: 0x8fe4ff })); orb.position.copy(B(x, y, h + 0.07)); b.root.add(orb); propLight(b, x, y, h + 0.05, 0x3ab8ff, sd); }); } },

  wind: { name: 'Wind', desc: 'Pale sky-stone; gusts sweep the rows on every summon.', icons: { m: 'tornado', st: 'feather' }, shader: 'wind', bright: true,
    base: '#c6d2d1', slab: 0x8a9998, bg: '#a7b6b6', glow: 0x2fae78, glowCss: '#2fae78', hot: 0x1f8f62,
    ink: 'rgba(40,70,72,.26)', zoneFill: 'rgba(255,255,255,.3)', zoneLine: 'rgba(36,88,80,.62)', pileLine: 'rgba(36,88,80,.36)', glyphInk: 'rgba(30,110,84,.26)', label: 'rgba(28,70,62,.82)',
    light: { sky: 0xffffff, ground: 0x6a7a78, hemi: 1.4, key: 0xf4fbff, keyI: 1.05 }, under: 0.32,
    tex(P, g, R, SW, SH) { blobs(P, g, R, 34, ['rgba(255,255,255,.4)', 'rgba(150,175,178,.18)'], SW, SH, 0.4, 1.5);
      g.lineCap = 'round'; for (let k = 0; k < 70; k++) { const x = (R() - 0.5) * SW, y = (R() - 0.5) * SH, l = 0.6 + R() * 1.6; g.strokeStyle = R() < 0.6 ? `rgba(255,255,255,${0.25 + R() * 0.25})` : `rgba(90,120,120,${0.06 + R() * 0.06})`; curve(P, g, [[x, y], [x + l / 2, y + 0.06], [x + l, y]], 0.008 + R() * 0.012); } },
    deco(P, g, w) { const curl = (x, y, dir, len, s) => { const pts = []; for (let t = 0; t <= 1.001; t += 0.04) pts.push([x + dir * t * len, y + Math.sin(t * 3.14) * 0.08 * s]); P.line(pts, w * 0.8); const cx = x + dir * len, spi = []; for (let t = 0; t <= 1.001; t += 0.05) { const a = -Math.PI / 2 * s + t * 5.0 * dir * s, r = 0.18 * (1 - t * 0.75); spi.push([cx + Math.cos(a) * r * dir, y + 0.18 * s + Math.sin(a) * r]); } P.line(spi, w * 0.8); };
      curl(-3.85, 2.05, 1, 1.0, 1); curl(-3.85, -2.05, 1, 1.0, -1); curl(3.85, 1.55, -1, 0.5, 1); curl(3.85, -1.55, -1, 0.5, -1); curl(-3.8, 0.6, 1, 0.75, 1); curl(-3.8, -0.6, 1, 0.75, -1); },
    lane(P, g, w) { g.setLineDash([P.U(0.5), P.U(0.18)]); P.line([[-3.8, 0.07], [3.8, 0.07]], w * 0.8); g.setLineDash([P.U(0.32), P.U(0.26)]); P.line([[-3.6, -0.07], [3.8, -0.07]], w * 0.8); g.setLineDash([]); },
    floor(P, g, R) { const lg = g.createLinearGradient(0, 0, 0, P.c.height); lg.addColorStop(0, '#b9c8ca'); lg.addColorStop(1, '#93a3a4'); g.fillStyle = lg; g.fillRect(0, 0, P.c.width, P.c.height); radial(P, g, 0, 0.3, 10, 'rgba(255,255,255,.45)');
      blobs(P, g, R, 30, ['rgba(255,255,255,.35)', 'rgba(140,160,165,.16)'], 40, 30, 1.5, 4); g.lineCap = 'round'; for (let k = 0; k < 90; k++) { const x = (R() - 0.5) * 40, y = (R() - 0.5) * 30, l = 2 + R() * 4; g.strokeStyle = `rgba(255,255,255,${0.12 + R() * 0.15})`; curve(P, g, [[x, y], [x + l / 2, y + 0.2], [x + l, y]], 0.03); } },
    props(b, SW, SH) { corners(SW, SH, (x, y, h, sd, sx) => { const base = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.17, 0.12, 7), lam(0x8e9e9c)); base.position.copy(B(x, y, 0.06)); b.root.add(base);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, h * 1.15, 6), lam(0x5d6c6a)); pole.position.copy(B(x, y, h * 0.575)); b.root.add(pole);
      const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.quadraticCurveTo(0.22, -0.04, 0.46, 0.02); sh.lineTo(0.3, -0.06); sh.quadraticCurveTo(0.42, -0.12, 0.5, -0.18); sh.quadraticCurveTo(0.24, -0.2, 0, -0.2); sh.closePath();
      const fl = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshLambertMaterial({ color: 0x3fae7e, side: THREE.DoubleSide })); fl.position.copy(B(x, y, h * 1.12)); fl.rotation.y = sx > 0 ? Math.PI * 0.85 : Math.PI * 0.15; b.root.add(fl); propLight(b, x, y, h * 0.9, 0x2fae78, sd); }); } },

  earth: { name: 'Earth', desc: 'Layered rock and moss; a dust burst on every summon.', icons: { m: 'mountains', st: 'stone-pile' }, shader: 'earth',
    base: '#2b2116', slab: 0x17110b, bg: '#120d08', glow: 0xd8964c, glowCss: '#d8964c', hot: 0xe8a860,
    ink: 'rgba(0,0,0,.45)', glowInk: 'rgba(216,150,76,.26)', zoneFill: 'rgba(0,0,0,.3)', zoneLine: 'rgba(222,176,116,.5)', pileLine: 'rgba(222,176,116,.26)', glyphInk: 'rgba(222,164,96,.22)', label: 'rgba(232,194,146,.62)',
    light: { sky: 0xfff0e0, ground: 0x2a1c10, hemi: 1.55, key: 0xfff4e6, keyI: 1.3 }, under: 0.42,
    tex(P, g, R, SW, SH) { const cols = ['rgba(70,52,32,.55)', 'rgba(40,30,20,.5)', 'rgba(92,68,40,.4)', 'rgba(52,40,26,.5)', 'rgba(110,84,52,.28)'];
      for (let y = -SH / 2 - 0.2, k = 0; y < SH / 2 + 0.3; y += 0.18 + R() * 0.26, k++) { g.fillStyle = cols[k % cols.length]; g.beginPath(); g.moveTo(P.X(-SW / 2), P.Y(y)); for (let x = -SW / 2; x <= SW / 2 + 0.2; x += 0.2) g.lineTo(P.X(x), P.Y(y + Math.sin(x * 1.3 + k) * 0.05 + (R() - 0.5) * 0.02)); g.lineTo(P.X(SW / 2), P.Y(y + 0.5)); g.lineTo(P.X(-SW / 2), P.Y(y + 0.5)); g.closePath(); g.fill(); }
      dots(P, g, R, 700, 'rgba(255,220,170,.35)', SW, SH, 1, 2.5);
      for (let k = 0; k < 26; k++) { const sx = R() < 0.5 ? -1 : 1, x = sx * (SW / 2 - R() * 0.9), y = (R() - 0.5) * SH, r = 0.1 + R() * 0.3; const rg = g.createRadialGradient(P.X(x), P.Y(y), 0, P.X(x), P.Y(y), P.U(r)); rg.addColorStop(0, 'rgba(96,128,52,.35)'); rg.addColorStop(1, 'rgba(96,128,52,0)'); g.fillStyle = rg; g.fillRect(P.X(x - r), P.Y(y + r), P.U(2 * r), P.U(2 * r)); } },
    deco(P, g, w) { const R = rnd(61); for (const [x0, y0] of [[-3.8, 2.3], [-3.8, -2.3], [3.8, 2.3], [3.8, -2.3], [-3.85, 0.9], [3.85, -0.9]]) { let x = x0, y = y0, a = Math.atan2(-y0, -x0); const pts = [[x, y]]; for (let j = 0; j < 9; j++) { a += (R() - 0.5) * 0.9; x += Math.cos(a) * 0.14; y += Math.sin(a) * 0.14; pts.push([x, y]); if (j === 4) { let bx = x, by = y, ba = a + 0.9; const br = [[bx, by]]; for (let q = 0; q < 4; q++) { bx += Math.cos(ba) * 0.12; by += Math.sin(ba) * 0.12; br.push([bx, by]); } P.line(br, w * 0.6); } } P.line(pts, w); } },
    lane(P, g, w) { const R = rnd(67), pts = []; let y = 0; for (let x = -3.8; x <= 3.8; x += 0.16) { y = Math.max(-0.07, Math.min(0.07, y + (R() - 0.5) * 0.08)); pts.push([x, y]); } P.line(pts, w * 1.1); },
    floor(P, g, R) { g.fillStyle = '#120d08'; g.fillRect(0, 0, P.c.width, P.c.height); radial(P, g, 0, 0.3, 9, 'rgba(120,80,40,.4)');
      for (let k = 0; k < 500; k++) { const x = (R() - 0.5) * 40, y = (R() - 0.5) * 30, r = 0.05 + R() * 0.2; g.fillStyle = `rgba(${90 + R() * 50},${70 + R() * 30},${45 + R() * 20},${0.1 + R() * 0.15})`; g.beginPath(); g.ellipse(P.X(x), P.Y(y), P.U(r), P.U(r * 0.7), R() * 3, 0, 6.28); g.fill(); }
      blobs(P, g, R, 26, ['rgba(80,110,40,.12)', 'rgba(0,0,0,.25)'], 40, 30, 1, 3); },
    props(b, SW, SH) { const cols = [0x4f4130, 0x645240, 0x58493a]; corners(SW, SH, (x, y, h, sd, sx) => { let z = 0; const n = h > 1 ? 4 : 3; for (let k = 0; k < n; k++) { const r = 0.2 - k * 0.035; const s = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), lam(cols[k % 3])); s.scale.set(1.15, 0.62, 1); s.position.copy(B(x + (k % 2 ? 0.03 : -0.02) * sx, y, z + r * 0.6)); s.rotation.y = k * 0.9; b.root.add(s); z += r * 1.1; }
      const moss = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 6), lam(0x5f7a34)); moss.scale.set(1.4, 0.4, 1.1); moss.position.copy(B(x - 0.08 * sx, y, 0.2)); b.root.add(moss); propLight(b, x, y, z, 0xd8964c, sd); }); } },

  fire: { name: 'Fire', desc: 'Forge iron with rivets; heat climbs off every summon.', icons: { m: 'fluffy-flame', st: 'burning-embers' }, shader: 'fire',
    base: '#1c1817', slab: 0x0f0c0b, bg: '#0a0706', glow: 0xff6a2a, glowCss: '#ff6a2a', hot: 0xffa040,
    ink: 'rgba(0,0,0,.5)', glowInk: 'rgba(255,110,40,.3)', zoneFill: 'rgba(0,0,0,.34)', zoneLine: 'rgba(206,196,186,.42)', pileLine: 'rgba(206,196,186,.22)', glyphInk: 'rgba(255,120,50,.2)', label: 'rgba(232,212,192,.58)',
    light: { sky: 0xfff0e6, ground: 0x24140c, hemi: 1.55, key: 0xfff4ec, keyI: 1.3 }, under: 0.42,
    tex(P, g, R, SW, SH) { for (let n = 0; n < 1600; n++) { const x = (R() - 0.5) * SW, y = (R() - 0.5) * SH, r = 0.03 + R() * 0.12; g.fillStyle = R() < 0.5 ? `rgba(255,255,255,${0.012 + R() * 0.022})` : `rgba(0,0,0,${0.05 + R() * 0.08})`; g.beginPath(); g.ellipse(P.X(x), P.Y(y), P.U(r), P.U(r * 0.8), R() * 3, 0, 6.28); g.fill(); }
      radial(P, g, 0, 0, 3.2, 'rgba(255,90,20,.12)'); g.fillStyle = 'rgba(0,0,0,.5)'; for (const x of [-3.55, 3.55]) for (let y = -2.2; y <= 2.21; y += 0.44) { g.beginPath(); g.arc(P.X(x), P.Y(y), P.U(0.04), 0, 6.28); g.fill(); }
      g.fillStyle = 'rgba(255,240,220,.12)'; for (const x of [-3.55, 3.55]) for (let y = -2.2; y <= 2.21; y += 0.44) { g.beginPath(); g.arc(P.X(x - 0.01), P.Y(y + 0.01), P.U(0.022), 0, 6.28); g.fill(); } },
    deco(P, g, w) { for (const x of [-3.35, 3.35]) P.line([[x, -2.3], [x, 2.3]], w * 0.9); for (const s of [1, -1]) P.line([[-3.35, s * 2.3], [3.35, s * 2.3]], w * 0.7); },
    lane(P, g, w) { P.line([[-3.8, 0], [3.8, 0]], w); for (let x = -3.6; x <= 3.6; x += 0.3) { if (Math.abs(x) < 1.45) continue; P.rr(x, 0, 0.16, 0.08, 0.03); g.lineWidth = P.U(w * 0.7); g.stroke(); } },
    floor(P, g, R) { g.fillStyle = '#0a0706'; g.fillRect(0, 0, P.c.width, P.c.height); radial(P, g, 0, 0.3, 9, 'rgba(160,60,15,.42)'); blobs(P, g, R, 30, ['rgba(0,0,0,.35)', 'rgba(80,40,20,.15)'], 40, 30, 1, 3); dots(P, g, R, 1100, '#ff7a2a', 34, 26, 1, 3.5); },
    props(b, SW, SH) { corners(SW, SH, (x, y, h, sd) => { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.06, h * 0.75, 6), lam(0x2a2422)); leg.position.copy(B(x, y, h * 0.375)); b.root.add(leg);
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.1, 0.15, 10, 1, true), new THREE.MeshLambertMaterial({ color: 0x3a3230, side: THREE.DoubleSide })); bowl.position.copy(B(x, y, h * 0.75 + 0.07)); b.root.add(bowl);
      const coal = new THREE.Mesh(new THREE.CircleGeometry(0.17, 12), new THREE.MeshBasicMaterial({ color: 0xc8401a })); coal.rotation.x = -Math.PI / 2; coal.position.copy(B(x, y, h * 0.75 + 0.12)); b.root.add(coal);
      const f1 = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.3, 7), new THREE.MeshBasicMaterial({ color: 0xff6a2a, transparent: true, opacity: 0.85 })); f1.position.copy(B(x, y, h * 0.75 + 0.27)); b.root.add(f1);
      const f2 = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.18, 7), new THREE.MeshBasicMaterial({ color: 0xffd08a })); f2.position.copy(B(x, y, h * 0.75 + 0.22)); b.root.add(f2); propLight(b, x, y, h * 0.75 + 0.25, 0xff6a2a, sd); }); } },

  zombie: { name: 'Zombie', desc: 'Graveyard soil, moss and bone; a green mist rises on every summon.', icons: { m: 'shambling-zombie', st: 'tombstone' }, shader: 'zombie',
    base: '#1a1c14', slab: 0x0d0f0a, bg: '#070806', glow: 0x8fd46a, glowCss: '#8fd46a', hot: 0xb4e47a,
    ink: 'rgba(0,0,0,.5)', glowInk: 'rgba(140,210,100,.24)', zoneFill: 'rgba(0,0,0,.34)', zoneLine: 'rgba(196,212,166,.42)', pileLine: 'rgba(196,212,166,.22)', glyphInk: 'rgba(150,210,110,.2)', label: 'rgba(204,222,176,.6)',
    light: { sky: 0xf0ffe6, ground: 0x10140a, hemi: 1.55, key: 0xf6fff0, keyI: 1.3 }, under: 0.42,
    tex(P, g, R, SW, SH) { blobs(P, g, R, 60, ['rgba(40,30,20,.35)', 'rgba(0,0,0,.3)', 'rgba(70,90,40,.16)'], SW, SH, 0.15, 0.7); dots(P, g, R, 600, 'rgba(160,150,120,.35)', SW, SH, 1, 2.5);
      for (let k = 0; k < 18; k++) { const x = (R() - 0.5) * SW, y = (R() - 0.5) * SH, a = R() * 3.14, l = 0.1 + R() * 0.08; g.save(); g.translate(P.X(x), P.Y(y)); g.rotate(a); g.fillStyle = 'rgba(225,220,196,.1)'; g.fillRect(-P.U(l), -P.U(0.012), P.U(2 * l), P.U(0.024)); for (const e of [-1, 1]) for (const f of [-1, 1]) { g.beginPath(); g.arc(e * P.U(l), f * P.U(0.018), P.U(0.022), 0, 6.28); g.fill(); } g.restore(); } },
    deco(P, g, w) { const R = rnd(71); for (const [x0, y0] of [[-3.9, 1.8], [-3.9, -1.2], [3.9, 1.2], [3.9, -1.8], [-1.0, 2.45], [1.4, -2.45]]) { let x = x0, y = y0, a = Math.atan2(-y0 * 0.4, -x0); const pts = [[x, y]]; for (let j = 0; j < 10; j++) { a += (R() - 0.5) * 1.0; x += Math.cos(a) * 0.12; y += Math.sin(a) * 0.12; pts.push([x, y]); } P.line(pts, w * 0.8); } },
    lane(P, g, w) { P.line([[-3.8, 0], [3.8, 0]], w * 0.7); for (let x = -3.4; x <= 3.4; x += 0.5) { if (Math.abs(x) < 1.45) continue; P.line([[x, -0.1], [x, 0.1]], w); P.line([[x - 0.06, 0.04], [x + 0.06, 0.04]], w); } },
    floor(P, g, R) { g.fillStyle = '#070806'; g.fillRect(0, 0, P.c.width, P.c.height); radial(P, g, 0, 0.3, 9, 'rgba(60,90,40,.4)'); blobs(P, g, R, 30, ['rgba(120,170,90,.08)', 'rgba(0,0,0,.3)'], 40, 30, 1.5, 4); dots(P, g, R, 500, 'rgba(160,200,130,.5)', 36, 28, 1, 2.5); },
    props(b, SW, SH) { const stone = lam(0x4a4e46); corners(SW, SH, (x, y, h, sd, sx) => { const th = h * 0.62, G = new THREE.Group(); G.position.copy(B(x, y, 0)); G.lookAt(b.T.camera.position.x, 0, b.T.camera.position.z); G.rotateY(sx * 0.25); b.root.add(G);
      const T2 = new THREE.Group(); T2.rotation.z = -sx * 0.1; G.add(T2);
      if (sd === 1 || sx < 0) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.34, th, 0.09), stone); s.position.y = th / 2; T2.add(s); const top = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.09, 18), stone); top.rotation.x = Math.PI / 2; top.position.y = th; T2.add(top); }
      else { const v = new THREE.Mesh(new THREE.BoxGeometry(0.07, h * 0.8, 0.07), stone); v.position.y = h * 0.4; T2.add(v); const hz = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.07, 0.07), stone); hz.position.y = h * 0.58; T2.add(hz); }
      const moss = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 6), lam(0x3f5a2a)); moss.scale.set(1.5, 0.3, 1.2); moss.position.copy(B(x + 0.1 * sx, y, 0.02)); b.root.add(moss); propLight(b, x, y, th * 0.6, 0x8fd46a, sd); }); } },

  machine: { name: 'Machine', desc: 'Riveted steel; circuit traces light up on every summon.', icons: { m: 'gears', st: 'circuitry' }, shader: 'machine',
    base: '#272c31', slab: 0x121518, bg: '#090b0d', glow: 0xffb02e, glowCss: '#ffb02e', hot: 0xffc860,
    ink: 'rgba(0,0,0,.45)', glowInk: 'rgba(255,176,46,.3)', zoneFill: 'rgba(0,0,0,.3)', zoneLine: 'rgba(196,206,216,.46)', pileLine: 'rgba(196,206,216,.24)', glyphInk: 'rgba(255,176,46,.2)', label: 'rgba(212,222,232,.6)',
    light: { sky: 0xf0f6ff, ground: 0x14181c, hemi: 1.55, key: 0xf6faff, keyI: 1.3 }, under: 0.42,
    tex(P, g, R, SW, SH) { for (let y = -SH / 2; y < SH / 2; y += 0.012) { g.fillStyle = R() < 0.5 ? `rgba(255,255,255,${R() * 0.035})` : `rgba(0,0,0,${R() * 0.07})`; g.fillRect(P.X(-SW / 2), P.Y(y), P.U(SW), Math.max(1, P.U(0.004))); }
      const lg = g.createLinearGradient(P.X(-SW / 2), 0, P.X(SW / 2), 0); lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.35, 'rgba(255,255,255,.04)'); lg.addColorStop(0.5, 'rgba(255,255,255,0)'); g.fillStyle = lg; g.fillRect(0, 0, P.c.width, P.c.height);
      g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = P.U(0.012); for (const x of [-1.95, 0, 1.95]) P.line([[x, -SH / 2], [x, SH / 2]], 0.012); for (const y of [-1.22, 1.22]) P.line([[-SW / 2, y], [SW / 2, y]], 0.012);
      for (const x of [-3.75, -1.95, 0, 1.95, 3.75]) for (const y of [-2.3, -1.22, 1.22, 2.3]) { for (const dx of [-0.07, 0.07]) { const xx = x === -3.75 || x === 3.75 ? x : x + dx; g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.arc(P.X(xx), P.Y(y), P.U(0.03), 0, 6.28); g.fill(); g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.arc(P.X(xx - 0.008), P.Y(y + 0.008), P.U(0.016), 0, 6.28); g.fill(); } } },
    deco(P, g, w) { const R = rnd(83); for (let k = 0; k < 14; k++) { const s = k % 2 ? 1 : -1, x0 = s * 3.85, y0 = (R() - 0.5) * 4.4, x1 = s * (3.85 - 0.3 - R() * 0.4), d = (R() < 0.5 ? 1 : -1) * (0.12 + R() * 0.18), x2 = x1 - s * Math.abs(d), x3 = x2 - s * (0.15 + R() * 0.4);
      P.line([[x0, y0], [x1, y0], [x2, y0 + d], [x3, y0 + d]], w * 0.7); g.beginPath(); g.arc(P.X(x3), P.Y(y0 + d), P.U(0.035), 0, 6.28); g.lineWidth = P.U(w * 0.7); g.stroke(); }
      for (const sy of [1, -1]) for (const x of [-1.2, 1.2]) { P.line([[x, sy * 2.38], [x, sy * 2.2], [x + 0.15, sy * 2.05], [x + 0.6, sy * 2.05]], w * 0.6); } },
    lane(P, g, w) { P.line([[-3.8, 0.05], [3.8, 0.05]], w * 0.6); P.line([[-3.8, -0.05], [3.8, -0.05]], w * 0.6); for (const x of [-3.0, -2.2, 2.2, 3.0]) { P.rr(x, 0, 0.26, 0.14, 0.02); g.lineWidth = P.U(w * 0.8); g.stroke(); } },
    floor(P, g, R) { g.fillStyle = '#0b0d10'; g.fillRect(0, 0, P.c.width, P.c.height); radial(P, g, 0, 0.3, 9, 'rgba(70,80,92,.4)'); g.strokeStyle = 'rgba(160,175,190,.05)'; g.lineWidth = P.U(0.02);
      for (let y = -15; y < 16; y += 0.5) for (let x = -20 + (Math.round(y * 2) % 2) * 0.25; x < 20; x += 0.5) { P.line([[x - 0.1, y - 0.05], [x + 0.1, y + 0.05]], 0.02); } dots(P, g, R, 160, 'rgba(255,176,46,.6)', 36, 28, 1, 2); },
    props(b, SW, SH) { corners(SW, SH, (x, y, h, sd, sx) => { const steel = lam(0x4e555c); const col = new THREE.Mesh(new THREE.BoxGeometry(0.16, h * 0.7, 0.16), lam(0x30363c)); col.position.copy(B(x, y, h * 0.35)); b.root.add(col);
      const gear = new THREE.Group(); const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 20), steel); disc.rotation.x = Math.PI / 2; gear.add(disc); for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283; const tth = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.05), steel); tth.position.set(Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0); tth.rotation.z = a; gear.add(tth); }
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.07, 10), new THREE.MeshBasicMaterial({ color: 0xffb02e })); hub.rotation.x = Math.PI / 2; gear.add(hub); gear.position.copy(B(x, y, h * 0.7 + 0.2)); gear.lookAt(b.T.camera.position.x, gear.position.y, b.T.camera.position.z); b.root.add(gear); propLight(b, x, y, h * 0.7 + 0.2, 0xffb02e, sd); }); } },

  warrior: { name: 'Warrior', desc: 'A battlefield of shield stone under crimson banners.', icons: { m: 'crossed-swords', st: 'checked-shield' }, shader: 'warrior',
    base: '#2a231d', slab: 0x15100c, bg: '#0d0907', glow: 0xe0483a, glowCss: '#e0483a', hot: 0xffb060,
    ink: 'rgba(0,0,0,.45)', glowInk: 'rgba(214,176,112,.24)', zoneFill: 'rgba(0,0,0,.3)', zoneLine: 'rgba(216,180,116,.5)', pileLine: 'rgba(216,180,116,.26)', glyphInk: 'rgba(216,164,104,.22)', label: 'rgba(228,198,152,.62)',
    light: { sky: 0xfff0e6, ground: 0x24160e, hemi: 1.55, key: 0xfff6ee, keyI: 1.3 }, under: 0.42,
    tex(P, g, R, SW, SH) { for (let y = -SH / 2, r = 0; y < SH / 2; y += 0.5, r++) for (let x = -SW / 2 - (r % 2) * 0.35; x < SW / 2; x += 0.6 + R() * 0.35) { const w = 0.55 + R() * 0.3; P.rr(x + w / 2, y + 0.25, w - 0.04, 0.46, 0.05); g.fillStyle = `rgba(${70 + R() * 30},${56 + R() * 20},${44 + R() * 14},${0.25 + R() * 0.2})`; g.fill(); g.lineWidth = P.U(0.018); g.strokeStyle = 'rgba(0,0,0,.35)'; g.stroke(); }
      dots(P, g, R, 500, 'rgba(240,210,170,.3)', SW, SH, 1, 2.5); blobs(P, g, R, 20, ['rgba(0,0,0,.22)', 'rgba(120,50,30,.08)'], SW, SH, 0.3, 1.0); },
    deco(P, g, w) { const shield = (cy, s) => { const W = 1.7, H = 1.9; g.beginPath(); g.moveTo(P.X(-W / 2), P.Y(cy + s * H * 0.45)); g.lineTo(P.X(W / 2), P.Y(cy + s * H * 0.45)); g.lineTo(P.X(W / 2), P.Y(cy)); g.quadraticCurveTo(P.X(W / 2), P.Y(cy - s * H * 0.35), P.X(0), P.Y(cy - s * H * 0.55)); g.quadraticCurveTo(P.X(-W / 2), P.Y(cy - s * H * 0.35), P.X(-W / 2), P.Y(cy)); g.closePath(); g.lineWidth = P.U(w * 0.9); g.stroke(); P.line([[0, cy + s * H * 0.45], [0, cy - s * H * 0.55]], w * 0.6); P.line([[-W / 2, cy + s * H * 0.12], [W / 2, cy + s * H * 0.12]], w * 0.6); };
      shield(-1.2, 1); shield(1.2, -1); for (const sx of [-1, 1]) for (const sy of [-1, 1]) P.line([[sx * 3.85, sy * 2.35], [sx * 3.3, sy * 1.6]], w * 0.7); },
    lane(P, g, w) { P.line([[-3.8, 0], [3.8, 0]], w * 0.6); for (let x = -3.4; x <= 3.4; x += 0.4) { if (Math.abs(x) < 1.45) continue; g.beginPath(); g.moveTo(P.X(x - 0.07), P.Y(0.08)); g.lineTo(P.X(x + 0.07), P.Y(0.08)); g.lineTo(P.X(x + 0.07), P.Y(0)); g.quadraticCurveTo(P.X(x + 0.07), P.Y(-0.06), P.X(x), P.Y(-0.1)); g.quadraticCurveTo(P.X(x - 0.07), P.Y(-0.06), P.X(x - 0.07), P.Y(0)); g.closePath(); g.lineWidth = P.U(w); g.stroke(); } },
    floor(P, g, R) { g.fillStyle = '#0d0907'; g.fillRect(0, 0, P.c.width, P.c.height); radial(P, g, 0, 0.3, 9, 'rgba(130,70,40,.38)'); blobs(P, g, R, 30, ['rgba(60,70,30,.12)', 'rgba(0,0,0,.3)'], 40, 30, 1, 3);
      g.lineCap = 'round'; for (let k = 0; k < 400; k++) { const x = (R() - 0.5) * 40, y = (R() - 0.5) * 30; g.strokeStyle = `rgba(${110 + R() * 40},${110 + R() * 30},60,${0.06 + R() * 0.08})`; P.line([[x, y], [x + (R() - 0.5) * 0.1, y + 0.15 + R() * 0.15]], 0.025); } },
    props(b, SW, SH) { corners(SW, SH, (x, y, h, sd, sx) => { const H = h * 1.15, G = new THREE.Group(); G.position.copy(B(x, y, 0)); G.lookAt(b.T.camera.position.x, 0, b.T.camera.position.z); b.root.add(G); const wood = lam(0x3a2a1e);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, H, 6), wood); pole.position.y = H / 2; G.add(pole);
      const fin = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), lam(0xc89a52)); fin.position.y = H + 0.03; G.add(fin);
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.36, 6), wood); bar.rotation.z = Math.PI / 2; bar.position.set(0, H - 0.06, 0.03); G.add(bar);
      const bh = Math.min(0.55, H * 0.5), sh = new THREE.Shape(); sh.moveTo(-0.15, 0); sh.lineTo(0.15, 0); sh.lineTo(0.15, -bh); sh.lineTo(0, -bh + 0.09); sh.lineTo(-0.15, -bh); sh.closePath();
      const ban = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshLambertMaterial({ color: 0xa8302a, side: THREE.DoubleSide })); ban.position.set(0, H - 0.07, 0.04); G.add(ban);
      const trim = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.025), new THREE.MeshBasicMaterial({ color: 0xc89a52, side: THREE.DoubleSide })); trim.position.set(0, H - 0.13, 0.042); G.add(trim);
      const shd = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.03, 18), lam(0x6a4a2e)); shd.rotation.x = Math.PI / 2 - 0.35; shd.position.set(sx * 0.16, 0.15, 0.06); G.add(shd);
      const boss = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), lam(0xc89a52)); boss.position.set(sx * 0.16, 0.15, 0.08); G.add(boss); propLight(b, x, y, H * 0.75, 0xe0483a, sd); }); } },

  beast: { name: 'Beast', desc: 'Claw-marked wood ringed by wild grass.', icons: { m: 'wolf-head', st: 'paw-print' }, shader: 'beast',
    base: '#3a2817', slab: 0x1e140b, bg: '#0b0a05', glow: 0xe8a23c, glowCss: '#e8a23c', hot: 0xffc060,
    ink: 'rgba(0,0,0,.42)', glowInk: 'rgba(232,162,60,.24)', zoneFill: 'rgba(0,0,0,.28)', zoneLine: 'rgba(232,194,126,.5)', pileLine: 'rgba(232,194,126,.26)', glyphInk: 'rgba(240,180,90,.22)', label: 'rgba(242,208,154,.62)',
    light: { sky: 0xfff4e4, ground: 0x221608, hemi: 1.55, key: 0xfff6ea, keyI: 1.3 }, under: 0.4,
    tex(P, g, R, SW, SH) { for (let y = -SH / 2, k = 0; y < SH / 2; y += 0.44, k++) { g.fillStyle = `rgba(${60 + R() * 22},${40 + R() * 14},${22 + R() * 8},.55)`; g.fillRect(P.X(-SW / 2), P.Y(y + 0.44), P.U(SW), P.U(0.44)); g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(P.X(-SW / 2), P.Y(y + 0.44), P.U(SW), Math.max(2, P.U(0.012)));
        g.strokeStyle = 'rgba(0,0,0,.16)'; for (let q = 0; q < 5; q++) { const yy = y + 0.06 + R() * 0.32, pts = []; for (let x = -SW / 2; x <= SW / 2; x += 0.25) pts.push([x, yy + Math.sin(x * 2 + q + k) * 0.02]); P.line(pts, 0.006); }
        for (let x = -SW / 2 + R() * 2; x < SW / 2; x += 1.6 + R() * 2.4) { g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(P.X(x), P.Y(y + 0.44), Math.max(2, P.U(0.012)), P.U(0.44)); }
        if (R() < 0.6) { const kx = (R() - 0.5) * SW, ky = y + 0.22; g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = P.U(0.01); g.beginPath(); g.ellipse(P.X(kx), P.Y(ky), P.U(0.09), P.U(0.05), 0, 0, 6.28); g.stroke(); g.beginPath(); g.ellipse(P.X(kx), P.Y(ky), P.U(0.05), P.U(0.025), 0, 0, 6.28); g.stroke(); } }
      g.lineCap = 'round'; for (let k = 0; k < 520; k++) { const side = R() < 0.5, x = side ? (R() < 0.5 ? -1 : 1) * (SW / 2 - R() * 0.35) : (R() - 0.5) * SW, y = side ? (R() - 0.5) * SH : (R() < 0.5 ? -1 : 1) * (SH / 2 - R() * 0.25); g.strokeStyle = `rgba(${90 + R() * 40},${120 + R() * 40},${40 + R() * 20},${0.35 + R() * 0.3})`; P.line([[x, y], [x + (R() - 0.5) * 0.06, y + (y > 0 ? -1 : 1) * (0.05 + R() * 0.09)]], 0.01); } },
    deco(P, g, w) { const set = (cx, cy, a, s) => { for (let j = -1; j <= 1; j++) { const ox = Math.cos(a + 1.57) * j * 0.1, oy = Math.sin(a + 1.57) * j * 0.1, l = 0.42 * s * (j ? 0.85 : 1); curve(P, g, [[cx + ox - Math.cos(a) * l, cy + oy - Math.sin(a) * l], [cx + ox + 0.03, cy + oy + 0.02], [cx + ox + Math.cos(a) * l, cy + oy + Math.sin(a) * l]], w * 0.8); } };
      set(-3.45, 1.85, -1.0, 1); set(3.5, -1.95, 2.1, 1); set(-3.5, -1.0, -0.8, 0.8); set(3.55, 0.95, 2.3, 0.8); },
    lane(P, g, w) { const a = [], b = []; for (let x = -3.8; x <= 3.8; x += 0.03) { a.push([x, Math.sin(x * 9) * 0.045]); b.push([x, -Math.sin(x * 9) * 0.045]); } P.line(a, w * 0.8); P.line(b, w * 0.8); },
    floor(P, g, R) { g.fillStyle = '#0d0c06'; g.fillRect(0, 0, P.c.width, P.c.height); radial(P, g, 0, 0.3, 9, 'rgba(110,90,40,.4)'); blobs(P, g, R, 30, ['rgba(60,80,30,.18)', 'rgba(0,0,0,.3)'], 40, 30, 1, 3);
      g.lineCap = 'round'; for (let k = 0; k < 1600; k++) { const x = (R() - 0.5) * 40, y = (R() - 0.5) * 30; g.strokeStyle = `rgba(${70 + R() * 50},${95 + R() * 45},${30 + R() * 20},${0.12 + R() * 0.2})`; P.line([[x, y], [x + (R() - 0.5) * 0.12, y + 0.12 + R() * 0.22]], 0.03); } },
    props(b, SW, SH) { corners(SW, SH, (x, y, h, sd, sx) => { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, h * 0.85, 7), lam(0x5a3e24)); post.position.copy(B(x, y, h * 0.425)); post.rotation.z = -sx * 0.06; b.root.add(post);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.14, 7), lam(0x4a321c)); tip.position.copy(B(x, y, h * 0.85 + 0.07)); b.root.add(tip);
      for (const s of [-1, 1]) { const tusk = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.022, 6, 14, Math.PI * 0.55), lam(0xe6dcc0)); tusk.position.copy(B(x + s * 0.1, y, 0.02)); tusk.lookAt(b.T.camera.position.x, tusk.position.y, b.T.camera.position.z); tusk.rotateZ(s > 0 ? 0 : Math.PI * 0.45); b.root.add(tusk); }
      propLight(b, x, y, h * 0.8, 0xe8a23c, sd); }); } },
};
Object.assign(THEMES, ATTR_THEMES);
// touch-up, 2026-12-22: each themed board's surface and floor are one lit picture each (mockups/boards-touchup/bake.py); lines, zones and marks are still drawn here.
// The painted board (paintTheme, paintRune) shows until its picture lands, and stays if it never does.
const MATERIAL = new Set(['rune', ...Object.keys(THEMES)]), MATIMG = {};
function matImg(n, b, cb) {
  const m = MATIMG[n] || (MATIMG[n] = { wait: new Map() }); if (m.im) return m.im;
  m.wait.set(b, cb); if (m.busy) return null; m.busy = true;   // one repaint per board, however often it asks
  const load = again => { const im = new Image(); im.src = new URL(`../assets/boardtex/${n}.webp?v=1&b=1798868486`, import.meta.url).href;
    im.decode().then(() => { m.im = im; const w = [...m.wait]; m.wait.clear(); for (const [q, f] of w) if (!q.T.dead) f(); }, () => { if (again) setTimeout(() => load(false), 1500); else { m.busy = false; m.wait.clear(); } }); };
  load(true); return null;
}
const RUNE_T = { glowCss: '#36e0c0', zoneLine: 'rgba(170,230,215,.62)', pileLine: 'rgba(170,230,215,.4)', glyph: '#7fe8d2', label: 'rgba(200,245,235,.85)' };


const t0 = k => k * 0.2;
for (const [id, t] of Object.entries(THEMES)) MATS[id] = { name: t.name, desc: t.desc, layout: 'hex', bg: t.bg, light: t.light, under: t.under, theme: t, glow: t.glow, hot: t.hot };
export const THEME_IDS = Object.keys(THEMES);
/* a ranked season's board (locked 2026-12-23): 'season1-6' is Season 1, Legend. Made when it is first used; its picture is assets/boardtex/season1-6.webp */
export function seasonBoard(id) {
  const m = /^season(\d+)-([0-6])$/.exec(id || ''); if (!m) return null; if (MATS[id]) return id;
  const r = +m[2], t = { ...dragonTheme(tint(r)), icons: {}, deco() {} };
  MATS[id] = { ...MATS.dragon, name: 'Season ' + m[1], desc: '', bg: t.bg, light: t.light, theme: t, glow: t.glow, hot: t.hot }; MATERIAL.add(id);
  if (!document.getElementById('seaCss')) { const l = document.createElement('link'); l.id = 'seaCss'; l.rel = 'stylesheet'; l.href = 'css/season-boards.css?v=1277&b=1798868486'; document.head.append(l); }
  return id;
}

/* ---------------------------------------------------------------- the paper playmat (2026-12-10; Zack approved it for 1.93: "yes looks great. we'll ship this in 1.93")
   Zack: "let me see a mockup of this old paper playmat as a board in game". The fold-out paper mat from early starter decks, drawn in code as
   our own: a sheet folded 2 x 7 with creases, a parchment frame per panel and a card-sized tile in the zone's color with its name in small caps.
   No Konami art: the tiles get a soft ripple, not the card-back swirl, and the Learn Retro mark sits where the maker's mark was. Banished, which
   the old mat lacks, is a matching panel beside the Graveyard. The opponent's sheet is the same sheet turned round. In Settings > Table as Paper mat. */
// its own layout: Rewind's rows, but Banished beside the Field Zone, so the sheet's right end stays clear of the duel's tools and phase key
LAYOUTS.paper = grid(0.32, { fz: [-3, 'M'], extra: [-3, 'S'], gy: [3, 'M'], deck: [3, 'S'], ban: [-4, 'M'] });
const PAPER_ZONE = {
  fz: { lab: ['Field Card', 'Zone'], edge: '#4f9a52', fill: '#3d5a2c', streak: '#c8d86a' },
  m: { lab: ['Monster Card', 'Zone'], edge: '#c27a2c', fill: '#6e4426', streak: '#ffb84a' },
  gy: { lab: ['Graveyard'], edge: '#c3c8cd', fill: '#5e5a55', streak: '#ece2c8' },
  ban: { lab: ['Banished', 'Zone'], edge: '#b8433f', fill: '#5e2422', streak: '#ff9a5a' },
  extra: { lab: null, edge: '#9a5cc4', fill: '#4d2f5c', streak: '#e7a2e0' },
  st: { lab: ['Spell & Trap', 'Card Zone'], edge: '#2fa59a', fill: '#2a5550', streak: '#9fe6c4' },
  deck: { lab: ['Deck Zone'], edge: '#6e6152', fill: '#3a2c22', streak: '#d8a058' },
};
// the format decides the Extra Deck's name: Fusion Deck in Goat (?pfmt= overrides, for the mock-up)
function paperFmt(b) { const q = new URLSearchParams(location.search).get('pfmt'); if (q) return q; const f = b && b.fmtOf && b.fmtOf(); if (f) return f; try { return (JSON.parse(localStorage.getItem('lrplay:sel') || '{}').fmt) || 'edison'; } catch { return 'edison'; } }
let PAPER_LOGO = null;
function paperLogo(cb) { if (PAPER_LOGO) return PAPER_LOGO.complete ? PAPER_LOGO : null; PAPER_LOGO = new Image(); PAPER_LOGO.onload = cb; PAPER_LOGO.src = new URL('../assets/logo-t4.png', import.meta.url).href; return null; }
// small caps: capitals at full size, the rest smaller, centered on x
function smallCaps(g, s, x, y, px) {
  const parts = [...s].map(ch => ({ ch: ch.toUpperCase(), sz: ch === ch.toUpperCase() && /[A-Z&]/.test(ch) ? px : px * 0.78 }));
  let w = 0; for (const p of parts) { g.font = `800 ${p.sz}px "Barlow Condensed", "Arial Narrow", sans-serif`; p.w = g.measureText(p.ch).width + px * 0.06; w += p.w; }
  let cx = x - w / 2; for (const p of parts) { g.font = `800 ${p.sz}px "Barlow Condensed", "Arial Narrow", sans-serif`; g.fillText(p.ch, cx, y); cx += p.w; }
}
// one sheet in your side's frame, as its own canvas (k px per board unit); returns the canvas and where its corner sits on the board
function paperSheet(b, k) {
  // square zones (2026-12-16): each panel is as wide as its own column, main zones PITCH and piles PZW + GAP, so the printed tiles
  // sit under the cards wherever the layout puts them
  const L = b.L, m = L.metrics, pw = m ? m.pitch : PITCH, pp = m ? m.pileWidth + m.gap : PZW + GAP, yM = L('m', 0)[1], yS = L('st', 0)[1], ph = yM - yS, mg = 0.07, mt = 0.13;
  const panels = [];
  for (let i = 0; i < 5; i++) panels.push({ x: L('m', i)[0], y: yM, z: 'm', r: 0, w: pw, s: 1 }, { x: L('st', i)[0], y: yS, z: 'st', r: 1, w: pw, s: 1 });
  for (const k of ['fz', 'extra', 'gy', 'deck']) { const [x, y] = L(k); panels.push({ x, y, z: k, r: y === yM ? 0 : 1, w: pp, s: b.T.PS }); }
  const xs0 = Math.min(...panels.map(p => p.x - p.w / 2)) - mg, x1 = Math.max(...panels.map(p => p.x + p.w / 2)) + mg, y0 = yS - ph / 2 - mg, y1 = yM + ph / 2 + mt, xb = L('ban')[0];
  const x0 = Math.min(xs0, xb - pp / 2 - mg * 0.6), xb1 = Math.max(x1, xb + pp / 2 + mg * 0.6);   // the Banished panel's own little sheet
  const W = Math.ceil((xb1 - x0) * k), H = Math.ceil((y1 - y0) * k);
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const X = x => (x - x0) * k, Y = y => (y1 - y) * k, U = u => u * k, R = rnd(31), fusion = ['goat', 'pc'].includes(b._pf = paperFmt(b));   // Goat and Perfect Circle have a Fusion Deck
  const piece = (ax0, ay0, ax1, ay1) => { g.beginPath(); g.rect(X(ax0), Y(ay1), U(ax1 - ax0), U(ay1 - ay0)); };
  // the paper itself: the main sheet and the Banished piece, a gold-tan parchment
  const sheets = [[xs0, y0, x1, y1], [xb - pp / 2 - mg * 0.6 + (xb < 0 ? 0 : mg * 0.6), yM - ph / 2 - mg * 0.6, xb + pp / 2 + mg * 0.6 - (xb < 0 ? mg * 0.6 : 0), yM + ph / 2 + mg * 0.6]];
  for (const [a0, b0, a1, b1] of sheets) {
    piece(a0, b0, a1, b1); const lg = g.createLinearGradient(X(a0), Y(b1), X(a1), Y(b0)); lg.addColorStop(0, '#c9a45e'); lg.addColorStop(0.5, '#b99247'); lg.addColorStop(1, '#a98039'); g.fillStyle = lg; g.fill();
  }
  // the panels: parchment mottle, a darker vignette at each edge, then the zone tile
  panels.push({ x: xb, y: yM, z: 'ban', r: 0, w: pp, s: b.T.PS });
  for (const p of panels) {
    const px0 = X(p.x - p.w / 2), py0 = Y(p.y + ph / 2), PW = U(p.w), PH = U(ph);
    g.save(); g.beginPath(); g.rect(px0, py0, PW, PH); g.clip();
    // mottled parchment
    for (let n = 0; n < 26; n++) { const bx = px0 + R() * PW, by = py0 + R() * PH, br = U(0.04 + R() * 0.16), rg = g.createRadialGradient(bx, by, 0, bx, by, br); rg.addColorStop(0, R() < 0.5 ? 'rgba(255,236,170,.22)' : 'rgba(110,70,20,.18)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(bx - br, by - br, br * 2, br * 2); }
    for (let n = 0; n < 500; n++) { g.fillStyle = `rgba(${R() < 0.5 ? '255,240,200' : '70,40,10'},${0.05 + R() * 0.08})`; g.fillRect(px0 + R() * PW, py0 + R() * PH, 1.5, 1.5); }
    // darker vignette toward the panel's edges
    g.save(); g.translate(px0 + PW / 2, py0 + PH / 2); g.scale(PW / PH, 1); const vg = g.createRadialGradient(0, 0, PH * 0.28, 0, 0, PH * 0.74); vg.addColorStop(0, 'rgba(90,50,10,0)'); vg.addColorStop(1, 'rgba(70,36,8,.62)'); g.fillStyle = vg; g.fillRect(-PH, -PH, PH * 2, PH * 2); g.restore();
    // each panel lies at its own slight angle to the light (the folds), a touch lighter or darker
    g.fillStyle = (Math.round(p.x / pw) + (p.r ? 1 : 0)) % 2 ? 'rgba(255,245,220,.05)' : 'rgba(40,20,0,.05)'; g.fillRect(px0, py0, PW, PH);
    // the tile: card-sized, a bevelled border in the zone's color, a soft radial fill with faint ripples, the zone's name in white small caps
    const Z = PAPER_ZONE[p.z], tw = U(0.575 * p.s), th = U(0.815 * p.s), tx = px0 + (PW - tw) / 2, ty = py0 + (PH - th) / 2, bw = U(0.034);
    g.shadowColor = 'rgba(40,20,0,.55)'; g.shadowBlur = U(0.02); g.shadowOffsetY = U(0.006);
    g.fillStyle = Z.edge; g.beginPath(); g.roundRect(tx, ty, tw, th, U(0.012)); g.fill(); g.shadowColor = 'transparent';
    const eg = g.createLinearGradient(tx, ty, tx + tw, ty + th); eg.addColorStop(0, 'rgba(255,255,255,.35)'); eg.addColorStop(0.5, 'rgba(255,255,255,0)'); eg.addColorStop(1, 'rgba(0,0,0,.35)'); g.fillStyle = eg; g.fill();
    const ix = tx + bw, iy = ty + bw, iw = tw - bw * 2, ih = th - bw * 2, cx = ix + iw / 2, cy = iy + ih / 2;
    g.beginPath(); g.rect(ix, iy, iw, ih); g.save(); g.clip();
    // the fill, a blend of three old card-back styles (Zack, 2026-12-10: "use a blend of these"), drawn here as our own: a warm flat base in the
    // zone's color, a fine pixel speckle over it, a dark oval in the middle and a few loose painted streaks curving round the oval
    g.fillStyle = Z.fill; g.fillRect(ix, iy, iw, ih);
    const sp = Math.max(1.5, U(0.007)); for (let n = 0; n < 900; n++) { const a = R(); g.fillStyle = a < 0.45 ? 'rgba(0,0,0,.22)' : a < 0.8 ? 'rgba(255,240,220,.10)' : rgba(parseInt(Z.streak.slice(1), 16), 0.16); g.fillRect(ix + R() * iw, iy + R() * ih, sp, sp); }
    const ox = iw * 0.27, oy = ih * 0.33;
    g.lineCap = 'round';
    for (let n = 0; n < 7; n++) {
      const rr = 1.12 + R() * 0.45, a0 = R() * 6.28, span = 0.5 + R() * 0.9, steps = 14, wmax = U(0.006 + R() * 0.008);
      for (let k = 0; k < steps; k++) { const t0 = k / steps, t1 = (k + 1) / steps, a = a0 + span * t0, b2 = a0 + span * t1, r0 = rr + t0 * 0.12, r1 = rr + t1 * 0.12;
        g.strokeStyle = rgba(parseInt(Z.streak.slice(1), 16), 0.55 * Math.sin(Math.PI * (t0 + t1) / 2)); g.lineWidth = wmax * Math.sin(Math.PI * (t0 + t1) / 2) + 0.5;
        g.beginPath(); g.moveTo(cx + Math.cos(a) * ox * r0, cy + Math.sin(a) * oy * r0); g.lineTo(cx + Math.cos(b2) * ox * r1, cy + Math.sin(b2) * oy * r1); g.stroke(); }
    }
    const og = g.createRadialGradient(cx, cy, 0, cx, cy, oy * 1.05); og.addColorStop(0, 'rgba(14,9,7,1)'); og.addColorStop(0.85, 'rgba(18,12,9,.96)'); og.addColorStop(1, 'rgba(18,12,9,.7)');
    g.save(); g.translate(cx, cy); g.scale(ox / oy, 1); g.beginPath(); g.arc(0, 0, oy, 0, 7); g.restore(); g.fillStyle = og; g.fill();
    const ev = g.createRadialGradient(cx, cy, ih * 0.3, cx, cy, ih * 0.7); ev.addColorStop(0, 'rgba(0,0,0,0)'); ev.addColorStop(1, 'rgba(0,0,0,.35)'); g.fillStyle = ev; g.fillRect(ix, iy, iw, ih);
    g.restore();
    g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = U(0.006); g.strokeRect(ix, iy, iw, ih);
    const lab = Z.lab || [fusion ? 'Fusion Deck' : 'Extra Deck', 'Zone'], px = U(0.088 * Math.max(0.75, p.s)), lh = px * 1.05;
    g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.shadowColor = 'rgba(0,0,0,.85)'; g.shadowBlur = U(0.012); g.shadowOffsetY = U(0.005);
    lab.forEach((s, j) => smallCaps(g, s, cx, cy + (j - (lab.length - 1) / 2) * lh, px)); g.shadowColor = 'transparent'; g.shadowOffsetY = 0;
    g.restore();
  }
  // creases: every fold a dark valley line with a light ridge beside it and a soft falloff, alternating like a real folded sheet
  const fold = (ax, ay, bx, by, vert, valley) => {
    const n = vert ? [1, 0] : [0, -1], w = U(0.05), mx = X(ax), my = Y(ay);
    const gr = vert ? g.createLinearGradient(mx - w, 0, mx + w, 0) : g.createLinearGradient(0, my - w, 0, my + w);
    const d = valley ? 'rgba(50,25,0,.28)' : 'rgba(255,240,210,.16)', l = valley ? 'rgba(255,240,210,.12)' : 'rgba(50,25,0,.2)';
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.42, d); gr.addColorStop(0.5, valley ? 'rgba(40,20,0,.45)' : 'rgba(255,248,230,.32)'); gr.addColorStop(0.58, l); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; if (vert) g.fillRect(mx - w, Y(by), w * 2, Y(ay) - Y(by)); else g.fillRect(X(ax), my - w, X(bx) - X(ax), w * 2);
    g.strokeStyle = valley ? 'rgba(45,22,0,.5)' : 'rgba(255,250,235,.4)'; g.lineWidth = Math.max(1, U(0.004)); g.beginPath(); g.moveTo(X(ax), Y(ay)); g.lineTo(X(bx), Y(by)); g.stroke(); void n;
  };
  // a fold between every pair of neighbouring columns on the main sheet
  const cols = [...new Set(panels.filter(p => p.z !== 'ban').map(p => p.x))].sort((a, q) => a - q);
  cols.slice(1).forEach((x, j) => { const a = panels.find(p => p.x === cols[j]); fold(cols[j] + a.w / 2, y0, cols[j] + a.w / 2, y1, true, j % 2 === 1); });
  fold(x0, (yM + yS) / 2, x1, (yM + yS) / 2, false, true);
  // uneven paper: broad soft swells of light and shade, a slight lift at the corners, a faint glossy sheen across it
  g.save(); g.beginPath(); for (const [a0, b0, a1, b1] of sheets) g.rect(X(a0), Y(b1), U(a1 - a0), U(b1 - b0)); g.clip();
  for (let n = 0; n < 14; n++) { const bx = R() * W, by = R() * H, br = U(0.4 + R() * 0.8), rg = g.createRadialGradient(bx, by, 0, bx, by, br); rg.addColorStop(0, R() < 0.5 ? 'rgba(255,240,210,.06)' : 'rgba(40,20,0,.07)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(bx - br, by - br, br * 2, br * 2); }
  for (const [cx, cy] of [[X(xs0), Y(y1)], [X(x1), Y(y1)], [X(xs0), Y(y0)], [X(x1), Y(y0)]]) { const rg = g.createRadialGradient(cx, cy, 0, cx, cy, U(0.35)); rg.addColorStop(0, 'rgba(255,245,220,.14)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(cx - U(0.35), cy - U(0.35), U(0.7), U(0.7)); }
  const sh = g.createLinearGradient(0, 0, W, H); sh.addColorStop(0.3, 'rgba(255,255,255,0)'); sh.addColorStop(0.45, 'rgba(255,255,255,.07)'); sh.addColorStop(0.52, 'rgba(255,255,255,.1)'); sh.addColorStop(0.6, 'rgba(255,255,255,0)'); g.fillStyle = sh; g.fillRect(0, 0, W, H);
  g.restore();
  // a thin worn edge round each piece
  g.strokeStyle = 'rgba(80,48,12,.6)'; g.lineWidth = Math.max(1, U(0.006)); for (const [a0, b0, a1, b1] of sheets) g.strokeRect(X(a0) + 0.5, Y(b1) + 0.5, U(a1 - a0) - 1, U(b1 - b0) - 1);
  // the Learn Retro mark in the top-left corner, where the maker's mark sat on the old mat
  const logo = paperLogo(() => b.paintMat());
  if (logo) { const s = U(mt * 0.86); g.drawImage(logo, X(xs0 + 0.06), Y(y1) + (U(mt) - s) / 2, s, s); g.fillStyle = 'rgba(70,40,8,.8)'; g.font = `700 ${U(0.05)}px "Space Mono", monospace`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('LEARN RETRO', X(xs0 + 0.06) + s + U(0.03), Y(y1) + U(mt) / 2); }
  return { c, x0, y1 };
}
const PAPER = {
  name: 'Paper mat', desc: 'The old fold-out paper playmat from the starter decks.', icons: { m: 'rune-stone', st: 'crystal-growth' },
  bg: '#5a3f26', slab: 0x5a3f26, glow: 0xffc27a, glowCss: '#ffc27a', hot: 0xff7a3a, noSlab: true,
  light: { sky: 0xfff4e6, ground: 0x3a2818, hemi: 1.5, key: 0xfff0dc, keyI: 1.25 }, under: 0.26,
  // the table: plain brown cardboard, fibres and faint corrugation, a soft lamp in the middle
  floor(P, g, R) {
    g.fillStyle = '#6d4c2d'; g.fillRect(0, 0, P.c.width, P.c.height);
    g.fillStyle = 'rgba(0,0,0,.06)'; for (let y = -14; y < 18; y += 0.16) g.fillRect(0, P.Y(y), P.c.width, P.U(0.05));
    blobs(P, g, R, 60, ['rgba(255,220,170,.06)', 'rgba(30,15,0,.08)'], 40, 32, 0.6, 2.5);
    dots(P, g, R, 9000, 'rgba(42,26,12,.5)', 40, 32, 1, 1.5); dots(P, g, R, 1500, 'rgba(200,154,102,.35)', 40, 32, 1, 1.5);
    radial(P, g, 0, 0.2, 10, 'rgba(255,210,150,.16)');
    const vg = g.createRadialGradient(P.X(0), P.Y(0), P.U(5), P.X(0), P.Y(0), P.U(16)); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.45)'); g.fillStyle = vg; g.fillRect(0, 0, P.c.width, P.c.height);
  },
  props() {},
  // pile count tags (Zack, 2026-12-10: "make sure the gy/banish/menu buttons dont clash"): centered on the pile's foot edge, the edge nearest its
  // owner, half on the card's lower frame and half on the paper, so they never cover a card's name or art and never sit on each other.
  // Phones show Banished as a tag on the Graveyard: it sits just past the Graveyard's tag, on the face-down Deck's top edge
  tagAt(b, s, k, phone) {
    const pk = phone && k === 'ban' ? 'gy' : k, z = b.zones.find(q => q.side === s && q.zone === pk); if (!z) return null;
    // phones: the duel prompt and the chain strip sit right over the computer's back row, so its Deck and Extra tags move from the far edge
    // to the middle of the face-down pile (2026-12-10), where nothing covers them and they stay clear of its Graveyard's tag
    if (phone && s === -1 && (k === 'deck' || k === 'extra')) return B(z.x, z.y, 0.02);
    const y = z.y - s * (CH / 2 + (phone && k === 'ban' ? 0.3 : 0));
    return B(z.x, y, 0.02);
  },
  // both sheets on the mat canvas, each with a soft shadow on the table; the computer's is the same sheet turned round
  paint(b, P, g) {
    const sh = paperSheet(b, P.S);
    for (const s of [1, -1]) {
      g.save(); g.translate(P.X(0), P.Y(0)); if (s === -1) g.rotate(Math.PI);
      const dx = P.U(sh.x0), dy = -P.U(sh.y1);
      g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = P.U(0.07); g.shadowOffsetY = P.U(0.025); g.shadowOffsetX = P.U(0.01);
      g.drawImage(sh.c, dx, dy); g.restore();
    }
  },
  // reactions run faintly along the tile edges and the creases, so the paper stays the look
  mask(b) {
    const P = new Paper(MAT_R, 150), g = P.g; g.fillStyle = '#000'; g.fillRect(0, 0, P.c.width, P.c.height); g.globalCompositeOperation = 'lighter';
    g.strokeStyle = '#700000'; g.lineWidth = 2;
    for (const z of b.zones) { P.rr(z.x, z.y, 0.575, 0.815, 0.01); g.stroke(); }
    const yM = Math.abs(b.L('m', 0)[1]), yS = Math.abs(b.L('st', 0)[1]);
    for (const s of [1, -1]) { P.line([[-3.5 * PITCH, -s * (yM + yS) / 2], [3.5 * PITCH, -s * (yM + yS) / 2]], 0.012); for (let i = -2; i <= 3; i++) P.line([[(i - 0.5) * PITCH, -s * (yS + 0.5)], [(i - 0.5) * PITCH, -s * (yM - 0.5)]], 0.012); }
    g.fillStyle = '#000060'; for (const z of b.zones) { P.rr(z.x, z.y, 0.5, 0.74, 0.01); g.fill(); }
    const t = new THREE.CanvasTexture(P.c); t.colorSpace = THREE.NoColorSpace; return t;
  },
};
MATS.paper = { edge: '#b8935a', name: PAPER.name, desc: PAPER.desc, layout: 'paper', bg: PAPER.bg, light: PAPER.light, under: PAPER.under, theme: PAPER, glow: PAPER.glow, hot: PAPER.hot, noSlab: true };


/* ---------------------------------------------------------------- the board */
// the line between the two sides, left out where the phase row is cut into the board, so it never runs through the words
const laneAt = (th, P, g, w, k) => { g.save(); g.beginPath(); g.rect(0, 0, 1e5, 1e5); g.rect(P.X(-2.5), P.Y(0.3), P.U(5), P.U(0.6)); g.clip('evenodd'); th.lane(P, g, w, k); g.restore(); };
export class Board {
  constructor(T, id, o = {}) {
    this.T = T; this.id = id; this.M = MATS[id]; this.L = T.layout || LAYOUTS[this.M.layout]; this.phone = !!o.phone; this.rec = o.rec || (() => null); this.fmtOf = o.fmt || null;   // the duel's format (game.js), for the paper mat's Extra/Fusion Deck label
    this.zones = zonesOf(this.L); this.wfx = []; this.events = []; this.lpv = { 1: 8000, '-1': 8000 }; this.tp = 0; this.ph = -1;
    this.root = new THREE.Group(); T.scene.add(this.root);
    this.half = o.host ? -1 : 0;   // a split board: -1 the opponent's half (setMate), 1 yours, 0 a whole board
    if (!this.half) this.lights(); this.world(); this.reactLayer(); this.flat = [...this.root.children];
    if (this.half) { this.props(); this.stand = this.root.children.filter(m => !this.flat.includes(m)); this.cut(); } else { this.underlights(); this.turnRims(); const n = this.root.children.length; this.props(); this.stand = this.root.children.slice(n); this.hookTable(); }
    if (this.half) { /* the tape deck belongs to your own board */ } else if (this.id === 'rewind' && !this.M.theme && TAPE) this.tapeWorld(); else for (const o of document.querySelectorAll('.tapeworld')) o.remove();
    // the mat waits for the display font so its labels are drawn in it
    const fonts = document.fonts ? Promise.race([Promise.all(['italic 800 40px "Barlow Condensed"', 'italic 900 40px "Barlow Condensed"', '700 40px "Space Mono"'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 1500))]) : Promise.resolve();
    fonts.catch(() => {}).then(() => { this.paintMat(); T.wake(); });
  }

  /* ----- the tape deck around the Rewind board (duel look update, play/mockups/duel-2b/BUILD_SPEC.md 5): a brushed console with the
     board's center lane carried out to the screen edges as the Rewind stripes, tape reels and Side A / Side B in the margins on computers;
     on phones a stripe frames the board and runs under the key row. A screen layer over the 3D floor with a hole where the board is, so the
     lines stay sharp; it is placed from the camera and placed again when the window changes */
  tapeWorld() {
    for (const o of document.querySelectorAll('.tapeworld')) o.remove();
    const host = document.getElementById('s-duel'), gl = document.getElementById('gl'); if (!host || !gl) return;
    const L = document.createElement('div'); L.className = 'tapeworld'; gl.after(L); this.tw = L;
    const P = (x, y) => this.T.project(B(x, y, 0));
    const lay = () => {
      if (!L.isConnected) return; const st = document.getElementById('stage'), W = host.clientWidth || st.offsetWidth, H = host.clientHeight || st.offsetHeight, [SW, SH] = this.slab, a = SW / 2 + 0.09, b = SH / 2 + 0.09;
      const c = [P(-a, b), P(a, b), P(a, -b), P(-a, -b)].map(q => `${q.x.toFixed(1)} ${q.y.toFixed(1)}`);
      const cutY = this.mateId ? P(0, 0).y.toFixed(1) : 0;   // split: only your half of the deck
      const hole = this.mateId ? [`${P(-a, 0).x.toFixed(1)} ${cutY}`, `${P(a, 0).x.toFixed(1)} ${cutY}`, c[2], c[3]] : c; L.style.clipPath = `path(evenodd,'${['M0', cutY, 'H' + W + 'V' + H + 'H0Z', 'M' + hole.join('L') + 'Z'].join(' ')}')`;
      const lane = P(0, 0).y, lx = P(-a, 0).x, rx = P(a, 0).x, top = P(0, b).y;
      if (this.phone) {
        const k = document.getElementById('tHint'), sr = document.getElementById('stage').getBoundingClientRect(), sc = sr.width / W;
        const kb = k ? (k.getBoundingClientRect().bottom - sr.top) / sc : P(0, -b).y;
        L.innerHTML = `<i class="tws" style="top:${(top - 16).toFixed(0)}px"></i><i class="tws dn" style="top:${(kb + 8).toFixed(0)}px"></i>`;
      } else L.innerHTML = `<i class="tws" style="top:${(lane - 8).toFixed(0)}px;left:0;width:${lx.toFixed(0)}px"></i><i class="tws" style="top:${(lane - 8).toFixed(0)}px;left:${rx.toFixed(0)}px;right:0"></i>`
        + `<i class="twr" style="left:${(lx / 2 - 70).toFixed(0)}px;top:${(lane - 230).toFixed(0)}px"></i><i class="twr" style="left:${(rx + (W - rx) / 2 - 70).toFixed(0)}px;top:${(lane + 90).toFixed(0)}px"></i>`
        + `<div class="twl me" style="left:${Math.max(24, lx / 2 - 75).toFixed(0)}px;top:${(lane + 96).toFixed(0)}px"><b>Side A</b><span>${self.__lrMe || 'You'}</span></div>`
        + `<div class="twl op" style="right:${Math.max(24, (W - rx) / 2 - 75).toFixed(0)}px;top:${(lane - 150).toFixed(0)}px"><b>Side B</b><span>${self.__lrOpp || 'Computer'}</span></div>`;
    };
    this.twLay = lay; lay(); [150, 600, 1500].forEach(t => setTimeout(lay, t));
    Board.cur = this; if (!Board.twBound) { Board.twBound = true; window.addEventListener('resize', () => setTimeout(() => { const b = Board.cur; if (b && b.twLay) b.twLay(); }, 80)); }
  }

  /* ----- the scene's light: each board sets its own tone (cards stay near white so they read) */
  lights() {
    const l = this.M.light;
    this.T.scene.traverse(n => {
      if (n.isHemisphereLight) { n.color.setHex(l.sky); n.groundColor.setHex(l.ground); n.intensity = l.hemi; }
      else if (n.isDirectionalLight) { n.color.setHex(l.key); n.intensity = l.keyI; }
    });
  }

  /* ----- the floor around the mat (the world the board sits in) and the mat itself */
  world() {
    if (this.half && (this.M.pic || !this.M.theme?.paint)) this.MR = { ...MAT_R, y0: -0.05 };   // the opponent's half paints only its half: no more memory than it needs
    if (this.M.pic) return this.picWorld(); const R1 = this.MR || MAT_R;
    const P = new Paper({ x0: -20, x1: 20, y0: -14, y1: 18 }, this.phone ? 32 : 40), g = P.g, id = this.id;
    const bg = this.M.bg; g.fillStyle = bg; g.fillRect(0, 0, P.c.width, P.c.height);
    if (id === 'arena') {
      const rg = g.createRadialGradient(P.X(0), P.Y(0.4), 0, P.X(0), P.Y(0.4), P.U(9)); rg.addColorStop(0, 'rgba(46,56,86,.55)'); rg.addColorStop(1, 'rgba(46,56,86,0)'); g.fillStyle = rg; g.fillRect(0, 0, P.c.width, P.c.height);
      g.strokeStyle = 'rgba(140,160,220,.06)'; for (let x = -20; x <= 20; x++) P.line([[x, -14], [x, 18]], 0.02); for (let y = -14; y <= 18; y++) P.line([[-20, y], [20, y]], 0.02);
      // the stadium's own markings beyond the court: two big arcs and the lane carried out to the walls
      g.strokeStyle = 'rgba(255,106,31,.10)'; g.beginPath(); g.arc(P.X(0), P.Y(0), P.U(6.2), Math.PI * 0.08, Math.PI * 0.92); g.lineWidth = P.U(0.05); g.stroke();
      g.strokeStyle = 'rgba(90,168,255,.10)'; g.beginPath(); g.arc(P.X(0), P.Y(0), P.U(6.2), Math.PI * 1.08, Math.PI * 1.92); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.07)'; P.line([[-20, 0], [20, 0]], 0.03);
    } else if (id === 'rewind' && TAPE) {
      // the tape deck (Zack, 2026-12-03: "let's actually go with the tape deck one. I think it's more on brand"): a plain console dark under
      // the board; the stripes, reels and side labels are drawn crisp on a screen layer by tapeWorld()
      g.fillStyle = '#15100d'; g.fillRect(0, 0, P.c.width, P.c.height);
    } else if (id === 'rewind') {
      // Rewind's world is the den (Zack, 2026-11-26, from the surroundings mock-ups: "i like the first one... just remove the vhs";
      // "i liked the new backdrop and the brighter squares around the board"): a plank floor, a rug in bright bands under the board, a lamp's warm light
      const R = rnd(5);
      g.fillStyle = '#25170e'; g.fillRect(0, 0, P.c.width, P.c.height);
      for (let y = -14; y < 18; y += 0.55) { g.fillStyle = `rgb(${44 + R() * 16},${28 + R() * 10},${17 + R() * 6})`; g.fillRect(0, P.Y(y + 0.55), P.c.width, P.U(0.55)); g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(0, P.Y(y + 0.55), P.c.width, 1.5); for (let x = -20 + R() * 3; x < 20; x += 2.5 + R() * 3) g.fillRect(P.X(x), P.Y(y + 0.55), 1.5, P.U(0.55)); }
      g.strokeStyle = 'rgba(255,220,180,.05)'; for (let k = 0; k < 260; k++) { const x = (R() - 0.5) * 40, y = (R() - 0.5) * 32; P.line([[x, y], [x + 1 + R() * 2, y + (R() - 0.5) * 0.05]], 0.012); }
      const band = (w, h, c) => { P.rr(0, 0.15, w, h, 0.05); g.fillStyle = c; g.fill(); };
      band(10.4, 7.2, '#7a3218'); band(10.0, 6.8, '#d9c3a0'); band(9.8, 6.6, '#4a2416'); band(9.3, 6.1, '#b4532a'); band(9.1, 5.9, '#3a1d13');
      g.strokeStyle = 'rgba(217,195,160,.14)'; for (let x = -4.4; x <= 4.4; x += 0.55) for (const y of [-2.8, 3.1]) { g.beginPath(); g.moveTo(P.X(x), P.Y(y + 0.15)); g.lineTo(P.X(x + 0.22), P.Y(y)); g.lineTo(P.X(x), P.Y(y - 0.15)); g.lineTo(P.X(x - 0.22), P.Y(y)); g.closePath(); g.lineWidth = 2; g.stroke(); }
      const rg = g.createRadialGradient(P.X(0), P.Y(0.5), 0, P.X(0), P.Y(0.5), P.U(9)); rg.addColorStop(0, 'rgba(255,170,90,.16)'); rg.addColorStop(1, 'rgba(255,170,90,0)'); g.fillStyle = rg; g.fillRect(0, 0, P.c.width, P.c.height);
    } else if (this.M.theme) { this.M.theme.floor(P, g, rnd(17), () => { if (this._ftex) { this._ftex.needsUpdate = true; this.T.wake(); } });   // a baked floor paints when its picture lands
    } else {
      const rg = g.createRadialGradient(P.X(0), P.Y(0.3), 0, P.X(0), P.Y(0.3), P.U(9)); rg.addColorStop(0, 'rgba(40,74,70,.5)'); rg.addColorStop(1, 'rgba(40,74,70,0)'); g.fillStyle = rg; g.fillRect(0, 0, P.c.width, P.c.height);
      // broken flagstones fading into the dark
      const R = rnd(7); g.strokeStyle = 'rgba(160,220,210,.05)';
      for (let y = -14; y < 18; y += 1.1) for (let x = -20 + (y * 7 % 1.3); x < 20; x += 1.3 + R() * 0.8) { P.rr(x, y, 1.1 + R() * 0.5, 0.95, 0.05); g.lineWidth = P.U(0.03); g.stroke(); }
    }
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 32), new THREE.MeshBasicMaterial({ map: this._ftex = P.tex(this.T.renderer), depthWrite: false }));
    if (MATERIAL.has(id)) { const put = () => { const im = matImg(id + '-floor', this, put); if (!im) return; g.fillStyle = this.M.bg; g.fillRect(0, 0, P.c.width, P.c.height); for (const i of [-1, 0, 1]) for (const k of [-1, 0, 1]) { g.save(); g.translate(P.X(i * 14), P.Y(0.5 + k * 9.6)); g.scale(i ? -1 : 1, k ? -1 : 1); g.drawImage(im, -P.U(7) - 0.5, -P.U(4.8) - 0.5, P.U(14) + 1, P.U(9.6) + 1); g.restore(); }   // mirrored past its edges, for screens that see further out
      this._ftex.needsUpdate = true; this.T.wake(); }; put(); }
    floor.rotation.x = -Math.PI / 2; floor.position.copy(B(0, 2, -0.004)); floor.renderOrder = -3; this.root.add(floor);
    if (this.M.theme?.scene) this.M.theme.scene(this);   // a realm's board: one picture of the whole place, zones included
    // the mat: painted once the font is in (paintMat); a plain slab until then
    this.mat = new THREE.Mesh(new THREE.PlaneGeometry(R1.x1 - R1.x0, R1.y1 - R1.y0), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 1 }));
    this.mat.rotation.x = -Math.PI / 2; this.mat.position.copy(B((R1.x0 + R1.x1) / 2, (R1.y0 + R1.y1) / 2, -0.002)); this.mat.renderOrder = -2; this.root.add(this.mat);
    // a raised edge under the mat, so the board is a slab sitting in its world (the diorama feel)
    const slab = this.slab = this.M.theme ? [7.8, 4.9, this.M.theme.slab] : { arena: [7.8, 4.9, 0x0b0d13], rewind: [7.5, 4.95, 0x1d1613], rune: [7.8, 4.9, 0x15181b] }[id]; if (PS === 1) slab[0] = 8.06;   // room for the bigger piles
    if (WIDE) this.slab = slab.slice(), this.slab[0] = 10.4;   // the wide zones need a wider slab

    if (!this.M.noSlab) {   // the paper mat lies flat on the table, no slab
    const s = new THREE.Mesh(new THREE.BoxGeometry(this.slab[0] + 0.14, 0.12, this.slab[1] + 0.14), new THREE.MeshLambertMaterial({ color: slab[2] }));
    s.position.copy(B(0, 0, -0.064)); this.root.add(s); }
  }
  // a pictured board: one still picture on a floor of its own size, straight from the file (no canvas copy, so it takes less memory)
  picWorld() {
    const R1 = this.MR || MAT_R, T = this.T, V = T.V, wide = !this.phone || V.ox > 0 || !!V.fw || Math.max(screen.width, screen.height) < 740, [x0, x1, y0, y1] = this.phone ? [wide ? -7 : -4, wide ? 7 : 4, -7, 9] : [-7, 7, -4.3, 5.3];   // short phones and upright tablets see further out to the sides
    this.picFile = `assets/boards3/${this.id}-${this.phone ? wide ? 'phone-short' : 'phone' : 'web-full'}.webp?v=1&b=1798868486`;
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(this.M.bg), depthWrite: false }), side = this.phone ? 1 : 3, floor = new THREE.Mesh(new THREE.PlaneGeometry((x1 - x0) * side, y1 - y0), mat);   // computers: mirrored past its left and right edges, for 21:9 and wider screens
    floor.rotation.x = -Math.PI / 2; floor.position.copy(B((x0 + x1) / 2, (y0 + y1) / 2, -0.004)); floor.renderOrder = -3; this.root.add(floor);
    const load = again => new THREE.TextureLoader().load(this.picFile, t => { if (T.dead) return t.dispose(); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = T.renderer.capabilities.getMaxAnisotropy(); if (side > 1) { t.wrapS = THREE.MirroredRepeatWrapping; t.repeat.x = side; t.offset.x = -1; } mat.map = t; mat.color.set(0xffffff); mat.needsUpdate = true; T.wake(); },
      undefined, () => { if (again && !T.dead) setTimeout(() => load(false), 1500); });
    load(true);
    this.mat = new THREE.Mesh(new THREE.PlaneGeometry(R1.x1 - R1.x0, R1.y1 - R1.y0), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 1 }));
    this.mat.rotation.x = -Math.PI / 2; this.mat.position.copy(B((R1.x0 + R1.x1) / 2, (R1.y0 + R1.y1) / 2, -0.002)); this.mat.renderOrder = -2; this.root.add(this.mat);
    this.slab = [PS === 1 ? 8.06 : 7.8, 4.9, 0];
  }
  // a board with a lit surface: the picture, its glowing lines, then zones cut into it with their marks
  paintMaterial(P, g, SW, SH) {
    const T = this.id === 'rune' ? RUNE_T : this.M.theme, im = matImg(this.id, this, () => { this.paintMat(); this.T.wake(); }), br = T.bright; if (!im) return this.id === 'rune' ? this.paintRune(P, g, SW, SH) : this.paintTheme(P, g, SW, SH);
    g.drawImage(im, P.X(-SW / 2), P.Y(SH / 2), P.U(SW), P.U(SH)); g.save(); P.rr(0, 0, SW - 0.34, SH - 0.34, 0.16); g.clip(); g.lineCap = g.lineJoin = 'round';
    g.strokeStyle = br ? 'rgba(90,64,20,.35)' : 'rgba(0,0,0,.5)'; this.runeNet(P, g, 'groove', br ? 0.4 : 0.62); if (T.lane) laneAt(T, P, g, 0.03, 'mat');
    if (!br) { g.shadowColor = T.glowCss; g.shadowBlur = P.U(0.07); g.strokeStyle = T.glowCss; g.globalAlpha = 0.5; g.globalCompositeOperation = 'lighter'; this.runeNet(P, g, 'groove', 0.24); if (T.lane) laneAt(T, P, g, 0.012, 'glow'); } g.restore();
    for (const z of this.zones) {
      const r = 0.055, x0 = P.X(z.x - z.w / 2), y0 = P.Y(z.y + z.h / 2), W = P.U(z.w), H = P.U(z.h); g.save(); P.rr(z.x, z.y, z.w, z.h, r); g.clip();
      g.fillStyle = br ? 'rgba(74,62,40,.2)' : 'rgba(0,0,0,.5)'; g.fillRect(x0, y0, W, H);
      const q = g.createRadialGradient(x0 + W / 2, y0 + H / 2, 0, x0 + W / 2, y0 + H / 2, H * 0.75); q.addColorStop(0, T.glowCss); q.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = br ? 0 : 0.1; g.fillStyle = q; g.fillRect(x0, y0, W, H); g.globalAlpha = 1;
      g.shadowColor = br ? 'rgba(60,44,16,.6)' : 'rgba(0,0,0,.95)'; g.shadowBlur = P.U(0.09); g.shadowOffsetX = P.U(0.02); g.shadowOffsetY = P.U(0.035); g.lineWidth = P.U(0.04); g.strokeStyle = br ? 'rgba(60,44,16,.35)' : 'rgba(0,0,0,.8)'; P.rr(z.x, z.y, z.w + 0.035, z.h + 0.035, r + 0.02); g.stroke(); g.restore();
      g.lineWidth = P.U(0.02); g.strokeStyle = z.pile ? T.pileLine : T.zoneLine; P.rr(z.x, z.y, z.w, z.h, r); g.stroke();
      const e = g.createLinearGradient(0, y0, 0, y0 + H); e.addColorStop(0, 'rgba(255,255,255,0)'); e.addColorStop(1, br ? 'rgba(255,255,255,.9)' : 'rgba(255,255,255,.34)'); g.strokeStyle = e; g.lineWidth = P.U(0.01); P.rr(z.x, z.y - 0.012, z.w + 0.012, z.h + 0.012, r); g.stroke();
      if (!z.pile) { const ic = T.icons || RUNE_ICONS; g.save(); g.shadowColor = br ? 'rgba(255,255,255,.9)' : 'rgba(0,0,0,.9)'; g.shadowBlur = P.U(0.012); g.shadowOffsetY = P.U(br ? 0.012 : -0.012); g.globalAlpha = br ? 0.62 : 0.42; g.strokeStyle = br ? T.label : T.glyph || T.glowCss; zoneIcon(P, g, z, ic, 1.2); g.restore(); }
    }
    this.pileLabels(P, g, (T.label || '').replace(/,\.\d+\)$/, ',.92)'));
  }
  paintMat() {
    const P = new Paper(this.MR || MAT_R, this.T.lite ? 160 : this.phone ? 164 : this.T.V.dpr<=1.5 ? 232 : 380), g = P.g, id = this.id, [SW, SH] = this.slab;   // the light board paints the mat at about a third of the memory (devices that kept losing the board: players' reports, 2026-12-12)
    if (this.M.theme && this.M.theme.paint) this.M.theme.paint(this, P, g, SW, SH); else if (MATERIAL.has(id)) this.paintMaterial(P, g, SW, SH); else if (this.M.theme) this.paintTheme(P, g, SW, SH); else if (id === 'arena') this.paintArena(P, g, SW, SH); else if (id === 'rewind') this.paintRewind(P, g, SW, SH); else this.paintRune(P, g, SW, SH);
    const old = this.mat.material.map; this.mat.material.map = P.tex(this.T.renderer); this.mat.material.needsUpdate = true; if (old) old.dispose();
    if (this.half >= 0) dispatchEvent(new CustomEvent('lr:mat', { detail: this }));   // js/carve.js cuts the phase row out of this surface
  }
  // the carved phase row (js/carve.js) lies over the tape window, so the match score is the corner chip on every board; the window is only for a table with no row
  canScore() { return this.id === 'rewind' && !this.M.theme && !document.querySelector('#stage.carved'); }
  setScore(sc) { const k = JSON.stringify(sc || null); if (k === this._sk) return; this._sk = k; this.score = sc || null; if (this.id === 'rewind' && !this.M.theme) this.paintMat(); }
  pileLabels(P, g, color) {
    g.fillStyle = color;
    for (const z of this.zones) if (z.zone in PILE_LABEL) { const s = z.side, ly = PS === 1 ? z.y : z.y - s * (z.h / 2 + 0.1); P.text(PILE_LABEL[z.zone], z.x, ly, 0.1, s === 1 ? 0 : Math.PI); }
  }
  paintArena(P, g, SW, SH) {
    // the court: black glass with a fine dot grid, your near edge orange, theirs blue
    P.rr(0, 0, SW, SH, 0.3); const cg = g.createLinearGradient(0, P.Y(SH / 2), 0, P.Y(-SH / 2)); cg.addColorStop(0, '#0a0d16'); cg.addColorStop(0.5, '#11141d'); cg.addColorStop(1, '#0d0f16'); g.fillStyle = cg; g.fill();
    g.save(); g.clip(); g.fillStyle = 'rgba(255,255,255,.07)';
    for (let x = -SW / 2; x < SW / 2; x += 0.1) for (let y = -SH / 2; y < SH / 2; y += 0.1) { g.fillRect(P.X(x + 0.05) - 1.5, P.Y(y + 0.05) - 1.5, 3, 3); }
    const sheen = g.createLinearGradient(P.X(-SW / 2), 0, P.X(SW / 2), 0); sheen.addColorStop(0, 'rgba(255,255,255,0)'); sheen.addColorStop(0.42, 'rgba(255,255,255,.035)'); sheen.addColorStop(0.5, 'rgba(255,255,255,0)'); g.fillStyle = sheen; g.fillRect(0, 0, P.c.width, P.c.height);
    g.restore();
    g.lineWidth = P.U(0.025); g.strokeStyle = 'rgba(160,175,220,.35)'; P.rr(0, 0, SW, SH, 0.3); g.stroke();
    for (const [s, c] of [[1, YOU], [-1, THEM]]) { g.strokeStyle = rgba(c, 0.9); g.shadowColor = hex(c); g.shadowBlur = P.U(0.12); P.line([[-SW / 2 + 0.5, -s * SH / 2], [SW / 2 - 0.5, -s * SH / 2]], 0.04); g.shadowBlur = 0; }
    // the battle lane: carried past the court's edge like a halfway line, with the phase strip in the middle
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(P.X(-SW / 2), P.Y(0.2), P.U(SW), P.U(0.4));
    g.strokeStyle = rgba(THEM, 0.55); P.line([[-4.4, 0.2], [4.4, 0.2]], 0.016); g.strokeStyle = rgba(YOU, 0.55); P.line([[-4.4, -0.2], [4.4, -0.2]], 0.016);
    g.strokeStyle = 'rgba(255,255,255,.14)'; g.setLineDash([P.U(0.08), P.U(0.06)]); P.line([[-4.4, 0], [4.4, 0]], 0.012); g.setLineDash([]);
    this.phaseX = PHASES.map((_, k) => (k - 2.5) * 0.66);
    PHASES.forEach((_, k) => { const x = this.phaseX[k]; P.rr(x, 0, 0.6, 0.17, 0.03); g.fillStyle = 'rgba(8,10,16,.9)'; g.fill(); g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = P.U(0.01); g.stroke(); g.fillStyle = 'rgba(255,255,255,.42)'; P.text(PH_LABEL[k], x, 0, 0.1); });
    // zones: framed glass tiles; monster zones carry a slanted bar in the owner's color at their near edge
    for (const z of this.zones) {
      const s = z.side, col = s === 1 ? YOU : THEM;
      P.rr(z.x, z.y, z.w, z.h, 0.05); g.fillStyle = z.pile ? 'rgba(255,255,255,.025)' : 'rgba(255,255,255,.04)'; g.fill();
      g.lineWidth = P.U(0.012); g.strokeStyle = z.pile ? 'rgba(255,255,255,.22)' : 'rgba(255,255,255,.34)'; if (z.pile) g.setLineDash([P.U(0.05), P.U(0.04)]); g.stroke(); g.setLineDash([]);
      P.rr(z.x, z.y, z.w - 0.07, z.h - 0.07, 0.035); g.strokeStyle = 'rgba(255,255,255,.07)'; g.stroke();
      if (z.zone === 'm') { g.save(); g.translate(P.X(z.x), P.Y(z.y - s * (z.h / 2 - 0.05))); g.transform(1, 0, -0.35, 1, 0, 0); g.fillStyle = rgba(col, 0.75); g.fillRect(-P.U(0.11), -P.U(0.014), P.U(0.22), P.U(0.028)); g.restore(); }
      if (z.zone === 'st') { g.fillStyle = 'rgba(255,255,255,.18)'; for (const dx of [-0.06, 0, 0.06]) g.fillRect(P.X(z.x + dx) - 3, P.Y(z.y - s * (z.h / 2 - 0.05)) - 3, 6, 6); }
    }
    this.pileLabels(P, g, 'rgba(255,255,255,.55)');
  }
  paintRewind(P, g, SW, SH) {
    // the deck: matte charcoal with a fine speckle, cream screen-printed lines, a lighter bevel round the edge
    P.rr(0, 0, SW, SH, 0.22); g.fillStyle = '#1a1411'; g.fill(); const plate = matImg('rewind', this, () => { this.paintMat(); this.T.wake(); });
    g.save(); g.clip(); const R = rnd(3); for (let n = 0; n < 9000; n++) { g.fillStyle = `rgba(255,240,220,${0.02 + R() * 0.03})`; g.fillRect(R() * P.c.width, R() * P.c.height, 2, 2); }
    const vg = g.createRadialGradient(P.X(0), P.Y(0), P.U(1.5), P.X(0), P.Y(0), P.U(5)); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.35)'); g.fillStyle = vg; g.fillRect(0, 0, P.c.width, P.c.height); g.restore();
    if (plate) g.drawImage(plate, P.X(-SW / 2), P.Y(SH / 2), P.U(SW), P.U(SH)); else { g.lineWidth = P.U(0.05); g.strokeStyle = '#3a2d26'; P.rr(0, 0, SW - 0.05, SH - 0.05, 0.2); g.stroke(); }
    g.lineWidth = P.U(0.012); g.strokeStyle = 'rgba(239,227,207,.35)'; P.rr(0, 0, SW - 0.42, SH - 0.42, 0.1); if (!plate) g.stroke();
    const cut = (x, y, w, h, r) => { g.save(); P.rr(x, y, w, h, r); g.clip(); g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(0, 0, P.c.width, P.c.height); g.shadowColor = '#000'; g.shadowBlur = P.U(0.1); g.shadowOffsetX = P.U(0.02); g.shadowOffsetY = P.U(0.04); g.strokeStyle = 'rgba(0,0,0,.85)'; g.lineWidth = P.U(0.04); P.rr(x, y, w + 0.035, h + 0.035, r); g.stroke(); g.restore(); };
    // the tape window across the middle: the dial and both reels sit in it (separate meshes that turn)
    P.rr(0, 0, 6.7, 0.6, 0.3); g.fillStyle = '#0d0a09'; g.fill(); cut(0, 0, 6.7, 0.6, 0.3); P.rr(0, 0, 6.7, 0.6, 0.3); g.strokeStyle = 'rgba(239,227,207,.6)'; g.lineWidth = P.U(0.016); g.stroke();
    for (const [y, c] of [[-0.24, 'rgba(255,91,31,.8)'], [0.24, rgba(THEM, 0.7)]]) { g.strokeStyle = c; for (const l of this.score ? [[-3.0, -0.45], [0.45, 3.0]] : [[-3.0, 3.0]]) P.line(l.map(x => [x, y]), 0.012); }   // whole lines behind the phase row; a gap only where the match score sits
    // best of three (1.87): the match score takes the tape window's labels (Zack, 2026-12-01: "if its bo3 we should put the score here")
    const sc = this.score;
    // the window's labels gave way to the phase track (game.js phaseTrack, 2026-12-03); the match score hugs the dial
    if (!sc) { /* the phase track fills the window */ }
    else if (sc.style === 'b') {   // the score beside the dial, yours in orange, theirs in the computer's color
      g.fillStyle = '#ff5b1f'; P.text(String(sc.you), -0.52, -0.01, 0.26); g.fillStyle = rgba(THEM, 1); P.text(String(sc.cpu), 0.52, -0.01, 0.26);
      if (!this.phone) { g.fillStyle = 'rgba(239,227,207,.45)'; P.text(`GAME ${sc.game}`, -2.95, 0, 0.075); P.text('BEST OF 3', 2.95, 0, 0.075); }   // phones: past the screen edge
    } else if (sc.style === 'c') {   // a tape counter on the left, the match on the right
      P.rr(-1.25, 0, 1.3, 0.34, 0.05); g.fillStyle = '#1d1611'; g.fill(); g.strokeStyle = 'rgba(239,227,207,.35)'; g.lineWidth = P.U(0.01); g.stroke();
      g.fillStyle = '#f3ead9'; P.text(`${sc.you}  –  ${sc.cpu}`, -1.25, -0.01, 0.24);
      g.fillStyle = 'rgba(239,227,207,.55)'; P.text(`GAME ${sc.game}  ·  BEST OF 3`, 1.35, 0, 0.09);
    } else {   // 'a': the labels say it, in the same small print
      g.fillStyle = 'rgba(239,227,207,.7)'; P.text(`YOU ${sc.you}  ·  GAME ${sc.game}`, -1.2, 0, 0.1); P.text(`BEST OF 3  ·  CPU ${sc.cpu}`, 1.2, 0, 0.1);
    }
    // zones: cream outlines with a label tab at one corner, like a tape label
    for (const z of this.zones) {
      const s = z.side, col = s === 1 ? 0xff5b1f : THEM;
      cut(z.x, z.y, z.w, z.h, 0.04); P.rr(z.x, z.y, z.w, z.h, 0.04); g.lineWidth = P.U(0.014); g.strokeStyle = z.pile ? 'rgba(239,227,207,.42)' : 'rgba(239,227,207,.68)'; g.stroke();
      const tx = z.x - s * (z.w / 2 - 0.09), ty = z.y - s * (z.h / 2 - 0.05); P.rr(tx, ty, 0.12, 0.05, 0.01); g.save(); if (!z.pile) { g.shadowColor = hex(col); g.shadowBlur = P.U(0.09); } g.fillStyle = z.pile ? 'rgba(239,227,207,.35)' : rgba(col, 1); g.fill(); g.restore();
      if (z.zone === 'st') { g.strokeStyle = 'rgba(239,227,207,.18)'; P.line([[z.x - 0.2, z.y], [z.x + 0.2, z.y]], 0.01); }
    }
    this.pileLabels(P, g, 'rgba(239,227,207,.6)');
  }
  // the channel network, shared by the mat painting and the reaction mask
  runeNet(P, g, mode, k = 1) {
    const lw = (mode === 'mask' ? 0.05 : 0.045) * k, R = rnd(11);
    g.lineCap = 'round'; g.lineJoin = 'round';
    // the rift along the center line, carried out to the slab's edge
    P.line([[-3.9, 0], [3.9, 0]], lw * 1.3);
    for (const z of this.zones) {
      const s = z.side;
      if (z.zone === 'm') { P.line([[z.x, z.y + s * z.h / 2], [z.x, 0]], lw); }
      if (z.zone === 'st') { P.line([[z.x, z.y + s * z.h / 2], [z.x, z.y + s * (z.h / 2 + 0.13)]], lw); }
      if (['gy', 'ban', 'fz'].includes(z.zone)) P.line([[z.x, z.y + s * z.h / 2], [z.x, 0]], lw * 0.8);
      if (['deck', 'extra'].includes(z.zone)) P.line([[z.x, z.y + s * z.h / 2], [z.x, z.y + s * (z.h / 2 + 0.13)]], lw * 0.8);
    }
    // a groove round each side's zones
    for (const s of [1, -1]) { const zs = this.zones.filter(z => z.side === s), ys = zs.map(z => z.y), xs = zs.map(z => z.x); const y0 = Math.min(...ys) - ZH / 2 - 0.1, y1 = Math.max(...ys) + ZH / 2 + 0.1, x0 = Math.min(...xs) - ZW / 2 - 0.1, x1 = Math.max(...xs) + ZW / 2 + 0.1; P.rr((x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0, 0.2); g.lineWidth = P.U(lw * 0.8); g.stroke(); }
    void R;
  }
  runeGlyph(P, g, z, lw) { zoneIcon(P, g, z, RUNE_ICONS); }   // game-icons.net icons since 2026-11-26 (Zack: "actual icons")
  paintRune(P, g, SW, SH) {
    // stone: mottled basalt, darker toward the rim
    P.rr(0, 0, SW, SH, 0.35); g.fillStyle = '#1b1f22'; g.fill();
    g.save(); g.clip(); const R = rnd(5);
    for (let n = 0; n < 1400; n++) { const x = (R() - 0.5) * SW, y = (R() - 0.5) * SH, r = 0.05 + R() * 0.35; g.fillStyle = R() < 0.5 ? `rgba(255,255,255,${0.012 + R() * 0.02})` : `rgba(0,0,0,${0.04 + R() * 0.06})`; g.beginPath(); g.ellipse(P.X(x), P.Y(y), P.U(r), P.U(r * (0.5 + R() * 0.6)), R() * 3, 0, 7); g.fill(); }
    const vg = g.createRadialGradient(P.X(0), P.Y(0), P.U(1.8), P.X(0), P.Y(0), P.U(4.8)); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.45)'); g.fillStyle = vg; g.fillRect(0, 0, P.c.width, P.c.height); g.restore();
    g.lineWidth = P.U(0.06); g.strokeStyle = '#2c3236'; P.rr(0, 0, SW - 0.06, SH - 0.06, 0.32); g.stroke();
    // carved channels: a dark groove with a faint teal glow inside
    g.strokeStyle = 'rgba(0,0,0,.55)'; this.runeNet(P, g, 'groove');
    g.save(); g.shadowColor = '#36e0c0'; g.shadowBlur = P.U(0.05); g.strokeStyle = 'rgba(54,224,192,.32)'; g.globalCompositeOperation = 'lighter';
    this.runeNet(P, g, 'groove', 0.35); g.restore();
    // zones: recessed stone with a light lower edge and a dark upper edge, and a faint carved rune
    for (const z of this.zones) {
      P.rr(z.x, z.y, z.w, z.h, 0.06); g.fillStyle = 'rgba(0,0,0,.32)'; g.fill();
      g.lineWidth = P.U(0.016); g.strokeStyle = 'rgba(0,0,0,.6)'; P.rr(z.x - 0.008, z.y + 0.008, z.w, z.h, 0.06); g.stroke();
      g.strokeStyle = z.pile ? 'rgba(170,230,215,.18)' : 'rgba(170,230,215,.3)'; P.rr(z.x + 0.006, z.y - 0.006, z.w, z.h, 0.06); g.stroke();
      if (!z.pile) { g.strokeStyle = 'rgba(54,224,192,.16)'; this.runeGlyph(P, g, z, 0.018); }
    }
    this.pileLabels(P, g, 'rgba(170,230,215,.5)');
  }
  // Runestone's reaction mask: R channels, G cracks, B runes
  runeMask() {
    const P = new Paper(MAT_R, 150), g = P.g; g.fillStyle = '#000'; g.fillRect(0, 0, P.c.width, P.c.height); g.globalCompositeOperation = 'lighter';
    g.strokeStyle = '#ff0000'; g.shadowColor = '#ff0000'; g.shadowBlur = 5; this.runeNet(P, g, 'mask'); g.shadowBlur = 0;
    const R = rnd(23);
    for (const z of this.zones) {
      g.strokeStyle = '#00ff00'; g.lineWidth = 2;
      for (let n = 0; n < 4; n++) { let x = z.x + (R() - 0.5) * 0.1, y = z.y + (R() - 0.5) * 0.1; const a = R() * 6.28; g.beginPath(); g.moveTo(P.X(x), P.Y(y)); for (let s = 0; s < 6; s++) { x += Math.cos(a + (R() - 0.5) * 1.2) * 0.07; y += Math.sin(a + (R() - 0.5) * 1.2) * 0.09; g.lineTo(P.X(x), P.Y(y)); } g.stroke(); }
      g.strokeStyle = '#0000ff'; this.runeGlyph(P, g, z, 0.035);
    }
    const t = new THREE.CanvasTexture(P.c); t.colorSpace = THREE.NoColorSpace; return t;
  }

  // a themed mat: base, texture, the channel network and the theme's lane and decoration in its ink, then lit; zones and their marks
  paintTheme(P, g, SW, SH) {
    const T = this.M.theme, R = rnd(5);
    P.rr(0, 0, SW, SH, 0.3); g.fillStyle = T.base; g.fill();
    g.save(); g.clip(); T.tex(P, g, R, SW, SH);
    const vg = g.createRadialGradient(P.X(0), P.Y(0), P.U(1.8), P.X(0), P.Y(0), P.U(4.8)); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, T.bright ? 'rgba(80,60,30,.18)' : 'rgba(0,0,0,.42)'); g.fillStyle = vg; g.fillRect(0, 0, P.c.width, P.c.height);
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = T.ink; this.runeNet(P, g, 'groove', T.bright ? 0.5 : 1); T.deco(P, g, 0.03); laneAt(T, P, g, 0.03, 'mat');
    if (T.glowInk) { g.shadowColor = T.glowCss; g.shadowBlur = P.U(0.05); g.strokeStyle = T.glowInk; g.globalCompositeOperation = 'lighter'; this.runeNet(P, g, 'groove', 0.32); T.deco(P, g, 0.012); laneAt(T, P, g, 0.012, 'glow'); }
    g.restore();
    g.lineWidth = P.U(0.06); g.strokeStyle = T.bright ? 'rgba(90,70,40,.5)' : 'rgba(255,255,255,.08)'; P.rr(0, 0, SW - 0.06, SH - 0.06, 0.28); g.stroke();
    for (const z of this.zones) {
      if (T.shadow) { P.rr(z.x + 0.03, z.y - 0.03, z.w, z.h, 0.05); g.fillStyle = 'rgba(22,17,14,.35)'; g.fill(); }
      P.rr(z.x, z.y, z.w, z.h, 0.05); g.fillStyle = T.zoneFill; g.fill(); g.lineWidth = P.U(T.zoneW || 0.014); g.strokeStyle = z.pile ? T.pileLine : T.zoneLine; g.stroke();
      if (!z.pile) { g.strokeStyle = T.glyphInk; themeGlyph(P, g, z, 0.018, T.icons); }
    }
    this.pileLabels(P, g, T.label);
  }
  // a theme's reaction mask, like Runestone's: R its lines (channels, lane, decoration), G cracks, B the zone marks
  themeMask() {
    if (this.M.theme.mask) return this.M.theme.mask(this);
    const T = this.M.theme, P = new Paper(MAT_R, 150), g = P.g; g.fillStyle = '#000'; g.fillRect(0, 0, P.c.width, P.c.height); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    g.strokeStyle = '#ff0000'; g.shadowColor = '#ff0000'; g.shadowBlur = 5; this.runeNet(P, g, 'mask'); if (!MATERIAL.has(this.id)) T.deco(P, g, 0.05); laneAt(T, P, g, 0.05, 'mask'); g.shadowBlur = 0;
    const R = rnd(23);
    for (const z of this.zones) {
      g.strokeStyle = '#00ff00'; g.lineWidth = 2;
      for (let n = 0; n < 4; n++) { let x = z.x + (R() - 0.5) * 0.1, y = z.y + (R() - 0.5) * 0.1; const a = R() * 6.28; g.beginPath(); g.moveTo(P.X(x), P.Y(y)); for (let s = 0; s < 6; s++) { x += Math.cos(a + (R() - 0.5) * 1.2) * 0.07; y += Math.sin(a + (R() - 0.5) * 1.2) * 0.09; g.lineTo(P.X(x), P.Y(y)); } g.stroke(); }
      if (!z.pile) { g.strokeStyle = '#0000ff'; themeGlyph(P, g, z, 0.035, T.icons); }
    }
    const t = new THREE.CanvasTexture(P.c); t.colorSpace = THREE.NoColorSpace; return t;
  }

  /* ----- reactions: the floor shader and its events */
  reactLayer() {
    const A = [], Bv = [], C = [];
    for (let i = 0; i < 8; i++) { A.push(new THREE.Vector4()); Bv.push(new THREE.Vector4()); C.push(new THREE.Vector3()); }
    const T = this.M.theme, mask = this.id === 'rune' ? this.runeMask() : T && T.shader !== 'toon' ? this.themeMask() : null;
    this.fxu = { uTime: { value: 0 }, uA: { value: A }, uB: { value: Bv }, uC: { value: C }, uMask: { value: mask }, uMR: { value: new THREE.Vector4(MAT_R.x0, MAT_R.y0, MAT_R.x1 - MAT_R.x0, MAT_R.y1 - MAT_R.y0) } };
    const [SW, SH] = this.slab;
    const m = this.fxm = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), new THREE.ShaderMaterial(Object.assign({ uniforms: this.fxu, vertexShader: VERT, fragmentShader: FRAG[T ? T.shader || 'theme' : this.id], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending },
      T ? { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } : {})));
    m.rotation.x = -Math.PI / 2; m.position.copy(B(0, 0, 0.0015)); m.visible = false; m.renderOrder = -1; this.root.add(m);
  }
  // fire one reaction: kind (see FRAG), at board point o, toward t, on side sd, in a color, over ms
  fire(kind, o, t, sd, color, ms) {
    if (this.events.length >= 8) this.events.shift().done = true;
    if (this.mate) this.mate.fire(kind, o, t, sd, color, ms);   // a split board answers on both halves
    const e = { kind, k: 0, o, t: t || o, sd, c: new THREE.Color(color) }; this.events.push(e); this.sync();
    return this.T.tween(ms, k => { e.k = k; this.fxu.uTime.value = performance.now() / 1000; this.sync(); }, x => x).then(() => { e.done = true; this.events = this.events.filter(x => x !== e); this.sync(); });
  }
  sync() {
    const u = this.fxu; this.events = this.events.filter(e => !e.done);
    for (let i = 0; i < 8; i++) { const e = this.events[i];
      if (!e) { u.uA.value[i].set(0, 0, 0, 0); continue; }
      u.uA.value[i].set(e.kind, e.k, e.o[0], e.o[1]); u.uB.value[i].set(e.t[0], e.t[1], 0, e.sd); u.uC.value[i].set(e.c.r, e.c.g, e.c.b); }
    this.fxm.visible = this.events.length > 0;
  }
  bp(v) { return v ? [v.x, -v.z] : [0, 0]; }   // a world point to board units
  colorOf(id) { const r = id != null && this.rec(id); return r && ATTR[r.a] ? ATTR[r.a] : r && r.k === 'spell' ? 0x2fbf8f : r && r.k === 'trap' ? 0xd04fa0 : 0xff8a3d; }

  /* ----- the hooks the duel calls */
  summon(pos, id, big) {
    const o = this.bp(pos), sd = o[1] < 0 ? 1 : -1, col = this.colorOf(id);
    this.fire(big ? 2 : 1, o, null, sd, col, big ? 1500 : 950);
    if (big) this.flare(sd, col);
    this.wfxRun(big ? 'big' : 'summon', col, sd);
    if (this.id === 'rewind') this.spinReels(big ? 2 : 0.8, 900);
  }
  activate(pos, id) { const o = this.bp(pos); this.fire(5, o, null, o[1] < 0 ? 1 : -1, this.colorOf(id), 900); }
  attack(from, to, sd) {
    const o = this.bp(from), t = to ? this.bp(to) : [o[0] * 0.3, sd * 2.4];
    if (!(self.__fxv && self.__fxv.line)) { this.fire(3, o, t, sd, sd === 1 ? 0xffb070 : 0x9fd0ff, 640); this.wfxRun('attack', 0, sd); }   // a mock-up line option draws its own (fx.js)
    if (this.id === 'rewind') this.spinReels(0.6, 600);
  }
  hit(pos) { const o = this.bp(pos); this.fire(7, o, null, o[1] < 0 ? 1 : -1, 0xfff0dc, 520); }
  destroy(pos) { if (self.__fxv && self.__fxv.shat) return; const o = this.bp(pos); this.fire(4, o, null, o[1] < 0 ? 1 : -1, this.M.hot || (this.id === 'rune' ? 0xff7a4a : 0xff4a3a), 700); }
  damage(sd, n, lp) {
    this.lp(sd, lp);
    const lv = self.__fxv && self.__fxv.line;   // mock-up options: 1 no sweep, 2 a faint cream line, 3 no line and a soft orange glow on that side
    if (!lv) { this.fire(6, [0, 0], null, sd, DANGER, n >= 1000 ? 900 : 600); this.wfxRun('hit', DANGER, sd); if (n >= 1000) this.flare(sd, DANGER); }
    else if (lv === 2) this.fire(6, [0, 0], null, sd, 0x4a4640, 700);
    else if (lv === 3) this.flare(sd, 0xff5b1f);
  }
  wfxRun(kind, col, sd) { for (const f of this.wfx) f(kind, col, sd); }   // the world's own answers (Rewind's surroundings)
  lp(sd, lp) { this.lpv[sd] = lp; this.rimColor(); }
  turn(sd) {
    this.tp = sd; this.rimColor(); this.fade(this.rims[1], sd === 1 ? 0.55 : 0.08, 500); this.fade(this.rims[-1], sd === -1 ? 0.55 : 0.08, 500);
    { const lv = self.__fxv && self.__fxv.line; if (!lv) this.fire(6, [0, 0], null, sd, sd === 1 ? YOU : THEM, 900); else if (lv === 2) this.fire(6, [0, 0], null, sd, 0x4a4640, 900); }
    if (this.id === 'rewind') { this.rewindDial(); this.spinReels(-3, 1100); }
    if (this.stones) this.lightStones(sd === 1 ? YOU : THEM, sd);
  }
  phase(ph, sd) {
    const k = Math.max(0, PHASES.indexOf(ph === 'start' ? 'draw' : ph)); if (k === this.ph && sd === this.tp) return; this.ph = k;
    const col = sd === 1 ? YOU : THEM;
    if (this.phaseMark) { const m = this.phaseMark; m.material.color.setHex(col); const x0 = m.position.x, x1 = this.phaseX[k]; this.T.tween(320, e => { m.position.x = x0 + (x1 - x0) * e; }); this.fade(m, 0.9, 200); }
    if (this.dial) { const r0 = this.dial.rotation.z, r1 = this.dialBase - k * Math.PI / 3; this.T.tween(420, e => { this.dial.rotation.z = r0 + (r1 - r0) * e; }); }
    if (this.glyphs) this.glyphs.forEach((m, j) => { m.material.color.setHex(col); this.fade(m, j === k ? 0.95 : 0.12, 300); });
  }
  reset() { if (this._pf && paperFmt(this) !== this._pf) this.paintMat();   // a new duel in the other format: the paper mat repaints Extra Deck / Fusion Deck
    this.lpv = { 1: 8000, '-1': 8000 }; this.ph = -1; this.rimColor(); this.events.forEach(e => (e.done = true)); this.sync(); this.refresh(); if (this.twLay) [0, 400].forEach(t => setTimeout(this.twLay, t)); }

  /* ----- lasting state: a glow under each occupied zone, the turn player's half, low LP */
  underlights() {
    const tex = glowTex(256, 330, 56, 30); this.under = new Map();
    for (const z of this.zones) {
      if (!['m', 'st', 'fz'].includes(z.zone)) continue;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(ZW + 0.55, ZH + 0.55), new THREE.MeshBasicMaterial({ map: tex, color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      m.rotation.x = -Math.PI / 2; m.position.copy(B(z.x, z.y, 0.001)); m.visible = false; this.root.add(m); this.under.set(`${z.side}:${z.zone}:${z.i}`, m);
    }
  }
  refresh() {
    const want = new Map();
    for (const c of this.T.cards.values()) if (['m', 'st', 'fz'].includes(c.zone)) want.set(`${c.side}:${c.zone}:${c.i || 0}`, c.up ? this.colorOf(c.id) : 0xbfc6d4);
    for (const [k, m] of this.under) {
      const col = want.get(k);
      if (col != null) { m.material.color.setHex(col); this.fade(m, col === 0xbfc6d4 ? 0.22 : this.M.under, 380); }
      else if (m.visible) this.fade(m, 0, 300);
    }
  }
  turnRims() {
    const [SW, SH] = this.slab, mk = sd => {
      const c = document.createElement('canvas'); c.width = 1024; c.height = 360; const g = c.getContext('2d');
      g.shadowColor = '#fff'; g.shadowBlur = 40; g.strokeStyle = '#fff'; g.lineWidth = 10; g.beginPath(); g.roundRect(36, 36, 952, 288, 40); g.stroke(); g.stroke();
      const t = new THREE.CanvasTexture(c);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(SW + 0.3, SH / 2 + 0.15), new THREE.MeshBasicMaterial({ map: t, color: sd === 1 ? YOU : THEM, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      m.rotation.x = -Math.PI / 2; m.position.copy(B(0, -sd * SH / 4, 0.0012)); m.visible = false; this.root.add(m); return m;
    };
    this.rims = { 1: mk(1), '-1': mk(-1) };
  }
  rimColor() { for (const sd of [1, -1]) { const danger = this.lpv[sd] > 0 && this.lpv[sd] <= 2000; this.rims[sd].material.color.setHex(danger ? DANGER : sd === 1 ? YOU : THEM); if (danger && this.rims[sd].material.opacity < 0.3) this.fade(this.rims[sd], 0.4, 400); } }
  fade(m, to, ms) { const a = m.material.opacity; if (to > 0) m.visible = true; return this.T.tween(ms, k => { m.material.opacity = a + (to - a) * k; }).then(() => { if (to <= 0) m.visible = false; }); }

  /* ----- props on the rim: each board's scenery, and the parts that react */
  props() {
    const [SW, SH] = this.slab; this.flares = { 1: [], '-1': [] };
    if (this.M.theme) {
      const T = this.M.theme; this.stones = { 1: [], '-1': [] }; T.props(this, SW, SH);
      this.glyphs = PHASES.map((_, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), new THREE.MeshBasicMaterial({ map: glowTex(64, 64, 14, 30), color: YOU, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.copy(B((k - 2.5) * 0.5, 0, 0.0018)); this.root.add(m); return m; });
    } else if (this.id === 'arena') {
      // four light pylons at the court's corners, and a long LED board behind the far side
      const body = new THREE.MeshLambertMaterial({ color: 0x14171f });
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        const x = sx * (SW / 2 + 0.42), y = sy * (SH / 2 + 0.3), col = sy < 0 ? YOU : THEM, h = sy < 0 ? 0.55 : 1.15;
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.2, h, 0.2), body); p.position.copy(B(x, y, h / 2)); this.root.add(p);
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.05, h * 0.86, 0.21), new THREE.MeshBasicMaterial({ color: col })); strip.position.copy(B(x - sx * 0.08, y, h / 2)); this.root.add(strip);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.05, 0.26), new THREE.MeshBasicMaterial({ color: 0xffffff })); cap.position.copy(B(x, y, h + 0.03)); this.root.add(cap);
        const beam = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 3.2), new THREE.MeshBasicMaterial({ map: this.beamTex(), color: col, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
        beam.position.copy(B(x, y, h + 1.6)); beam.lookAt(this.T.camera.position.x, beam.position.y, this.T.camera.position.z); beam.visible = false; this.root.add(beam);
        this.flares[sy < 0 ? 1 : -1].push(beam);
      }
      const wall = new THREE.Mesh(new THREE.BoxGeometry(SW + 0.6, 0.3, 0.08), body); wall.position.copy(B(0, SH / 2 + 1.5, 0.15)); this.root.add(wall);
      const led = new THREE.Mesh(new THREE.PlaneGeometry(SW + 0.5, 0.24), new THREE.MeshBasicMaterial({ map: this.ledTex(), transparent: true, opacity: 0.7 })); led.position.copy(B(0, SH / 2 + 1.45, 0.15)); this.root.add(led);
      this.ledFlash = new THREE.Mesh(new THREE.PlaneGeometry(SW + 0.5, 0.24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); this.ledFlash.position.copy(B(0, SH / 2 + 1.44, 0.152)); this.ledFlash.visible = false; this.root.add(this.ledFlash);
      // the phase marker: a lit tile behind the strip's label
      this.phaseX = PHASES.map((_, k) => (k - 2.5) * 0.66);
      this.phaseMark = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.4), new THREE.MeshBasicMaterial({ map: glowTex(256, 132, 24, 10), color: YOU, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      this.phaseMark.rotation.x = -Math.PI / 2; this.phaseMark.position.copy(B(this.phaseX[0], 0, 0.0018)); this.phaseMark.visible = false; this.root.add(this.phaseMark);
    } else if (this.id === 'rewind') {
      // the dial in the tape window (turns with the phase, spins back on a new turn) and two reels (the stacked tapes were removed: Zack, 2026-11-26)
      this.dial = new THREE.Mesh(new THREE.CircleGeometry(0.29, 64), new THREE.MeshBasicMaterial({ map: this.dialTex(), transparent: true }));
      this.dial.rotation.x = -Math.PI / 2; this.dial.position.copy(B(0, 0, 0.0016)); this.dialBase = 0; this.dial.visible = false; this.root.add(this.dial);   // not shown since the phase names took its place (js/carve.js)
      this.reels = [-2.3, 2.3].map(x => { const r = new THREE.Mesh(new THREE.CircleGeometry(0.25, 48), new THREE.MeshBasicMaterial({ map: this.reelTex(), transparent: true })); r.rotation.x = -Math.PI / 2; r.position.copy(B(x, 0, 0.0016)); this.root.add(r); return r; });
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), new THREE.MeshBasicMaterial({ map: glowTex(256, 256, 60, 120), color: 0xff5b1f, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      glow.rotation.x = -Math.PI / 2; glow.position.copy(B(0, 0, 0.0014)); glow.visible = false; this.root.add(glow); this.flares[1].push(glow); this.flares[-1].push(glow);
    } else {
      // standing stones at the corners: their carved rune lights for the turn player and flares on big summons
      const stone = new THREE.MeshLambertMaterial({ color: 0x3a4044 }); this.stones = { 1: [], '-1': [] };
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        const x = sx * (SW / 2 + 0.45), y = sy * (SH / 2 + 0.22), h = sy < 0 ? 0.6 : 1.25;
        const s = new THREE.Mesh(new THREE.BoxGeometry(0.34, h, 0.24), stone); s.position.copy(B(x, y, h / 2)); s.rotation.y = sx * 0.25; s.rotation.z = sx * 0.04; this.root.add(s);
        const rune = new THREE.Mesh(new THREE.PlaneGeometry(0.24, Math.min(0.6, h * 0.55)), new THREE.MeshBasicMaterial({ map: this.stoneRuneTex(), color: 0x36e0c0, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false }));
        rune.position.copy(B(x, y, h * 0.55)); rune.rotation.copy(s.rotation); rune.translateZ(0.125); this.root.add(rune); this.stones[sy < 0 ? 1 : -1].push(rune);
        const beam = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 3.0), new THREE.MeshBasicMaterial({ map: this.beamTex(), color: 0x36e0c0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
        beam.position.copy(B(x, y, h + 1.4)); beam.lookAt(this.T.camera.position.x, beam.position.y, this.T.camera.position.z); beam.visible = false; this.root.add(beam); this.flares[sy < 0 ? 1 : -1].push(beam);
      }
      // the phase: six small rune lights along the rift
      this.glyphs = PHASES.map((_, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), new THREE.MeshBasicMaterial({ map: glowTex(64, 64, 14, 30), color: YOU, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.copy(B((k - 2.5) * 0.5, 0, 0.0018)); this.root.add(m); return m; });
    }
  }
  flare(sd, col) {
    for (const m of this.flares[sd] || []) { m.material.color.setHex(col); m.visible = true; const s0 = 0.6; this.T.tween(1100, k => { m.material.opacity = Math.sin(Math.PI * Math.min(1, k * 1.4)) * 0.85 * (1 - k * 0.4); m.scale.set(s0 + k * 0.6, 1, 1); }).then(() => { m.material.opacity = 0; m.visible = false; }); }
    if (this.ledFlash) { this.ledFlash.material.color.setHex(col); this.ledFlash.visible = true; this.T.tween(700, k => { this.ledFlash.material.opacity = 0.55 * (1 - k); }).then(() => { this.ledFlash.visible = false; }); }
    if (this.stones) for (const r of this.stones[sd]) { r.material.color.setHex(col); this.T.tween(900, k => { r.material.opacity = 0.18 + 0.8 * Math.sin(Math.PI * k); }); }
  }
  lightStones(col, sd) { if (!this.stones) return; for (const s of [1, -1]) for (const r of this.stones[s]) { r.material.color.setHex(s === sd ? col : this.M.glow || 0x36e0c0); this.fade(r, s === sd ? 0.75 : 0.15, 600); } }
  rewindDial() { if (!this.dial) return; const r0 = this.dial.rotation.z; this.dialBase = r0 + 2 * Math.PI; this.T.tween(1000, k => { this.dial.rotation.z = r0 + 2 * Math.PI * k; }); this.ph = -1; }
  spinReels(turns, ms) { if (!this.reels) return; for (const r of this.reels) { const a = r.rotation.z; this.T.tween(ms, k => { r.rotation.z = a + turns * 2 * Math.PI * k; }); } }

  /* ----- small textures for the props */
  beamTex() { if (this._beam) return this._beam; const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.75, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,.95)'); const gx = g.createLinearGradient(0, 0, 64, 0); g.fillStyle = gr; g.fillRect(0, 0, 64, 256); g.globalCompositeOperation = 'destination-in'; gx.addColorStop(0, 'rgba(0,0,0,0)'); gx.addColorStop(0.5, '#000'); gx.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gx; g.fillRect(0, 0, 64, 256); return (this._beam = new THREE.CanvasTexture(c)); }
  ledTex() {
    const c = document.createElement('canvas'); c.width = 2048; c.height = 96; const g = c.getContext('2d'); g.fillStyle = '#07080c'; g.fillRect(0, 0, 2048, 96);
    g.font = 'italic 900 64px "Barlow Condensed", sans-serif'; g.textBaseline = 'middle'; let x = 20, k = 0;
    while (x < 2048) { const s = ['LEARN RETRO', 'PLAY', 'DUEL', 'LIVE'][k % 4]; g.fillStyle = k % 2 ? '#ff6a1f' : '#f4f6ff'; g.fillText(s, x, 50); x += g.measureText(s).width + 26; g.fillStyle = '#5aa8ff'; g.fillRect(x, 40, 12, 12); x += 38; k++; }
    for (let y = 0; y < 96; y += 4) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, y, 2048, 1.5); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  dialTex() {
    const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'), m = 256;
    g.fillStyle = '#efe3cf'; g.beginPath(); g.arc(m, m, 250, 0, 7); g.fill(); g.fillStyle = '#1a1411'; g.beginPath(); g.arc(m, m, 232, 0, 7); g.fill();
    g.font = '700 26px "Space Mono", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    PH_LABEL.forEach((s, k) => { const a = -Math.PI / 2 + k * Math.PI / 3; g.save(); g.translate(m + Math.cos(a) * 190, m + Math.sin(a) * 190); g.rotate(a + Math.PI / 2); g.fillStyle = k === 3 ? '#ff5b1f' : '#efe3cf'; g.fillText(s, 0, 0); g.restore(); g.strokeStyle = 'rgba(239,227,207,.6)'; g.lineWidth = 4; g.beginPath(); g.moveTo(m + Math.cos(a + Math.PI / 6) * 160, m + Math.sin(a + Math.PI / 6) * 160); g.lineTo(m + Math.cos(a + Math.PI / 6) * 228, m + Math.sin(a + Math.PI / 6) * 228); g.stroke(); });
    // the rewind mark in the middle: two triangles pointing back
    g.fillStyle = '#ff5b1f'; for (const dx of [-38, 26]) { g.beginPath(); g.moveTo(m + dx - 32, m); g.lineTo(m + dx + 32, m - 44); g.lineTo(m + dx + 32, m + 44); g.closePath(); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  }
  reelTex() {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), m = 128;
    g.fillStyle = '#2a1f1a'; g.beginPath(); g.arc(m, m, 124, 0, 7); g.fill(); g.fillStyle = '#4a3a31'; g.beginPath(); g.arc(m, m, 96, 0, 7); g.fill();
    g.fillStyle = '#efe3cf'; g.beginPath(); g.arc(m, m, 40, 0, 7); g.fill(); g.fillStyle = '#1a1411'; for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; g.save(); g.translate(m, m); g.rotate(a); g.fillRect(-6, -36, 12, 18); g.restore(); }
    g.fillStyle = '#1a1411'; g.beginPath(); g.arc(m, m, 14, 0, 7); g.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  stoneRuneTex() {
    if (this._srune) return this._srune; const c = document.createElement('canvas'); c.width = 64; c.height = 160; const g = c.getContext('2d');
    g.strokeStyle = '#fff'; g.lineWidth = 6; g.shadowColor = '#fff'; g.shadowBlur = 8; g.lineCap = 'round';
    g.beginPath(); g.moveTo(32, 18); g.lineTo(32, 142); g.moveTo(32, 50); g.lineTo(12, 78); g.moveTo(32, 50); g.lineTo(52, 78); g.moveTo(14, 112); g.lineTo(50, 112); g.stroke();
    return (this._srune = new THREE.CanvasTexture(c));
  }

  /* ----- keep the underlights in step with the table: wrap the table methods that change the field */
  hookTable() {
    const T = this.T;
    for (const k of ['place', 'remove', 'flip', 'turnTo']) { const f = T[k]; T[k] = async (...a) => { const r = await f.apply(T, a); this.refresh(); return r; }; }
    const cf = T.clearField; T.clearField = (...a) => { const r = cf.apply(T, a); this.refresh(); return r; };
    T.board = this;
  }
}

/* ================================================================ split boards (online; Zack, 2026-12-31: "you get your half as your selected
   board, but then you can see your opponent's selected board as well", and for the join "lets try a clean divide like this")
   Both boards are whole boards, each cut at the middle line: yours keeps the bottom, theirs the top, scenery included. Your board's own border runs
   along the line and throws a soft shadow on their side. Guard: tools/test_split_boards.mjs */
const EDGE_H = { storm: .085, hoard: .10, temple: .17, rift: .17, ritual: .11, sk_sorcery: .19, ...Object.fromEntries(['swordplay', 'demolition', 'cunning', 'conjuring', 'reflexes', 'necromancy', 'instinct', 'fortitude'].map(k => ['sk_' + k, .155])) };   // how tall the border runs along the line; the pictures are made by tools/make_board_edges.py
const MIDS = new Set(['storm', 'hoard', 'temple', 'rift']);   // cracks or a seam run along their middle: a clean strip covers it, in split duels only
const picture = (f, done) => { const go = again => { const i = new Image(); i.onload = () => done(i); i.onerror = () => { if (again) setTimeout(() => go(false), 1500); }; i.src = f; }; go(true); };
// cut a mesh at the middle line: side 1 keeps your half, -1 theirs. The picture on it stays where it was
function cutMesh(m, sd) {
  const g = m.geometry, p = g.attributes.position, uv = g.type === 'PlaneGeometry' && g.attributes.uv, q = g.parameters, v = new THREE.Vector3(); m.updateMatrix(); const back = m.matrix.clone().invert(); let hit = false;
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrix); if (v.z * sd >= 0) continue; hit = true; v.z = 0; v.applyMatrix4(back); p.setXYZ(i, v.x, v.y, v.z); if (uv) uv.setXY(i, v.x / q.width + 0.5, v.y / q.height + 0.5); }
  if (hit) { p.needsUpdate = true; if (uv) uv.needsUpdate = true; g.computeBoundingSphere(); }
}
Object.assign(Board.prototype, {
  lay(m) { this.root.add(m); this.flat?.push(m); if (this.half) cutMesh(m, this.half); },   // a sheet that arrives late is cut too
  cut() {
    const sd = this.half; for (const m of this.flat) cutMesh(m, sd);
    for (const m of this.stand) { const z = m.position.z; if (Math.abs(z) < 0.3 ? sd === -1 : z * sd < 0) this.root.remove(m); }   // what stands on the middle line stays with your board
    if (this.M.pic && MIDS.has(this.id)) { const f = this.picFile.split('/').pop().replace(`${this.id}-`, '').split('.')[0], web = f === 'web-full', w = web ? 14 : f === 'phone' ? 8 : 14, n = web ? 3 : 1;
      picture(`assets/boards3/${this.id}-mid-${f}.webp?v=1&b=1798868486`, i => { if (this.T.dead) return; const t = new THREE.Texture(i); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = this.T.renderer.capabilities.getMaxAnisotropy(); if (n > 1) { t.wrapS = THREE.MirroredRepeatWrapping; t.repeat.x = n; t.offset.x = -1; } t.needsUpdate = true;
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w * n, 0.68), new THREE.MeshBasicMaterial({ map: t, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.copy(B(0, 0, -0.0035)); m.renderOrder = -2.9; this.lay(m); this.T.wake(); }); }
  },
  /* give the far half to the opponent's board. Called once per table, before or after cards are on it; a new table comes back whole */
  setMate(id) {
    const T = this.T, mine = T.layout, M = MATS[id]; if (!M || this.mate || id === this.id) return false;
    const th = LAYOUTS[M.layout], theirs = mine.metrics ? th.portrait : th, both = (z, i, side) => (side === -1 ? theirs : mine)(z, i); both.metrics = mine.metrics;
    T.layout = this.L = both; this.zones = zonesOf(both);   // each side's cards lie on that board's own zones
    for (const z of this.zones) this.under.get(`${z.side}:${z.zone}:${z.i}`)?.position.copy(B(z.x, z.y, 0.001));
    this.half = 1; this.cut(); this.mateId = id; this.mate = new Board(T, id, { phone: this.phone, rec: this.rec, fmt: this.fmtOf, host: this });
    for (const k of ['flares', 'stones']) { const a = this[k], b = this.mate[k]; if (a || b) this[k] = { 1: a ? a[1] : [], '-1': b ? b[-1] : [] }; }
    this.edge(); this.twLay?.(); T.wake(); return true;
  },
  // your board's border along the line: the shadow it throws on their half, the border with a lit lip, then the step down onto your half
  edge() {
    const T = this.T, id = this.id, S = T.lite ? 110 : 220, h = this.M.pic ? EDGE_H[id] || .12 : this.M.gx ? .15 : .145, R = .34, c = document.createElement('canvas'), W = Math.round(5.732 * 2 * S), H = Math.round(2 * R * S), y0 = Math.round((R - h / 2) * S), eh = Math.round(h * S); c.width = W; c.height = H;
    const g = c.getContext('2d'), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.x = 40 / (W / S); t.offset.x = -(t.repeat.x - 1) / 2; t.anisotropy = T.renderer.capabilities.getMaxAnisotropy();
    const paint = (im, sy, sh, sx = 0, sw = im && im.width) => { g.clearRect(0, 0, W, H);
      for (let y = 0; y < H; y++) { const a = y < y0 ? .72 * Math.exp(-(y0 - y) / (.10 * S)) : y >= y0 + eh ? .55 * Math.exp(-(y - y0 - eh) / (.035 * S)) : 0; if (a > .01) { g.fillStyle = `rgba(0,0,0,${a.toFixed(3)})`; g.fillRect(0, y, W, 1); } }
      if (im && this.M.pic) g.drawImage(im, 0, y0, W, eh); else if (im) { g.drawImage(im, sx, sy, sw, sh, 0, y0, W / 2, eh); g.save(); g.translate(W, 0); g.scale(-1, 1); g.drawImage(im, sx, sy, sw, sh, 0, y0, W / 2, eh); g.restore(); }
      else { const k = new THREE.Color(this.M.edge || this.M.bg), q = f => '#' + k.clone().lerp(new THREE.Color(f < 0 ? 0 : 0xffffff), Math.abs(f)).getHexString(), e = eh / 3; for (const [i, f] of [.5, .28, -.12].entries()) { g.fillStyle = q(f); g.fillRect(0, y0 + Math.round(i * e), W, Math.ceil(e)); } }
      g.fillStyle = 'rgba(255,255,255,.26)'; g.fillRect(0, y0, W, Math.max(1, Math.round(.012 * S))); g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(0, y0 + eh - 1, W, 1); t.needsUpdate = true; T.wake(); };
    const m = this.trim = new THREE.Mesh(new THREE.PlaneGeometry(40, 2 * R), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); m.rotation.x = -Math.PI / 2; m.position.copy(B(0, 0, 0.0008)); m.renderOrder = -1.5; m.raycast = () => {}; this.root.add(m); paint(null);
    const live = f => i => { if (!T.dead) f(i); };
    if (this.M.pic) picture(`assets/boards3/${id}-edge.webp?v=1&b=1798868486`, live(i => paint(i)));
    else if (MATERIAL.has(id) || id === 'rewind') { const put = () => { const i = matImg(id, this.trim, put); if (i && !T.dead) paint(i, 0, i.height * .03, i.width * .12, i.width * .76); }; this.trim.T = T; put(); }
    if (this.M.pic && !this.phone) this.seat();
  },
  // the round seat the phase button sits in is part of a pictured board: yours stays whole over the line (drawn with the see-through sheets, so the border can't cover it)
  seat() { const q = new THREE.CircleGeometry(.30, 48), p = q.attributes.position, uv = q.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, ((3.2 + p.getX(i) + 7) / 14 + 1) / 3, (p.getY(i) + 4.3) / 9.6);
    const src = this.flat.find(m => m.renderOrder === -3).material.clone(); src.transparent = true; const m = new THREE.Mesh(q, src); m.rotation.x = -Math.PI / 2; m.position.copy(B(3.2, 0, 0.001)); m.renderOrder = -1.4; m.raycast = () => {}; this.root.add(m); },
});
// a board id another player sent: one this copy of the game can draw, or null
export const boardKnown = id => typeof id === 'string' && (Object.hasOwn(MATS, id) || seasonBoard(id)) ? id : null;

/* the paper mat's hook (2026-12-10): count tags placed by the board */
Board.prototype.tagAt = function (s, k, phone) { const b = s === -1 && this.mate || this; if (b !== this) return b.tagAt(s, k, phone); const T = this.M.theme; return T && T.tagAt ? T.tagAt(this, s, k, phone) : null; };

/* ================================================================ Gauntlet boards (v1.96)
   From visual-design's mock-up (mockups/gauntlet/stage-boards/stages.js, OK'd by Zack 2026-12-12/13), moved here as it stands.
   Reward boards, won in the Gauntlet and then usable in any duel: Card Shop (locals), Convention Hall (regionals), Arena Stage (nationals),
   all drawn in code; Retro City and Retro City at night, from baked pictures. The stage boards the Gauntlet's duels are played on
   (pxlocals1, pxregionals1, pxnationals1) are Gauntlet-only, also baked. Baked boards are our own images in assets/boards/ (the map's
   asset pack never ships): the floor and the plaza load when the board is picked, then the zones are drawn over the plaza with stageZones. */
const AP = 20;   // art pixels per board unit: one art pixel is 0.05 of a board unit, about 6 screen pixels on a 1080p duel
function pixLayer(P, draw, AP = 20) {
  const w = Math.round((P.x1 - P.x0) * AP), h = Math.round((P.y1 - P.y0) * AP), c = document.createElement('canvas'); c.width = w; c.height = h; const a = c.getContext('2d');
  const A = { a, w, h, X: x => Math.round((x - P.x0) * AP), Y: y => Math.round((P.y1 - y) * AP),
    r(col, x, y, w2, h2) { a.fillStyle = col; a.fillRect(Math.round(x), Math.round(y), w2, h2); },
    b(col, bx, by, w2, h2) { a.fillStyle = col; a.fillRect(this.X(bx) - (w2 >> 1), this.Y(by) - (h2 >> 1), w2, h2); },
    ell(col, cx, cy, rx, ry) { a.fillStyle = col; for (let y = -ry; y <= ry; y++) { const hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry)))); a.fillRect(cx - hw, cy + y, hw * 2, 1); } } };
  draw(A); P.g.save(); P.g.imageSmoothingEnabled = false; P.g.drawImage(c, 0, 0, P.c.width, P.c.height); P.g.restore();
}
// small top-down sprites, sizes in art pixels, (cx, cy) the middle
const SKIN = ['#f1c9a0', '#d9a273', '#a8703f', '#7a4a2a'], HAIR = ['#2a1b14', '#5a3a1e', '#c9a24a', '#8e2f2a', '#1d2238', '#d8d2c6'], SHIRT = ['#c2410c', '#2f6fb0', '#3f8f52', '#8a4fb0', '#d9b23a', '#4a4a55', '#b03a5a'];
const pick = (R, l) => l[Math.floor(R() * l.length)];
function sChair(A, cx, cy, d, col = '#3b3b46') { A.r('rgba(0,0,0,.3)', cx - 4, cy - 3, 10, 10); A.r(col, cx - 5, cy - 5, 10, 10); A.r('rgba(255,255,255,.14)', cx - 4, cy - 4, 8, 8);
  if (d === 'u') A.r('#22222b', cx - 5, cy - 7, 10, 3); if (d === 'd') A.r('#22222b', cx - 5, cy + 4, 10, 3); if (d === 'l') A.r('#22222b', cx - 7, cy - 5, 3, 10); if (d === 'r') A.r('#22222b', cx + 4, cy - 5, 3, 10); }
function sPerson(A, cx, cy, R, dim = 1) { const a = A.a; a.globalAlpha = dim; A.r('rgba(0,0,0,.3)', cx - 4, cy - 1, 10, 7); A.r(pick(R, SHIRT), cx - 5, cy - 2, 10, 6); A.r(pick(R, SKIN), cx - 3, cy - 4, 6, 6); A.r(pick(R, HAIR), cx - 3, cy - 5, 6, 3); a.globalAlpha = 1; }
function sTable(A, cx, cy, w, h, cloth, R, o = {}) {
  A.r('rgba(0,0,0,.32)', cx - w / 2 + 2, cy - h / 2 + 3, w, h); A.r(o.edge || '#2a2018', cx - w / 2, cy - h / 2, w, h); A.r(cloth, cx - w / 2 + 1, cy - h / 2 + 1, w - 2, h - 2);
  const n = Math.max(1, Math.floor(w / 28));
  for (let k = 0; k < n; k++) { const mx = cx - w / 2 + (k + 0.5) * (w / n); A.r(o.mat || '#1f2a26', mx - 9, cy - 6, 18, 12); for (let q = 0; q < 4; q++) if (R() < 0.75) A.r(R() < 0.5 ? '#c98a3c' : '#3f8f7a', mx - 8 + q * 4, cy - (R() < 0.5 ? 5 : -1), 3, 4);
    if (!o.empty) { sChair(A, mx, cy - h / 2 - 7, 'u'); sChair(A, mx, cy + h / 2 + 7, 'd'); if (R() < 0.85) sPerson(A, mx, cy - h / 2 - 7, R); if (R() < 0.85) sPerson(A, mx, cy + h / 2 + 7, R); } }
}
// the zones, crisp at full size: a dark bay, a line in the board's ink, corner ticks on Monster Zones
function stageZones(b, P, g, o) {
  for (const z of b.zones) {
    if (o.fill) { P.rr(z.x + 0.025, z.y - 0.03, z.w, z.h, 0.03); g.fillStyle = 'rgba(0,0,0,.28)'; g.fill(); }   // a pictured board has its zones in the picture
    if (o.fill) { P.rr(z.x, z.y, z.w, z.h, 0.03); g.fillStyle = z.zone === 'st' ? o.fillST || o.fill : o.fill; g.fill(); g.lineWidth = P.U(0.022); g.strokeStyle = z.pile || z.zone === 'fz' ? o.pile : o.line; g.stroke(); }
    if (z.zone === 'm') { g.strokeStyle = o.tick; g.lineWidth = P.U(0.018); const q = 0.13, hx = z.w / 2 - 0.07, hy = z.h / 2 - 0.07; for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) P.line([[z.x + sx * hx, z.y + sy * (hy - q)], [z.x + sx * hx, z.y + sy * hy], [z.x + sx * (hx - q), z.y + sy * hy]], 0.018); }
    if (z.zone === 'st') { g.strokeStyle = o.tick; g.lineWidth = P.U(0.014); P.rr(z.x, z.y, z.w - 0.2, z.h - 0.2, 0.02); g.stroke(); }
  }
  b.pileLabels(P, g, o.label);
}
function stageMask(b) {
  const P = new Paper(MAT_R, 150), g = P.g; g.fillStyle = '#000'; g.fillRect(0, 0, P.c.width, P.c.height); g.globalCompositeOperation = 'lighter';
  g.strokeStyle = '#900000'; g.lineWidth = 3; for (const z of b.zones) { P.rr(z.x, z.y, z.w, z.h, 0.03); g.stroke(); }
  g.strokeStyle = '#700000'; P.line([[-3.9, 0], [3.9, 0]], 0.03); P.rr(0, 0, 7.7, 4.9, 0.05); g.lineWidth = 3; g.stroke();
  g.fillStyle = '#000060'; for (const z of b.zones) { P.rr(z.x, z.y, z.w - 0.1, z.h - 0.1, 0.02); g.fill(); }
  const t = new THREE.CanvasTexture(P.c); t.colorSpace = THREE.NoColorSpace; return t;
}
let TW = 158; const TH = 102;   // the feature table's top in art pixels (7.9 x 5.1 board units)
const vignette = (P, g, r0, r1, a) => { const vg = g.createRadialGradient(P.X(0), P.Y(0.2), P.U(r0), P.X(0), P.Y(0.2), P.U(r1)); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(0,0,0,${a})`); g.fillStyle = vg; g.fillRect(0, 0, P.c.width, P.c.height); };
const sign = (P, g, s, x, y, size, col) => { g.fillStyle = col; P.text(s, x, y, size); };

const STAGES = {
  /* LOCALS: the back room of a card shop on locals night. Plank floor, a rug, a green felt table, shelves of boxes on the back wall. */
  locals: {
    name: 'Locals', desc: 'Locals night in the back room of a card shop.', bg: '#3a2818', slab: 0x3a2818, glow: 0xffc27a, glowCss: '#ffc27a', hot: 0xff7a3a, noSlab: true,
    light: { sky: 0xfff4e6, ground: 0x3a2818, hemi: 1.5, key: 0xfff0dc, keyI: 1.25 }, under: 0.3,
    floor(P, g, R) {
      pixLayer(P, A => { const { w, h } = A;
        for (let y = 0, n = 0; y < h; y += 8, n++) { for (let x = -(n % 3) * 13; x < w;) { const L = 30 + Math.floor(R() * 26), s = R(); A.r(s < 0.33 ? '#7c5735' : s < 0.66 ? '#725030' : '#69492b', x, y, L, 8); A.r('#4d3622', x + L - 1, y, 1, 8); if (R() < 0.3) A.r('rgba(255,230,190,.08)', x + 4, y + 3, L - 10, 1); x += L; } A.r('#4d3622', 0, y + 7, w, 1); }
        // the rug under the table
        A.b('#33190f', 0, 0, 182, 126); A.b('#8e2f2a', 0, 0, 178, 122); A.b('#d9b56a', 0, 0, 172, 116); A.b('#6e2420', 0, 0, 168, 112);
        for (let y = -52; y <= 52; y += 8) for (const s of [-1, 1]) A.r('#d9b56a', A.X(0) + s * 86 - 1, A.Y(0) + y - 1, 2, 2);
        A.b('rgba(0,0,0,.4)', 0.12, -0.16, TW + 4, TH + 4);
        // the back wall, with shelves of boxes and binders standing against it
        const wy = A.Y(3.9); A.r('#3b2a20', 0, 0, w, wy); for (let x = 0; x < w; x += 12) A.r('#35261d', x, 0, 1, wy); A.r('#5b4130', 0, wy - 5, w, 5); A.r('#2a1d15', 0, wy, w, 2);
        const BOX = ['#c2410c', '#2f6fb0', '#3f8f52', '#8a4fb0', '#d9b23a', '#b03a5a', '#e9e4da', '#2a8f8a'];
        for (let sx = -10.6; sx <= 10.6; sx += 2.65) { if (Math.abs(sx) < 1.4) continue; const x0 = A.X(sx) - 24, y0 = wy - 44; A.r('#241811', x0 - 1, y0 - 1, 50, 41); A.r('#6b4a2e', x0, y0, 48, 39);
          for (let row = 0; row < 3; row++) { A.r('#2c1e15', x0 + 2, y0 + 2 + row * 12, 44, 10); for (let q = x0 + 3; q < x0 + 43;) { const bw = 3 + Math.floor(R() * 5); if (R() < 0.85) { A.r(pick(R, BOX), q, y0 + 4 + row * 12, bw, 8); A.r('rgba(255,255,255,.25)', q, y0 + 4 + row * 12, bw, 1); } q += bw + 1; } } }
        // the chalkboard in the middle of the wall
        A.r('#241811', A.X(0) - 27, wy - 40, 54, 30); A.r('#27362f', A.X(0) - 25, wy - 38, 50, 26);
        // a side game on each side of the room, a counter with a till, boxes and bags by the wall
        // by each end of the table: a stool with a deck box and dice, a drink, a bag on the floor; side games further out
        for (const s of [-1, 1]) { const x = A.X(s * 4.85), y = A.Y(s * 0.9); A.r('rgba(0,0,0,.3)', x - 6, y - 5, 14, 14); A.r('#4d3622', x - 7, y - 7, 14, 14); A.r('#9a7a52', x - 6, y - 6, 12, 12); A.r(s < 0 ? '#c2410c' : '#2f6fb0', x - 4, y - 4, 5, 7); A.r('rgba(255,255,255,.3)', x - 4, y - 4, 5, 1); A.r('#f3efe6', x + 2, y + 1, 3, 3); A.r('#16110e', x + 3, y + 2, 1, 1); A.r('#e9e4da', x + 2, y - 4, 3, 3);
          const bx = A.X(s * 4.9), by = A.Y(-s * 1.5); A.r('rgba(0,0,0,.3)', bx - 5, by - 4, 13, 12); A.r(s < 0 ? '#3f8f52' : '#8a4fb0', bx - 6, by - 6, 12, 12); A.r('rgba(0,0,0,.25)', bx - 6, by - 1, 12, 2); A.r('#d9c3a0', bx - 1, by - 6, 2, 3);
          const cx2 = A.X(s * 4.7), cy2 = A.Y(-s * 0.2); A.r('rgba(0,0,0,.3)', cx2 - 1, cy2 - 1, 5, 5); A.r('#b03a3a', cx2 - 2, cy2 - 2, 4, 4); A.r('#e9e4da', cx2 - 1, cy2 - 1, 2, 2); }
        sTable(A, A.X(-6.9), A.Y(1.2), 30, 20, '#7a5a3a', R, { mat: '#1f3a2c' }); sTable(A, A.X(6.9), A.Y(1.4), 30, 20, '#7a5a3a', R, { mat: '#2a2f4a' });
        sTable(A, A.X(-7.0), A.Y(-2.2), 30, 20, '#7a5a3a', R, { mat: '#3a2430' }); sTable(A, A.X(7.0), A.Y(-2.0), 30, 20, '#7a5a3a', R, { mat: '#1f3a2c' });
        sChair(A, A.X(0), A.Y(3.2), 'u', '#5a2f2a'); sChair(A, A.X(0), A.Y(-3.25), 'd', '#5a2f2a');
        for (const s of [-1, 1]) { const cx = A.X(s * 9.4), cy = A.Y(0.2); A.r('rgba(0,0,0,.3)', cx - 8, cy - 46, 20, 96); A.r('#2a1d15', cx - 10, cy - 48, 20, 96); A.r('#9fc4c9', cx - 8, cy - 46, 16, 92); A.r('rgba(255,255,255,.3)', cx - 8, cy - 46, 3, 92);
          for (let q = 0; q < 9; q++) A.r(pick(R, BOX), cx - 5 + (q % 2) * 7, cy - 42 + q * 10, 4, 6); }
        for (let k = 0; k < 7; k++) { const cx = A.X((R() - 0.5) * 17), cy = wy + 6 + Math.floor(R() * 5); A.r('rgba(0,0,0,.3)', cx + 1, cy + 1, 9, 7); A.r(pick(R, ['#8a6a44', '#75583a', '#9a7a52']), cx, cy, 9, 7); A.r('#d9c3a0', cx + 3, cy, 2, 7); }
      });
      sign(P, g, 'LOCALS NIGHT', 0, 5.12, 0.3, '#e9f1e4'); sign(P, g, 'ROUND 1  ·  BEST OF 3', 0, 4.72, 0.15, '#a9c2b0');
      radial(P, g, 0, 0.3, 9, 'rgba(255,196,120,.2)'); vignette(P, g, 6, 15, 0.55);
    },
    props() {},
    paint(b, P, g) {
      pixLayer(P, A => { const cx = A.X(0), cy = A.Y(0), R = rnd(9);
        A.r('#2a1d15', cx - TW / 2, cy - TH / 2, TW, TH); A.r('#8a6238', cx - TW / 2 + 1, cy - TH / 2 + 1, TW - 2, TH - 2); A.r('#a87a48', cx - TW / 2 + 1, cy - TH / 2 + 1, TW - 2, 1); A.r('#5e4226', cx - TW / 2 + 1, cy + TH / 2 - 2, TW - 2, 1);
        A.r('#143826', cx - TW / 2 + 4, cy - TH / 2 + 4, TW - 8, TH - 8); A.r('#1d5236', cx - TW / 2 + 5, cy - TH / 2 + 5, TW - 10, TH - 10);
        for (let n = 0; n < 900; n++) A.r(R() < 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.09)', cx - TW / 2 + 5 + R() * (TW - 10), cy - TH / 2 + 5 + R() * (TH - 10), 1, 1);
        A.r('#e9d9a8', cx - TW / 2 + 9, cy, TW - 18, 1); for (const s of [-1, 1]) for (const t of [-1, 1]) A.r('#3a2818', cx + s * (TW / 2 - 3) - 1, cy + t * (TH / 2 - 3) - 1, 2, 2);
      });
      stageZones(b, P, g, { fill: 'rgba(8,26,17,.5)', fillST: 'rgba(8,26,17,.62)', line: '#e9d9a8', pile: '#ffc86a', tick: 'rgba(233,217,168,.55)', label: 'rgba(233,217,168,.8)' });
    },
    mask: stageMask,
  },
  /* REGIONALS: a convention hall. Patterned carpet, rows of tables with white cloths, a roped-off feature table in blue, banners on the wall. */
  regionals: {
    name: 'Regionals', desc: 'A feature table in a convention hall full of duels.', bg: '#1d2238', slab: 0x1d2238, glow: 0x9cc8ff, glowCss: '#9cc8ff', hot: 0xffb04a, noSlab: true,
    light: { sky: 0xf2f6ff, ground: 0x1d2238, hemi: 1.55, key: 0xffffff, keyI: 1.25 }, under: 0.34,
    floor(P, g, R) {
      pixLayer(P, A => { const { w, h } = A;
        A.r('#2b3557', 0, 0, w, h); for (let y = 0, n = 0; y < h; y += 6, n++) for (let x = (n % 2) * 6; x < w; x += 12) { A.r('#34406a', x, y, 2, 2); A.r('#252e4d', x + 6, y + 3, 1, 1); }
        // the feature area: a lighter carpet square with a taped border and rope posts
        A.b('#1f2742', 0, 0.05, 190, 132); A.b('#e8c33a', 0, 0.05, 186, 128); A.b('#3a4a7c', 0, 0.05, 182, 124);
        for (let y = -60; y < 62; y += 6) for (let x = -88 + ((y / 6) & 1) * 6; x < 90; x += 12) A.r('#42548a', A.X(0) + x, A.Y(0.05) + y, 2, 2);
        A.b('rgba(0,0,0,.4)', 0.12, -0.16, TW + 4, TH + 4);
        const post = (x, y) => { A.r('rgba(0,0,0,.35)', x - 1, y, 5, 4); A.r('#8a6a1e', x - 2, y - 2, 4, 4); A.r('#f1cf5a', x - 1, y - 2, 2, 2); };
        const cx = A.X(0), cy = A.Y(0.05); for (const t of [-1, 1]) { A.r('#a3262c', cx - 100, cy + t * 71, 200, 1); A.r('#a3262c', cx + t * 100, cy - 71, 1, 142); }
        for (const t of [-1, 1]) for (let x = -100; x <= 100; x += 25) post(cx + x, cy + t * 71); for (const s of [-1, 1]) for (let y = -47; y <= 47; y += 24) post(cx + s * 100, cy + y);
        // rows of tables, every seat taken
        const CL = '#e9e4da', MATC = ['#1f3a2c', '#2a2f4a', '#3a2430', '#3a3320'];
        for (const s of [-1, 1]) for (const y of [-2.6, -0.3, 2.0]) for (const x of [6.9, 10.2]) sTable(A, A.X(s * x), A.Y(y), 56, 18, CL, R, { mat: pick(R, MATC), edge: '#b9b2a4' });
        for (const y of [-7.2, -5.2, 5.0, 7.0]) for (let x = -11.9; x <= 12; x += 3.4) sTable(A, A.X(x), A.Y(y), 56, 18, CL, R, { mat: pick(R, MATC), edge: '#b9b2a4' });
        // the far wall with hanging banners, our own emblem (a diamond), no logos
        const wy = A.Y(8.4); A.r('#171b2e', 0, 0, w, wy); A.r('#232a45', 0, wy - 4, w, 4);
        const BN = ['#c2410c', '#2f6fb0', '#d9b23a', '#3f8f52', '#8a4fb0'];
        for (let x = -11, k = 0; x <= 11; x += 2.2, k++) { const bx = A.X(x), c = BN[k % BN.length]; A.r('rgba(0,0,0,.3)', bx - 6, wy - 40, 16, 34); A.r(c, bx - 8, wy - 42, 16, 34); A.r('rgba(255,255,255,.2)', bx - 8, wy - 42, 16, 2); for (let q = 0; q < 4; q++) A.r('#fff7ec', bx - 1 - q, wy - 30 + q, 2 + q * 2, 1), A.r('#fff7ec', bx - 1 - q, wy - 23 - q, 2 + q * 2, 1); A.r(c, bx - 8, wy - 8, 4, 3); A.r(c, bx + 4, wy - 8, 4, 3); }
      });
      radial(P, g, 0, 0.2, 8, 'rgba(190,215,255,.16)'); vignette(P, g, 7, 16, 0.5);
    },
    props() {},
    paint(b, P, g) {
      pixLayer(P, A => { const cx = A.X(0), cy = A.Y(0), R = rnd(9);
        A.r('#0f1a33', cx - TW / 2, cy - TH / 2, TW, TH); A.r('#f3efe6', cx - TW / 2 + 1, cy - TH / 2 + 1, TW - 2, TH - 2); A.r('#27457a', cx - TW / 2 + 3, cy - TH / 2 + 3, TW - 6, TH - 6);
        for (let x = cx - TW / 2 + 22; x < cx + TW / 2 - 6; x += 26) A.r('rgba(255,255,255,.05)', x, cy - TH / 2 + 3, 1, TH - 6);
        for (let n = 0; n < 700; n++) A.r(R() < 0.5 ? 'rgba(255,255,255,.04)' : 'rgba(0,0,0,.08)', cx - TW / 2 + 3 + R() * (TW - 6), cy - TH / 2 + 3 + R() * (TH - 6), 1, 1);
        A.r('#f3efe6', cx - TW / 2 + 8, cy, TW - 16, 1); for (let q = 0; q < 4; q++) { A.r('#f3efe6', cx - 1 - q, cy - 4 + q, 2 + q * 2, 1); A.r('#f3efe6', cx - 1 - q, cy + 4 - q, 2 + q * 2, 1); } A.r('#27457a', cx - 2, cy - 1, 4, 3);
      });
      stageZones(b, P, g, { fill: 'rgba(10,20,44,.5)', fillST: 'rgba(10,20,44,.64)', line: '#f3efe6', pile: '#f1cf5a', tick: 'rgba(243,239,230,.55)', label: 'rgba(243,239,230,.8)' });
    },
    mask: stageMask,
  },
  /* NATIONALS: the finals on an arena stage. A dark round stage with a lit ring, a crowd in the dark, spotlights, a trophy and cameras. */
  nationals: {
    name: 'Nationals', desc: 'The finals, on stage, under the lights.', bg: '#0b0a12', slab: 0x0b0a12, glow: 0xffd98a, glowCss: '#ffd98a', hot: 0xff5a2a, noSlab: true,
    light: { sky: 0xf4f2ff, ground: 0x14121c, hemi: 1.6, key: 0xffffff, keyI: 1.3 }, under: 0.4,
    floor(P, g, R) {
      pixLayer(P, A => { const { w, h } = A, cx = A.X(0), cy = A.Y(0), SX = 104, SY = 70;
        A.r('#0b0a12', 0, 0, w, h);
        // the crowd, row on row in the dark, a few phone lights
        for (let y = 2, n = 0; y < h; y += 7, n++) for (let x = (n % 2) * 4 - 2; x < w; x += 8) { const ox = Math.abs(x - cx) - SX, oy = Math.abs(y - cy) - SY; if (ox < 10 && oy < 10 || Math.abs(x - cx) < 18 && y > cy) continue; const d = Math.max(ox, oy), dim = Math.max(0.25, 0.85 - d / 160);
          A.a.globalAlpha = dim; A.r(pick(R, SHIRT), x - 3, y + 3, 7, 3); A.r(pick(R, SKIN), x - 2, y - 1, 5, 4); A.r(pick(R, HAIR), x - 2, y - 2, 5, 2); A.a.globalAlpha = 1; if (R() < 0.03) A.r('#e8f4ff', x + 3, y - 1, 1, 2); }
        // the red carpet up to the stage
        A.r('#4a1218', cx - 15, cy, 30, h); A.r('#8e1f2a', cx - 13, cy, 26, h); A.r('#d9a441', cx - 13, cy, 1, h); A.r('#d9a441', cx + 12, cy, 1, h);
        // the stage: a dark platform with cut corners, a lit edge (blue on the far half, orange on yours), tiles
        const plat = (col, ex, x0 = cx - SX - ex, y0 = cy - SY - ex, pw = (SX + ex) * 2, ph = (SY + ex) * 2) => { A.r(col, x0 + 4, y0, pw - 8, ph); A.r(col, x0 + 2, y0 + 2, pw - 4, ph - 4); A.r(col, x0, y0 + 4, pw, ph - 8); };
        A.a.save(); A.a.translate(2, 5); plat('#05040a', 4); A.a.restore(); plat('#2a2740', 4);
        A.a.save(); A.a.beginPath(); A.a.rect(0, 0, w, cy); A.a.clip(); plat('#4d9bf0', 2); A.a.restore(); A.a.save(); A.a.beginPath(); A.a.rect(0, cy, w, h); A.a.clip(); plat('#f0641e', 2); A.a.restore();
        plat('#15131f', 0); plat('#1d1a2b', -2);
        for (let x = cx - SX + 8; x < cx + SX - 4; x += 16) A.r('#242137', x, cy - SY + 3, 1, SY * 2 - 6); for (let y = cy - SY + 6; y < cy + SY - 4; y += 16) A.r('#242137', cx - SX + 3, y, SX * 2 - 6, 1);
        for (let n = 0; n < 40; n++) A.r('rgba(255,255,255,.05)', cx - SX + 6 + R() * (SX * 2 - 18), cy - SY + 6 + R() * (SY * 2 - 12), 6, 1);
        A.b('rgba(0,0,0,.55)', 0.12, -0.16, TW + 6, TH + 6);
        // the trophy on its stand, and two cameras
        const tx = A.X(-4.65), ty = A.Y(0.9); A.r('rgba(0,0,0,.4)', tx - 6, ty - 2, 16, 14); A.r('#3a3650', tx - 8, ty - 6, 16, 14); A.r('#4d4870', tx - 8, ty - 6, 16, 2); A.r('#8a6a1e', tx - 3, ty + 1, 6, 3); A.r('#d9a441', tx - 1, ty - 3, 2, 4); A.r('#f1cf5a', tx - 5, ty - 12, 10, 9); A.r('#fff3c4', tx - 4, ty - 11, 2, 6); A.r('#d9a441', tx - 7, ty - 11, 2, 5); A.r('#d9a441', tx + 5, ty - 11, 2, 5);
        const cam = (x, y) => { A.r('rgba(0,0,0,.4)', x - 5, y + 2, 14, 8); A.r('#101018', x - 1, y + 2, 2, 8); A.r('#101018', x - 6, y + 8, 12, 1); A.r('#2c2c38', x - 6, y - 6, 12, 8); A.r('#4a4a5a', x - 6, y - 6, 12, 1); A.r('#101018', x - 9, y - 4, 3, 4); A.r('#e33', x + 4, y - 5, 1, 1); };
        cam(A.X(4.7), A.Y(-1.0)); cam(A.X(-4.7), A.Y(-1.6)); cam(A.X(4.65), A.Y(1.5));
        // the light rig over the far side
        const ry = A.Y(4.3); A.r('#1b1a26', cx - 190, ry, 380, 4); A.r('#2a2838', cx - 190, ry, 380, 1); for (let x = -176; x <= 176; x += 32) { A.r('#101018', cx + x - 3, ry + 3, 6, 5); A.r(x % 64 ? '#bcd9ff' : '#fff3c4', cx + x - 2, ry + 6, 4, 2); }
      });
      const cone = (x, y, r, c) => radial(P, g, x, y, r, c);
      g.save(); g.globalCompositeOperation = 'lighter'; cone(0, 0.2, 7.5, 'rgba(255,236,190,.2)'); cone(-4.5, 3.4, 5, 'rgba(90,160,255,.12)'); cone(4.5, 3.4, 5, 'rgba(90,160,255,.12)'); cone(-4.5, -3.2, 5, 'rgba(255,130,50,.12)'); cone(4.5, -3.2, 5, 'rgba(255,130,50,.12)'); g.restore();
      sign(P, g, 'NATIONAL FINALS', 0, 5.0, 0.3, 'rgba(255,243,196,.85)');
      vignette(P, g, 7, 15, 0.6);
    },
    props() {},
    paint(b, P, g) {
      pixLayer(P, A => { const cx = A.X(0), cy = A.Y(0), R = rnd(9);
        A.r('#06050a', cx - TW / 2, cy - TH / 2, TW, TH); A.r('#d9a441', cx - TW / 2 + 1, cy - TH / 2 + 1, TW - 2, TH - 2); A.r('#f6d27a', cx - TW / 2 + 1, cy - TH / 2 + 1, TW - 2, 1); A.r('#15131c', cx - TW / 2 + 3, cy - TH / 2 + 3, TW - 6, TH - 6);
        A.r('#241b36', cx - TW / 2 + 5, cy - TH / 2 + 5, TW - 10, TH - 10);
        for (let n = 0; n < 700; n++) A.r(R() < 0.5 ? 'rgba(255,255,255,.04)' : 'rgba(0,0,0,.1)', cx - TW / 2 + 5 + R() * (TW - 10), cy - TH / 2 + 5 + R() * (TH - 10), 1, 1);
        A.r('#4d9bf0', cx - TW / 2 + 5, cy - TH / 2 + 5, TW - 10, 1); A.r('#f0641e', cx - TW / 2 + 5, cy + TH / 2 - 6, TW - 10, 1);
        A.r('#d9a441', cx - TW / 2 + 9, cy, TW - 18, 1); for (let q = 0; q < 5; q++) { A.r('#d9a441', cx - 1 - q, cy - 5 + q, 2 + q * 2, 1); A.r('#d9a441', cx - 1 - q, cy + 5 - q, 2 + q * 2, 1); } A.r('#241b36', cx - 3, cy - 1, 6, 3);
      });
      stageZones(b, P, g, { fill: 'rgba(8,6,14,.5)', fillST: 'rgba(8,6,14,.66)', line: '#d9a441', pile: '#f6d27a', tick: 'rgba(246,210,122,.5)', label: 'rgba(246,210,122,.85)' });
    },
    mask: stageMask,
  },
};
/* the baked boards: the floor and the plaza without zones (web and phone), loaded on first use and kept */
const BAKED = {}, bakedImg = f => BAKED[f] || (BAKED[f] = new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = `assets/boards/${f}.webp?v=1&b=1798868486`; }));
const Z_LIGHT = { fill: 'rgba(22,17,14,.3)', fillST: 'rgba(22,17,14,.44)', line: '#fff7ec', pile: '#ffd66b', tick: 'rgba(255,247,236,.6)', label: 'rgba(255,247,236,.9)' };
const Z_GOLD = { fill: 'rgba(8,6,14,.4)', fillST: 'rgba(8,6,14,.56)', line: '#d9a441', pile: '#f6d27a', tick: 'rgba(246,210,122,.55)', label: 'rgba(246,210,122,.9)' };
const Z_BLUE = { fill: 'rgba(12,20,44,.36)', fillST: 'rgba(12,20,44,.5)', line: '#f3efe6', pile: '#f1cf5a', tick: 'rgba(243,239,230,.6)', label: 'rgba(243,239,230,.9)' };
function bakedBoard(id, o) {
  const draw = (img, P, g, x = 0) => { g.save(); g.imageSmoothingEnabled = false; g.drawImage(img, -P.c.width * x, 0, P.c.width * (1 + 2 * x), P.c.height); g.restore(); };
  return { name: o.name, desc: o.desc, bg: o.bg, slab: 0x3b3644, glow: o.glow, glowCss: '#' + o.glow.toString(16), hot: 0xff7a3a, noSlab: true, under: 0.3,
    light: { sky: 0xffffff, ground: 0x6a6a70, hemi: 1.6, key: 0xffffff, keyI: 1.2 },
    floor(P, g, R, done) { g.fillStyle = o.bg; g.fillRect(0, 0, P.c.width, P.c.height);
      bakedImg(`${id}-floor`).then(img => { if (img) { draw(img, P, g); if (done) done(); } }); },
    props() {},
    paint(b, P, g) {
      const f = `${o.mat || id}-mat${b.phone ? '-m' : ''}`, put = img => { draw(img, P, g, PS === 1 ? 0.015 : 0); if (!o.night) stageZones(b, P, g, o.zone);
        if (o.night) { g.save(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(8,10,44,.5)'; g.fillRect(0, 0, P.c.width, P.c.height); g.globalCompositeOperation = 'overlay'; const X = b.phone ? 2.1 : 3.7; for (const [x, y, r, c] of [[-X, 1.7, 1.9, 'rgba(255,190,90,.95)'], [X, 1.7, 1.9, 'rgba(255,190,90,.95)'], [-X, -1.9, 2.1, 'rgba(255,190,90,1)'], [X, -1.9, 2.1, 'rgba(255,190,90,1)'], [0, 2.7, 2, 'rgba(255,80,190,.8)'], [0, -2.7, 2, 'rgba(80,170,255,.9)']]) radial(P, g, x, y, r, c); g.globalCompositeOperation = 'lighter'; for (const sx of [-1, 1]) for (const y of [1.7, -1.9]) radial(P, g, sx * X, y, 1.5, 'rgba(255,170,70,.2)'); g.globalCompositeOperation = 'source-over'; g.restore(); stageZones(b, P, g, o.zone); } };
      if (b._baked && b._baked[f]) return put(b._baked[f]);
      stageZones(b, P, g, o.zone);   // zones at once; the plaza comes in under them when its picture lands
      bakedImg(f).then(img => { if (!img) return; (b._baked = b._baked || {})[f] = img; b.paintMat(); b.T.wake(); });
    },
    mask: stageMask };
}
STAGES.retrocity = bakedBoard('retrocity', { name: 'Retro City', desc: 'Main Street, closed off for a duel.', bg: '#6f9a4e', glow: 0xfff1c4, zone: Z_LIGHT });
STAGES.retrocitynight = bakedBoard('retrocitynight', { name: 'Retro City at night', desc: 'Main Street after dark, under the street lamps.', bg: '#15131f', glow: 0xffd98a, mat: 'retrocity', night: true, zone: Object.assign({}, Z_LIGHT, { fill: 'rgba(8,8,24,.5)', fillST: 'rgba(8,8,24,.62)', line: '#ffe2a8' }) });
STAGES.pxlocals1 = bakedBoard('pxlocals1', { name: 'Locals: the park', desc: 'A duel in the park.', bg: '#6f9a4e', glow: 0xfff1c4, zone: Object.assign({}, Z_LIGHT, { fill: 'rgba(22,17,14,.34)', fillST: 'rgba(22,17,14,.48)' }) });
STAGES.pxregionals1 = bakedBoard('pxregionals1', { name: 'Regionals: the town square', desc: 'Market day in the square.', bg: '#b9b0a0', glow: 0xcfe0ff, zone: Z_BLUE });
STAGES.pxnationals1 = bakedBoard('pxnationals1', { name: 'Nationals: downtown at night', desc: 'The finals, downtown, under the lights.', bg: '#15131f', glow: 0xffd98a, zone: Z_GOLD });
/* The Shadow Realm's boards: each realm's own place, modeled and finished like its map, with the zones in the picture. Regular opponents and the
   boss each get one. The picture is one flat sheet over the floor (board units in REALM_R), drawn three times its size so its pixels stay square. */
const REALM_R = { web: [-5.5, 5.5, -4, 4], phone: [-3.4, 3.4, -6.6, 7.6] };
function realmBoard(id, o) {
  return { name: o.name, desc: o.desc, bg: o.bg, slab: 0x15101c, glow: o.glow, glowCss: '#' + o.glow.toString(16), hot: 0xff7a3a, noSlab: true, under: 0.3,
    light: { sky: 0xffffff, ground: 0x6a6a70, hemi: 1.6, key: 0xffffff, keyI: 1.2 },
    floor(P, g) { g.fillStyle = o.bg; g.fillRect(0, 0, P.c.width, P.c.height); }, props() {},
    scene(b) { const d = b.phone ? 'phone' : 'web', [x0, x1, y0, y1] = REALM_R[d];
      bakedImg(`${id}-${d}`).then(img => { if (!img || b.T.dead) return; const c = document.createElement('canvas'); c.width = img.width * 3; c.height = img.height * 3; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(img, 0, 0, c.width, c.height);
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = b.T.renderer.capabilities.getMaxAnisotropy();
        const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), new THREE.MeshBasicMaterial({ map: t, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.copy(B((x0 + x1) / 2, (y0 + y1) / 2, -0.003)); m.renderOrder = -2.5; b.lay(m); b._scene = true; if (b.mat) b.paintMat(); b.T.wake(); }); },
    paint(b, P, g) { if (b._scene) b.pileLabels(P, g, 'rgba(240,215,190,.8)'); else stageZones(b, P, g, Z_GOLD); },   // plain zones until the picture lands
    mask: stageMask };
}
STAGES.pxvampirecourt = realmBoard('pxvampirecourt', { name: 'Vampire Kingdom: the courtyard', desc: 'Cobblestones under the castle.', bg: '#0c0a14', glow: 0xff5a4a });
STAGES.pxvampirehall = realmBoard('pxvampirehall', { name: 'Vampire Kingdom: the castle hall', desc: "The Vampire Lord's own floor.", bg: '#0e0809', glow: 0xff5a4a });
STAGES.pxoceancourt = realmBoard('pxoceancourt', { name: 'Legendary Ocean: the sunken court', desc: 'Old paving in front of the palace.', bg: '#06141d', glow: 0x4fd6dc });
STAGES.pxoceanhall = realmBoard('pxoceanhall', { name: 'Legendary Ocean: the palace hall', desc: 'Where Daedalus waits.', bg: '#051018', glow: 0x4fd6dc });
STAGES.pxskycourt = realmBoard('pxskycourt', { name: 'Sanctuary in the Sky: the terrace', desc: 'White stone above the clouds.', bg: '#0d1a3c', glow: 0x8fc0ff });
STAGES.pxskyhall = realmBoard('pxskyhall', { name: 'Sanctuary in the Sky: the sun hall', desc: 'Where Parshath waits.', bg: '#0a1230', glow: 0xffd766 });
STAGES.pxnecrocourt = realmBoard('pxnecrocourt', { name: 'Necrovalley: the temple yard', desc: 'Sandstone in front of the royal temple.', bg: '#24140f', glow: 0xffb04a });
STAGES.pxnecrohall = realmBoard('pxnecrohall', { name: 'Necrovalley: the inner hall', desc: "Where Gravekeeper's Chief waits.", bg: '#1c110e', glow: 0xffc65a });
STAGES.pxpandcourt = realmBoard('pxpandcourt', { name: 'Pandemonium: the outer yard', desc: 'Black stone over a river of fire.', bg: '#140a0a', glow: 0xff7a2a });
STAGES.pxpandhall = realmBoard('pxpandhall', { name: 'Pandemonium: the horned hall', desc: 'Where Summoned Skull waits.', bg: '#120808', glow: 0xff5a2a });
STAGES.pxcitadelcourt = realmBoard('pxcitadelcourt', { name: 'Magical Citadel: the moon court', desc: 'Moonlit stone in front of the great tower.', bg: '#100e26', glow: 0x9a7cff });
STAGES.pxcitadelhall = realmBoard('pxcitadelhall', { name: 'Magical Citadel: the tower hall', desc: 'Where Dark Magician waits.', bg: '#0e0820', glow: 0xb46cff });
STAGES.pxtooncourt = realmBoard('pxtooncourt', { name: 'Toon World: the storybook court', desc: 'Open pages in front of the pop-up castle.', bg: '#2a2230', glow: 0xffc46a });
STAGES.pxtoonhall = realmBoard('pxtoonhall', { name: 'Toon World: the castle hall', desc: 'Where Blue-Eyes Toon Dragon waits.', bg: '#1c1024', glow: 0xff8a7a });
STAGES.pxharpiecourt = realmBoard('pxharpiecourt', { name: 'Harpies’ Hunting Ground: the windy clearing', desc: 'A plank deck in the golden grass.', bg: '#4a3c1c', glow: 0xffd27a });
STAGES.pxharpiehall = realmBoard('pxharpiehall', { name: 'Harpies’ Hunting Ground: the dragon peak', desc: 'Where Harpie’s Pet Dragon waits.', bg: '#24262f', glow: 0xffc070 });
STAGES.pxravinecourt = realmBoard('pxravinecourt', { name: 'Dragon Ravine: the scale road', desc: 'Red rock, old bones and a road of dragon scales.', bg: '#5a3018', glow: 0xffc070 });
STAGES.pxravinehall = realmBoard('pxravinehall', { name: 'Dragon Ravine: the white summit', desc: 'Where Blue-Eyes White Dragon waits.', bg: '#2e2a34', glow: 0x8fc4ff });
STAGES.pxsogencourt = realmBoard('pxsogencourt', { name: 'Sogen: the green road', desc: 'Tall grass, wildflowers and an old earth road.', bg: '#3c5a24', glow: 0xffd890 });
STAGES.pxsogenhall = realmBoard('pxsogenhall', { name: 'Sogen: the snow summit', desc: 'Where Black Luster Soldier waits.', bg: '#3a4460', glow: 0xffc070 });
// Reward tables appear in the gallery. Stage boards are only used during runs.
export { GX_BOARDS } from './owned.js?v=1277&b=1798868486';
export const boardGlow = id => { const g = (STAGES[id] || MATS[id] || {}).glow; return '#' + (typeof g === 'number' ? g : 0xffb066).toString(16).padStart(6, '0'); };   // a dropped board shows in its own colour
export const GX_STAGE_BOARDS = ['pxlocals1', 'pxregionals1', 'pxnationals1', 'pxvampirecourt', 'pxvampirehall', 'pxoceancourt', 'pxoceanhall', 'pxskycourt', 'pxskyhall', 'pxnecrocourt', 'pxnecrohall', 'pxpandcourt', 'pxpandhall', 'pxcitadelcourt', 'pxcitadelhall', 'pxtooncourt', 'pxtoonhall', 'pxharpiecourt', 'pxharpiehall', 'pxravinecourt', 'pxravinehall', 'pxsogencourt', 'pxsogenhall'];
for (const [id, t] of Object.entries(STAGES)) MATS[id] = { name: t.name, desc: t.desc, layout: 'rack', bg: t.bg, light: t.light, under: t.under, theme: t, glow: t.glow, hot: t.hot, noSlab: true, gx: true };

/* the pictured boards (Zack approved them 2026-12-22): each is one still picture with its zones, light and phase button seat modeled in. The game
   draws only the zone ticks and labels over it. `like` is the board whose reactions, light and layout it shares. Our own art, no cards in it. */
export const PIC_BOARDS = {
  temple: { name: 'Sealed Temple', desc: 'A sealed tomb of carved tablets, chained shut.', like: 'earth', bg: '#2a1c12', glow: 0xffcc66, tick: 'rgba(255,216,102,.4)', label: '#ffe6a0' },
  storm: { name: 'Storm Altar', desc: 'An altar in the clouds, lit by violet lightning.', like: 'dark', bg: '#0e0b18', glow: 0x9a60ff, tick: 'rgba(190,160,255,.45)', label: '#e6dcff' },
  rift: { name: 'Rift of Chaos', desc: 'Light and dark meet along one glowing seam.', like: 'dark', bg: '#0e0a18', glow: 0xffd580, tick: 'rgba(255,226,170,.45)', label: '#fff0cf' },
  hoard: { name: "Dragon's Hoard", desc: 'A field cleared in the middle of a mountain of gold.', like: 'dragon', bg: '#170d0a', glow: 0xff8a42, tick: 'rgba(255,200,110,.45)', label: '#ffe4b0' },
  ritual: { name: 'Midnight Ritual', desc: 'Candles, chalk and a circle nobody should finish.', like: 'caster', bg: '#120b16', glow: 0xa05cff, tick: 'rgba(200,170,255,.45)', label: '#eadcff' },
  // one a skill, lvl 90 in it (js/skill-rewards.js); game-design's renders, 2026-12-31
  sk_swordplay: { name: 'Swordplay', desc: '', like: 'warrior', bg: '#1d0a0c', glow: 0xff6a5a, tick: 'rgba(255,214,206,.42)', label: '#ffe9e2' },
  sk_demolition: { name: 'Demolition', desc: '', like: 'fire', bg: '#170f0b', glow: 0xff8a3a, tick: 'rgba(255,190,120,.42)', label: '#ffe2c0' },
  sk_cunning: { name: 'Cunning', desc: '', like: 'fiend', bg: '#190a12', glow: 0xff7a9a, tick: 'rgba(255,206,190,.42)', label: '#ffe4d6' },
  sk_sorcery: { name: 'Sorcery', desc: '', like: 'caster', bg: '#06201d', glow: 0x6af0d8, tick: 'rgba(255,226,160,.42)', label: '#fff0c8' },
  sk_conjuring: { name: 'Conjuring', desc: '', like: 'dragon', bg: '#150a2a', glow: 0xb07cff, tick: 'rgba(255,220,160,.42)', label: '#fff0d0' },
  sk_reflexes: { name: 'Reflexes', desc: '', like: 'machine', bg: '#081430', glow: 0x6ab0ff, tick: 'rgba(206,226,255,.42)', label: '#eaf3ff' },
  sk_necromancy: { name: 'Necromancy', desc: '', like: 'zombie', bg: '#08150d', glow: 0x6af08a, tick: 'rgba(216,226,196,.42)', label: '#eef2dc' },
  sk_instinct: { name: 'Instinct', desc: '', like: 'beast', bg: '#190e09', glow: 0xff9a5a, tick: 'rgba(255,206,170,.42)', label: '#ffe6d2' },
  sk_fortitude: { name: 'Fortitude', desc: '', like: 'earth', bg: '#0a1226', glow: 0x8ab4ff, tick: 'rgba(214,226,250,.42)', label: '#edf3ff' },
};
for (const [id, o] of Object.entries(PIC_BOARDS)) {
  const base = MATS[o.like], zone = { fill: '', line: 'rgba(0,0,0,0)', pile: 'rgba(0,0,0,0)', tick: o.tick, label: o.label };
  MATS[id] = { ...base, name: o.name, desc: o.desc, bg: o.bg, pic: true, noSlab: true, under: 0.3, glow: o.glow, hot: 0xff7a3a,
    theme: { name: o.name, desc: o.desc, bg: o.bg, slab: 0, glow: o.glow, glowCss: hex(o.glow), hot: 0xff7a3a, noSlab: true, props() {}, floor() {}, paint(b, P, g) { stageZones(b, P, g, zone); }, mask: stageMask } };
}
