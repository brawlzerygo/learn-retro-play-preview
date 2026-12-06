/* Welcome screen (visual-design's round 7 room; Zack, 2026-12-06: "Yeah, these look great. We should get these built"; build notes in
   notes/sessions/visual-design/WELCOME-BUILD.md). Every launch opens on a 90s bedroom with a retro TV before the home menu: the morning
   or night room by the player's clock, and the TV shows a new monster each day (the same one for everyone). The room is a picture
   rendered once from the 3D mock-up (assets/welcome/, the TV screen left black); only the TV screen is live, one 640x640 canvas
   placed over the screen in the picture, plus the VCR clock, the console light and the night glow. The TV switches on with a sound,
   the screen runs (tape counter, static, a rolling band, a tracking glitch), and a click or tap pushes into the screen and opens the
   home menu from white. Redraws about 20 times a second once the switch-on is done, stops when hidden, and reduced motion gets the
   still room and the key only. */

// where the screen, the VCR clock and the console light sit in each picture (pixels of the picture; measured when it was rendered)
const GEO = {
  web: { w: 2400, h: 1200, screen: [[915.42, 364.37], [1307.1, 364.37], [1303.55, 740.97], [924.85, 740.97]], clock: [1234.46, 968.18, 1291.73, 987.61], led: [1240.12, 933.88, 7.5] },
  phone: { w: 900, h: 1950, screen: [[166.54, 764.74], [556.68, 764.74], [554.46, 1141], [172.42, 1141]], clock: [485.16, 1373.8, 543.64, 1393.86], led: [490.96, 1339.04, 7.6] }
};
// the day's monster (art in assets/art/); the same pool as the mock-up
const POOL = [46986414, 89631139, 74677422, 9596126, 72989439, 77585513, 44508094, 9748752, 65192027, 73580471, 50321796, 70902743, 18036057, 2009101, 20932152, 2134346, 2203790, 23205979,
  23693634, 26202165, 26593852, 27315304, 31560081, 31924889, 33184167, 33420078, 3429238, 39168895, 39507162, 40044918, 40737112, 40854197, 44330098, 47507260, 48156348, 4929256];
const SWORDS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="14.5 17.5 3 6 3 3 6 3 17.5 14.5"/><line x1="13" x2="19" y1="19" y2="13"/><line x1="16" x2="20" y1="16" y2="20"/><line x1="19" x2="21" y1="21" y2="19"/><polyline points="14.5 6.5 18 3 21 3 21 6 17.5 9.5"/><line x1="5" x2="9" y1="14" y2="18"/><line x1="7" x2="4" y1="17" y2="20"/><line x1="3" x2="5" y1="19" y2="21"/></svg>';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = x => x * x * x;

// the CSS matrix that lays a 640x640 box onto four corners (top-left, top-right, bottom-right, bottom-left)
function quad(p) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = p, dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2, sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / den, h = (dx1 * sy - sx * dy1) / den, k = 1 / 640;
  const a = x1 - x0 + g * x1, b = x3 - x0 + h * x3, d = y1 - y0 + g * y1, e = y3 - y0 + h * y3;
  return `matrix3d(${[a * k, d * k, 0, g * k, b * k, e * k, 0, h * k, 0, 0, 1, 0, x0, y0, 0, 1].join(',')})`;
}

