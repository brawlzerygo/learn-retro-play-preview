/* Learn Retro Play: the duel's big moments in each board's own material (Zack approved all 7 boards, 2026-12-15: "we should have the phase
   change animations and things like that match the board"; mock-up in mockups/duel-popups-boards/, motion notes in its frames.js).
   Phase change, new turn, activation, summon, big summon, attack, destroy, Victory and Defeat. fx.js and game.js call these while the duel
   screen has a board (#stage[data-mat]); with no board, reduced motion or ?fx=off everything here is off and the older effects play.
   The shapes in SHAPES are the mock-up's own drawing code with the same seeds, so a held frame is the approved picture.
   Performance rule (play/CLAUDE.md): only transform and opacity animate. Glows are drawn once into their own layer; a line that "draws itself"
   is a window sliding over a still picture (wipe), never an animated dash, mask or clip-path. Nothing loops. */
import { cropUrl } from './alternate-art.js?v=1277&b=1798868486';
const NS = 'http://www.w3.org/2000/svg', CW = 112, CH = 163;   // a card on the web board, the size every shape is drawn for
let T = null, L = null, ST = null, artUrl = null, hasCrop = () => false, rec = () => null, MOBILE = false, REDUCED = false, speedOf = () => 'relaxed', gapOf = () => 1, oppName = () => 'Computer', enabled = false, basicOf = () => false;
export function init(o) { ({ table: T, layer: L, artUrl, hasCrop, rec, MOBILE, REDUCED } = o); ST = document.getElementById('stage'); speedOf = o.speed; gapOf = o.gap; oppName = o.opp; enabled = typeof o.enabled === 'function' ? o.enabled : o.enabled !== false; if (o.basic) basicOf = o.basic; }
export const BREAK_AT = 130;   // ms at Normal pace from the destroy to the first piece (js/duel-motion.js)
const bfxOn = () => !!(!REDUCED && ST && ST.dataset.mat && SHAPES[BD()]);
const isBasic = () => (typeof basicOf === 'function' ? basicOf() : false);
// Settings, Board animations (Zack, 2026-12-15): Full plays every board effect; Basic keeps only the board's phase overlay, dimmed, and the classic destroy
export const on = () => !!((typeof enabled === 'function' ? enabled() : enabled) && !isBasic() && bfxOn());
export const onPhase = () => !!((typeof enabled === 'function' ? enabled() : enabled) && bfxOn());
const inst = () => speedOf() === 'instant';
const K = () => ({ relaxed: 1, normal: 1, fast: 0.55 }[speedOf()] || 0.35);   // the mock-up's seconds on Relaxed and Normal; Instant keeps only a blink of the plates
const wait = ms => new Promise(r => setTimeout(r, ms));
// the pictured boards (boards.js) play the effects of the board they share a mood with
const LIKE = { temple: 'earth', storm: 'dark', hoard: 'dragon', ritual: 'caster', sk_swordplay: 'warrior', sk_demolition: 'fire', sk_cunning: 'fiend', sk_sorcery: 'caster', sk_conjuring: 'dragon', sk_reflexes: 'machine', sk_necromancy: 'zombie', sk_instinct: 'beast', sk_fortitude: 'earth' };
const BD = () => LIKE[ST.dataset.mat] || ST.dataset.mat, LIGHT = () => BD() === 'light' || BD() === 'wind';   // the two bright boards
const SX = () => (T && T.sx) || 0;   // computers: the board sits right of the card pane
const YOU = '#ff8a3d', THEM = '#5b9cff';   // attack streaks: orange for you, blue for the computer, on every board
const TONE = { [YOU]: ['#ff8a3d', '#ffb066', '#fff0dc'], [THEM]: ['#5b9cff', '#9cc6ff', '#eaf3ff'] };
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const midY = () => parseFloat(getComputedStyle(ST).getPropertyValue('--midy')) || (MOBILE ? 377 : 460);

/* ---------- the pen: shapes add to the open picture, pic() hands it back as one svg element ---------- */
let W = 1920, out = null, defs = null, uid = 0, seed = 7;
const R = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const svg = s => { out += s; };
const def = (id, s) => { defs.set(id, s); };
function pic([x, y, w, h], fn, w0 = 1920) {   // [x,y,w,h]: the part of the drawing this picture covers, also where it sits
  W = w0; out = ''; defs = new Map(); fn(); const n = 'bf' + (++uid) + '-';
  const body = `<defs>${[...defs.values()].join('')}</defs>${out}`.replace(/id="([\w]+)"/g, `id="${n}$1"`).replace(/url\(#([\w]+)\)/g, `url(#${n}$1)`);
  const e = document.createElementNS(NS, 'svg'); e.setAttribute('class', 'bfs'); e.setAttribute('viewBox', `${x} ${y} ${w} ${h}`); e.innerHTML = body;
  e.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`; return e;
}
const blob = (cx, cy, r, n = 14, j = .28) => { const p = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, rr = r * (1 - j / 2 + R() * j); p.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * .8]); }
  let d = `M${(p[0][0] + p[n - 1][0]) / 2},${(p[0][1] + p[n - 1][1]) / 2}`; for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; d += ` Q${a[0]},${a[1]} ${(a[0] + b[0]) / 2},${(a[1] + b[1]) / 2}`; } return d + 'Z'; };
const jag = (x1, y1, x2, y2, n = 14, amp = 14) => { let d = `M${x1},${y1}`; for (let i = 1; i < n; i++) { const t = i / n, nx = -(y2 - y1), ny = x2 - x1, len = Math.hypot(nx, ny) || 1, o = (R() - .5) * 2 * amp; d += ` L${x1 + (x2 - x1) * t + nx / len * o},${y1 + (y2 - y1) * t + ny / len * o}`; } return d + ` L${x2},${y2}`; };
// iPhone memory (Hotfix, 2026-12-16): a glow's filter area is drawn in full at the phone's 3x pixels before it reaches the screen, so on
// phones it covers 140% of the shape instead of 200% (half the pixels; the blur fades out well inside it, so the glow looks the same)
const FR = () => MOBILE ? 'x="-20%" y="-20%" width="140%" height="140%"' : 'x="-50%" y="-50%" width="200%" height="200%"';
const glow = (id, col, sd) => def(id, `<filter id="${id}" ${FR()}><feGaussianBlur stdDeviation="${sd}" result="b"/><feFlood flood-color="${col}"/><feComposite in2="b" operator="in" result="g"/><feMerge><feMergeNode in="g"/><feMergeNode in="g"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`);
const radial = (id, stops) => def(id, `<radialGradient id="${id}">${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</radialGradient>`);
const star4 = (x, y, r, col, op = 1) => `<path d="M${x},${y - r} Q${x + r * .14},${y - r * .14} ${x + r},${y} Q${x + r * .14},${y + r * .14} ${x},${y + r} Q${x - r * .14},${y + r * .14} ${x - r},${y} Q${x - r * .14},${y - r * .14} ${x},${y - r}Z" fill="${col}" opacity="${op}"/>`;
// a straight line has no height, and a glow filter needs some: an unseen box gives the group its size
const pad = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="none"/>`;

/* ---------- the boards' shapes ---------- */
const SHAPES = {
  rewind: {
    streaks(y, p, dir = -1, h = 220) { const cols = ['#ff5b1f', '#f59e0b', '#f3ead9']; let s = ''; seed = 11;
      for (let i = 0; i < 26; i++) { const yy = y - h / 2 + R() * h, len = 180 + R() * 520, x = dir < 0 ? (1 - p) * W * 1.2 - 200 + R() * 500 : p * W * 1.2 - len - R() * 400; s += `<rect x="${x}" y="${yy}" width="${len}" height="${2 + R() * 5}" rx="2" fill="${cols[i % 3]}" opacity="${.35 + R() * .55}"/>`; }
      const ax = dir < 0 ? (1 - p) * W : p * W; for (let k = 0; k < 2; k++) { const x = ax + k * 70 * -dir; s += `<path d="M${x},${y} l${60 * dir * -1},-46 v92Z M${x + 60 * -dir},${y} l${60 * -dir},-46 v92Z" fill="#ff5b1f" opacity="${.9 - k * .35}"/>`; } svg(s); },
    ring(x, y, s = 1) { svg(`<circle cx="${x}" cy="${y}" r="${105 * s}" fill="none" stroke="#f59e0b" stroke-width="5" stroke-dasharray="3 9" opacity=".9"/><circle cx="${x}" cy="${y}" r="${90 * s}" fill="none" stroke="#ff5b1f" stroke-width="2" opacity=".7"/>`); },
    bars(x, y, s = 1) { let o = ''; seed = 3; for (let i = 0; i < 6; i++) { const h = 18 + R() * 70; o += `<rect x="${x + 120 * s + i * 13}" y="${y + 40 - h}" width="9" height="${h}" rx="1" fill="${h > 60 ? '#ff5b1f' : '#f59e0b'}"/>`; } svg(o); },
    path(len, t) { svg(`<line x1="0" y1="0" x2="${len}" y2="0" stroke="${t[0]}" stroke-width="10" stroke-linecap="round"/>` + [-14, 14].map(o => `<line x1="0" y1="${o}" x2="${len}" y2="${o}" stroke="#f3ead9" stroke-width="3" stroke-dasharray="26 14" opacity=".8"/>`).join('')); },
    head() { svg('<circle cx="0" cy="0" r="13" fill="#fff"/>'); },
    hit(x, y) { radial('rwh', [[0, '#fff8ec', 1], [.4, '#f3ead9', .7], [1, '#f3ead9', 0]]); svg(`<circle cx="${x}" cy="${y}" r="150" fill="url(#rwh)"/>`); },
  },
  rune: {
    line(x1, x2, y, ticks, dir) { glow('rg', '#36e0c0', 6); svg(`<g filter="url(#rg)">${pad(x1, y - 50, x2 - x1, 100)}<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="#36e0c0" stroke-width="5"/>${ticks.map(v => `<line x1="${v}" y1="${y}" x2="${v}" y2="${y + 50}" stroke="#36e0c0" stroke-width="3"/><line x1="${v}" y1="${y}" x2="${v}" y2="${y - 50}" stroke="#36e0c0" stroke-width="3"/>`).join('')}<circle cx="${dir > 0 ? x2 : x1}" cy="${y}" r="9" fill="#b8fbef"/></g>`); },
    box(x, y, w, h, rx = 6) { glow('rg', '#36e0c0', 6); svg(`<g filter="url(#rg)"><rect x="${x - w}" y="${y - h}" width="${2 * w}" height="${2 * h}" rx="${rx}" fill="none" stroke="#36e0c0" stroke-width="4"/></g>`); },
    corners(x, y, w, h) { glow('rg', '#36e0c0', 6); svg(`<g filter="url(#rg)">${[[x - w, y - h], [x + w, y - h], [x - w, y + h], [x + w, y + h]].map(([a, b]) => `<rect x="${a - 7}" y="${b - 7}" width="14" height="14" fill="#b8fbef"/>`).join('')}</g>`); },
    stem(x, y1, y2) { glow('rg', '#36e0c0', 6); svg(`<g filter="url(#rg)">${pad(x - 20, Math.min(y1, y2), 40, Math.abs(y2 - y1))}<line x1="${x}" y1="${y1}" x2="${x}" y2="${y2}" stroke="#36e0c0" stroke-width="3"/></g>`); },
    seg(a, b, t) { glow('rp', t[0], 6); svg(`<g filter="url(#rp)">${pad(Math.min(a[0], b[0]) - 20, Math.min(a[1], b[1]) - 20, Math.abs(a[0] - b[0]) + 40, Math.abs(a[1] - b[1]) + 40)}<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${t[0]}" stroke-width="6" stroke-linecap="square"/></g>`); },
    hit(x, y) { glow('rg', '#36e0c0', 5); seed = 5; let s = ''; for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + R(); s += `<path d="${jag(x, y, x + Math.cos(a) * 130, y + Math.sin(a) * 110, 6, 10)}" fill="none" stroke="#5fe8cf" stroke-width="3"/>`; } svg(`<g filter="url(#rg)">${s}</g>`); },
    grid() { glow('rg', '#36e0c0', 6); let s = ''; for (const y of [300, 460, 620]) s += `<line x1="330" y1="${y}" x2="1590" y2="${y}" stroke="#36e0c0" stroke-width="4"/>`; for (let x = 400; x <= 1520; x += 142) s += `<line x1="${x}" y1="250" x2="${x}" y2="670" stroke="#36e0c0" stroke-width="2.5" opacity=".8"/>`; svg(`<g filter="url(#rg)">${s}</g>`); },
  },
  dragon: {
    embers(x, y, r, n = 40, up = 1) { seed = 9; let s = ''; for (let i = 0; i < n; i++) { const a = R() * Math.PI * 2, d = R() * r; s += `<circle cx="${x + Math.cos(a) * d}" cy="${y + Math.sin(a) * d * .7 - R() * 80 * up}" r="${1.5 + R() * 3.5}" fill="${R() > .4 ? '#ffb066' : '#ff7a2a'}" opacity="${.5 + R() * .5}"/>`; } svg(s); },
    wave(x, y) { radial('dgw', [[0, '#ffb066', .7], [.5, '#ff7a2a', .35], [1, '#ff7a2a', 0]]); svg(`<ellipse cx="${x}" cy="${y}" rx="260" ry="130" fill="url(#dgw)"/>`); },
    ring(x, y, s = 1) { radial('dgb', [[0, '#ffc070', .0], [.55, '#ff7a2a', .55], [.75, '#ff7a2a', .2], [1, '#ff7a2a', 0]]); svg(`<circle cx="${x}" cy="${y}" r="${150 * s}" fill="url(#dgb)"/>`); },
    claw(a, b, w = 26, n = 3, sp = 34, t = ['#ff7a2a', '#ffb066', '#fff0dc']) { const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len; let s = '';
      for (let k = 0; k < n; k++) { const o = (k - (n - 1) / 2) * sp, x1 = a[0] + nx * o, y1 = a[1] + ny * o, x2 = b[0] + nx * o, y2 = b[1] + ny * o, mx = (x1 + x2) / 2 + nx * 30, my = (y1 + y2) / 2 + ny * 30;
        s += `<path d="M${x1},${y1} Q${mx + nx * w / 2},${my + ny * w / 2} ${x2},${y2} Q${mx - nx * w / 2},${my - ny * w / 2} ${x1},${y1}Z" fill="url(#dgc)"/>`; }
      def('dgc', `<linearGradient id="dgc" x1="0" x2="1"><stop offset="0" stop-color="${t[0]}" stop-opacity="0"/><stop offset=".6" stop-color="${t[1]}"/><stop offset="1" stop-color="${t[2]}"/></linearGradient>`); glow('dgg', t[0], 7); svg(`<g filter="url(#dgg)">${s}</g>`); },
    path(len, t) { SHAPES.dragon.claw([0, 0], [len, 0], 14, 3, 26, t); },
    sparks(x, y) { seed = 4; let s = ''; for (let i = 0; i < 16; i++) { const a = R() * Math.PI * 2, d = 40 + R() * 110; s += `<line x1="${x + Math.cos(a) * 30}" y1="${y + Math.sin(a) * 30}" x2="${x + Math.cos(a) * d}" y2="${y + Math.sin(a) * d}" stroke="${R() > .5 ? '#ffc070' : '#ff7a2a'}" stroke-width="3" stroke-linecap="round"/>`; } svg(s); },
    hit(x, y) { SHAPES.dragon.ring(x, y, .8); SHAPES.dragon.embers(x, y, 128, 50); SHAPES.dragon.sparks(x, y); },
    burnline(w) { def('dgl', `<linearGradient id="dgl" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ffc070" stop-opacity="0"/><stop offset=".5" stop-color="#ff7a2a"/><stop offset="1" stop-color="#ff7a2a" stop-opacity="0"/></linearGradient>`); svg(`<rect x="${-w / 2 - 4}" y="-14" width="${w + 8}" height="24" fill="url(#dgl)"/>`); },
  },
  caster: {
    rings(x, y, r) { glow('cg', '#9b7bff', 5); svg(`<g filter="url(#cg)"><circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#c8beff" stroke-width="3"/><circle cx="${x}" cy="${y}" r="${r * .9}" fill="none" stroke="#9b7bff" stroke-width="1.5"/>${SHAPES.caster.stars(x, y, r)}</g>`); },
    stars(x, y, r) { seed = 6; let s = ''; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; s += star4(x + Math.cos(a) * r * 1.08, y + Math.sin(a) * r * 1.08, 6 + R() * 6, '#fff', .9); } return s; },
    tris(x, y, r) { glow('cg', '#9b7bff', 5); const tri = rot => [0, 1, 2].map(k => { const a = rot + Math.PI / 2 + k * 2 * Math.PI / 3; return [x + Math.cos(a) * r * .82, y + Math.sin(a) * r * .82]; });
      svg(`<g filter="url(#cg)">${[0, Math.PI].map(t => `<polygon points="${tri(t).map(q => q.join(',')).join(' ')}" fill="none" stroke="#8fe0ff" stroke-width="2"/>`).join('')}</g>`); },
    shooting(x, y) { def('cst', `<linearGradient id="cst" x1="0" x2="1"><stop offset="0" stop-color="#8fe0ff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></linearGradient>`); svg(`<path d="M${x - 600},${y - 260} L${x},${y - 120} L${x - 600},${y - 248}Z" fill="url(#cst)"/>${star4(x, y - 120, 22, '#fff')}`); },
    path(len, t) { def('ccm', `<linearGradient id="ccm" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${len}" y2="0"><stop offset="0" stop-color="${t[0]}" stop-opacity="0"/><stop offset="1" stop-color="${t[1]}"/></linearGradient>`); glow('cp', t[0], 6); seed = 8; let s = '';
      for (let i = 0; i < 9; i++) { const k = R() * .9; s += star4(len * k + (R() - .5) * 30, (R() - .5) * 30, 4 + R() * 6, '#fff', .4 + k * .6); }
      svg(`<g filter="url(#cp)">${pad(0, -20, len, 40)}<line x1="0" y1="0" x2="${len}" y2="0" stroke="url(#ccm)" stroke-width="12" stroke-linecap="round"/>${s}</g>`); },
    head(t) { glow('cp', t[0], 6); svg('<circle cx="0" cy="0" r="15" fill="#fff" filter="url(#cp)"/>'); },
    hit(x, y) { glow('cg', '#9b7bff', 5); let s = ''; for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; s += star4(x + Math.cos(a) * 110, y + Math.sin(a) * 95, 12, i % 2 ? '#8fe0ff' : '#fff'); } svg(`<g filter="url(#cg)"><circle cx="${x}" cy="${y}" r="80" fill="none" stroke="#c8beff" stroke-width="3"/>${s}</g>`); },
    dust() { seed = 12; let s = ''; for (let i = 0; i < 70; i++) { const a = R() * Math.PI * 2, d = 50 + R() * 60 + .75 * 90; s += `<circle cx="${Math.cos(a) * d * .8}" cy="${Math.sin(a) * d - .75 * 50}" r="${1 + R() * 2.5}" fill="${R() > .5 ? '#fff' : '#c8beff'}" opacity="${.4 + R() * .6}"/>`; } svg(s); },
    sky(n, x0, w, y0, h, r0, r1, sd) { seed = sd; let s = ''; for (let i = 0; i < n; i++) s += star4(x0 + R() * w, y0 + R() * h, r0 + R() * r1, R() > .5 ? '#fff' : '#c8beff', .45 + R() * .55); svg(s); },
  },
  fiend: {
    crack(d, w = 5, t) { const c = t ? t[0] : '#ff3a2a'; glow('fg', c, 7); svg(`<g filter="url(#fg)"><path d="${d}" fill="none" stroke="${t ? t[0] : '#ff5a32'}" stroke-width="${w + 3}" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${t ? t[2] : '#ffd27a'}" stroke-width="${w * .45}" stroke-linejoin="round"/></g>`); },
    lane(x1, x2, y, dir) { seed = 21; const a = dir > 0 ? x1 : x2, b = dir > 0 ? x2 : x1; SHAPES.fiend.crack(jag(a, y, b, y + (R() - .5) * 8, 30, 9), 6); },
    split(x, y, s = 1) { seed = 22; for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + R() * .5; SHAPES.fiend.crack(jag(x, y, x + Math.cos(a) * 140 * s, y + Math.sin(a) * 120 * s, 7, 11), 4); } },
    pool(x, y, rx, ry, top = .7) { radial('fgp', [[0, '#ffd27a', top], [.4, '#ff3a2a', top - .3], [1, '#ff3a2a', 0]]); svg(`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#fgp)"/>`); },
    path(len, t) { seed = 23; SHAPES.fiend.crack(jag(0, 0, len, 0, 18, 18), 7, t); },
    spray(x, y) { seed = 24; let s = ''; for (let i = 0; i < 18; i++) { const a = -Math.PI / 2 + (R() - .5) * 2.6, d = 60 + R() * 110; s += `<circle cx="${x + Math.cos(a) * d}" cy="${y + Math.sin(a) * d}" r="${3 + R() * 5}" fill="${R() > .5 ? '#ffd27a' : '#ff5a32'}"/>`; } svg(s); },
    hit(x, y) { SHAPES.fiend.pool(x, y, 130, 100, .8); SHAPES.fiend.spray(x, y); },
    floor() { seed = 26; for (let i = 0; i < 7; i++) SHAPES.fiend.crack(jag(200 + R() * 500, 150 + R() * 800, 1300 + R() * 500, 150 + R() * 800, 26, 26), 4 + R() * 4); },
    cold() { seed = 64; for (let i = 0; i < 6; i++) svg(`<path d="${jag(250 + R() * 400, 200 + R() * 600, 1300 + R() * 400, 200 + R() * 600, 24, 22)}" fill="none" stroke="#5a1e1b" stroke-width="6"/>`); },
  },
  light: {
    rays(x, y, r0, r1, n, rot = 0, op = .8, wid = .09) { def('lr', `<radialGradient id="lr" gradientUnits="userSpaceOnUse" cx="${x}" cy="${y}" r="${r1}"><stop offset="0" stop-color="#fff3c4" stop-opacity="1"/><stop offset=".5" stop-color="#f6d77a" stop-opacity=".8"/><stop offset="1" stop-color="#d99a1e" stop-opacity="0"/></radialGradient>`);
      let s = ''; for (let i = 0; i < n; i++) { const a = rot + i / n * Math.PI * 2; s += `<polygon points="${x + Math.cos(a - wid) * r0},${y + Math.sin(a - wid) * r0} ${x + Math.cos(a) * r1},${y + Math.sin(a) * r1} ${x + Math.cos(a + wid) * r0},${y + Math.sin(a + wid) * r0}" fill="url(#lr)"/>`; } svg(`<g opacity="${op}">${s}</g>`); },
    halo(x, y, s = 1) { svg(`<circle cx="${x}" cy="${y}" r="${96 * s}" fill="none" stroke="#d99a1e" stroke-width="3"/><circle cx="${x}" cy="${y}" r="${104 * s}" fill="none" stroke="#f6d77a" stroke-width="2"/>`); },
    path(len, t) { def('ll', `<linearGradient id="ll" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${len}" y2="0"><stop offset="0" stop-color="${t[0]}" stop-opacity="0"/><stop offset=".7" stop-color="${t[1]}"/><stop offset="1" stop-color="${t[2]}"/></linearGradient>`);
      svg(`<polygon points="0,3 ${len},12 ${len + 30},0 ${len},-12 0,-3" fill="url(#ll)" stroke="${t[0]}" stroke-width="1"/>`); },
    hit(x, y) { SHAPES.light.rays(x, y, 20, 150, 8, Math.PI / 8, .9, .12); svg(star4(x, y, 90, '#fffaf0') + star4(x, y, 50, '#f6d77a')); },
    motes() { seed = 31; let s = ''; for (let i = 0; i < 40; i++) { const a = R() * Math.PI * 2, d = 30 + R() * 50 + .75 * 80; s += star4(Math.cos(a) * d * .8, Math.sin(a) * d - .75 * 60, 3 + R() * 5, R() > .5 ? '#d99a1e' : '#b8862a', .5 + R() * .5); } svg(s); },
  },
  dark: {
    ink(d, op = 1) { def('dko', `<filter id="dko" ${FR()}><feGaussianBlur in="SourceAlpha" stdDeviation="14" result="b"/><feFlood flood-color="#9a5cff" flood-opacity=".75"/><feComposite in2="b" operator="in" result="g"/><feComposite in="g" in2="SourceAlpha" operator="out" result="o"/><feMerge><feMergeNode in="o"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`);
      svg(`<path d="${d}" fill="#07050c" fill-opacity="${.92 * op}" stroke="#aa78ff" stroke-width="2" stroke-opacity="${op}" filter="url(#dko)"/>`); },
    swirl(x, y, r, turns = 2.2, op = 1, w = 3) { let d = ''; for (let t = 0; t <= 1.001; t += .02) { const a = t * turns * Math.PI * 2, rr = r * (1 - t); d += (t ? ' L' : 'M') + (x + Math.cos(a) * rr) + ',' + (y + Math.sin(a) * rr * .8); } glow('dkg', '#9a5cff', 5); svg(`<path d="${d}" fill="none" stroke="#c4a6ff" stroke-width="${w}" opacity="${op}" filter="url(#dkg)"/>`); },
    flood(x, y, dir = 1) { seed = 41; for (let i = 0; i < 5; i++) SHAPES.dark.ink(blob(x - dir * i * 170, y + (R() - .5) * 60, 150 - i * 18, 16, .4), 1 - i * .16); },
    path(len, t) { let d = ''; for (let k = 0; k <= 1.001; k += .04) d += (k ? ' L' : 'M') + (len * k) + ',' + (Math.sin(k * 9) * 26 * (1 - k * .5)); glow('dkp', t[0], 6);
      svg(`<path d="${d}" fill="none" stroke="#07050c" stroke-width="18" stroke-linecap="round" filter="url(#dkp)"/><path d="${d}" fill="none" stroke="${t[0]}" stroke-width="3" stroke-linecap="round"/>`); },
    hit(x, y) { seed = 43; for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, d = 60 + R() * 60; SHAPES.dark.ink(blob(x + Math.cos(a) * d, y + Math.sin(a) * d * .8, 18 + R() * 22, 9, .5), .95); } SHAPES.dark.ink(blob(x, y, 70, 14, .5), .7); },
    smoke() { seed = 44; for (let i = 0; i < 6; i++) { const a = R() * Math.PI * 2, d = 40 + .75 * 30; SHAPES.dark.ink(blob(Math.cos(a) * d, Math.sin(a) * d, 30 + R() * 20, 10, .5), .55 + .75 * .3); } },
  },
};

