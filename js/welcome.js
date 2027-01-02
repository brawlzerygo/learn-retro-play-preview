/* Start screen (Zack, 2026-12-24: "just simple logo on the left, monster on the right, will want to do cool transition into game"; he picked B, the Rift of
   Chaos, from mockups/start/). Every launch: the Rift, the logo on the left, one of the big monsters on the right (another one each time, LR_CYC in index.html),
   "Click anywhere to duel", and in the bottom left our links and the fan-made line. A click or tap: a line of light cuts down the screen and its two halves slide
   apart, with the real home menu behind them. No loading screen (Zack, same day: "load right into this menu and maybe just like fade it in"): plain dark until the pictures are ready, then the whole
   screen fades in at once; on a slow connection the logo comes up alone after a second (.wslow), so it never looks stuck.
   While it waits, the Rift behind streams slowly along its curves (Zack, same day; js/riftflow.js) and the text flashes; the monster "should just be static". As it opens, the halves fade out and the menu fades up. Reduced motion: a short fade. */

import { riftFlow } from './riftflow.js?v=1277&b=1798868486';

// the monsters: only well-known ones whose cutout is whole (no wing or tail that stops flat where the art ended). Files: assets/welcome/m-<id>.webp
export const POOL = [72989439, 89631139, 46986414, 77585513, 70781052, 65192027, 70095154, 9596126, 40737112, 7391448, 4929256];
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), io = x => x * x * (3 - 2 * x), out = x => 1 - (1 - x) ** 3, P = (t, a, b) => cl((t - a) / (b - a));

