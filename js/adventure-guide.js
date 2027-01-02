/* Night Assailant, who guides you through the Shadow Realm (approved pictures: notes adventure-dec25/welcome, Zack, 2026-12-27): the fall into the portal, his
   eyes in the dark, his five welcome screens the first time, and his three returns (the first two gates, a lost life, the final gate), each once per player.
   Kari's memory keeps what was seen, so it follows the account; on the preview he comes back every visit. Tests skip him with &notour, unless &guide is there too. */
import * as A from './adventure.js?v=1277&b=1798868486';
import { placeNames } from './adventure-alive.js?v=1277&b=1798868486';
import { seen, mark } from './kari.js?v=1277&b=1798868486';
import { tr, pieces } from './i18n.js?v=1277&b=1798868486';
import { foreign, duo } from './adventure-words.js?v=1277&b=1798868486';
const Q = self.location?.search || '', OFF = /[?&]notour\b/.test(Q) && !/[?&]guide\b/.test(Q);
export const LINES = [
  ['Welcome to the Shadow Realm, duelist.', 'The lights you see are the souls of those who lost here.'],
  ['The only way out is to win 16 duels across four realms.', 'You’ll choose the first three, but the last stays hidden until you reach it.'],
  ['Your deck was lost to the shadows, so you’ll start with a new one.', 'Claim a card from each monster you defeat to make it stronger.'],
  ['Every realm has its own rule, and it affects both duelists.', 'Read it before you step through the gate.'],
  ['Each defeat costs you a life, and if you lose them all, your soul stays here.', 'I only made it as far as the final gate.']];
export const BACK = { two: ['You can only enter one of these gates.', 'Read both rules before you choose.', 'GOT IT'], lost: ['You lost a life, but your soul is still yours.', 'Look over your deck before you try again.', 'GOT IT'], gate: ['This is as far as I ever made it.', 'May the Pharaoh guide you, duelist.', 'GO ON'] };
/* he shows these before you pick a card pool, so every one is in all three (guard: tools/test_adventure_guide.cjs) */
export const START = ['32274490', '91152256', '13039848'], END = ['72989439', '82301904', '55144522'];   // Skull Servant, Celtic Guardian, Giant Soldier of Stone; Black Luster Soldier - Envoy, Chaos Emperor Dragon - Envoy, Pot of Greed
const GATES = ['coffin', 'ocean', 'toon', 'rune'], ease = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x), DARK = '#05030b';