/* Rift of Chaos (Zack, 2026-12-27: "no more purple blobs or squiggly lines"): its own drawings, no longer the Dark board's ink and swirls. Everything is
   the board's one seam of warm light: straight, thin, soft at the ends. */
SHAPES.rift = {
  seam(x1, x2, y, k = 1) { const m = (x1 + x2) / 2, w = (x2 - x1) / 2; radial('rfs', [[0, '#ffe9bd', .6], [.6, '#ffd580', .4], [1, '#ffd580', 0]]); def('rfl', `<linearGradient id="rfl" x1="0" x2="1"><stop offset="0" stop-color="#ffd580" stop-opacity="0"/><stop offset=".14" stop-color="#ffe3a6" stop-opacity=".95"/><stop offset=".5" stop-color="#fffaf0"/><stop offset=".86" stop-color="#ffd580" stop-opacity=".9"/><stop offset="1" stop-color="#ffd580" stop-opacity="0"/></linearGradient>`);
    svg(`<ellipse cx="${m}" cy="${y}" rx="${w}" ry="${34 * k}" fill="url(#rfs)"/><rect x="${x1}" y="${y - 1.6 * k}" width="${x2 - x1}" height="${3.2 * k}" fill="url(#rfl)"/>`); },
  glow(x, y, rx, ry, a = .5) { radial('rfg', [[0, '#ffe9bd', a], [.4, '#ffd580', a * .45], [1, '#ffd580', 0]]); svg(`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#rfg)"/>`); },
  ring(x, y, r, w = 2.5, a = .9) { svg(`<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#ffd580" stroke-width="${w * 4}" opacity="${a * .16}"/><circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#ffe9bd" stroke-width="${w}" opacity="${a}"/>`); },
  path(len, t) { def('rfp', `<linearGradient id="rfp" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${len}" y2="0"><stop offset="0" stop-color="${t[0]}" stop-opacity="0"/><stop offset=".6" stop-color="${t[1]}" stop-opacity=".75"/><stop offset="1" stop-color="${t[2]}"/></linearGradient>`);
    svg(`<polygon points="0,0 ${len},-13 ${len + 16},0 ${len},13" fill="url(#rfp)" opacity=".22"/><polygon points="0,0 ${len},-3.5 ${len + 12},0 ${len},3.5" fill="url(#rfp)"/>`); },
  hit(x, y) { SHAPES.rift.glow(x, y, 130, 110, .7); SHAPES.rift.ring(x, y, 92, 2, .7); svg(star4(x, y, 74, '#fffaf0', .95)); },
  glints() { seed = 45; let s = ''; for (let i = 0; i < 14; i++) s += star4((R() - .5) * 170, (R() - .5) * 200, 3 + R() * 4, R() > .5 ? '#fffaf0' : '#ffd580', .5 + R() * .4); svg(s); },
};

/* ---------- the attribute and type boards (2026-12-15): Water, Wind, Earth, Fire, Zombie, Machine, Warrior, Beast ----------
   One set of moves (kit* below), each board with its own drawings. A kit: c its colors [main, light, hot]; u its small loose piece (a unit
   shape) and fall, which way those drift; round(s) the light round a zone, drawn at (0,0) for a 112-wide card; lane() the light along a line
   (the center line, and an attack in the streak's own colors); mark() what a hit adds; from how the round light turns in; cell the meter's piece */
const U = { drop: 'M0,-1.7C.3,-.9 1,-.3 1,.3A1,1 0 1 1 -1,.3C-1,-.3 -.3,-.9 0,-1.7Z', leaf: 'M-1.3,0Q0,-.8 1.3,0Q0,.5 -1.3,0Z', stone: 'M-.9,.2L-.4,-.8L.5,-.7L1,.1L.4,.8L-.5,.7Z', tongue: 'M.1,-1.7C.2,-.9 .9,-.4 .7,.4C.5,1 -.5,1 -.7,.4C-.8,-.1 -.3,-.4 -.3,-.9C-.1,-.7 .1,-1 .1,-1.7Z',
  soul: 'M0,-1.5C.5,-.9 .5,-.5 .3,0C.1,.5 .3,.9 .6,1.3C-.2,1.1 -.5,.5 -.3,-.1C-.1,-.6 -.2,-1 0,-1.5Z', nut: 'M-1,0L-.5,-.87L.5,-.87L1,0L.5,.87L-.5,.87Z', shard: 'M0,-1.4L.3,0L0,1.4L-.3,0Z', grass: 'M-.2,1.1Q-.15,-.3 .55,-1.4Q.3,-.2 .2,1.1Z', tomb: 'M-.75,1V-.3A.75,.75 0 0 1 .75,-.3V1Z', flag: 'M-.75,-1.1H.75V1.1L0,.55L-.75,1.1Z', fang: 'M-.7,-1.1Q.2,-1.2 .8,-.9Q.6,.6 -.4,1.3Q.1,0 -.7,-1.1Z' };