/* Show it. o: { mobile, touch, reduced, ver (the version label), S (the sound module), room (?welcome=<card id> shows that monster), done () => {} once the home menu shows } */
export function welcome(o) {
  const id = POOL.includes(+o.room) ? +o.room : +(self.LR_CYC ? self.LR_CYC('start', POOL, 1)[0] : POOL[Math.floor(Math.random() * POOL.length)]) || POOL[0], anim = !o.reduced;
  const el = document.createElement('div'); el.id = 'welcome'; el.className = (o.mobile ? 'wm ' : '') + 'wl' + (anim ? '' : ' wstill');
  // the links are the home footer's own, so the two never differ
  const links = [...document.querySelectorAll('#cFoot .cf-links a')].map(a => `<a href="${a.href}" target="_blank" rel="noopener" aria-label="${a.getAttribute('aria-label') || ''}" title="${a.textContent.trim()}">${a.querySelector('svg')?.outerHTML || ''}</a>`).join('');
  el.innerHTML = `<div class="wdim"></div><div class="whalf"><div class="wbg"></div><div class="whalo"></div><img class="wmon" alt=""><div class="wshade"></div></div>
    <div class="wfront"><div class="wlogo"><img src="assets/logo-t4.png" alt=""><b>LEARN<em>RETRO</em></b></div><button class="wkey" type="button"><span>${o.touch ? 'Tap' : 'Click'} anywhere to duel</span></button>
      <div class="wfoot"><div class="wsoc">${links}</div><p>Fan-made and free. Yu-Gi-Oh! is a trademark of Shueisha and Konami; card names, text and art are Konami's. Not affiliated with Konami or 4K Media.<span class="wver">${o.ver || ''}</span></p></div>
      <button class="wfull" type="button" hidden><svg><use href="#i-full"/></svg>Full screen</button></div><svg class="wseam" aria-hidden="true"></svg><div class="wflash"></div>`;
  document.body.appendChild(el);
  const $ = s => el.querySelector(s), half = $('.whalf'), mon = $('.wmon'), front = $('.wfront'), key = $('.wkey'), seam = $('.wseam'), flash = $('.wflash'), dim = $('.wdim'), full = $('.wfull');
  let W = 0, H = 0, port = false, halves = null, gone = false, started = false, clickAt = null, raf = 0, flow = null;
  function layout() {
    W = innerWidth; H = innerHeight; port = H > W; el.classList.toggle('wport', port); el.style.setProperty('--k', Math.min(W / 1920, H / 1080) + 'px');
    // the monster: as tall as the screen, its left edge never under the logo; upright phones: as wide as the screen, above the logo
    const r = (mon.naturalWidth || 1) / (mon.naturalHeight || 1); let w, x, y;
    if (port) { w = Math.min(W * 1.2, H * .66 * r); y = H * .03; x = Math.max(W * .54 - w / 2, W - w * .93); if (w < W * .8) x = (W - w) / 2; }
    else { const h = H * 1.13; w = h * r; y = -H * .01; const lg = $('.wlogo'); x = Math.max(lg.offsetLeft + lg.offsetWidth + W * .025, W * .735 - w / 2); }
    Object.assign(mon.style, { width: w + 'px', left: x + 'px', top: y + 'px' });
  }
  const resize = () => { if (clickAt == null) layout(); }; addEventListener('resize', resize); layout();
  // the pictures: the Rift for this shape of screen and the monster. A missing or very slow one never holds the player here
  const pic = src => new Promise(r => { const i = new Image(); i.onload = () => (i.decode ? i.decode() : Promise.resolve()).then(() => r(i), () => r(i)); i.onerror = () => r(false); i.src = src; });
  const shape = port ? 'phone' : 'web', rift = `assets/welcome/rift-${shape}.webp`, art = `assets/welcome/m-${id}.webp`; 
  const wait = Promise.all([Promise.all([pic(rift), anim && !o.still && pic(`assets/welcome/flow-${shape}.png`)]).then(([v, m]) => { if (!v) return; $('.wbg').style.backgroundImage = `url(${rift})`; if (m && !gone && (flow = riftFlow(v, m, o.mobile ? 1300 : 1920))) $('.wbg').appendChild(flow.el); }), pic(art).then(v => { if (!v) return mon.remove(); mon.src = art; return mon.decode().catch(() => {}).then(layout); })]);
  const slow = setTimeout(() => el.classList.add('wslow'), 1000);
  Promise.race([wait, new Promise(r => setTimeout(r, 6000))]).then(() => { clearTimeout(slow); if (gone) return; void el.offsetWidth; started = true; el.classList.remove('wl'); fullUpd(); });

  // where the light cuts: the Rift's own curve
  const curve = () => Array.from({ length: 41 }, (_, i) => { const y = i / 40; return [(port ? .5 : .52) * W + (.5 - y) * W * (port ? .5 : .34) + Math.sin(y * 6.283) * W * .05, y * H]; });
  function split() {
    const pt = curve(), l = pt.map(p => p.map(n => n.toFixed(1) + 'px').join(' ')).join(), b = half.cloneNode(true); if (flow) { flow.stop(); b.querySelector('.wflow')?.replaceWith(flow.still()); } half.after(b); half.style.clipPath = `polygon(0 0,${l},0 100%)`; b.style.clipPath = `polygon(100% 0,${l},100% 100%)`; el.classList.add('wopen'); halves = [half, b];
  }
  function cut() {
    const d = 'M' + curve().map(p => p.map(n => n.toFixed(1)).join(' ')).join('L'); seam.setAttribute('viewBox', `0 0 ${W} ${H}`);
    seam.innerHTML = [[port ? 26 : 46, '#ffb84a', .22], [port ? 13 : 24, '#ffd382', .5], [port ? 4 : 7, '#fff6df', 1]].map(([w, c, a]) => `<path pathLength="1" d="${d}" fill="none" stroke="${c}" stroke-opacity="${a}" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="1" stroke-dashoffset="1"/>`).join('');
  }
  function frame(now) {
    raf = 0; if (gone) return; const g = now - clickAt;
    if (!anim) { el.style.opacity = 1 - P(g, 0, 300); if (g > 320) return finish(); }
    else {
      front.style.opacity = 1 - P(g, 0, 240); const dr = 1 - out(P(g, 160, 520)); for (const p of seam.children) p.setAttribute('stroke-dashoffset', dr); seam.style.opacity = 1 - io(P(g, 560, 900));
      if (g < 520) half.style.transform = `scale(${1 + .04 * io(P(g, 0, 520))})`;
      else { if (!halves) { split(); try { o.S.play('resolve'); } catch (e) {} } const u = io(P(g, 540, 1400)), f = 1 - io(P(g, 620, 1240)); halves[0].style.transform = `translate(${-W * .92 * u}px,${H * .1 * u}px)`; halves[1].style.transform = `translate(${W * .92 * u}px,${-H * .1 * u}px)`; for (const h of halves) h.style.opacity = f; dim.style.opacity = .8 * (1 - io(P(g, 600, 1500))); }
      flash.style.opacity = .16 * io(P(g, 420, 560)) * (1 - io(P(g, 560, 1000))); if (g > 1520) return finish();
    }
    raf = requestAnimationFrame(frame);
  }
  function enter() { if (clickAt != null || !started) return; clickAt = performance.now(); full.hidden = true; key.disabled = true; el.classList.add('wgo'); try { o.S.unlock(); if (anim) o.S.play('light'); } catch (e) {}
    if (anim) cut(); raf = requestAnimationFrame(frame); setTimeout(finish, 3000); }   // a tab put in the background mid-way still ends up in the menu
  el.addEventListener('click', e => { if (!e.target.closest('.wfull, .wsoc a')) enter(); });
  // Full screen, top right (Zack, 2026-12-06), on computers whose browser allows it; hidden once in full screen and as the player goes in
  const canFull = !o.touch && !o.mobile && document.fullscreenEnabled && document.documentElement.requestFullscreen;
  function fullUpd() { full.hidden = !canFull || !!document.fullscreenElement || clickAt != null || !started; }
  if (canFull) { document.addEventListener('fullscreenchange', fullUpd);
    full.addEventListener('click', e => { e.stopPropagation(); try { o.S.unlock(); } catch (x) {} document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}); }); }
  // keys belong to this screen while it shows: Enter or Space goes in (or presses the link or button in focus), nothing reaches the home menu underneath
  function onKey(e) { if (gone) return; e.stopImmediatePropagation(); if (e.key !== 'Enter' && e.key !== ' ') return; if (document.activeElement?.closest?.('#welcome .wsoc a, #welcome .wfull')) return; e.preventDefault(); enter(); }
  addEventListener('keydown', onKey, true);
  function finish() { if (gone) return; gone = true; if (raf) cancelAnimationFrame(raf); flow?.free(); removeEventListener('keydown', onKey, true); removeEventListener('resize', resize); document.removeEventListener('fullscreenchange', fullUpd);
    el.remove(); try { o.done && o.done(); } catch (e) {} }
  return { el, enter };
}
