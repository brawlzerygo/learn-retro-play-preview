/* The colors of the season boards (ranked; locked 2026-12-23). A season board is the Dragon board with every color moved onto its rank's own scale, and
   the season's stone picture on top. js/boards.js colors the table with this, tools/season-css.mjs the plates and keys around it. */
const RK = [['#2a130a', '#8a4a24', '#e39a62'], ['#151b23', '#66758a', '#d5dde6'], ['#2c1a04', '#a8740f', '#ffd257'], ['#04211e', '#17756a', '#8ff0e0'], ['#06143a', '#1f56c8', '#a9ceff'], ['#170738', '#4a2a80', '#e0b64e'], ['#0c0a0d', '#8a1c14', '#e8bc58']];
export const ICON = ['dragon-head', 'dragon-head', 'dragon-head', 'dragon-head', 'winged-emblem', 'daemon-skull', 'crown'];
const hx = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), h2 = a => a.map(v => v.toString(16).padStart(2, '0')).join('');
function ramp(c, r) {
  const [dk, md, hi] = RK[r].map(hx), l = (Math.max(...c) * .6 + (c[0] * .3 + c[1] * .59 + c[2] * .11) * .4) / 255, m = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  return l < .12 ? m([6, 5, 6], dk, l / .12) : l < .5 ? m(dk, md, (l - .12) / .38) : l < .82 ? m(md, hi, (l - .5) / .32) : m(hi, [255, 250, 242], Math.min(1, (l - .82) / .16));
}
// a color (0xRRGGBB) or any text with colors in it, on rank r's scale. Black shadows stay black
export const tint = r => v => typeof v === 'number' ? parseInt(h2(ramp(hx('#' + v.toString(16).padStart(6, '0')), r)), 16)
  : v.replace(/#([0-9a-f]{6})\b/gi, (_, h) => '#' + h2(ramp(hx('#' + h), r))).replace(/rgba\((\d+),(\d+),(\d+),/g, (_, a, b, c) => (+a || +b || +c) ? 'rgba(' + ramp([+a, +b, +c], r).join(',') + ',' : _);