const bit = (u, x, y, r, col, op = 1, rot = 0) => `<path d="${U[u]}" transform="translate(${x},${y}) rotate(${rot}) scale(${r})" fill="${col}" opacity="${op}"/>`;
const bits = (S, n, x, y, w, h, r0, r1, sd) => { seed = sd; let s = ''; for (let i = 0; i < n; i++) s += bit(S.u, x + (R() - .5) * w, y + (R() - .5) * h, r0 + R() * r1, S.c[R() > .55 ? 1 : 0], .45 + R() * .5, S.turn ? R() * S.turn - S.turn / 2 : 0); svg(s); };
const wave = (x1, x2, y, amp, len, ph = 0) => { let d = ''; for (let x = x1; x <= x2 + 1; x += 16) d += (d ? 'L' : 'M') + Math.min(x, x2) + ',' + (y + Math.sin(x / len + ph) * amp); return d; };
const line0 = (d, col, w, op = 1) => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity="${op}"/>`;
// a long blade or tear: pointed at both ends, thickest at `at` of the way along
const tear = (x1, y1, x2, y2, w, bow = 0, at = .6) => { const dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, mx = x1 + dx * at + nx * bow, my = y1 + dy * at + ny * bow; return `M${x1},${y1}Q${mx + nx * w},${my + ny * w} ${x2},${y2}Q${mx - nx * w},${my - ny * w} ${x1},${y1}Z`; };
const around = (n, fn) => { let s = ''; for (let i = 0; i < n; i++) s += fn(i / n * Math.PI * 2, i); return s; };
const lit = (col, s, sd = 6) => { glow('kg', col, sd); svg(`<g filter="url(#kg)">${s}</g>`); };
const haze = (x, y, rx, ry, col, op) => { const id = 'kh' + Math.round(op * 100); radial(id, [[0, col, op], [.5, col, op * .6], [1, col, 0]]); return `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#${id})"/>`; };
const KIT = {
  water: { c: ['#3ab8ff', '#8fe4ff', '#eafaff'], u: 'drop', fall: [0, 46], from: 'scale(.3)', cell: 'drop',
    round(w) { lit('#3ab8ff', [[92, 5, 1], [114, 3.5, .75], [138, 2, .45]].map(([r, a, o]) => `<circle r="${r}" fill="none" stroke="#8fe4ff" stroke-width="${w(a)}" opacity="${o}"/>`).join('') + around(8, a => bit('drop', Math.cos(a + .3) * 126, Math.sin(a + .3) * 126, 6, '#eafaff', .9))); },
    lane(x1, x2, y, t, k) { lit(t[0], pad(x1, y - 50 * k, x2 - x1, 100 * k) + line0(wave(x1, x2, y, 13 * k, 42 * k), t[1], 6 * k) + line0(wave(x1, x2, y + 12 * k, 10 * k, 58 * k, 2), t[0], 4 * k, .85) + line0(wave(x1, x2, y - 12 * k, 8 * k, 50 * k, 4), t[2], 2 * k, .8)); },
    mark() { svg('<circle r="64" fill="none" stroke="#eafaff" stroke-width="6" opacity=".9"/><circle r="104" fill="none" stroke="#8fe4ff" stroke-width="3" opacity=".7"/>'); } },
  wind: { c: ['#2fae78', '#57c795', '#ffffff'], u: 'leaf', turn: 120, fall: [130, -20], from: 'rotate(-110deg) scale(.6)', cell: 'leaf',
    round(w) { lit('#8fe0bc', around(5, (a, i) => { const r = 96 + (i % 2) * 22, e = a + 1.35, p = v => `${Math.cos(v) * r},${Math.sin(v) * r}`, q = r * .78; return line0(`M${p(a)}A${r},${r} 0 0 1 ${p(e)}q${Math.cos(e + 2) * 24},${Math.sin(e + 2) * 24} ${-Math.cos(e) * (r - q)},${-Math.sin(e) * (r - q)}`, i % 2 ? '#57c795' : '#2fae78', w(5), .9); }) + around(6, a => bit('leaf', Math.cos(a + .6) * 134, Math.sin(a + .6) * 134, 8, '#2a9c6c', .9, a * 57 + 120)), 4); },
    lane(x1, x2, y, t, k) { const L0 = x2 - x1; lit(t[1], pad(x1, y - 60 * k, L0, 120 * k) + [[0, 1, 0, 6], [.1, .82, -20, 4], [.22, .94, 20, 4], [.05, .55, 34, 3], [.4, .99, -34, 3]].map(([a, b, dy, w], i) => { const u = x1 + L0 * a, v = x1 + L0 * b - 24 * k, Y = y + dy * k; return line0(`M${u},${Y}C${u + (v - u) * .35},${Y - 12 * k} ${u + (v - u) * .6},${Y + 10 * k} ${v},${Y}q${22 * k},${-2 * k} ${18 * k},${-16 * k}q${-6 * k},${-9 * k} ${-14 * k},${-1 * k}`, i % 2 ? t[1] : t[0], w * k, .9); }).join(''), 4); },
    mark() { svg(around(8, (a, i) => line0(`M${Math.cos(a) * 44},${Math.sin(a) * 44}Q${Math.cos(a + .35) * 96},${Math.sin(a + .35) * 96} ${Math.cos(a + .3) * 138},${Math.sin(a + .3) * 138}`, i % 2 ? '#57c795' : '#2fae78', 6, .9))); } },
  earth: { c: ['#d8964c', '#f0c48a', '#fff1da'], u: 'stone', turn: 360, fall: [0, 60], from: 'scale(.5)', cell: 'stone',
    round() { svg(haze(0, 0, 178, 150, '#d8964c', .7)); seed = 81; lit('#d8964c', around(7, a => line0(jag(Math.cos(a) * 60, Math.sin(a) * 70, Math.cos(a) * 146, Math.sin(a) * 146, 6, 9), '#f0c48a', 3)), 4); svg(around(13, (a, i) => bit('stone', Math.cos(a) * (112 + i % 3 * 10), Math.sin(a) * (116 + i % 3 * 8), 13 + i % 4 * 4, ['#6b4c2c', '#8a6338', '#54402a'][i % 3], 1, i * 67) + bit('stone', Math.cos(a) * (112 + i % 3 * 10) - 2, Math.sin(a) * (116 + i % 3 * 8) - 3, 8 + i % 4 * 3, '#c08f58', .75, i * 67))); },
    lane(x1, x2, y, t, k) { const n = Math.max(6, Math.round((x2 - x1) / (46 * k))); seed = 82; const d = jag(x1, y, x2, y, n, 13 * k); lit(t[0], pad(x1, y - 50 * k, x2 - x1, 100 * k) + line0(d, t[0], 13 * k) + line0(d, '#1a110a', 7 * k) + line0(d, t[2], 2 * k), 6); let s = ''; for (let i = 0; i < n; i++) s += bit('stone', x1 + R() * (x2 - x1), y + (R() - .5) * 70 * k, (4 + R() * 9) * k, R() > .5 ? '#a67a48' : '#6b4c2c', 1, R() * 360); svg(s); },
    mark() { svg(haze(0, 0, 150, 110, '#f0c48a', .8)); } },
  fire: { c: ['#ff6a2a', '#ffa040', '#fff0c8'], u: 'tongue', turn: 40, fall: [0, -70], from: 'scale(.45)', cell: 'tongue',
    round() { svg(haze(0, 0, 178, 178, '#ff6a2a', .5)); seed = 80; lit('#ff6a2a', around(24, (a, i) => { const x = Math.cos(a), y = Math.sin(a), r = 15 + (y + 1) * 7 + R() * 9, q = x * 34, X = x * 108, Y = y * 112 - r * .5; return bit('tongue', X, Y, r, i % 3 ? '#ff6a2a' : '#ff8a3a', .95, q) + bit('tongue', X, Y + r * .35, r * .5, '#ffd27a', .95, q); }), 5); },   // flames lick upward all the way round, taller at the foot
    lane(x1, x2, y, t, k) { seed = 83; let s = pad(x1, y - 60 * k, x2 - x1, 90 * k) + `<rect x="${x1}" y="${y - 3 * k}" width="${x2 - x1}" height="${7 * k}" rx="${3 * k}" fill="${t[1]}"/>`; for (let x = x1 + 12 * k; x < x2 - 8 * k; x += 24 * k) { const r = (11 + R() * 13) * k; s += bit('tongue', x, y - r * .7, r, t[0], .95, (R() - .5) * 24) + bit('tongue', x, y - r * .4, r * .52, t[2], .95); } lit(t[0], s, 5); },
    mark() { svg(haze(0, 0, 120, 120, '#ffd27a', .9)); },
    embers(x, y, r, n) { bits(KIT.fire, n, x, y, r * 1.8, r * 1.8, 3, 5, 84); }, burnline(w) { SHAPES.dragon.burnline(w); let s = ''; for (let i = 0; i < 7; i++) s += bit('tongue', -w / 2 + i * w / 6, -8, 9 + i % 3 * 3, i % 2 ? '#ffa040' : '#ff6a2a'); svg(s); } },
  zombie: { c: ['#8fd46a', '#c8f0a0', '#f2ffe0'], u: 'soul', turn: 30, fall: [0, -60], from: 'scale(.6)', cell: 'tomb',
    round(w) { svg(around(9, (a, i) => haze(Math.cos(a) * 92, Math.sin(a) * 96, 74, 58, '#6fb24c', .5 + i % 2 * .12))); lit('#8fd46a', around(7, (a, i) => { const x = Math.cos(a) * 104, y = Math.sin(a) * 108; return line0(`M${x},${y + 34}q${i % 2 ? 20 : -20},-22 0,-42t${i % 2 ? 6 : -6},-34`, '#c8f0a0', w(3.5), .85); }), 5); },
    lane(x1, x2, y, t, k) { seed = 85; let s = ''; for (let x = x1 + 40 * k; x < x2; x += 62 * k) s += haze(x, y + (R() - .5) * 16 * k, 78 * k, 34 * k, t[0], .6); svg(s); let q = pad(x1, y - 60 * k, x2 - x1, 100 * k) + line0(wave(x1, x2, y, 7 * k, 34 * k), t[1], 4 * k); for (let x = x1 + 50 * k; x < x2 - 20; x += 94 * k) q += line0(`M${x},${y}q${12 * k},${-14 * k} 0,${-28 * k}t${5 * k},${-22 * k}`, t[1], 3 * k, .8); lit(t[0], q, 5); },
    mark() { svg(haze(0, 0, 140, 110, '#8fd46a', .8)); lit('#8fd46a', [-42, -14, 14, 42].map((x, i) => `<path d="${tear(x - 26, -88 + i % 2 * 12, x + 22, 84 - i % 3 * 10, 9, 10)}" fill="#f2ffe0"/>`).join('')); } },
  machine: { c: ['#ffb02e', '#ffd680', '#fff6df'], u: 'nut', turn: 60, fall: [0, 40], from: 'rotate(-75deg) scale(.8)', cell: 'nut',
    round(w) { let d = ''; const n = 14; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, h = Math.PI / n; [[a - h * .95, 108], [a - h * .5, 108], [a - h * .35, 128], [a + h * .35, 128], [a + h * .5, 108]].forEach(([v, r]) => { d += (d ? 'L' : 'M') + Math.cos(v) * r + ',' + Math.sin(v) * r; }); }
      lit('#ffb02e', `<path d="${d}Z" fill="none" stroke="#ffb02e" stroke-width="${w(4)}" stroke-linejoin="round"/><circle r="96" fill="none" stroke="#ffd680" stroke-width="${w(2)}" stroke-dasharray="10 8"/>` + around(6, a => `<circle cx="${Math.cos(a + .5) * 103}" cy="${Math.sin(a + .5) * 103}" r="4" fill="#fff6df"/>`), 5); },
    lane(x1, x2, y, t, k) { const n = Math.max(2, Math.round((x2 - x1) / (170 * k))), st = (x2 - x1) / n; let s = pad(x1, y - 60 * k, x2 - x1, 120 * k) + line0(`M${x1},${y}H${x2}`, t[0], 6 * k); for (let i = 0; i < n; i++) { const x = x1 + st * (i + .2), g = i % 2 ? 1 : -1, e = x + st * .62; s += line0(`M${x},${y}l${20 * k},${g * 20 * k}H${e}l${12 * k},${g * 12 * k}`, t[1], 3 * k) + `<circle cx="${e + 12 * k}" cy="${y + g * 32 * k}" r="${5 * k}" fill="${t[2]}"/><circle cx="${x}" cy="${y}" r="${5 * k}" fill="${t[2]}"/>`; } lit(t[0], s, 5); },
    mark() { seed = 86; lit('#ffb02e', around(9, a => line0(`M${Math.cos(a) * 26},${Math.sin(a) * 26}L${Math.cos(a + .12) * 78},${Math.sin(a + .12) * 78}L${Math.cos(a - .06) * (110 + R() * 40)},${Math.sin(a - .06) * (110 + R() * 40)}`, R() > .5 ? '#fff6df' : '#ffd680', 4)), 5); svg(haze(0, 0, 70, 70, '#fff6df', .95)); } },
  warrior: { c: ['#e0483a', '#ffb060', '#ffe9cf'], u: 'shard', turn: 180, fall: [0, 36], from: 'scale(1.5)', cell: 'flag',
    round(w) { const sh = s => `M0,${-124 * s}C${40 * s},${-108 * s} ${74 * s},${-104 * s} ${98 * s},${-106 * s}C${104 * s},${10 * s} ${78 * s},${92 * s} 0,${140 * s}C${-78 * s},${92 * s} ${-104 * s},${10 * s} ${-98 * s},${-106 * s}C${-74 * s},${-104 * s} ${-40 * s},${-108 * s} 0,${-124 * s}Z`;
      lit('#e0483a', [1, -1].map(g => `<path d="${tear(-146 * g, 138, 146 * g, -146, 12, 0, .3)}" fill="#ffe9cf"/><path d="M${-118 * g - 16},${110 - 16 * g}L${-118 * g + 16},${110 + 16 * g}" stroke="#ffb060" stroke-width="9" stroke-linecap="round"/>`).join('') + `<path d="${sh(1)}" fill="none" stroke="#e0483a" stroke-width="${w(7)}"/><path d="${sh(.91)}" fill="none" stroke="#ffb060" stroke-width="${w(2.5)}"/>`, 5); },
    lane(x1, x2, y, t, k) { lit(t[0], pad(x1, y - 50 * k, x2 - x1, 100 * k) + `<path d="${tear(x1, y, x2, y, 44 * k, 0, .72)}" fill="${t[0]}" opacity=".75"/><path d="${tear(x1 + (x2 - x1) * .08, y, x2, y, 22 * k, 0, .78)}" fill="${t[2]}"/>` + line0(`M${x1 + (x2 - x1) * .12},${y - 26 * k}H${x1 + (x2 - x1) * .7}`, t[1], 2.5 * k, .8) + line0(`M${x1 + (x2 - x1) * .25},${y + 26 * k}H${x1 + (x2 - x1) * .8}`, t[1], 2.5 * k, .8), 6); },
    mark() { lit('#e0483a', [1, -1].map(g => `<path d="${tear(-140 * g, -120, 140 * g, 120, 24, 14 * g, .55)}" fill="#e0483a"/><path d="${tear(-130 * g, -112, 130 * g, 112, 11, 14 * g, .55)}" fill="#ffe9cf"/>`).join('')); } },
  beast: { c: ['#e8a23c', '#ffd080', '#fff2d4'], u: 'grass', turn: 70, fall: [70, 20], from: 'scale(.6) rotate(-12deg)', cell: 'fang',
    round() { svg(haze(0, 0, 165, 165, '#e8a23c', .4)); svg(around(26, (a, i) => bit('grass', Math.cos(a) * 112, Math.sin(a) * 116, 22 + i % 3 * 6, ['#7c8f34', '#a3a13c', '#5f7a2e'][i % 3], .95, a * 57.3 + 90 + (i % 2 ? 12 : -14)))); lit('#e8a23c', [-58, 0, 58].map(o => `<path d="${tear(-118 + o, -150 + Math.abs(o) * .2, 58 + o, 150 - Math.abs(o) * .2, 13, 26)}" fill="#ffd080"/>`).join(''), 5); },
    lane(x1, x2, y, t, k) { lit(t[0], pad(x1, y - 60 * k, x2 - x1, 120 * k) + [[-26, .05, .93, 20], [0, 0, 1, 26], [26, .09, .96, 20]].map(([dy, a, b, w]) => { const u = x1 + (x2 - x1) * a, v = x1 + (x2 - x1) * b; return `<path d="${tear(u, y + dy * k, v, y + dy * k, w * k, -12 * k, .66)}" fill="${t[1]}"/><path d="${tear(u, y + dy * k, v, y + dy * k, w * k * .4, -12 * k, .7)}" fill="${t[2]}"/>`; }).join(''), 6); },
    mark() { lit('#e8a23c', [-52, 0, 52].map(o => `<path d="${tear(84 + o, -122, -74 + o, 122, 20, 24)}" fill="#ffd080"/><path d="${tear(84 + o, -122, -74 + o, 122, 8, 24)}" fill="#fff2d4"/>`).join('')); } },
};
for (const [id, k] of Object.entries(KIT)) SHAPES[id] = Object.assign(k, { kit: true,
  path(len, t) { k.lane(0, len, 0, t, .85); },
  hit() { bits(k, 34, 0, 0, 250, 230, 5, 7, 87); k.mark(); } });

/* ---------- moving things ---------- */
const E_OUT = 'cubic-bezier(.2,.7,.25,1)', E_IN = 'cubic-bezier(.5,0,.8,.4)', E_IO = 'cubic-bezier(.45,0,.4,1)';
// el.animate with the mock-up's milliseconds: frames, how long, when it starts
// the ease-out is for the way in (the first step) only, so a hold in the middle lasts as long as its frames say
function go(e, kf, ms, at = 0, easing = E_OUT) { const k = K(); if (kf.length > 2 && easing === E_OUT) { kf = kf.map((f, i) => f.easing ? f : { ...f, easing: i ? 'linear' : E_OUT }); easing = 'linear'; } // every animated piece gets its own GPU layer, so phones move a finished picture instead of redrawing the drawing (glows included) every frame (Zack, 2026-12-15: "the animations arent as smooth on mobile")
  if (!MOBILE) { if (!e.style.willChange) e.style.willChange = 'transform, opacity'; return e.animate(kf, { duration: Math.max(1, ms * k), delay: at * k, easing, fill: 'both' }); }
  /* phones (iPhone crashes since v828, 2026-12-16): no will-change, and a piece waiting for its turn holds its first frame as a plain style, not a
     running animation, so it gets no graphics layer until it moves (every piece of an effect used to hold one from the start) */
  if (at > 0) for (const [p, v] of Object.entries(kf[0])) if (p !== 'offset' && p !== 'easing' && p !== 'composite') e.style[p] = v;
  return e.animate(kf, { duration: Math.max(1, ms * k), delay: at * k, easing, fill: 'forwards' }); }
const box = (css, cls = '', html = '') => { const d = document.createElement('div'); d.className = 'bfb' + (cls ? ' ' + cls.trim().split(/\s+/).map(c => 'bf-' + c).join(' ') : ''); d.style.cssText = css; d.innerHTML = html; return d; };
const put = (p, ...es) => { for (const e of es) if (e) p.appendChild(e); return es[0]; };
const gone = (e, ms) => setTimeout(() => e.remove(), ms * K() + 30);
const fade = (e, kf, ms, at, ez) => go(e, kf.map(o => ({ opacity: o })), ms, at, ez || 'linear');
/* a window over a still picture. b: the window, node: a picture drawn for that same box. Reveals from the side in `dir` (r: left to right, l, d: top
   to bottom, u); .to(from, to, ms, at): how much shows, 0 to 1, and on to 2 as it drains away the same way */