/* Show it. o: { mobile, touch, reduced, ver (the version label), S (the sound module), done () => {} once the home menu shows } */
export function welcome(o) {
  const hr = new Date().getHours(), night = o.room ? o.room === 'a' : !(hr >= 6 && hr < 18), d0 = new Date(), day = Math.floor(Date.UTC(d0.getFullYear(), d0.getMonth(), d0.getDate()) / 864e5);
  const mon = POOL[day % POOL.length], anim = !o.reduced;
  const el = document.createElement('div'); el.id = 'welcome'; el.className = (o.mobile ? 'wm' : '') + (night ? ' wn' : '');
  el.innerHTML = `<div class="wstage"><img class="wroom" alt=""><div class="wscr"><canvas width="640" height="640"></canvas><i class="wglass"></i></div><i class="wclock"></i><i class="wled"></i><i class="wglow"></i></div>
    <div class="wvig"></div><button class="wkey" type="button">${SWORDS}<span>${o.touch ? 'Tap' : 'Click'} to duel</span></button><div class="wver">${o.ver || ''}</div><div class="wintro"></div><div class="wout"></div>`;
  document.body.appendChild(el);
  const $ = s => el.querySelector(s), stage = $('.wstage'), room = $('.wroom'), scr = $('.wscr'), cv = $('canvas'), cx = cv.getContext('2d'), key = $('.wkey'), ver = $('.wver'), intro = $('.wintro'), out = $('.wout'), clock = $('.wclock'), led = $('.wled'), glow = $('.wglow');
  let G = null, view = { s: 1, ox: 0, oy: 0 }, C = [0, 0], zoomTo = 3;
  const art = new Image(); art.src = `assets/art/${mon}.webp`;
  function layout() {
    const port = innerHeight > innerWidth, g = port ? GEO.phone : GEO.web, name = (port ? 'phone-' : 'web-') + (night ? 'night' : 'morning');
    if (G !== g) { G = g; room.src = `assets/welcome/${name}.webp`; stage.style.width = g.w + 'px'; stage.style.height = g.h + 'px'; scr.style.transform = quad(g.screen);
      const [cx0, cy0, cx1, cy1] = g.clock; Object.assign(clock.style, { left: cx0 - 2 + 'px', top: cy0 - 2 + 'px', width: cx1 - cx0 + 4 + 'px', height: cy1 - cy0 + 4 + 'px' });
      const [lx, ly, lr] = g.led; Object.assign(led.style, { left: lx - lr * 2 + 'px', top: ly - lr * 2 + 'px', width: lr * 4 + 'px', height: lr * 4 + 'px' });
      const sx = g.screen.map(p => p[0]), sy = g.screen.map(p => p[1]); C = [(Math.min(...sx) + Math.max(...sx)) / 2, (Math.min(...sy) + Math.max(...sy)) / 2];
      Object.assign(glow.style, { left: C[0] - g.w * .45 + 'px', top: C[1] - g.w * .45 + 'px', width: g.w * .9 + 'px', height: g.w * .9 + 'px' });
      zoomTo = 0; G.sh = Math.max(...sy) - Math.min(...sy); G.sw = Math.max(...sx) - Math.min(...sx); }
    // cover the window, the TV kept in view
    const s = Math.max(innerWidth / G.w, innerHeight / G.h); view = { s, ox: (innerWidth - G.w * s) / 2, oy: (innerHeight - G.h * s) / 2 };
    zoomTo = Math.max(innerHeight / (G.sh * s), innerWidth / (G.sw * s)) * 1.08;
  }
  function place(z) { stage.style.transform = `translate(${view.ox}px,${view.oy}px) scale(${view.s}) translate(${C[0]}px,${C[1]}px) scale(${1 + (zoomTo - 1) * z}) translate(${-C[0]}px,${-C[1]}px)`; }
  layout(); place(0); addEventListener('resize', onResize); function onResize() { layout(); place(0); }

  // the screen: the mock-up's drawScreen, 2D only. t = seconds since it opened, ck = seconds since the click (null before)
  const sn = document.createElement('canvas'); sn.width = sn.height = 128; const snx = sn.getContext('2d'), snd = snx.createImageData(128, 128);
  function snow(a) { const d = snd.data; for (let i = 0; i < d.length; i += 4) { const v = Math.random() * 255 | 0; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; } snx.putImageData(snd, 0, 0); cx.globalAlpha = a; cx.imageSmoothingEnabled = false; cx.drawImage(sn, 0, 0, 640, 640); cx.imageSmoothingEnabled = true; cx.globalAlpha = 1; }
  function screen(t, ck) {
    if (anim && t < .35) { cx.fillStyle = '#050404'; cx.fillRect(0, 0, 640, 640); return 0; }
    if (anim && t < .62) { const p = (t - .35) / .27; cx.fillStyle = '#050404'; cx.fillRect(0, 0, 640, 640); const w = 640 * clamp(p * 2.2), h = 4 + 636 * Math.pow(clamp((p - .45) / .55), 2); cx.fillStyle = '#f6fbff'; cx.fillRect(320 - w / 2, 320 - h / 2, w, h); return .5 + p * .5; }
    const glitch = anim && ck == null && (t % 6.5) > 3.4 && (t % 6.5) < 3.58, ok = art.complete && art.naturalWidth;
    if (!ok) { cx.fillStyle = '#0d0b0a'; cx.fillRect(0, 0, 640, 640); }
    else if (glitch) { for (let y = 0; y < 640; y += 40) { const off = (Math.random() - .5) * 46; cx.drawImage(art, 0, y / 640 * art.height, art.width, 40 / 640 * art.height, off, y, 640, 40); } }
    else cx.drawImage(art, 0, 0, 640, 640);
    if (anim) { const band = ((t * 70) % 900) - 130, bg = cx.createLinearGradient(0, band, 0, band + 130); bg.addColorStop(0, 'rgba(255,255,255,0)'); bg.addColorStop(.5, 'rgba(255,255,255,.10)'); bg.addColorStop(1, 'rgba(255,255,255,0)'); cx.fillStyle = bg; cx.fillRect(0, band, 640, 130);
      snow(t < 1.15 ? 1 : t < 1.7 ? 1 - (t - 1.15) / .55 * .94 : glitch ? .35 : .06); }
    cx.fillStyle = 'rgba(0,0,0,.22)'; for (let y = 0; y < 640; y += 6) cx.fillRect(0, y, 640, 2);
    const vg = cx.createRadialGradient(320, 320, 200, 320, 320, 460); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.6)'); cx.fillStyle = vg; cx.fillRect(0, 0, 640, 640);
    if (!anim || t > 1.3) { const sec = anim ? Math.floor(t - 1.3) : 0, cnt = `SP 0:${String(sec / 60 | 0).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
      cx.font = "700 36px 'Space Mono', monospace"; cx.lineWidth = 6; cx.strokeStyle = '#000'; cx.fillStyle = '#f3ead9'; cx.textAlign = 'left';
      if (t % 1.4 < .85 || !anim) { cx.strokeText('PLAY ▶', 40, 70); cx.fillText('PLAY ▶', 40, 70); }
      cx.textAlign = 'right'; cx.strokeText(cnt, 600, 70); cx.fillText(cnt, 600, 70); cx.textAlign = 'left'; cx.font = "700 28px 'Space Mono', monospace"; cx.strokeText('RETRO YU-GI-OH!', 40, 600); cx.fillText('RETRO YU-GI-OH!', 40, 600); }
    if (ck != null) { if (ck < .32) snow(.9); const w = clamp((ck - .22) / .5); if (w > 0) { cx.fillStyle = `rgba(255,255,255,${w})`; cx.fillRect(0, 0, 640, 640); } }
    return 1;
  }

  let t0 = performance.now(), clickAt = null, last = -1, raf = 0, gone = false;
  function frame(now) {
    raf = 0; if (gone) return; const t = (now - t0) / 1000, ck = clickAt == null ? null : (now - clickAt) / 1000;
    // the switch-on and the click run every frame; the rest of the time about 20 times a second is plenty
    const busy = anim && (t < 1.9 || ck != null);
    if (busy || now - last >= 50) { last = now; const br = screen(anim ? t : 9, ck);
      if (anim) {
        intro.style.opacity = 1 - clamp(t / .5);
        const k = clamp((t - 1.35) / .4), ko = ck != null ? 1 - clamp(ck / .15) : 1; key.style.opacity = k * ko; ver.style.opacity = k * ko;
        key.style.translate = `${o.mobile ? '0' : '-50%'} ${(1 - k) * 24 + (ck != null ? 6 : 0)}px`; key.style.scale = 1 + .012 * Math.sin(t * 2.4) * k;
        clock.style.opacity = t % 1 < .55 ? 0 : 1; led.style.opacity = .35 + .65 * Math.sin(t * 3) ** 2;
        glow.style.opacity = night ? br * (t > .62 ? .9 + Math.random() * .1 : 1) * (ck != null ? 1 + clamp(ck / .6) * 1.5 : 1) : 0;
        if (ck != null) { place(ease(clamp((ck - .12) / .75))); const w = clamp((ck - .72) / .18), h = clamp((ck - .95) / .3); out.style.opacity = w; el.style.opacity = 1 - h; }
      }
      else if (ck != null) { const h = clamp(ck / .35); el.style.opacity = 1 - h; }
      if (ck != null && ck > (anim ? 1.3 : .4)) return finish();
    }
    if (!document.hidden) raf = requestAnimationFrame(frame);
  }
  function onVis() { if (!document.hidden && !raf && !gone) raf = requestAnimationFrame(frame); }
  document.addEventListener('visibilitychange', onVis);
  if (!anim) { intro.style.opacity = 0; key.style.opacity = 1; ver.style.opacity = 1; glow.style.opacity = night ? .9 : 0; clock.style.opacity = 0; }
  else { key.style.opacity = 0; ver.style.opacity = 0; try { o.S.tv('on'); } catch (e) {} }
  // when the room picture is in, start; until then the screen stays black behind the fade
  const go = () => { t0 = performance.now(); raf = requestAnimationFrame(frame); };
  if (room.complete) go(); else { room.onload = go; room.onerror = go; }

  function enter() { if (clickAt != null) return; clickAt = performance.now(); try { o.S.unlock(); o.S.tv('click'); } catch (e) {}
    key.disabled = true; if (!raf) raf = requestAnimationFrame(frame); }
  key.addEventListener('click', enter); el.addEventListener('click', e => { if (!e.target.closest('.wkey')) enter(); });
  // keys belong to the welcome screen while it shows: Enter or Space goes in, nothing reaches the home menu underneath
  function onKey(e) { if (gone) return; e.stopImmediatePropagation(); if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); enter(); } }
  addEventListener('keydown', onKey, true);
  function finish() { if (gone) return; gone = true; if (raf) cancelAnimationFrame(raf); removeEventListener('keydown', onKey, true); removeEventListener('resize', onResize); document.removeEventListener('visibilitychange', onVis);
    el.remove(); try { o.done && o.done(); } catch (e) {} }
  return { el, enter };
}
