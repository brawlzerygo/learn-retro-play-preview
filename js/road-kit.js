/* The Road to Nationals' drawing kit: wooden frames, buttons, keys, tiles and glows as small pixel pictures, and one way to set text.
   Sizes are in art pixels. A picture is drawn once, kept, and shown enlarged with square pixels (3 times on a computer, once on a phone). */
import { say as tr, pieces } from './i18n.js?v=1277&b=1798868486'; export { tr, pieces };
export const foreign = () => document.documentElement.lang !== 'en';   // another language's words go in before a line is measured or broken
const INK = [36, 20, 48], WD = [196, 128, 60], WDL = [244, 184, 92], WDD = [132, 78, 48], IN = [38, 28, 58], RED = [200, 34, 50], REDL = [244, 98, 96], REDD = [134, 18, 40];
export const COL = { cream: '#fff3df', gold: '#ffcb5c', gold2: '#ffd66e', dim: '#c4b4cc', rose: '#ff9688', lose: '#f69684', won: '#96dea4', off: '#a498ac', normal: '#348054', hard: '#c82232' };
const kept = new Map(), css = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
function pic(key, w, h, draw) {
  if (kept.has(key)) return kept.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  draw((x, y, x1, y1, col, a) => { if (x1 >= x && y1 >= y) { g.fillStyle = css(col, a); g.fillRect(x, y, x1 - x + 1, y1 - y + 1); } }, g);
  const u = c.toDataURL(); kept.set(key, u); return u;
}
const corners = (g, w, h) => { for (const [x, y] of [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]]) g.clearRect(x, y, 1, 1); };
function wood(R, g, w, h, thin) {
  const rings = thin ? [INK, WD] : [INK, WD, WD, INK], q = rings.length;
  rings.forEach((c, i) => R(i, i, w - 1 - i, h - 1 - i, c)); R(q, q, w - 1 - q, h - 1 - q, IN);
  R(2, 1, w - 3, 1, WDL); R(1, 2, 1, h - 3, WDL); R(2, h - 2, w - 3, h - 2, WDD); R(w - 2, 2, w - 2, h - 3, WDD);
  for (const [x, y] of [[1, 1], [w - 2, 1], [1, h - 2], [w - 2, h - 2]]) R(x, y, x, y, INK);
  corners(g, w, h);
}
export const frame = (w, h, thin = 0) => pic(`f${w},${h},${thin}`, w, h, (R, g) => wood(R, g, w, h, thin));
/* red: the main choice. 2: the same button in the Shadow Realm's purple (Zack, 2027-01-01). off: nothing to press yet */
export const button = (w, h, red = 1, off = 0) => pic(`b${w},${h},${red},${off}`, w, h, (R, g) => {
  wood(R, g, w, h, 0);
  if (red || off) { R(4, 4, w - 5, h - 5, off ? [74, 64, 84] : red === 2 ? [110, 52, 176] : RED); if (!off) { R(4, 4, w - 5, 4, red === 2 ? [160, 98, 226] : REDL); R(4, h - 5, w - 5, h - 5, red === 2 ? [70, 30, 120] : REDD); } }
  if (off) { const d = g.getImageData(0, 0, w, h), p = d.data; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (x > 3 && y > 3 && x < w - 4 && y < h - 4) continue; const i = (y * w + x) * 4, m = (p[i] + p[i + 1] + p[i + 2]) / 3; [40, 32, 50].forEach((v, k) => { p[i + k] = m * .42 + v; }); } g.putImageData(d, 0, 0); }
});
export const key = (w, h) => pic(`k${w},${h}`, w, h, (R, g) => { R(0, 0, w - 1, h - 1, INK); R(1, 1, w - 2, h - 2, RED); R(1, 1, w - 2, 1, REDL); R(1, h - 2, w - 2, h - 2, REDD); corners(g, w, h); });
export const tile = (w, h, on = 0) => pic(`t${w},${h},${on}`, w, h, (R, g) => {
  R(0, 0, w - 1, h - 1, INK); R(1, 1, w - 2, h - 2, on ? [255, 226, 130] : WD); R(2, 2, w - 3, h - 3, on ? [255, 190, 60] : WDD);
  if (!on) { R(1, 1, w - 2, 1, WDL); R(1, 1, 1, h - 2, WDL); R(2, 2, w - 3, 2, WD); R(2, 2, 2, h - 3, WD); }
  R(3, 3, w - 4, h - 4, on ? [74, 46, 66] : IN); corners(g, w, h);
});
/* the glow round something picked: 5 art pixels wider on every side */
export const halo = (w, h) => pic(`h${w},${h}`, w + 10, h + 10, (R, g) => [.13, .2, .3, .42, .58].forEach((a, i) => { g.clearRect(i, i, w + 10 - 2 * i, h + 10 - 2 * i); R(i, i, w + 9 - i, h + 9 - i, [255, 196, 70], a); }));
const HUE = [[92, 122, 150], [138, 108, 160], [92, 136, 120], [168, 122, 92], [150, 100, 112], [112, 118, 164]];
export const hue = name => css(HUE[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % 6]);