function wipe(b, node, dir = 'r') {
  const o = box(`left:${b[0]}px;top:${b[1]}px;width:${b[2]}px;height:${b[3]}px;overflow:hidden`, 'w'), n = box('inset:0', 'w'), sg = dir === 'r' || dir === 'd' ? 1 : -1, X = dir === 'r' || dir === 'l', len = X ? b[2] : b[3];
  if (node.classList.contains('bfs')) { node.style.left = node.style.top = '0'; } n.appendChild(node); o.appendChild(n);
  const tf = c => { const v = (c - 1) * len * sg; return X ? [`translate(${v}px,0)`, `translate(${-v}px,0)`] : [`translate(0,${v}px)`, `translate(0,${-v}px)`]; };
  o.to = (a, z, ms, at = 0, ez = 'linear') => { const p = tf(a), q = tf(z); go(o, [{ transform: p[0] }, { transform: q[0] }], ms, at, ez); go(n, [{ transform: p[1] }, { transform: q[1] }], ms, at, ez); return o; };
  return o;
}
// a circle that draws itself clockwise from 3 o'clock: each half is a still window with a half-turn window inside it
function sweepRound(x, y, r, draw, ms, at = 0) {
  const g = box('left:0;top:0'), h = r + 24;
  [0, 1].forEach(i => { const top = i ? y - h : y, half = box(`left:${x - h}px;top:${top}px;width:${2 * h}px;height:${h}px;overflow:hidden`, 'w'), org = i ? `${h}px ${h}px` : `${h}px 0px`;
    const turn = box(`inset:0;overflow:hidden;transform-origin:${org}`, 'w'), back = box(`inset:0;transform-origin:${org}`, 'w'), p = pic([x - h, top, 2 * h, h], draw); p.style.left = p.style.top = '0';
    back.appendChild(p); turn.appendChild(back); half.appendChild(turn); g.appendChild(half);
    go(turn, [{ transform: 'rotate(-180deg)' }, { transform: 'rotate(0deg)' }], ms / 2, at + i * ms / 2, 'linear'); go(back, [{ transform: 'rotate(180deg)' }, { transform: 'rotate(0deg)' }], ms / 2, at + i * ms / 2, 'linear'); });
  return g;
}
// light running round a carved box: its four sides one after the other, clockwise from the top left
function runRound(x, y, w, h, rx, ms, at = 0) {
  const g = box('left:0;top:0'), m = 30, tot = 2 * (w + h), b = [[x - w - m, y - h - m, 2 * w + m, 2 * m, 'r', w], [x + w - m, y - h - m, 2 * m, 2 * h + m, 'd', h], [x - w + m, y + h - m, 2 * w, 2 * m, 'l', w], [x - w - m, y - h + m, 2 * m, 2 * h, 'u', h]];
  // the windows meet edge to edge, so no stretch of the glow is drawn twice
  b[0] = [x - w - m, y - h - m, 2 * w, 2 * m, 'r', w]; b[1] = [x + w - m, y - h - m, 2 * m, 2 * h, 'd', h]; b[2] = [x - w + m, y + h - m, 2 * w, 2 * m, 'l', w]; b[3] = [x - w - m, y - h + m, 2 * m, 2 * h, 'u', h];
  let t = at; for (const [bx, by, bw, bh, d, side] of b) { const dur = ms * side / tot, v = wipe([bx, by, bw, bh], pic([bx, by, bw, bh], () => SHAPES.rune.box(x, y, w, h, rx)), d); v.to(0, 1, dur, t); t += dur; g.appendChild(v); }
  return g;
}

/* ---------- where things sit ----------
   Plates and full-screen art go in a root over the duel (root). Anything on a card or between cards goes in the camera layer (#bfCam), which
   pushes in and out with the table, so it stays on its card. */
export const CAMSEL = '#bfCam';
let camT = { transform: '', origin: '' };
export function camSync(tf, org) { camT = { transform: tf, origin: org }; for (const c of document.querySelectorAll('#bfCam, .bf-camx')) { c.style.transformOrigin = org; c.style.transform = tf; } }
export function cam() { let c = document.getElementById('bfCam'); if (!c) { c = box('inset:0', 'cam'); c.id = 'bfCam'; c.style.transform = camT.transform; c.style.transformOrigin = camT.origin; L.prepend(c); } return c; }
function root(cls) { const d = box('inset:0', 'root ' + cls); L.appendChild(d); return d; }
const pitch = () => { const a = T.project(T.slot(1, 'm', 1)), b = T.project(T.slot(1, 'm', 2)); return Math.abs(b.x - a.x); };
// the web drawing's 1920x1080 space laid over the board: as drawn on computers, shrunk to the phone's zones on phones; `native` is the phone's own 390-wide drawing
function scene(p, o = {}) { const y = midY(); const d = box(''); put(p, d);
  d.style.cssText = !MOBILE ? `left:${SX()}px;top:${y - 460}px` : o.native ? `left:0;top:${y - 377}px` : `left:0;top:0;transform-origin:0 0;transform:translate(195px,${y}px) scale(${pitch() / 142}) translate(-960px,-460px)`; return d; }
const dimBox = (p, a) => put(p, box(`inset:0;background:${LIGHT() ? `rgba(60,44,18,${a * .6})` : `rgba(4,3,6,${a})`}`, 'dim'));
const scr = (u, edge) => T.cardScreen(u, edge) || null;
// a card as it lies on the screen: its middle, its size against the drawing's 112-wide card, and how far it is turned
export function cardAt(u) { const c = T.cards.get(u); if (!c) return null; const p = T.cardScreen(u), v = c.g.position.clone(); v.x += T.CW / 2; const q = T.project(v); return { ...p, z: Math.abs(q.x - p.x) * 2 / CW * (c.g.scale.x || 1), rot: -(c.g.rotation.y || 0) * 180 / Math.PI }; }
export const spot = (p, a, rot) => put(p, box(`left:${a.x}px;top:${a.y}px;transform:${rot && a.rot ? `rotate(${a.rot}deg) ` : ''}scale(${a.z})`));   // drawings round (0,0), at the card's size

// the light lies on the mat, so the card covers it: the card's own outline (as the camera sees it) is cut out of everything put in here
function under(g, u, a) { const c = T.cards.get(u), m = put(g, box('left:0;top:0')); if (!c) return m; const r = c.g.rotation.y || 0, k = c.g.scale.x || 1, w = T.CW / 2 * k, h = T.CW * 614 / 421 / 2 * k;
  const q = [[-w, -h], [w, -h], [w, h], [-w, h], [-w, -h]].map(([x, z]) => { const v = c.g.position.clone(); v.x += x * Math.cos(r) + z * Math.sin(r); v.z += z * Math.cos(r) - x * Math.sin(r); const s = T.project(v); return `${((s.x - a.x) / a.z).toFixed(1)}px ${((s.y - a.y) / a.z).toFixed(1)}px`; });
  m.style.clipPath = `polygon(evenodd,-3000px -3000px,3000px -3000px,3000px 3000px,-3000px 3000px,-3000px -3000px,${q.join(',')})`; return m; }

/* ---------- plates in the board's material ---------- */
const ICO = { play: '<path d="M6 3.5 20 12 6 20.5z" fill="currentColor"/>', stop: '<rect x="5" y="5" width="14" height="14" rx="1.5" fill="currentColor"/>', rec: '<circle cx="12" cy="12" r="8" fill="currentColor"/>', eject: '<path d="M12 4 21 15H3z" fill="currentColor"/><rect x="3" y="17.5" width="18" height="3" rx="1" fill="currentColor"/>',
  pause: '<rect x="5" y="4" width="5" height="16" rx="1" fill="currentColor"/><rect x="14" y="4" width="5" height="16" rx="1" fill="currentColor"/>', play2: '<path d="M3 4.5 12 12 3 19.5zM12 4.5 21 12 12 19.5z" fill="currentColor"/>' };
