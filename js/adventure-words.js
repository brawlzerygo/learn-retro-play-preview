/* The Shadow Realm's signs and buttons in another language. Their words are drawn as pixels or split over two lines, so a phrase is translated whole first and then split
   and measured here. In English every one of these gives back what it was given. */
import { tr, pieces } from './i18n.js?v=1277&b=1798868486';
import { wide } from './road-kit.js?v=1277&b=1798868486';
export const foreign = () => document.documentElement.lang !== 'en';
/* two lines of about the same width, or one short word */
export function halves(t) { const w = t.split(' '); if (w.length < 2) return [t]; let best = null, top = 1e9; for (let i = 1; i < w.length; i++) { if (/^[-&]$/.test(w[i - 1])) continue; const a = [w.slice(0, i).join(' '), w.slice(i).join(' ').replace(/^- /, '')], z = Math.max(...a.map(x => wide(x, 20))); if (z < top) { top = z; best = a; } } return best; }
/* a name the English splits by hand. name: the same name in one piece */
export const duo = (two, name) => { if (!foreign()) return two; const t = tr(name); return t === name ? two : pieces(halves(t)); };
/* a button with a name in it: fill('BUY {0}', 'POT OF GREED'). The name is already translated. where: this screen has its own wording ('ENTER {0}@realm') */
export const fill = (words, x, where) => foreign() ? pieces([tr(words + (where ? '@' + where : '')).replace('{0}', () => x)])[0] : words.replace('{0}', () => x);
/* the biggest letters, up to `size`, that keep every line inside `max` */
export const fitted = (lines, size, max) => Math.min(size, ...lines.map(x => Math.floor(max / Math.max(wide(x, 100), 1) * 1000) / 10));

/* a place's object as a question: "Raid the rack?" */
export const ask = t => { if (!foreign()) return t + '?'; const l = document.documentElement.lang.slice(0, 2), x = tr(t); return pieces([(l === 'es' ? '¿' : '') + x + (l === 'fr' ? '\u00a0?' : '?')])[0]; };
/* a label only a screen reader says, made of several phrases */
export const spoken = (s, ...l) => foreign() ? pieces([s.replace(/\{(\d)\}/g, (_, i) => tr(l[i]))])[0] : s.replace(/\{(\d)\}/g, (_, i) => l[i]);

/* After a screen is drawn in another language: whatever is wider than its sign, button or tile gets smaller letters, or a second line where there is room. English is never touched. */
const range = e => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); };
const inside = (e, box, x, y) => { const q = range(e), r = box.getBoundingClientRect(), k = r.width / box.offsetWidth || 1; return q.left >= r.left + Math.min(x, 12) * k && q.right <= r.right - x * k && q.top >= r.top + y * k && q.bottom <= r.bottom - y * k; };
const shrink = (l, ok, min) => { let s = l.map(e => parseFloat(getComputedStyle(e).fontSize)); while (!ok() && s.some(x => x > min)) { s = s.map(x => Math.max(min, x - .5)); l.forEach((e, i) => { e.style.fontSize = s[i] + 'px'; }); } };
export function roomy(root, m) {
  if (!foreign() || !root?.isConnected) return; const all = q => [...root.querySelectorAll(q)].filter(e => e.offsetWidth);
  for (const e of all('.lp:is(.k-perk,.k-pick) .kli, .lp.k-risk:not(.say) .kli, .lp.k-title .kli')) { const lp = e.parentElement, perk = lp.matches('.k-perk'), lines = [...e.querySelectorAll(perk ? 'div>*' : ':scope>b,:scope>span')]; if (perk) lp.classList.add('wrap'); for (const x of lines) shrink([x], () => { const q = range(x), r = lp.getBoundingClientRect(), k = r.width / lp.offsetWidth || 1; return q.right <= r.right - (lp.matches('.k-title') ? 27 : 15) * k && q.left >= r.left + 12 * k; }, 9); if (perk) shrink(lines.slice(1), () => inside(e.querySelector('div'), lp, 0, 9), 9); }
  for (const e of all('.rtile')) { const l = [...e.querySelectorAll('i'), ...e.querySelectorAll('b')], ok = () => l.every(x => inside(x, e, m ? 8 : 22, m ? 7.5 : 21.5)); if (l[1]) shrink([l[0]], ok, parseFloat(getComputedStyle(l[0]).fontSize) * .78); shrink(l, ok, 8); }
  for (const e of all('.tl')) { const g = document.createRange(), t = e.lastChild; if (t?.nodeType === 3) shrink([e], () => { g.selectNode(t); return g.getBoundingClientRect().width <= e.getBoundingClientRect().width; }, 8); }
  for (const e of all('.avpz .cs>button')) { const ok = () => range(e).width <= e.getBoundingClientRect().width + 1; if (!ok() && m && !e.parentElement.matches('.four')) shrink([e], ok, 9); else if (!ok()) { const was = e.style.fontSize, s = parseFloat(getComputedStyle(e).fontSize); shrink([e], ok, s * .88); if (!ok()) { e.style.fontSize = was; e.classList.add('wrap'); shrink([e], ok, 9); } } }
  for (const e of all('.avpz .lb')) shrink([e, ...e.children], () => e.scrollWidth <= e.clientWidth + 1 && e.offsetHeight < parseFloat(getComputedStyle(e).fontSize) * 2.1, 10);
  for (const e of all('.lp.k-stat .kli')) shrink([...e.querySelectorAll('b')], () => { const a = range(e.firstElementChild), b = range(e.lastElementChild), q = e.parentElement.getBoundingClientRect(), k = q.width / e.parentElement.offsetWidth || 1; return a.left >= q.left + 12 * k && b.right <= q.right - 12 * k; }, 10);
  if (m) for (const e of all('.nm p')) if (!e.querySelector('br')) shrink([e], () => e.offsetHeight < parseFloat(getComputedStyle(e).fontSize) * 2, 10);
  for (const e of all('.lp.k-end .rl,.lp.k-end .nw>div')) { const lp = e.closest('.lp'); shrink([e], () => e.scrollWidth <= e.clientWidth + 1 && inside(e, lp, 22, 0), 9); }
}