export const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
let ruler = null; export const remeasure = () => { ruler = null; };   // a canvas keeps measuring with the stand-in font it started with, so it starts over once the real one is in
const fam = () => `700 100px "Space Grotesk", sans-serif`;
export function wide(text, size, medium = 0) { if (!ruler) { ruler = document.createElement('canvas').getContext('2d'); ruler.lrRaw = 1; } /* lrRaw: js/i18n.js leaves the words alone, they are translated before they get here */ ruler.font = fam(medium); return ruler.measureText(text).width * size / 100; }
/* the biggest size up to `size` that keeps the text inside `max` */
export function fit(text, size, max, medium = 0) { while (max && size > 8 && wide(text, size, medium) > max) size--; return size; }
/* Space Grotesk draws a straight quote mark as a closing one, so the opening ones are set here */
export const curly = s => String(s).replace(/(^|[\s(\[\u2014])"/g, '$1\u201c').replace(/"/g, '\u201d');
export function wrap(text, size, max, medium = 0) {
  const out = []; let line = '';
  for (const w of curly(tr(text)).split(' ')) { const t = line ? line + ' ' + w : w; if (line && wide(t, size, medium) > max) { out.push(line); line = w; } else line = t; }
  if (line) out.push(line); return out.length > 1 ? pieces(out) : out;
}
/* on a phone where everything is drawn smaller, the smallest letters give back up to 10% so they stay readable */
let LOW = 0; export const small = s => { LOW = s < 1 ? 9.5 / s : 0; };
/* one line of text. at: 'l', 'm' or 'r' for where x is, with 'm' added when y is the line's middle and not its top */
export function T(x, y, text, size, o = {}) {
  text = curly(tr(text)); const { col = COL.cream, at = 'l', max = 0, medium = 0, shadow = 1, cls = '', attr = '' } = o, s = fit(text, LOW > size ? Math.round(Math.min(LOW, size * 1.1) * 2) / 2 : size, max, medium), lh = s * 1.276;
  const tx = at[0] === 'm' ? '-50%' : at[0] === 'r' ? '-100%' : '0', top = at[1] === 'm' ? y - lh / 2 : y;
  return `<span class="rt${cls ? ' ' + cls : ''}" ${attr} style="left:${x}px;top:${top}px;font-size:${s}px;font-weight:700;color:${col};transform:translateX(${tx});${shadow ? `text-shadow:${Math.floor(s / 22) + 1}px ${Math.floor(s / 18) + 1}px #08050c` : ''}">${esc(text)}</span>`;
}
/* a kit picture at x, y, `z` screen pixels for each art pixel */
export const P = (src, x, y, w, h, z, cls = '', attr = '') => `<i class="rp${cls ? ' ' + cls : ''}" ${attr} style="left:${x}px;top:${y}px;width:${w * z}px;height:${h * z}px;background-image:url(${src})"></i>`;
/* a button that can be pressed: v is what it does, w and h in art pixels */
export function B(v, label, x, y, w, h, z, size, o = {}) {
  const { red = 1, off = 0, small = 0 } = o, W = w * z, H = h * z;
  return `<button type="button" class="rb"${off ? ' disabled' : ` data-v="${esc(v)}"`} style="left:${x}px;top:${y}px;width:${W}px;height:${H}px;background-image:url(${small ? key(w, h) : button(w, h, red, off)})">${T(W / 2, H / 2, label, size, { at: 'mm', max: W - 10 * z, col: off ? COL.off : COL.cream })}</button>`;
}
/* a picture without its empty edges. The original shows until it is ready */
const cut = new Map();
export function trimmed(src) { return cut.get(src) || src; }
export const trim = srcs => Promise.all(srcs.filter(s => !cut.has(s)).map(async s => {
  const i = new Image(); i.src = s; try { await i.decode(); } catch { return; } const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data; let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1; for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 20) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 < x0) return; const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1; o.getContext('2d').drawImage(c, -x0, -y0); cut.set(s, o.toDataURL());
  if (s.includes('heart')) { const q = o.getContext('2d'), p = q.getImageData(0, 0, o.width, o.height), e = p.data; for (let j = 0; j < e.length; j += 4) { const v = (e[j] + e[j + 1] + e[j + 2]) * .1; e[j] = v + 34; e[j + 1] = v + 30; e[j + 2] = v + 42; } q.putImageData(p, 0, 0); cut.set(s + ':lost', o.toDataURL()); }   // a life that is gone
}));