function meter(cur, w, s) {
  const bd = BD(), LT = bd === 'light', kit = KIT[bd], off = LIGHT() ? 'rgba(60,40,10,.18)' : 'rgba(255,255,255,.14)', tight = !!kit || ['caster', 'light', 'dark', 'rift'].includes(bd);
  const cell = i => { const st = i < cur ? 'on' : i === cur ? 'cur' : 'off', c = st === 'off' ? off : 'var(--k-acc)', op = st === 'on' ? .75 : 1;
    if (kit) return `<svg viewBox="-1.8 -1.9 3.6 3.6" style="width:${24 * s}px;height:${24 * s}px;flex:none"><path d="${U[kit.cell]}" fill="${st === 'off' ? off : st === 'cur' ? (LIGHT() ? '#1f7f58' : kit.c[2]) : kit.c[0]}" opacity="${st === 'on' ? .8 : 1}" transform="scale(${st === 'cur' ? 1 : .8})"/></svg>`;
    if (bd === 'rewind') return `<i style="flex:1;height:${8 * s}px;border-radius:2px;background:${st === 'off' ? off : st === 'cur' ? '#ff5b1f' : '#f59e0b'}"></i>`;
    if (bd === 'rune') return `<i style="flex:1;height:${8 * s}px;background:${c};opacity:${op};clip-path:polygon(0 50%,12% 0,88% 0,100% 50%,88% 100%,12% 100%)"></i>`;
    if (bd === 'dragon') return `<i style="flex:1;height:${12 * s}px;background:${c};opacity:${op};border-radius:0 0 50% 50%/0 0 100% 100%"></i>`;
    if (bd === 'caster') return `<svg viewBox="0 0 20 20" style="width:${20 * s}px;height:${20 * s}px;flex:none">${star4(10, 10, st === 'cur' ? 10 : 7, st === 'off' ? 'rgba(255,255,255,.3)' : st === 'cur' ? '#fff' : '#c8beff')}</svg>`;
    if (bd === 'fiend') return `<i style="flex:1;height:${9 * s}px;border-radius:40% 60% 50% 45%;background:${st === 'off' ? off : st === 'cur' ? 'linear-gradient(#ffd27a,#ff5a32)' : '#ff3a2a'};opacity:${op}"></i>`;
    if (LT) return `<i style="width:${13 * s}px;height:${13 * s}px;flex:none;transform:rotate(45deg);border:${1.5 * s}px solid #b8862a;background:${st === 'off' ? 'transparent' : st === 'cur' ? '#d99a1e' : '#f2cf6a'}"></i>`;
    if (bd === 'rift') return `<i style="width:${12 * s}px;height:${12 * s}px;flex:none;transform:rotate(45deg);border:${1.5 * s}px solid ${st === 'off' ? 'rgba(255,235,200,.3)' : '#ffd580'};background:${st === 'off' ? 'transparent' : st === 'cur' ? '#fff3d8' : '#ffd580'};opacity:${op}"></i>`;
    return `<i style="width:${14 * s}px;height:${14 * s}px;flex:none;border-radius:50%;background:${st === 'off' ? off : st === 'cur' ? '#c4a6ff' : '#9a5cff'};box-shadow:${st === 'off' ? 'none' : `inset ${4 * s}px -${2 * s}px 0 #0d0915`}"></i>`; };
  return `<div class="bfm" style="gap:${(tight ? 14 : 6) * s}px;${tight ? '' : `width:${w * s}px`}">${Array.from({ length: 6 }, (_, i) => cell(i)).join('')}</div>`;
}
// Rewind keeps its tape key and amber counter; every other board shows its own icon on its key
const key = (px, ic, icon) => `<div class="bfkey" style="width:${px}px;height:${px}px">${BD() === 'rewind' ? `<svg viewBox="0 0 24 24" style="width:${px * .413}px;color:#ff5b1f">${ICO[icon] || ICO.rec}</svg>` : `<div class="bfico" style="width:${ic}px;height:${ic}px"></div>`}</div>`;
// the counter: `was` is the number it rolls from
const digits = (d, was) => `<span class="bfd">${was && was !== d ? [...d].map((c, i) => was[i] === c ? `<i>${c}</i>` : `<i class="bfr"><b>${was[i] || ' '}</b><b>${c}</b></i>`).join('') : d}</span>`;
const emblem = (s, o) => key(92 * s, 56 * s, o.key) + (BD() === 'rewind' && !MOBILE ? `<div class="bfslot" style="padding:${6 * s}px ${12 * s}px"><span class="bfdig" style="font-size:${40 * s}px">${digits(o.dig, o.was)}</span></div>` : '');
/* o: w, h, s (size), kick, ttl, fs, dig/was/key, emb, label (Rewind's cream tape label), meter; x, y: its middle. A long title widens the
   plate up to o.max, then the type steps down to fit */
function plate(p, x, y, o) {
  const s = o.s, h = o.h * s, rw = BD() === 'rewind', ph = o.meter != null;
  const e = box(`left:${x - o.w / 2}px;top:${y - h / 2}px;width:${o.w}px;height:${h}px`, 'pl', `<div class="bfrow" style="gap:${18 * s}px;padding:${(ph ? 16 : 14) * s}px ${(ph ? 24 : 22) * s}px 0">${o.emb === false ? '' : emblem(s, o)}<div class="bftx"><div class="bfk" style="font-size:${15 * s}px">${MOBILE && rw && o.emb !== false ? `<span class="bfdig" style="font-size:${18 * s}px;margin-right:6px">${o.dig}</span>` : ''}${esc(o.kick)}</div><div class="bft${o.label && rw ? ' bflb' : ''}" style="font-size:${o.fs * s}px;margin:${4 * s}px 0 ${ph ? 10 * s : 0}px;${o.label && rw ? `padding:${4 * s}px ${12 * s}px` : ''}">${esc(o.ttl)}</div>${ph ? meter(o.meter, 300, s) : ''}</div></div>`);
  put(p, e); const tx = e.querySelector('.bftx'), tt = e.querySelector('.bft'), over = () => Math.max(0, tt.scrollWidth - tx.clientWidth, tt.offsetWidth - tx.clientWidth);
  let more = over(); if (more > 0) { const w = Math.min(o.max || o.w, o.w + more + 4); e.style.width = w + 'px'; e.style.left = (x - w / 2) + 'px'; for (let f = .96; f >= .6 && over() > 0; f -= .04) tt.style.fontSize = (o.fs * s * f) + 'px'; }
  const roll = e.querySelectorAll('.bfd .bfr'); roll.forEach(r => go(r, [{ transform: 'translateY(0)' }, { transform: 'translateY(-50%)' }], 260, 220, E_IO));   // the counter rolls over
  if (rw) { const k = e.querySelector('.bfkey'); if (k) go(k, [{ transform: 'translateY(0)' }, { transform: 'translateY(5px)', offset: .5 }, { transform: 'translateY(2px)' }], 260, 200, 'ease'); }   // and its key goes down
  return e;
}
/* each board's way of bringing a plate in and taking it out. `e` is moved into a wrapper that moves; at/ms: when and how long */
function bring(e, ms, at, out, outMs, kind) {
  const bd = BD(), w = parseFloat(e.style.width), h = parseFloat(e.style.height), x = parseFloat(e.style.left), y = parseFloat(e.style.top), m = 60, host = e.parentNode, mv = box(`left:0;top:0;transform-origin:${x + w / 2}px ${y + h / 2}px`, 'mv');
  const win = dir => { e.style.left = e.style.top = m + 'px'; const b = [x - m, y - m, w + 2 * m, h + 2 * m], v = wipe(b, e, dir); return v; };
  host.appendChild(mv); const inn = kf => go(mv, kf, ms, at), away = kf => { const a = go(mv, kf, outMs, out, E_IN); return a; };
  // both moves share one element, so the way out is only handed over when it starts
  const run = (kin, kout) => { const A = inn(kin); setTimeout(() => { if (mv.isConnected) { A.cancel(); go(mv, kout, outMs, 0, E_IN); } }, out * K()); };
  const f = Math.min(1, h / 192);   // a small plate travels less
  if (bd === 'rewind' && kind === 'phase') { const v = win('l'); mv.appendChild(v); v.to(.25, 1, ms, at, E_OUT); const far = MOBILE ? .5 : 1; run([{ transform: `translateX(${-620 * far}px)`, opacity: 0 }, { opacity: .85, offset: .4 }, { transform: 'none', opacity: 1 }], [{ transform: 'none', opacity: 1 }, { transform: `translateX(${680 * far}px)`, opacity: 0 }]); later(out, () => v.to(1, 1.75, outMs, 0, E_IN)); return mv; }
  if (bd === 'rune') { const v = win('u'); mv.appendChild(v); v.to(.15, 1, ms, at, E_OUT); run([{ transform: `translateY(${62 * f}px)`, opacity: .5 }, { transform: 'none', opacity: 1 }], [{ transform: 'none', opacity: 1 }, { transform: `translateY(${42 * f}px)`, opacity: .2 }]); later(out, () => v.to(1, 1.95, outMs, 0, E_IN)); return mv; }
  if (bd === 'fiend') { const v = win('u'), b = [x - m, y - m, w + 2 * m, h + 2 * m]; v.style.left = v.style.top = '0'; const d = wipe(b, v, 'd'); mv.appendChild(d); v.to(.5, 1, ms, at, E_OUT); d.to(.5, 1, ms, at, E_OUT); run([{ transform: `translateY(${26 * f}px)`, opacity: 1 }, { transform: 'none', opacity: 1 }], [{ transform: 'none', opacity: 1 }, { transform: `translateY(${60 * f}px)`, opacity: .15 }]); later(out, () => v.to(1, 1.95, outMs, 0, E_IN)); return mv; }
  mv.appendChild(e);
  const V = { water: [[{ transform: `translateY(${50 * f}px)`, opacity: 0 }, { transform: `translateY(${-6 * f}px)`, opacity: 1, offset: .75 }, { transform: 'none', opacity: 1 }], [{ transform: 'none', opacity: 1 }, { transform: `translateY(${60 * f}px)`, opacity: 0 }]],
    wind: [[{ transform: `translateX(${-220 * f}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], [{ transform: 'none', opacity: 1 }, { transform: `translateX(${260 * f}px) rotate(2deg)`, opacity: 0 }]],
    earth: [[{ transform: `translateY(${-90 * f}px)`, opacity: 0 }, { transform: 'none', opacity: 1, offset: .6 }, { transform: `translateY(${-7 * f}px)`, opacity: 1, offset: .8 }, { transform: 'none', opacity: 1 }], [{ transform: 'none', opacity: 1 }, { transform: `translateY(${70 * f}px)`, opacity: 0 }]],
    fire: [[{ transform: `translateY(${60 * f}px) scale(.94)`, opacity: 0 }, { transform: 'none', opacity: 1 }], [{ transform: 'none', opacity: 1 }, { transform: `translateY(${-60 * f}px) scale(.96)`, opacity: 0 }]],
    zombie: [[{ transform: `translateY(${80 * f}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], [{ transform: 'none', opacity: 1 }, { transform: `translateY(${90 * f}px)`, opacity: 0 }]],
    machine: [[{ transform: `translateX(${170 * f}px)`, opacity: 0 }, { transform: `translateX(${24 * f}px)`, opacity: 1, offset: .55 }, { transform: `translateX(${24 * f}px)`, opacity: 1, offset: .75 }, { transform: 'none', opacity: 1 }], [{ transform: 'none', opacity: 1 }, { transform: `translateX(${-170 * f}px)`, opacity: 0 }]],
    warrior: [[{ transform: 'scale(1.25)', opacity: 0 }, { transform: 'scale(.985)', opacity: 1, offset: .7 }, { transform: 'none', opacity: 1 }], [{ transform: 'none', opacity: 1 }, { transform: 'scale(1.08)', opacity: 0 }]],
    beast: [[{ transform: `translate(${-150 * f}px,${40 * f}px) rotate(-4deg)`, opacity: 0 }, { transform: 'none', opacity: 1 }], [{ transform: 'none', opacity: 1 }, { transform: `translate(${150 * f}px,${30 * f}px) rotate(3deg)`, opacity: 0 }]],
    rewind: [[{ transform: 'translateY(-46px)', opacity: 0 }, { transform: 'none', opacity: 1 }], [{ transform: 'none', opacity: 1 }, { transform: 'translateY(24px)', opacity: 0 }]],
    dragon: [[{ transform: `translateY(${44 * f}px) scale(.88)`, opacity: 0 }, { transform: 'none', opacity: 1 }], [{ transform: 'none', opacity: 1 }, { transform: `translateY(${70 * f}px) scale(.92)`, opacity: 0 }]],
    caster: [[{ opacity: 0 }, { opacity: 1 }], [{ transform: 'none', opacity: 1 }, { transform: `translateY(${-80 * f}px)`, opacity: 0 }]],
    light: [[{ transform: 'scale(.92)', opacity: 0 }, { transform: 'none', opacity: 1 }], [{ transform: 'none', opacity: 1 }, { transform: 'scale(.8)', opacity: 0 }]],
    rift: [[{ transform: 'scaleX(.9)', opacity: 0 }, { transform: 'none', opacity: 1 }], [{ transform: 'none', opacity: 1 }, { transform: 'none', opacity: 0 }]],
    dark: [[{ transform: 'scale(.82)', opacity: 0 }, { transform: 'none', opacity: 1 }], [{ transform: 'none', opacity: 1 }, { transform: 'scale(.5)', opacity: 0 }]] }[bd];
  run(...V); return mv;
}
const later = (ms, fn) => setTimeout(fn, ms * K());
const sky = (c, n, x0, w, y0, h, sd, r0 = 3, r1 = 7) => put(c, pic([x0 - 30, y0 - 30, w + 60, h + 60], () => SHAPES.caster.sky(n, x0, w, y0, h, r0, r1, sd)));

// the eight boards' moves
const kround = (S, x, y, s) => { out += `<g transform="translate(${x},${y}) scale(${s})">`; S.round(w => w / Math.max(1, Math.sqrt(s))); out += '</g>'; };
const kdrift = (S, e, ms, at = 0, far = 1) => { const [x, y] = S.fall; return go(e, [{ transform: `translate(${-x * .5 * far}px,${-y * .5 * far}px)`, opacity: 0 }, { opacity: 1, offset: .25 }, { opacity: 1, offset: .74 }, { transform: `translate(${x * far}px,${y * far}px)`, opacity: 0 }], ms, at, 'linear'); };
const kpic = (S, x, y, s) => { const r = 190 * s; return pic([x - r, y - r, 2 * r, 2 * r], () => kround(S, x, y, s)); };
function klane(c, S, x1, x2, y, k, dir, ms, out, oMs) { const h = 70 * k, b = [x1 - 30, y - h, x2 - x1 + 60, 2 * h], v = wipe(b, pic(b, () => S.lane(x1, x2, y, S.c, k)), dir > 0 ? 'r' : 'l'); put(c, v); v.to(0, 1, ms, 0, E_OUT); if (out) later(out, () => v.to(1, 2, oMs, 0, E_IN)); return v; }
function kphase(S, c, x, y, tin, out, oMs, M) {   // M: the phone's own 390-wide drawing
  const a = put(c, kpic(S, x, y, M ? 1.25 : 2.5)); go(a, [{ transform: S.from, opacity: 0 }, { transform: 'none', opacity: .9, offset: .3 }, { transform: 'none', opacity: .9, offset: .74, easing: E_IN }, { transform: 'scale(1.12)', opacity: 0 }], out + oMs);
  M ? klane(c, S, -20, 410, y, .8, 1, tin, out, oMs) : klane(c, S, 300, 1620, y, 1.15, 1, tin + 60, out, oMs);
  const w = M ? 380 : 1080, h = M ? 260 : 440; kdrift(S, put(c, pic([x - w / 2 - 30, y - h / 2 - 30, w + 60, h + 60], () => bits(S, M ? 22 : 44, x, y, w, h, M ? 3 : 5, M ? 4 : 8, 88))), out + oMs);
}
function kbig(S, c, ms) { go(put(c, kpic(S, 960, 470, 3.5)), [{ transform: S.from, opacity: 0 }, { transform: 'none', opacity: .95 }], ms); klane(c, S, 120, 1800, 470, 2.2, 1, ms); go(put(c, pic([200, -20, 1520, 980], () => bits(S, 90, 960, 470, 1440, 900, 7, 12, 89))), [{ transform: 'scale(.4)', opacity: 0 }, { transform: 'none', opacity: 1, offset: .3 }, { transform: `translate(${S.fall[0]}px,${S.fall[1]}px)`, opacity: 1 }], 1600); }

/* ---------- phase change: in, held 0.5 s, out ---------- */
const PHN = { draw: ['Draw Phase', 'eject'], standby: ['Standby Phase', 'pause'], main1: ['Main Phase 1', 'play'], battle: ['Battle Phase', 'rec'], main2: ['Main Phase 2', 'play2'], end: ['End Phase', 'stop'] }, PHK = Object.keys(PHN);
const clearTop = () => { for (const o of L.querySelectorAll('.bf-ph, .bf-tn')) o.remove(); };
export async function phase(ph, op, hold) {
  clearTop(); const bd = BD(), S = SHAPES[bd], i = PHK.indexOf(ph), tin = bd === 'rewind' || bd === 'dragon' || bd === 'fiend' || bd === 'light' ? 200 : 250, out = tin + 500, oMs = bd === 'rewind' ? 200 : 250, r = root('ph'), c = scene(r, { native: 1 });
  const y = MOBILE ? 377 : 460, cx = MOBILE ? 195 : 960, n = String(i + 1).padStart(2, '0'), was = String(i).padStart(2, '0');
  const o = { kick: `Phase ${i + 1} of 6 · ${op ? oppName() : self.__lrMe || 'You'}`, ttl: PHN[ph][0], key: PHN[ph][1], dig: n, was, meter: i, fs: 38, h: 128, ...(MOBILE ? { w: 342, s: .78, max: 374 } : { w: 780, s: 1.5, max: 900 }) };
  const n0 = c.children.length; if (MOBILE) phaseArtM(bd, S, c, y, tin, out, oMs); else phaseArt(bd, S, c, cx, y, tin, out, oMs);
  if (isBasic()) { const dim = box('left:0;top:0;opacity:.45'); for (const el of [...c.children].slice(n0)) dim.appendChild(el); c.insertBefore(dim, c.children[n0] || null); }   // Basic: the same overlay with less flash
  bring(plate(c, cx, y, o), tin, 0, out, oMs, 'phase'); gone(r, out + oMs + 60);
  if (hold) await wait(inst() ? 180 : out * K());
}
function phaseArt(bd, S, c, x, y, tin, out, oMs) {
  if (S.kit) return kphase(S, c, x, y, tin, out, oMs, 0);
  if (bd === 'rewind') { const a = put(c, pic([-1500, y - 130, 3500, 260], () => S.streaks(y, .35, 1))), b = put(c, pic([-400, y - 80, 2700, 160], () => S.streaks(y, .95, 1, 120)));
    go(a, [{ transform: 'translateX(-1100px)', opacity: 1 }, { transform: 'translateX(900px)', opacity: 0 }], tin + 120, 0, 'linear');
    go(b, [{ transform: 'translateX(-1500px)', opacity: 0 }, { transform: 'translateX(-40px)', opacity: 1, offset: .3, easing: 'linear' }, { transform: 'none', opacity: 1, offset: .78, easing: 'ease-in' }, { transform: 'translateX(900px)', opacity: 0 }], out + oMs, 0, E_OUT); }
  if (bd === 'rune') { const b = [270, y - 80, 1680, 160], v = wipe(b, pic(b, () => S.line(300, 1920, y, [520, 760, 1160, 1400], 1)), 'r'); put(c, v); v.to(0, 1, tin + 80); later(out, () => v.to(1, 2, oMs + 40));
    const f = put(c, runRound(960, y, 404, 110, 10, 300, 100)); later(out, () => fade(f, [1, 0], oMs * .6, 0)); }
  if (bd === 'dragon') { const a = put(c, pic([x - 420, y - 420, 840, 840], () => { S.ring(x, y, 2.6); S.embers(x, y, 416, 50); })), w = put(c, pic([x - 340, y - 160, 680, 320], () => S.wave(x, y))), m = put(c, pic([x - 340, y - 360, 680, 620], () => S.embers(x, y, 300, 60)));
    go(a, [{ transform: 'scale(.35)', opacity: 0 }, { opacity: 1, offset: .45 }, { transform: 'scale(1.12)', opacity: 0 }], tin + 260); a.style.transformOrigin = '50% 50%';
    fade(w, [0, 1, 1, 0], out + oMs, 60); go(m, [{ transform: 'translateY(30px)', opacity: 0 }, { opacity: 1, offset: .25 }, { opacity: 1, offset: .75 }, { transform: 'translateY(-70px)', opacity: 0 }], out + oMs, 60, 'linear'); }
  if (bd === 'caster') { const g = put(c, box('left:0;top:0')); put(g, sweepRound(x, y, 356, () => S.rings(x, y, 330), tin + 40)); const t = put(g, pic([x - 300, y - 300, 600, 600], () => S.tris(x, y, 330))); fade(t, [0, 1], 160, tin - 60); fade(g, [.9, .7, .7, 0], out + oMs);
    const s = sky(c, 46, 590, 740, y - 200, 220, 71); go(s, [{ transform: 'translateY(30px)', opacity: 0 }, { transform: 'none', opacity: 1, offset: .45 }, { transform: 'translateY(-60px)', opacity: 0 }], oMs + 260, out - 90, 'linear'); }
  if (bd === 'fiend') crackLane(c, S, 330, 1590, y, 1, tin, out, oMs);
  if (bd === 'light') { const a = put(c, pic([x - 700, y - 700, 1400, 1400], () => S.rays(x, y, 40, 700, 20, .1, .8, .06))), b = put(c, pic([x - 900, y - 900, 1800, 1800], () => S.rays(x, y, 300, 900, 20, .2, .55, .05)));
    go(a, [{ transform: 'scale(.15)', opacity: 0 }, { transform: 'scale(1)', opacity: 1, offset: .6 }, { transform: 'scale(1.15)', opacity: 0 }], tin + 160); go(b, [{ transform: 'scale(.6) rotate(-6deg)', opacity: 0 }, { transform: 'none', opacity: 1, offset: .35 }, { transform: 'rotate(2deg)', opacity: 1, offset: .74, easing: E_IN }, { transform: 'scale(.28) rotate(6deg)', opacity: 0 }], out + oMs, 60); }
  if (bd === 'rift') riftSeam(c, S, x, y, 940, 1.5, tin, out, oMs);
  if (bd === 'dark') { seed = 7; const a = put(c, pic([x - 340, y - 290, 680, 580], () => { seed = 7; S.ink(blob(x, y, 260, 18, .35), .95); })), b = put(c, pic([x - 600, y - 480, 1200, 960], () => { seed = 7; S.ink(blob(x, y, 470, 22, .25), .85); })), s = put(c, pic([x - 260, y - 220, 520, 440], () => S.swirl(x, y, 220, 2.2, .9, 5)));
    go(a, [{ transform: 'scale(.1)', opacity: 1 }, { transform: 'scale(1)', opacity: 1, offset: .6 }, { transform: 'scale(1.5)', opacity: 0 }], tin + 120); go(b, [{ transform: 'scale(.35)', opacity: 0 }, { transform: 'none', opacity: 1, offset: .32 }, { transform: 'none', opacity: 1, offset: .74, easing: E_IN }, { transform: 'scale(.15) rotate(50deg)', opacity: 0 }], out + oMs, 60);
    go(s, [{ transform: 'scale(1.25) rotate(0deg)', opacity: 0 }, { transform: 'scale(1) rotate(80deg)', opacity: 1, offset: .4 }, { transform: 'scale(0) rotate(240deg)', opacity: 0 }], oMs + 60, out - 20, 'linear'); }
}
function crackLane(c, S, x1, x2, y, dir, tin, out, oMs) { const b = [x1 - 40, y - 60, x2 - x1 + 80, 120], v = wipe(b, pic(b, () => S.lane(x1, x2, y, dir)), dir > 0 ? 'r' : 'l'); put(c, v); v.to(0, 1, tin); const h = box('left:0;top:0'); c.insertBefore(h, v); h.appendChild(v); if (out) fade(h, [1, .55, 0], oMs + 60, out, 'linear'); return h; }
function riftSeam(c, S, x, y, w, k, tin, out, oMs, op = 1, w0 = 1920) { const g = put(c, pic([x - w, y - 60 * k, 2 * w, 120 * k], () => S.seam(x - w, x + w, y, k), w0)); return go(g, [{ transform: 'scale(.04,1)', opacity: 0 }, { transform: 'none', opacity: op, offset: tin / (out + oMs), easing: 'linear' }, { transform: 'none', opacity: op, offset: out / (out + oMs), easing: 'ease-in' }, { transform: 'scale(1,.2)', opacity: 0 }], out + oMs); }
function phaseArtM(bd, S, c, y, tin, out, oMs) {   // phones: the plate spans the center line, the board's light just past its edges
  if (S.kit) return kphase(S, c, 195, y, tin, out, oMs, 1);
  if (bd === 'rewind') { const a = put(c, pic([-900, y - 100, 1900, 200], () => S.streaks(y, .5, 1, 160), 390)); go(a, [{ transform: 'translateX(-420px)', opacity: 0 }, { transform: 'translateX(-10px)', opacity: 1, offset: .3, easing: 'linear' }, { transform: 'translateX(10px)', opacity: 1, offset: .76, easing: 'ease-in' }, { transform: 'translateX(460px)', opacity: 0 }], out + oMs); }
  if (bd === 'rune') { const b = [0, y - 70, 390, 140], v = wipe(b, pic(b, () => S.line(0, 390, y, [], 1), 390), 'r'); put(c, v); v.to(0, 1, tin); later(out, () => v.to(1, 2, oMs)); }
  if (bd === 'dragon') { const w = put(c, pic([-65, y - 130, 520, 260], () => S.wave(195, y))), m = put(c, pic([-110, y - 330, 610, 560], () => S.embers(195, y, 300, 60))); fade(w, [0, 1, 1, 0], out + oMs); go(m, [{ transform: 'translateY(24px)', opacity: 0 }, { opacity: 1, offset: .25 }, { opacity: 1, offset: .75 }, { transform: 'translateY(-50px)', opacity: 0 }], out + oMs, 0, 'linear'); }
  if (bd === 'caster') { const s = sky(c, 26, 10, 370, y - 120, 240, 71, 2, 5); go(s, [{ opacity: 0 }, { transform: 'none', opacity: 1, offset: .25 }, { transform: 'none', opacity: 1, offset: .74 }, { transform: 'translateY(-40px)', opacity: 0 }], out + oMs, 0, 'linear'); }
  if (bd === 'fiend') crackLane(c, S, 0, 390, y, 1, tin, out, oMs);
  if (bd === 'light') { const a = put(c, pic([195 - 330, y - 330, 660, 660], () => S.rays(195, y, 30, 330, 16, .2, .6, .08))); go(a, [{ transform: 'scale(.2)', opacity: 0 }, { transform: 'none', opacity: 1, offset: .25 }, { transform: 'rotate(3deg)', opacity: 1, offset: .74, easing: E_IN }, { transform: 'scale(.2)', opacity: 0 }], out + oMs); }
  if (bd === 'rift') riftSeam(c, S, 195, y, 215, 2.2, tin, out, oMs, 1, 390);
  if (bd === 'dark') { const a = put(c, pic([195 - 270, y - 230, 540, 460], () => { seed = 7; S.ink(blob(195, y, 200, 18, .3), .9); })); go(a, [{ transform: 'scale(.15)', opacity: .6 }, { transform: 'none', opacity: 1, offset: .26 }, { transform: 'none', opacity: 1, offset: .74, easing: E_IN }, { transform: 'scale(.1) rotate(60deg)', opacity: 0 }], out + oMs); }
}

/* ---------- new turn: the sweep comes from the side whose turn it is, then the plate ---------- */
export async function turn(mine, n) {
  clearTop(); const bd = BD(), S = SHAPES[bd], r = root('tn'), dm = dimBox(r, .25), c = scene(r), p = MOBILE ? scene(r, { native: 1 }) : c, dir = mine ? 1 : -1, y = 460, at = 340, out = at + 900, oMs = 200;
  fade(dm, [0, 1], 200, at - 60); later(out, () => fade(dm, [1, 0], oMs, 0)); const X = d => d * dir;
  if (S.kit) { const q = put(c, pic([-700, y - 300, 1960, 600], () => { bits(S, 70, 280, y, 1800, 480, 7, 12, 90); })); go(q, [{ transform: `translateX(${mine ? -1500 : 2300}px)`, opacity: 1 }, { transform: `translateX(${mine ? 1900 : -1700}px)`, opacity: .3 }], 560, 0, 'linear');
    klane(c, S, 0, 1920, y, 1.5, dir, 400, out, oMs); go(put(c, kpic(S, 960, y, 2.4)), [{ transform: S.from, opacity: 0 }, { transform: 'none', opacity: .85, offset: .25 }, { transform: 'none', opacity: .85, offset: .86 }, { transform: 'scale(1.1)', opacity: 0 }], out + oMs - 240, 240); }
  if (bd === 'rewind') { const a = put(c, pic([-900, y - 320, 4200, 640], () => S.streaks(y, .55, -1, 600))), b = put(c, pic([-900, y - 90, 3700, 180], () => S.streaks(y, .95, -1, 140)));
    go(a, [{ transform: 'translateX(2000px)', opacity: 1 }, { transform: 'translateX(-1300px)', opacity: 1, offset: .85 }, { transform: 'translateX(-2200px)', opacity: 0 }], 460, 0, 'linear'); go(b, [{ transform: 'translateX(1500px)', opacity: 0 }, { transform: 'translateX(30px)', opacity: 1, offset: .25, easing: 'linear' }, { transform: 'none', opacity: 1, offset: .86 }, { transform: 'translateX(-500px)', opacity: 0 }], out + oMs - 180, 180); }
  if (bd === 'rune') { const b = [0, y - 80, 1920, 160], v = wipe(b, pic(b, () => dir > 0 ? S.line(300, 1920, y, [520, 760, 1160, 1400], 1) : S.line(0, 1620, y, [520, 760, 1160, 1400], -1)), dir > 0 ? 'r' : 'l'); put(c, v); v.to(0, 1, 400); later(out, () => v.to(1, 2, oMs)); }
  if (bd === 'dragon') [[0, .45], [150, .4]].forEach(([dy], i) => { const a = put(c, pic([600, y + dy - 360, 720, 640], () => { S.wave(960, y + dy); S.embers(960, y + dy, 300, 60); })); go(a, [{ transform: `translateX(${X(-1250)}px)`, opacity: 1 }, { transform: `translateX(${X(-80)}px)`, opacity: 1, offset: .5 }, { transform: `translateX(${X(1250)}px)`, opacity: .2 }], 460, i * 60, 'linear'); });
  if (bd === 'caster') { const g = put(c, sweepRound(960, y, 130, () => S.rings(960, y, 120), 300)), t = put(c, pic([840, y - 120, 240, 240], () => S.tris(960, y, 120))); fade(t, [0, .9, 0], 260, 200); fade(g, [.9, .9, 0], 460);
    const s = put(c, pic([300, y - 280, 720, 190], () => S.shooting(960, y))); go(s, [{ transform: 'translate(-900px,-196px)', opacity: 0 }, { opacity: 1, offset: .2 }, { opacity: 1, offset: .75 }, { transform: 'translate(900px,196px)', opacity: 0 }], 450, 0, 'linear'); if (!mine) { c.lastChild.remove(); const f = box('left:0;top:0;transform:translateX(1920px) scaleX(-1);transform-origin:0 0'); put(c, f); put(f, s); }
    const q = put(c, box(`left:0;top:0;transform-origin:960px ${y}px`)); put(q, pic([660, y - 300, 600, 600], () => S.rings(960, y, 260))); put(q, pic([700, y - 260, 520, 520], () => S.tris(960, y, 260))); go(q, [{ transform: 'rotate(-30deg) scale(.7)', opacity: 0 }, { transform: 'none', opacity: .5, offset: .25 }, { transform: 'rotate(10deg)', opacity: .5, offset: .86 }, { transform: 'rotate(14deg)', opacity: 0 }], out + oMs - 260, 260); }
  if (bd === 'fiend') crackLane(c, S, 330, 1590, y, dir, 400, out, oMs);
  if (bd === 'light') { const a = put(c, pic([-140, y - 1100, 2200, 2200], () => S.rays(960, y, 80, 1100, 24, .35, .7, .05))), b = put(c, pic([160, y - 800, 1600, 1600], () => S.rays(960, y, 260, 800, 24, .4, .5, .04)));
    go(a, [{ transform: `rotate(${X(-70)}deg) scale(.3)`, opacity: 0 }, { transform: 'none', opacity: 1, offset: .6 }, { transform: `rotate(${X(30)}deg) scale(1.1)`, opacity: 0 }], 560); go(b, [{ transform: `rotate(${X(-20)}deg)`, opacity: 0 }, { transform: 'none', opacity: 1, offset: .25 }, { transform: `rotate(${X(4)}deg)`, opacity: 1, offset: .86 }, { transform: 'scale(.6)', opacity: 0 }], out + oMs - 280, 280); }
  if (bd === 'rift') { const a = put(c, pic([460, y - 70, 1000, 140], () => S.seam(460, 1460, y, 1.7))); go(a, [{ transform: `translateX(${X(-1300)}px)`, opacity: .9 }, { transform: 'none', opacity: .8, offset: .6 }, { transform: `translateX(${X(700)}px)`, opacity: 0 }], 520, 0, 'ease-out'); const b = put(c, box('left:0;top:0')); riftSeam(b, S, 960, y, 960, 1.6, at, out, oMs, .9); }
  if (bd === 'dark') { [[140, 0], [-60, 50]].forEach(([dy, t]) => { const a = put(c, pic([0, y + dy - 260, 1300, 520], () => S.flood(960, y + dy, 1))), h = box(`left:0;top:0;${mine ? '' : 'transform:translateX(1920px) scaleX(-1);transform-origin:0 0'}`); put(c, h); put(h, a); go(a, [{ transform: 'translateX(-1300px)', opacity: 1 }, { transform: 'translateX(0)', opacity: 1, offset: .55 }, { transform: 'translateX(1100px)', opacity: 0 }], 480, t, 'linear'); });
    const b = put(c, pic([460, y - 400, 1000, 800], () => { seed = 7; S.ink(blob(960, y, 380, 20, .25), .8); })); go(b, [{ transform: 'scale(.4)', opacity: 0 }, { transform: 'none', opacity: 1, offset: .25 }, { transform: 'none', opacity: 1, offset: .86 }, { transform: 'scale(.4)', opacity: 0 }], out + oMs - 260, 260); }
  const num = String(n).padStart(3, '0'), was = String(Math.max(0, n - 1)).padStart(3, '0');
  bring(plate(p, MOBILE ? 195 : 960, MOBILE ? 377 : y, { kick: 'Turn ' + n, ttl: mine ? (self.__lrMe ? self.__lrMe + "'s turn" : 'Your turn') : oppName() + "'s turn", dig: num, was, key: 'rec', fs: 40, h: 116, ...(MOBILE ? { w: 342, s: .78, max: 374 } : { w: 640, s: 1.3, max: 960 }) }), 170, at, out, oMs, 'turn');
  gone(r, out + oMs + 80); return true;
}

/* ---------- the light round a zone: an activation or a landing ---------- */
// g: a spot() at the card; s: its size; lane: how far the center line is, in the drawing's units. Draws in over ms; returns the pieces that fade after
function ring(g, s, ms, lane) {
  const bd = BD(), S = SHAPES[bd], mid = box('left:0;top:0'); put(g, mid); const grow = (e, from = .35, rot = 0) => go(e, [{ transform: `scale(${from}) rotate(${rot}deg)`, opacity: 0 }, { opacity: 1, offset: .5 }, { transform: 'none', opacity: 1 }], ms), q = (r, f) => put(mid, pic([-r, -r, 2 * r, 2 * r], f));
  if (S.kit) { go(q(190 * s, () => kround(S, 0, 0, s)), [{ transform: S.from, opacity: 0 }, { opacity: 1, offset: .4 }, { transform: 'none', opacity: 1 }], ms); const e = q(190 * s, () => bits(S, 16, 0, 0, 290 * s, 300 * s, 4, 5, 91)); go(e, [{ transform: 'scale(.5)', opacity: 0 }, { transform: 'none', opacity: 1, offset: .3 }, { transform: `translate(${S.fall[0] * .5}px,${S.fall[1] * .5}px)`, opacity: .8 }], ms * 3); }
  if (bd === 'rewind') { go(q(115 * s, () => S.ring(0, 0, s)), [{ transform: 'rotate(-60deg) scale(.7)', opacity: 0 }, { opacity: 1, offset: .4 }, { transform: 'none', opacity: 1 }], ms); const b = [120 * s - 4, -50, 90, 94], e = put(mid, pic(b, () => S.bars(0, 0, s))); e.style.transformOrigin = '50% 96%'; go(e, [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1.15)', offset: .6 }, { transform: 'scaleY(.7)', offset: .8 }, { transform: 'none' }], ms + 80); }
  if (bd === 'rune') { const w = 92 * s, h = 120 * s, y1 = lane < 0 ? -h : h; if (Math.abs(lane) > h + 8) { const b = [-40, Math.min(y1, lane), 80, Math.abs(lane - y1)], v = wipe(b, pic(b, () => S.stem(0, y1, lane)), lane < 0 ? 'd' : 'u'); put(mid, v); v.to(0, 1, ms * .35); }
    put(mid, runRound(0, 0, w, h, 6, ms * .8, ms * .2)); const c = put(mid, pic([-w - 30, -h - 30, 2 * w + 60, 2 * h + 60], () => S.corners(0, 0, w, h))); fade(c, [0, 1], ms * .5, ms * .5); }
  if (bd === 'dragon') { grow(q(155 * s, () => S.ring(0, 0, s)), .3); const r = 160 * s + 84, e = q(r, () => S.embers(0, 0, 160 * s, 50)); go(e, [{ transform: 'scale(.3)', opacity: 0 }, { transform: 'none', opacity: 1, offset: .3 }, { transform: 'translateY(-34px)', opacity: .9 }], ms * 3.2, 0, E_OUT); }
  if (bd === 'caster') { const r = 118 * s; put(mid, sweepRound(0, 0, r * 1.08 + 14, () => S.rings(0, 0, r), ms)); const t = q(r, () => S.tris(0, 0, r)); go(t, [{ transform: 'rotate(-40deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], ms * .7, ms * .5); }
  if (bd === 'fiend') { grow(q(105 * s, () => S.pool(0, 0, 90 * s, 70 * s)), .3); grow(q(170 * s, () => S.split(0, 0, s)), .25); }
  if (bd === 'light') { grow(q(195 * s, () => S.rays(0, 0, 40, 190 * s, 16, .1, .85)), .2, -12); grow(q(112 * s, () => S.halo(0, 0, s)), .6); }
  if (bd === 'rift') { grow(q(190 * s, () => { S.glow(0, 0, 180 * s, 170 * s, .55); S.ring(0, 0, 112 * s, 2.5); }), .6); }
  if (bd === 'dark') { grow(q(210 * s, () => { seed = 42; S.ink(blob(0, 0, 150 * s, 18, .45), .9); }), .15); go(q(125 * s, () => S.swirl(0, 0, 110 * s, 1.6, .8, 2.5)), [{ transform: 'rotate(-160deg) scale(1.2)', opacity: 0 }, { opacity: 1, offset: .4 }, { transform: 'none', opacity: 1 }], ms + 60); }
  return mid;
}
const laneOf = a => (midY() - a.y) / a.z;

/* ---------- activation: the zone lights, the card comes up on a plate with its name ---------- */
export function activate(u, id, p, link) {
  if (inst()) return; const a = cardAt(u), r = rec(id) || {}, G = p === 0 ? 1 : Math.max(1, gapOf()), at = a ? 220 : 60, out = at + 180 + 700 * G, name = r.n || '';
  if (a) later(bare() ? 200 : 0, () => { const g = spot(cam(), a), m = ring(under(g, u, a), 1, 260, laneOf(a)); fade(m, [1, 0], 220, out); gone(g, out + 260); });
  const w = 258, h = 430, z = MOBILE ? .62 : 1, SW = MOBILE ? 390 : 1920; let x, y;
  if (!a) { x = SW / 2 + SX() - w * z / 2; y = midY() - h * z * .62; }
  else if (MOBILE) { x = a.x + 30; if (x + w * z > SW - 8) x = a.x - 30 - w * z; x = Math.max(8, Math.min(SW - 8 - w * z, x)); y = Math.max(96, a.y - 520 * .46); }
  else { x = a.x + 90; y = Math.max(20, a.y - 520); if (x + w > 1700 && y < 170) x = a.x - 90 - w; x = Math.max(2 * SX() + 12, Math.min(1908 - w, x)); }   // clear of the computer's Life Points
  const kind = r.k === 'spell' ? 'Spell' : r.k === 'trap' ? 'Trap' : 'Effect', R0 = root('ac'), off = gone(R0, out + 260), e = box(`left:0;top:0;width:${w}px;height:${h}px`, 'pl ac', `<div class="bfcard" style="left:24px;top:30px;width:210px;height:306px;background-image:url(${artUrl(id)})"></div><div class="bfcap"><div class="bfk" style="font-size:16px">${link > 1 ? 'Chain link ' + link : 'Activate'} · ${kind}</div><div class="bft" style="font-size:28px;margin-top:2px">${esc(name)}</div></div>`);
  const s = box(`left:${x}px;top:${y}px;transform:scale(${z});transform-origin:0 0`); put(R0, s); put(s, e);
  const t = e.querySelector('.bft'); for (let f = 27; f >= 17 && t.scrollWidth > t.clientWidth + 1; f--) t.style.fontSize = f + 'px'; if (t.scrollWidth > t.clientWidth + 1) t.classList.add('bftwo');
  bring(e, 180, at, out, 200, 'card');   // off, above: the plate's end is set before anything is drawn, so nothing that fails here leaves the card up (R-2972)
}

/* ---------- summons ---------- */
// the card has landed: its ring of light (every summon, yours and the computer's)
/* the new hits (js/strike.js) draw their own contact, so the board's color comes in just behind it instead of over it */
let bare = () => false; export const setBare = f => { bare = f; }, isBare = () => bare();
export function land(u, late) { if (inst() || !on()) return; if (bare() && !late) return void later(210, () => land(u, true)); const a = cardAt(u); if (!a) return; const g = spot(cam(), a), m = ring(under(g, u, a), 1, 320, laneOf(a)), q = box('left:0;top:0'); m.parentNode.appendChild(q); q.appendChild(m); go(q, [{ transform: 'none', opacity: 1 }, { transform: 'scale(.9)', opacity: 0 }], 260, 520, 'ease-in'); gone(g, 860); }
// the small plate above the card: the kind of summon and the name (computers; phones show the ring alone, as the name card did)
export function name(pt, label, nm, G = 1) {
  if (inst() || MOBILE || !pt) return 0; for (const o of L.querySelectorAll('.bf-nm')) o.remove(); const r = root('nm'), out = 140 + 800 * G;
  const x = Math.max(250 + 2 * SX(), Math.min(1670, pt.x)), e = plate(r, x, Math.max(60, pt.y - 160), { kick: label, ttl: nm, emb: false, fs: 30, h: 100, w: 470, s: .8, max: 620 });
  bring(e, 140, 0, out, 160, 'small'); gone(r, out + 200); return out;
}
// Synchro, Fusion, Ritual, Tribute and other big summons: the board's own art across the screen, then the full-width plate. Returns how long it runs
export function big(id, label, u) {
  if (inst()) return 0; const bd = BD(), S = SHAPES[bd], rc = rec(id) || {}, r = root('bg'), dm = dimBox(r, .45), at = 280, out = at + 1400, oMs = 220; fade(dm, [0, 1], 160); later(out, () => fade(dm, [1, 0], oMs, 0));
  /* iPhone crash on every Synchro Summon (Discord #bug-reports and R-2135, Dec 20): on phones the computer's 1920-wide art (pictures up to
     4200 px with glows) was drawn and then shrunk, and iOS draws each animated picture at 3x before shrinking it, so the page ran out of
     memory and closed. Phones now draw the board's own 390-wide art, the same pictures as the phase change. */
  const c = MOBILE ? scene(r, { native: 1 }) : scene(r);
  if (MOBILE) phaseArtM(bd, S, c, 377, 300, at + 160, 260); else screenArt(bd, S, c, 300); later(at + 160, () => fade(c, [1, 0], 260, 0));
  const a = u != null && cardAt(u);   // the summoned card itself stays bright on top of the art
  if (a) { const x = box(`inset:0;transform:${camT.transform || 'none'};transform-origin:${camT.origin || '0 0'}`, 'camx'); put(r, x); const n = put(spot(x, a, true), box(`left:${-CW / 2}px;top:${-CH / 2}px;width:${CW}px;height:${CH}px;background:url(${artUrl(id)}) 0 0/100% 100%;border-radius:3px;box-shadow:0 6px 16px rgba(0,0,0,.5)`)); fade(n, [0, 1], 120); later(at + 160, () => fade(x, [1, 0], 260, 0)); }
  const art = hasCrop(id) ? `background:none;background-image:url(${cropUrl(id)});background-size:cover;background-position:50% 30%;background-repeat:no-repeat` : `background:url(${artUrl(id)}) 50% 37.7%/132.8% auto no-repeat`, y = midY(), M = MOBILE;
  const st = rc.atk != null ? `ATK ${rc.atk} · DEF ${rc.def ?? '?'}` : '', sub = [rc.lv ? (rc.k === 'xyz' ? 'Rank ' : 'Level ') + rc.lv : '', rc.r || ''].filter(Boolean).join(' · '), kk = bd === 'rewind' ? '' : key(M ? 44 : 80, M ? 28 : 50);
  const e = box(M ? `left:0;top:${y - 78}px;width:390px;height:156px` : `left:0;top:${y - 120}px;left:${2 * SX()}px;width:${1920 - 2 * SX()}px;height:290px`, 'pl band', `<div class="bfart" style="${art}"></div><div class="bfbt"><div class="bfbk">${kk}</div><div class="bfbx"><div class="bfk">${esc(label)}</div><div class="bft${bd === 'rewind' ? ' bflb' : ''}">${esc(rc.n || '')}</div><div class="bfbs">${st ? `<div class="bfslot"><span class="bfdig">${st}</span></div>` : ''}${sub ? `<span class="bfsub">${esc(sub)}</span>` : ''}</div></div></div>`);
  put(r, e); const t = e.querySelector('.bft'), bx = e.querySelector('.bfbx'); for (let f = 1; f >= .6 && (t.offsetWidth > bx.clientWidth + 1 || t.scrollWidth > t.clientWidth + 1 || t.offsetHeight > (M ? 62 : 92)); f -= .05) t.style.fontSize = ((M ? 23 : 58) * f) + 'px';
  bring(e, 200, at, out, oMs, 'band'); gone(r, out + oMs + 60); return (out + oMs) * K();
}
function screenArt(bd, S, c, ms) {   // the board's biggest picture, drawn across the whole table in ms
  if (S.kit) return kbig(S, c, ms);
  if (bd === 'rewind') { const a = put(c, pic([-900, 140, 4200, 800], () => S.streaks(540, .62, 1, 760))), b = put(c, pic([-900, 220, 4200, 640], () => S.streaks(540, .35, -1, 600))); go(a, [{ transform: 'translateX(-1900px)' }, { transform: 'none' }], ms); go(b, [{ transform: 'translateX(1900px)' }, { transform: 'none' }], ms); return; }
  if (bd === 'rune') { const b = [300, 220, 1320, 480], v = wipe(b, pic(b, () => S.grid()), 'r'), g = box('left:0;top:0'); put(c, g); v.style.left = v.style.top = '0'; const h = wipe(b, v, 'l'); put(g, h); v.to(.5, 1, ms); h.to(.5, 1, ms); fade(g, [.4, 1], ms); return; }
  if (bd === 'dragon') { const len = Math.hypot(1400, 740), an = Math.atan2(740, 1400) * 180 / Math.PI, g = put(c, box(`left:260px;top:160px;transform:rotate(${an}deg);transform-origin:0 0`)), b = [-60, -220, len + 120, 480], v = wipe(b, pic(b, () => S.claw([0, 0], [len, 0], 70, 3, 110)), 'r'); put(g, v); v.to(0, 1, ms, 0, E_OUT); return; }
  if (bd === 'caster') { const g = put(c, box('left:0;top:0;opacity:.85')); put(g, sweepRound(960, 470, 356, () => S.rings(960, 470, 330), ms)); fade(put(g, pic([630, 140, 660, 660], () => S.tris(960, 470, 330))), [0, 1], ms * .5, ms * .6); return; }
  if (bd === 'fiend') { const b = [140, 60, 1640, 940], v = wipe(b, pic(b, () => S.floor()), 'r'); put(c, v); v.to(0, 1, ms); return; }
  if (bd === 'light') { const a = put(c, pic([-340, -830, 2600, 2600], () => S.rays(960, 470, 80, 1300, 24, .05, .7, .05))); go(a, [{ transform: 'scale(.15) rotate(-14deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], ms); return; }
  if (bd === 'rift') { const a = put(c, pic([260, 70, 1400, 800], () => { S.glow(960, 470, 700, 380, .5); S.ring(960, 470, 330, 2.5, .7); })), b = put(c, pic([60, 380, 1800, 180], () => S.seam(60, 1860, 470, 2.2))); go(a, [{ transform: 'scale(.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], ms); go(b, [{ transform: 'scale(.05,1)', opacity: 0 }, { transform: 'none', opacity: 1 }], ms); return; }
  const a = put(c, pic([370, -10, 1180, 960], () => S.swirl(960, 470, 560, 2.6, .9, 5))); go(a, [{ transform: 'scale(.2) rotate(-200deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], ms + 50);
}

/* ---------- attacks: the streak runs from the attacker to its target in 0.3 s, the hit lands with the card ---------- */
let line = null, hitAt = null;
function streak(a, b, p, z, ms, host) {   // points on the stage; z: the drawing's scale
  const bd = BD(), S = SHAPES[bd], t = TONE[p === 0 ? YOU : THEM], g = box('left:0;top:0'); put(host || cam(), g);
  if (bd === 'rune') { const m = midY(), o = put(g, box(`left:0;top:0;transform:scale(${z});transform-origin:0 0`)), q = v => [v[0] / z, v[1] / z], pts = [a, [a[0], m], [b[0], m], b].map(q), len = i => Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]), tot = len(0) + len(1) + len(2) || 1; let at = 0;
    for (let i = 0; i < 3; i++) { const A = pts[i], B = pts[i + 1], l = len(i); if (l < 2) continue; const X = Math.abs(A[0] - B[0]) > 1, bb = [Math.min(A[0], B[0]) - (X ? 3 : 30), Math.min(A[1], B[1]) - (X ? 30 : 3), Math.abs(A[0] - B[0]) + (X ? 6 : 60), Math.abs(A[1] - B[1]) + (X ? 60 : 6)], dir = X ? (B[0] > A[0] ? 'r' : 'l') : B[1] > A[1] ? 'd' : 'u', v = wipe(bb, pic(bb, () => S.seg(A, B, t)), dir); put(o, v); v.to(0, 1, ms * l / tot, at); at += ms * l / tot; }
    return g; }
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) / z, o = put(g, box(`left:${a[0]}px;top:${a[1]}px;transform:rotate(${Math.atan2(dy, dx) * 180 / Math.PI}deg) scale(${z});transform-origin:0 0`)), bb = [-30, -70, len + 70, 140], v = wipe(bb, pic(bb, () => S.path(len, t)), 'r'); put(o, v); v.to(.06, 1, ms);
  if (S.head) { const h = put(o, pic([-45, -45, 90, 90], () => S.head(t))); go(h, [{ transform: 'translateX(0)' }, { transform: `translateX(${len}px)` }], ms, 0, 'linear'); }
  return g;
}
const dropLine = (ms = 200) => { if (!line) return; const g = line; line = null; fade(g, [1, 0], ms); gone(g, ms); };
const aim = (a, t) => { if (t != null) return scr(t); const d = T.directAt(a); return d ? T.project(d) : null; };
export function attack(a, t, p) {
  if (inst()) return; dropLine(80); const A = cardAt(a), b = aim(a, t); if (!A || !b) return; const up = b.y < A.y ? -1 : 1;
  const g = line = streak([A.x, A.y + up * 60 * A.z], [b.x, b.y], p, A.z, 300); later(1100, () => { if (line === g) dropLine(260); });   // an attack waiting on a response keeps its arrow; the streak goes
}
export function hit(a, t, p) {
  if (inst()) return; const b = aim(a, t), A = cardAt(a) || { z: MOBILE ? .4 : 1 }; if (!b) return; hitAt = { x: b.x, y: b.y, z: A.z, t: Date.now() }; if (!bare()) burst(spot(cam(), { ...b, z: A.z })); later(120, () => dropLine(220));
}
function burst(g, ms = 0) { const bd = BD(), e = put(g, pic([-210, -210, 420, 420], () => SHAPES[bd].hit(0, 0)));
  const K2 = { rewind: [[.5, 1, 0], [1, 1, .25], [1.1, 0, 1]], light: [[.2, 1, 0], [1, 1, .3], [.7, 0, 1]], caster: [[.35, 1, 0], [1, 1, .45], [1.25, 0, 1]], fiend: [[.35, 1, 0], [1, 1, .4], [1.08, 0, 1]] }[bd] || [[.3, 1, 0], [1, 1, .4], [1.06, 0, 1]];
  if (ms) { go(e, [{ transform: 'scale(.6)', opacity: 0 }, { transform: 'none', opacity: 1, offset: .25 }, { transform: 'none', opacity: 1, offset: .55 }, { transform: 'scale(1.04)', opacity: 0 }], ms); return gone(g, ms + 20); }
  go(e, K2.map(([s, o, offset]) => ({ transform: `scale(${s})`, opacity: o, offset })), bd === 'light' ? 380 : 460); gone(g, 480); }
export const attackEnd = () => dropLine(160);
export const launch = () => dropLine(110);   // the attacker leaves: its arrow goes at once
// the battle damage beside the hit, in the board's own digits, for 0.6 s
export function battleDamage(n) { if (inst() || !hitAt || Date.now() - hitAt.t > 1200) return; const h = hitAt, M = MOBILE; hitAt = null; chip(root('dg'), n, M ? Math.min(h.x + 26, 310) : Math.min(h.x + 80, 1760), M ? h.y - 62 : Math.max(10, h.y - 150), 600); }
function chip(p, n, x, y, ms) { const e = box(`left:${x}px;top:${y}px`, 'chip', `<div class="bfslot"><span class="bfdig">-${n}</span></div>`); put(p, e); go(e, [{ transform: 'translateY(10px) scale(.8)', opacity: 0 }, { transform: 'none', opacity: 1, offset: .16 }, { transform: 'none', opacity: 1, offset: .78 }, { transform: 'translateY(-10px)', opacity: 0 }], ms + 120); if (p.classList.contains('bf-dg')) gone(p, ms + 160); return e; }

/* ---------- destroy: one break into pieces on every board (js/duel-motion.js draws it), with the board's own color and extras around it
   (Zack, 2026-12-25, after a player's idea, I-2518: the Rewind board slid the card apart in strips and it read as a glitch) ---------- */
export async function destroy(u) {
  const c = T.cards.get(u); if (!c) return false; const a = cardAt(u);
  T.cards.delete(u); T.unglow(u); if (inst()) { T.scene.remove(c.g); return true; }
  later(BREAK_AT + 60, () => T.scene.remove(c.g));   // the card stays whole until its pieces are drawn over it
  const bd = BD(), S = SHAPES[bd], g = spot(cam(), a, true), up = spot(cam(), a), A = 160, B = 400;
  if (bd === 'rewind') { const m = put(g, pic([-110, -110, 220, 220], () => S.ring(0, 0, .8))); go(m, [{ transform: 'scale(.6)', opacity: 0 }, { opacity: .9, offset: .3 }, { transform: 'scale(1.3) rotate(-40deg)', opacity: 0 }], A + B, 60); }
  if (bd === 'rune') { const k = put(g, pic([-80, -100, 160, 200], () => { glow('rg', '#36e0c0', 4); svg('<g filter="url(#rg)"><path d="M-56,-21 L-16,-11 L56,-26 M-16,-11 L4,81" fill="none" stroke="#5fe8cf" stroke-width="3"/></g>'); })); fade(k, [0, 1, 1, 0], 360); }
  if (bd === 'dragon' || bd === 'fire') { const l = put(up, pic([-64, -18, 128, 34], () => S.burnline(CW))); go(l, [{ transform: `translateY(${CH / 2}px)`, opacity: 1 }, { opacity: 1, offset: .8 }, { transform: `translateY(${-CH / 2}px)`, opacity: 0 }], A + B * .7, 0, 'linear');
    const m = put(up, pic([-110, -170, 220, 260], () => S.embers(0, 0, 90, 56))); go(m, [{ transform: `translateY(${CH / 2 - 10}px)`, opacity: 0 }, { opacity: 1, offset: .25 }, { transform: `translateY(-40px)`, opacity: 1, offset: .7 }, { transform: 'translateY(-110px)', opacity: 0 }], A + B + 120, 0, 'linear'); }
  if (bd === 'caster') { const d = put(up, pic([-160, -230, 320, 400], () => S.dust())); go(d, [{ transform: 'translateY(30px) scale(.6)', opacity: 0 }, { transform: 'translateY(12px) scale(.85)', opacity: .9, offset: .3 }, { transform: 'none', opacity: 1, offset: .65 }, { transform: 'translateY(-40px) scale(1.08)', opacity: 0 }], A + B + 160, 0, 'linear'); }
  if (bd === 'fiend') { const pl = put(up, pic([-120, 0, 240, 120], () => { radial('fgp', [[0, '#ff5a32', .6], [1, '#ff3a2a', 0]]); svg('<ellipse cx="0" cy="60" rx="110" ry="50" fill="url(#fgp)"/>'); })); fade(pl, [0, 1, 1, 0], A + B + 120);
    const k = put(g, pic([-90, -60, 180, 180], () => S.crack('M-56,-11 L-11,-1 L56,-21 M-11,-1 L14,81', 4))); go(k, [{ transform: 'none', opacity: 0 }, { transform: 'none', opacity: 1, offset: .2 }, { opacity: .9, offset: .55 }, { transform: 'translateY(36px) scale(.75)', opacity: 0 }], A + B + 60, 0, 'linear'); }
  if (bd === 'light') { const d = put(up, pic([-150, -220, 300, 360], () => S.motes())); go(d, [{ transform: 'translateY(40px) scale(.6)', opacity: 0 }, { transform: 'translateY(14px) scale(.85)', opacity: .9, offset: .35 }, { transform: 'none', opacity: 1, offset: .65 }, { transform: 'translateY(-50px)', opacity: 0 }], A + B + 160, 0, 'linear'); }
  if (bd === 'rift') { fade(put(up, pic([-150, -150, 300, 300], () => S.glow(0, 0, 140, 140, .5))), [0, 1, 0], A + B); const d = put(up, pic([-110, -130, 220, 260], () => S.glints())); go(d, [{ transform: 'scale(.6)', opacity: 0 }, { transform: 'none', opacity: 1, offset: .4 }, { transform: 'translateY(-34px)', opacity: 0 }], A + B + 120, 0, 'linear'); }
  if (bd === 'dark') { const d = put(up, pic([-160, -160, 320, 320], () => S.smoke())); go(d, [{ transform: 'scale(1.25)', opacity: 0 }, { transform: 'scale(1.05)', opacity: .75, offset: .3 }, { transform: 'scale(1) rotate(10deg)', opacity: 1, offset: .65 }, { transform: 'scale(.1) rotate(120deg)', opacity: 0 }], A + B + 120, 0, 'linear');
    const w = put(up, pic([-120, -110, 240, 220], () => S.swirl(0, 0, 80, 1.8, .85, 3))); go(w, [{ transform: 'scale(1.4) rotate(-60deg)', opacity: 0 }, { transform: 'none', opacity: 1, offset: .6 }, { transform: 'scale(0) rotate(200deg)', opacity: 0 }], A + B + 120, 0, 'linear'); }
  const loose = (t0 = 0) => kdrift(S, put(up, pic([-160, -190, 320, 380], () => bits(S, 40, 0, 0, 220, 280, 4, 7, 93))), A + B + 160 - t0, t0);
  if (bd === 'water') { const w = put(up, pic([-150, -150, 300, 300], () => kround(S, 0, 0, .95))); go(w, [{ transform: 'scale(.25)', opacity: 0 }, { opacity: 1, offset: .3 }, { transform: 'scale(1.25)', opacity: 0 }], A + B); loose(); }
  if (bd === 'wind') loose();
  if (bd === 'earth') { fade(put(up, pic([-160, -20, 320, 180], () => svg(haze(0, 70, 150, 70, '#d8964c', .7)))), [0, 1, 0], A + B + 120, 80); loose(80); }
  if (bd === 'zombie') { fade(put(up, pic([-170, -40, 340, 200], () => svg(haze(-40, 74, 110, 54, '#8fd46a', .7) + haze(50, 70, 110, 50, '#6fb24c', .72)))), [0, 1, 1, 0], A + B + 160); loose(); }
  if (bd === 'machine') { fade(put(g, pic([-70, -95, 140, 190], () => lit('#ffb02e', line0('M0,-82V82M-56,-27H56M-56,27H56', '#fff6df', 3), 4))), [0, 1, .8, 0], 380); loose(60); }
  if (bd === 'warrior') { const b = [-150, -130, 300, 260], v = wipe(b, pic(b, () => lit('#e0483a', `<path d="${tear(-140, 99, 140, -99, 14, 0, .5)}" fill="#ffe9cf"/>`)), 'r'); put(up, v); v.to(0, 1, 110); later(110, () => v.to(1, 2, 190)); loose(100); }
  if (bd === 'beast') { const b = [-110, -130, 220, 260], v = wipe(b, pic(b, () => lit('#e8a23c', [-27, 2, 30].map(o => `<path d="${tear(o + 16, -112, o - 16, 112, 8, 4)}" fill="#fff2d4"/>`).join(''))), 'd'); put(up, v); v.to(0, 1, 130); later(150, () => v.to(1, 2, 220)); loose(60); }
  gone(g, A + B + 240); gone(up, A + B + 240); await wait(320 * K()); return true;   // the duel goes on while the last of it fades, as before
}

/* ---------- Victory and Defeat ---------- */
// the last damage: the streak runs on to the loser's Life Points before their number drops to 0 (game.js waits for this, then lets it drop)
export async function lastHit(loser, n, from) {
  if (inst()) return false; const pl = document.getElementById(loser === 0 ? 'lpMe' : 'lpOp'); if (!pl) return false; const mine = loser === 0, M = MOBILE, b = pl.getBoundingClientRect(), sr = ST.getBoundingClientRect(), k = sr.width / (M ? 390 : 1920), q = { x: (b.left + b.width / 2 - sr.left) / k, y: (b.top + b.height / 2 - sr.top) / k, h: b.height / k, l: (b.left - sr.left) / k, r: (b.right - sr.left) / k };
  const A = from != null ? cardAt(from) : null, z = M ? .42 : 1, r = root('ko' + (mine ? ' calm' : '')), a = A ? [A.x, A.y] : [M ? 195 : 960 + SX(), midY()], t = [M ? q.x : q.x, q.y + (M ? 0 : mine ? -30 : 40)];
  const s = streak(a, t, 1 - loser, A ? A.z : z, 300, r); await wait(290 * K());
  burst(spot(r, { x: t[0] + (M ? 0 : mine ? 40 : -40), y: t[1] - (M ? 0 : mine ? 0 : 10), z })); fade(s, [1, 0], 260, 260);
  chip(r, n, M ? Math.max(10, Math.min(300, q.x + 40)) : mine ? q.l + 84 : q.l + 114, M ? (mine ? q.y - q.h / 2 - 44 : q.y + q.h / 2 + 8) : mine ? q.y - q.h / 2 - 72 : q.y + q.h / 2 + 14, 900);
  if (mine) pl.classList.add('bfzero'); gone(r, 1100); return true;
}
let end = null;
// the plate at the center line, held 1.2 s (Victory) or 1 s (Defeat); settle() then takes it down into the duel-over bar
export async function result(win, turnNo, who) {
  if (end) { end.r.remove(); if (end.low) end.low.remove(); end = null; } clearTop(); for (const o of L.querySelectorAll('.lpdrop')) { fade(o, [1, 0], 140); gone(o, 140); }   // the big Life Point number never sits over the plate
  const bd = BD(), S = SHAPES[bd], M = MOBILE, r = root('res' + (win ? ' win' : ' lose')), dm = dimBox(r, win ? (M ? .25 : .3) : .55), a0 = put(r, box('inset:0', win ? '' : 'calm')), c = scene(a0, { native: 1 }), p = scene(r, { native: 1 }); fade(dm, [0, 1], 220);
  const x = M ? 195 : 960, y = M ? 377 : 470; if (M) (win ? winM : loseM)(bd, S, c, x, y); else S.kit ? win ? kbig(S, c, 340) : klose(S, c) : (win ? WIN : LOSE)[bd](S, c);
  const e = plate(p, x, y, { kick: `${win ? 'You' : who || oppName()} won · Turn ${turnNo}`, ttl: win ? 'Victory' : 'Defeat', dig: win ? String(turnNo).padStart(3, '0') : '000', key: win ? 'play' : 'stop', label: !M, ...(M ? { fs: 54, h: 128, w: 350, s: .82, max: 374 } : { fs: 78, h: 150, w: 860, s: 1.5, max: 1100 }) });
  const at = 160, mv = bring(e, 220, at, 1e6, 1, 'res'); end = { r, dm, a0, mv, e, win, p }; const mine = end;
  if (inst()) { await wait(300); return; } await wait((at + 220 + (win ? 1200 : 1000)) * K()); if (end !== mine) return;
}
/* the plate goes down into the duel-over bar (bar: #postBar, hidden until it lands) and the art winds down. Defeat leaves the board dimmed until the
   bar goes; with no bar (tutorial, Practice, the Gauntlet) everything clears */
export async function settle(bar) {
  if (!end) return; const { r, dm, a0, mv, e, win } = end, me = end, ms = 300, b = e.getBoundingClientRect(), sr = ST.getBoundingClientRect(), k = sr.width / (MOBILE ? 390 : 1920); let tf = 'translateY(40px) scale(.9)';
  if (bar) { const q = bar.getBoundingClientRect(), s = Math.min(q.width / b.width, 1), z = Math.max(.3, Math.min(s, q.height / b.height)); tf = `translate(${(q.left + q.width / 2 - b.left - b.width / 2) / k}px,${(q.top + q.height / 2 - b.top - b.height / 2) / k}px) scale(${s},${z})`; bar.animate([{ opacity: 0 }, { opacity: 0, offset: .6 }, { opacity: 1 }], { duration: ms * K() + 80, fill: 'backwards' }); }
  for (const an of mv.getAnimations()) an.cancel(); go(mv, [{ transform: 'none', opacity: 1 }, { opacity: .92, offset: .75 }, { transform: tf, opacity: 0 }], ms + 60, 0, E_IO);
  if (!bar) { fade(a0, [1, 0], ms + 100, 0); fade(dm, [1, 0], ms + 100, 0); gone(r, ms + 200); end = null; }
  else {   // Victory: the board's light stays a moment as the bar lands, then the final board is clear to read. Defeat: the board stays dim until the bar goes
    if (win) { fade(a0, [1, 0], ms); fade(dm, [1, 0], 900, ms); const g = put(r, box('left:0;top:0')), c = scene(g, { native: 1 }), y = MOBILE ? 377 : 470; r.insertBefore(g, r.children[2]); burst(put(c, box(`left:${MOBILE ? 195 : 960}px;top:${y}px;transform:scale(${MOBILE ? 1.1 : 2.2})`)), 1300); }
    else { fade(a0, [1, 0], 900, 600); const low = me.low = root('res set'); fade(dimBox(low, .55), [0, 1], 400, 0); fade(dm, [1, 0], 400, 0); }   // the dimming moves under the Life Points, the log and the keys, so they read
    later(1560, () => { r.remove(); if (win && end === me) end = null; });
    const ob = new MutationObserver(() => { if (!bar.isConnected) { ob.disconnect(); if (end === me) clearEnd(); else { r.remove(); if (me.low) me.low.remove(); } } }); ob.observe(L, { childList: true }); }
  await wait(ms * K());
}
export function clearEnd() { if (end) { end.r.remove(); if (end.low) end.low.remove(); end = null; } for (const e of document.querySelectorAll('.bfzero')) e.classList.remove('bfzero'); }
const spin = (e, from, ms, at = 0) => go(e, [{ transform: from, opacity: 0 }, { opacity: 1, offset: .5 }, { transform: 'none', opacity: 1 }], ms, at);
const WIN = {
  rewind(S, c) { const a = put(c, pic([-600, 40, 3400, 860], () => S.streaks(470, .6, 1, 820))); go(a, [{ transform: 'translateX(-2100px)' }, { transform: 'translateX(-40px)', offset: .22, easing: 'linear' }, { transform: 'translateX(40px)' }], 1700); spin(put(c, pic([610, 120, 700, 700], () => S.ring(960, 470, 3.2))), 'rotate(-120deg) scale(.5)', 420, 60); const b = put(c, pic([1330, 400, 110, 130], () => S.bars(960, 470, 3.2))); b.style.transformOrigin = '50% 84%'; go(b, [{ transform: 'scaleY(0)' }, { transform: 'none' }], 300, 200); },
  rune(S, c) { screenArt('rune', S, c, 320); put(c, runRound(960, 470, 444, 126.5, 10, 420, 200)); },
  dragon(S, c) { spin(put(c, pic([350, -140, 1220, 1220], () => S.ring(960, 470, 4))), 'scale(.25)', 360); go(put(c, pic([300, -60, 1320, 1020], () => S.embers(960, 470, 640, 50))), [{ transform: 'scale(.3)', opacity: 0 }, { transform: 'none', opacity: 1, offset: .3 }, { transform: 'translateY(-60px)', opacity: 1 }], 1700); screenArt('dragon', S, c, 320);
    go(put(c, pic([240, -180, 1440, 1120], () => S.embers(960, 420, 700, 160))), [{ transform: 'translateY(90px)', opacity: 0 }, { transform: 'translateY(30px)', opacity: 1, offset: .25 }, { transform: 'translateY(-50px)', opacity: 1 }], 1800, 0, 'linear'); },
  caster(S, c) { const g = put(c, box('left:0;top:0;opacity:.9')); put(g, sweepRound(960, 470, 388, () => S.rings(960, 470, 360), 420)); spin(put(g, pic([640, 150, 640, 640], () => S.tris(960, 470, 360))), 'rotate(-40deg)', 320, 260);
    [[51, 60]].forEach(() => { const s = put(c, pic([270, 50, 1380, 880], () => { seed = 51; let q = ''; for (let i = 0; i < 60; i++) q += star4(300 + R() * 1320, 80 + R() * 820, 4 + R() * 10, R() > .5 ? '#fff' : '#c8beff', .5 + R() * .5); svg(q); })); fade(s, [0, 1], 460, 80); }); },
  fiend(S, c) { screenArt('fiend', S, c, 320); const p = put(c, pic([820, 360, 280, 220], () => { S.pool(960, 470, 130, 100, .8); S.pool(960, 470, 130, 100, .8); })); spin(p, 'scale(.3)', 300, 60); go(put(c, pic([760, 280, 400, 260], () => S.spray(960, 470))), [{ transform: 'translateY(120px) scale(.4)', opacity: 0 }, { transform: 'translateY(-60px) scale(1.3)', opacity: 1, offset: .5 }, { transform: 'translateY(60px) scale(1.5)', opacity: 0 }], 700, 60); },
  light(S, c) { screenArt('light', S, c, 320); spin(put(c, pic([690, 200, 540, 540], () => svg(star4(960, 470, 260, '#fffaf0', .55)))), 'scale(.1)', 320, 60); },
  dark(S, c) { screenArt('dark', S, c, 420); spin(put(c, pic([430, 30, 1060, 880], () => { seed = 7; S.ink(blob(960, 470, 420, 24, .25), .55); })), 'scale(.2)', 360, 40); spin(put(c, pic([630, 200, 660, 540], () => S.swirl(960, 470, 300, 1.5, 1, 4))), 'rotate(-160deg) scale(.4)', 460, 80); },
};
WIN.rift = (S, c) => { screenArt('rift', S, c, 380); };
const LOSE = {   // drawn in the board's own way, winding down; the calm wrapper greys it once
  rewind(S, c) { const b = put(c, pic([280, 280, 1460, 380], () => { const cols = ['#7a6858', '#5a4c40', '#9a8a78']; let s = ''; seed = 61; for (let i = 0; i < 14; i++) s += `<rect x="${300 + R() * 1100}" y="${300 + R() * 340}" width="${120 + R() * 300}" height="3" fill="${cols[i % 3]}" opacity=".6"/>`; svg(s); })); go(b, [{ transform: 'translateX(-700px)', opacity: 0 }, { opacity: 1, offset: .3 }, { transform: 'none', opacity: 1 }], 1000, 0, 'cubic-bezier(.1,.7,.1,1)'); },
  rune(S, c) { go(put(c, pic([340, 60, 1240, 820], () => { seed = 62; for (let i = 0; i < 9; i++) { const a = R() * Math.PI * 2; svg(`<path d="${jag(960, 470, 960 + Math.cos(a) * 600, 470 + Math.sin(a) * 380, 10, 18)}" fill="none" stroke="#7d8a8e" stroke-width="3" opacity=".7"/>`); } })), [{ transform: 'scale(.1)', opacity: 0 }, { opacity: 1, offset: .4 }, { transform: 'none', opacity: 1 }], 420); },
  dragon(S, c) { go(put(c, pic([310, 140, 1300, 720], () => { seed = 63; let s = ''; for (let i = 0; i < 120; i++) s += `<circle cx="${320 + R() * 1280}" cy="${150 + R() * 700}" r="${1 + R() * 3}" fill="#8a7a70" opacity="${.3 + R() * .5}"/>`; svg(s); })), [{ transform: 'translateY(-90px)', opacity: 0 }, { opacity: 1, offset: .25 }, { transform: 'none', opacity: 1 }], 1500, 0, 'linear'); },
  caster(S, c) { const g = put(c, box('left:0;top:0;opacity:.5')), h = 380; const half = pic([960 - h, 470, 2 * h, h], () => S.rings(960, 470, 330)); put(g, half); fade(half, [0, 1], 300); const b = pic([960 - h, 470 - h, h, h], () => S.rings(960, 470, 330)); put(g, b); fade(b, [0, .7, .12], 700); },
  fiend(S, c) { const b = [200, 150, 1560, 720], w = t => pic(b, () => { if (!t) return S.cold(); seed = 64; for (let i = 0; i < 6; i++) S.crack(jag(250 + R() * 400, 200 + R() * 600, 1300 + R() * 400, 200 + R() * 600, 24, 22), 4); }); fade(put(c, w(0)), [0, 1], 300); fade(put(c, w(1)), [1, .8, 0], 800); },
  light(S, c) { go(put(c, pic([260, -230, 1400, 1400], () => S.rays(960, 470, 120, 700, 20, .1, .25, .05))), [{ transform: 'scale(1.2)', opacity: 1 }, { transform: 'none', opacity: 1, offset: .4 }, { transform: 'scale(.96)', opacity: .8 }], 1200); },
  dark(S, c) { go(put(c, pic([60, -230, 1800, 1400], () => { seed = 7; S.ink(blob(960, 470, 700, 26, .2), .8); })), [{ transform: 'scale(1.5)', opacity: 0 }, { transform: 'none', opacity: 1 }], 460); },
};
LOSE.rift = (S, c) => { fade(put(c, pic([260, 380, 1400, 180], () => S.seam(260, 1660, 470, 1.6))), [0, .8, .35], 1200); };
const klose = (S, c) => { go(put(c, kpic(S, 960, 470, 3)), [{ transform: 'scale(1.15)', opacity: 0 }, { transform: 'none', opacity: .7 }], 500); go(put(c, pic([260, 60, 1400, 860], () => bits(S, 60, 960, 470, 1300, 700, 5, 8, 92))), [{ transform: 'translateY(-60px)', opacity: 0 }, { opacity: .8, offset: .3 }, { transform: 'none', opacity: .8 }], 1300, 0, 'linear'); };
// phones: the zone light blown up behind the plate
const resRing = (c, x, y, s, ms) => { const g = put(c, box(`left:${x}px;top:${y}px`)); ring(g, s, ms, 0); };
function winM(bd, S, c, x, y) { if (bd === 'rune') put(c, runRound(x, y, 189, 66.5, 10, 420, 160)); else resRing(c, x, y, 1.5, 380); if (bd === 'rewind') { const a = put(c, pic([-900, y - 150, 1900, 300], () => S.streaks(y, .6, 1, 260), 390)); go(a, [{ transform: 'translateX(-700px)' }, { transform: 'translateX(-14px)', offset: .25, easing: 'linear' }, { transform: 'translateX(14px)' }], 1600); } }
function loseM(bd, S, c, x, y) { if (bd === 'rune') put(c, runRound(x, y, 189, 66.5, 10, 420, 160)); else resRing(c, x, y, 1.2, 420); }

export function setReduced(value) { REDUCED = value; }