/* x: what adventure-ui.js lends: L() its layout, root(), px, ic, snd, calm, covered, img (a card's picture), sleep, frame */
export function guide(x) {
  const { px, ic, snd, calm } = x, key = k => 'sr:' + k, want = (k, again) => !OFF && (again || !seen(key(k))), done = k => mark(key(k));
  const big = (t, s, c, max) => px(t, s, c, '#000', max).replace('<canvas ', `<canvas data-z="${x.L().m ? 1 : 1.5}" `), at = (s, h = '', c = '') => `<div class="ga ${c}" style="${s}">${h}</div>`;
  const pics = () => { const v = x.L().m ? 'phone' : 'web'; return ['night-' + v, 'plain-wide', 'plain-main', 'heart-big', 'coffin-realm', 'ocean-realm', ...GATES.map(g => `gate-${g}-c-${v}`), `crossone-${v}`, ...(calm() ? [] : placeNames('crossone', v))]; };
  /* his box: k is a welcome screen's number or the name of a return */
  const place = k => { const { m, H } = x.L(), R = typeof k === 'string', w = m ? 366 : 1400, h = m ? k === 'lost' ? 280 : R ? 258 : 326 : R ? 348 : 408, X = !m && k === 'lost' ? 460 : ((m ? 390 : 1920) - w) / 2, Y = H - h - (m ? 12 : 40), n = m ? 72 : 96, f = m ? 2 : 3; return { m, R, w, h, X, Y, n, f, qx: m ? X + 20 : X + 48, qy: m ? Y - 56 : Y + (h - n * f) / 2 }; };
  function box(k) {
    const { m, R, w, h, X, Y, n, f, qx, qy } = place(k), l = R ? BACK[k] : LINES[k], z = m ? 1 : 1.5, o = 28, W = m ? 390 : 1920, bx = m ? W / 2 : X + w - 200, by = m ? Y + h - 40 : Y + h - 60, dx = m ? W / 2 : qx + n * f + 104;
    return `<div class="gd${m ? ' m' : ''}" role="dialog" aria-label="Night Assailant">` + at(`left:${X}px;top:${Y}px;width:${w}px;height:${h}px`, `<div class="gpl" style="left:${-o * z}px;top:${-o * z}px;width:${w / z + o * 2}px;height:${h / z + o * 2}px;transform:scale(${z});border-image-source:url(${ic('plain-wide')})"></div>`
        + `<div class="gn" style="${m ? `left:${22 + n * f + 14}px;top:30px` : `left:${n * f + 92}px;top:46px`}">${big('Night Assailant', m ? 20 : 21, '#bdf0ff', foreign() && m ? w - n * f - 52 : 0)}</div>`
        + `<div class="gw" style="${m ? 'left:22px;right:22px;top:106px' : `left:${n * f + 92}px;right:56px;top:${46 + 42 + 12}px`}">${pieces(l.slice(0, 2).map(t => tr(t))).map(t => `<p data-noi18n aria-label="${t}"><span aria-hidden="true" data-w="${t}">${t}</span></p>`).join('')}</div>`)
      + at(`left:${qx}px;top:${qy}px;width:${n * f}px;height:${n * f}px;--f:${f}px`, `<img src="${ic('night-' + (m ? 'phone' : 'web'))}" style="width:${n * f}px" alt="">`, 'gq')
      + (R ? '' : at(`left:${dx - 60}px;top:${m ? Y + h - 88 : Y + h - 66}px;width:120px`, LINES.map((_, i) => `<i${i === k ? ' class="on"' : ''}></i>`).join(''), 'gdots'))
      + `<button type="button" class="gdkey" data-v="${R ? 'gok' : 'gnext'}" style="left:${bx - 96 * z}px;top:${by - 37.5 * z}px;width:${192 * z}px;height:${75 * z}px"><img src="${ic('plain-main')}" alt="">${big(R ? l[2] : k === LINES.length - 1 ? 'ENTER' : 'NEXT', 17, '#fff3df')}</button></div>`;
  }
  /* what each welcome screen shows above him. A short phone moves it up */
  function show(k) {
    const { m, H } = x.L(), W = m ? 390 : 1920, up = m ? Math.round((844 - H) * .2) : 0;
    if (k === 1) { const z = m ? .84 : 2, cw = m ? 94 : 300, X0 = m ? 7 : 360, Y = m ? 120 - up : 150, aw = (m ? 195 : 640) * z, tp = (m ? 86 : 32) * z, h = (m ? 142 : 210) * z;
      return GATES.map((g, i) => { const q = i === 3; return at(`left:${X0 + i * cw}px;top:${Y}px;width:${cw}px;height:${h}px;${q ? `filter:drop-shadow(0 0 ${m ? 4 : 6}px #6fd6ee)` : ''}`, at(`inset:0;overflow:hidden;clip-path:polygon(${q ? '13% 0,87% 0,87% 80%,92% 80%,92% 100%,8% 100%,8% 80%,13% 80%' : '0 0,100% 0,100% 80%,95% 80%,95% 100%,5% 100%,5% 80%,0 80%'})`, `<img src="${ic(`gate-${g}-c-${m ? 'phone' : 'web'}`)}" style="position:absolute;width:${aw}px;left:${cw / 2 - aw / 2}px;top:${-tp}px;${q ? 'filter:brightness(0)' : ''}" alt="">`) + (q ? at(`left:0;right:0;top:${m ? 42 : 150}px;display:grid;place-items:center`, big('?', m ? 28 : 40, '#bdf0ff')) : '')); }).join(''); }
    if (k === 2) { const w = m ? 52 : 170, Y = (m ? 150 : 200) - up, g = m ? 5 : 14, rw = w * 3 + g * 2, row = (l, X, t, c) => at(`left:${X}px;top:${Y}px`, `<div style="display:flex;gap:${g}px">${l.map(i => `<img class="gc" src="${x.img(i)}" style="width:${w}px" alt="">`).join('')}</div><div style="display:grid;place-items:center;margin-top:${m ? 8 : 18}px">${big(t, m ? 15 : 17, c, foreign() ? m ? 170 : 400 : 0)}</div>`);
      return row(START, m ? 12 : W / 2 - 60 - rw, 'Where you start', '#c9c7d2') + at(`left:${m ? W / 2 - 9 : W / 2 - 12}px;top:${Y + w * .73 - (m ? 12 : 24)}px`, big('›', m ? 26 : 44, '#bdf0ff')) + row(END, m ? W - 12 - rw : W / 2 + 60, 'Where you end up', '#ffc74a'); }
    if (k === 3) { const z = m ? .92 : 1.7, w = 176 * z, h = 188 * z, Y = (m ? 130 : 120) - up;
      return [['vampire', '#ffc74a'], ['ocean', '#ffd0b0']].map(([r, c], j) => { const R = A.realms[r]; return at(`left:${(m ? [22, 206] : [610, 1010])[j]}px;top:${Y}px;width:${w}px;height:${h}px`, `<img src="${ic(R.kit + '-realm')}" style="position:absolute;width:${288 * z}px;left:${-56 * z}px;top:${-56 * z}px" alt=""><div class="gr" style="gap:${m ? 1 : 3}px">${duo(R.name.split(' '), R.name).map(t => big(t, m ? 18 : 21, c, foreign() ? 142 : 0)).join('')}<div style="margin-top:${m ? 8 : 14}px;font-size:${m ? 13 : 22}px;max-width:${m ? 126 : 236}px">${R.rule.t}.</div></div>`); }).join(''); }
    if (k === 4) return at(`left:0;width:${W}px;top:${(m ? 200 : 260) - up}px;display:flex;justify-content:center;gap:${m ? 18 : 40}px`, `<img src="${ic('heart-big')}" style="width:${m ? 55 : 132}px" alt="">`.repeat(3));
    return '';
  }
  const skip = () => `<button type="button" class="gskip${x.L().m ? ' m' : ''}" data-v="gskip">Skip</button>`;

  /* his words are typed at the pace of the opponents' quotes, with a low tap for every second letter. A tap anywhere shows the rest */
  let T = null; const spans = () => [...x.root().querySelectorAll('.gd [data-w]')];
  const lay = () => { let n = T.n; for (const b of spans()) { const w = b.dataset.w, k = Math.max(0, Math.min(w.length, n)); b.innerHTML = w.slice(0, k) + (k < w.length ? `<i>${w.slice(k)}</i>` : ''); n -= w.length; } };
  function talk(k) {   // after every draw: his box, or null
    if (k == null) { T = null; return; } const l = spans().map(b => b.dataset.w); if (!l.length) return; if (T?.k === k) return lay();
    const t = l.join(''), me = T = { k, n: calm() || x.root().classList.contains('shot') ? 1e3 : 0, len: t.length }; let next = 0, heard = 0;
    const tick = now => { if (T !== me || me.n >= t.length || !x.root()) return; if (x.covered()) next = now + 150; else if (now >= next) { const c = t[me.n++]; lay(); if (c !== ' ' && heard++ % 2 === 0) snd('type'); next = now + (/[.?!,]/.test(c) ? 220 : 30); } requestAnimationFrame(tick); };
    lay(); requestAnimationFrame(tick);
  }
  const typing = () => !!T && T.n < T.len, finish = () => { T.n = 1e3; lay(); };

  /* into the portal: the picture grows around the doorway while arch after arch opens inside it, until all is dark. `under` puts up the next screen behind the dark; eyes: he is on it */
  async function fall(under, eyes, stop) {
    const root = x.root(); if (calm()) { const f = root.querySelector('.fd'); f.classList.add('on'); await under(); await x.sleep(60); f.classList.remove('on'); return; }
    const { m, H, side } = x.L(), W = m ? 390 : 1920, p = m ? 2 : 3, FW = W + side * 2, at = root.querySelector('.zo .half.a'), C = m ? [195, 156 + (parseFloat(at?.style.top) || 0)] : [478.5 + (parseFloat(at?.style.left) > 0 ? 960 : 0), 378 + (parseFloat(at?.style.top) || 72)], hw = m ? 30 : 60, hh = m ? 56 : 96, cv = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
    const still = cv(FW, H), s = still.getContext('2d'); s.imageSmoothingEnabled = false;
    for (const b of root.querySelectorAll('.zo .half')) { const q = e => ['left', 'top', 'width', 'height'].map(k => parseFloat(e.style[k])), [l, t, w, h] = q(b); s.save(); s.beginPath(); s.rect(l + side, t, w, h); s.clip();
      for (const i of b.querySelectorAll('img')) { const [il, it, iw, ih] = q(i), hh_ = ih || iw * i.naturalHeight / (i.naturalWidth || 1), X = l + side + il; if (!i.naturalWidth) continue; if (i.classList.contains('flip')) { s.save(); s.translate(X + iw, 0); s.scale(-1, 1); s.drawImage(i, 0, t + (it || 0), iw, hh_); s.restore(); } else s.drawImage(i, X, t + (it || 0), iw, hh_); }
      if (b.classList.contains('f')) { const g = s.createLinearGradient(0, t, 0, t + h); g.addColorStop(.26, '#0b0d1800'); g.addColorStop(.56, '#0b0d18d9'); g.addColorStop(1, '#0b0d18f2'); s.fillStyle = g; s.fillRect(l + side, t, w, h); } s.restore(); }
    s.fillStyle = '#6d7183'; if (m) s.fillRect(0, H / 2 - 5, FW, 10); else s.fillRect(side + 951, 0, 18, H); s.fillStyle = '#1d1e26'; if (m) s.fillRect(0, H / 2 - 3, FW, 6); else s.fillRect(side + 954, 0, 12, H);
    const o = document.createElement('div'); o.className = 'gz'; const c = cv(FW, H), g = c.getContext('2d'), lo = cv(Math.ceil(FW / p), Math.ceil(H / p)), d = lo.getContext('2d'); c.style.cssText = `left:${3000 - side}px;top:200px;width:${FW}px;height:${H}px`; o.append(c); root.append(o); g.imageSmoothingEnabled = false;
    let cut = false; stop(() => { cut = true; }); const wait = async ms => { const e = performance.now() + ms; while (!cut && performance.now() < e) await x.frame(); };
    try {
      snd('fall', { rate: .7 }); const COL = ['#b98cf4', '#9560e4', '#6f3dc4', '#4c2596', '#2e1662', '#170b36', DARK], END_ = Math.log(Math.max(FW / hw, H / hh) * 1.15 / .7 ** 7), t0 = performance.now();
      while (!cut) { const ms = performance.now() - t0, q = Math.min(1, ms / 1800), z = Math.exp(END_ * (q ** 1.7 * .55 + q * .45 * q)), e = ease(q * 1.15), cx = C[0] + (W / 2 - C[0]) * e + side, cy = C[1] + (H / 2 - C[1]) * e; if (q >= 1) break;
        o.style.background = `rgba(5,3,11,${ease(q * 2)})`; c.style.opacity = ease(ms / 220); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = DARK; g.fillRect(0, 0, FW, H);
        if (hw * z * .7 < FW) { g.setTransform(z, 0, 0, z, cx - (C[0] + side) * z, cy - C[1] * z); g.drawImage(still, 0, 0); g.setTransform(1, 0, 0, 1, 0, 0); }
        d.clearRect(0, 0, lo.width, lo.height); const open = ease(ms / 500);
        for (let i = 0; i < 7; i++) { const k = z * .7 ** (i + 1) * open, a = hw * k / p, b = hh * k / p, X = cx / p, Y = cy / p; if (a < 1) continue; d.fillStyle = COL[i]; const y0 = Math.max(0, Math.round(Y - b)), y1 = Math.min(lo.height, Math.round(Y + b)), spring = Y - b + a;
          for (let y = y0; y < Math.min(y1, Math.ceil(spring)); y++) { const v = spring - y, r = Math.round(Math.sqrt(Math.max(0, a * a - v * v))); d.fillRect(Math.round(X) - r, y, r * 2, 1); } const ys = Math.max(y0, Math.ceil(spring)); if (y1 > ys) d.fillRect(Math.round(X) - Math.round(a), ys, Math.round(a) * 2, y1 - ys); }
        g.drawImage(lo, 0, 0, lo.width * p, lo.height * p); await x.frame(); if (!x.root()) return; }
      o.style.background = DARK; c.remove(); await under();
      if (eyes && !cut) { const { n, f, qx, qy } = place(0), [ex, ey, ew, eh] = m ? [26, 18, 34, 19] : [35, 24, 45, 24], i = new Image(); i.src = ic('night-' + (m ? 'phone' : 'web')); await i.decode().catch(() => {});
        const E = cv(ew, eh), y = E.getContext('2d'); y.drawImage(i, ex, ey, ew, eh, 0, 0, ew, eh); const D = y.getImageData(0, 0, ew, eh); for (let k = 0; k < D.data.length; k += 4) if (D.data[k + 1] - D.data[k] <= 3) D.data[k + 3] = 0; y.putImageData(D, 0, 0);   // only his eyes and their glow, none of the hood
        E.style.cssText = `left:${3000 + qx + ex * f}px;top:${200 + qy + ey * f}px;width:${ew * f}px;height:${eh * f}px;transform:scaleY(0)`; o.append(E); await wait(350); E.style.transform = ''; await wait(670); E.style.transition = 'none'; E.style.transform = 'scaleY(0)'; await wait(100); E.style.transform = ''; await wait(480); }
      else await wait(120);
      const slow = eyes && !cut; o.style.transition = `opacity ${slow ? .8 : .3}s`; o.style.opacity = 0; await x.sleep(slow ? 800 : 300);
    } finally { stop(null); o.remove(); }
  }
  return { want, done, pics, box, show, skip, talk, typing, finish, fall, last: LINES.length - 1 };
}
