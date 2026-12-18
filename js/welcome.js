/* Welcome screen (visual-design's round 7 room; Zack, 2026-12-06: "Yeah, these look great. We should get these built"; build notes in
   notes/sessions/visual-design/WELCOME-BUILD.md). Every launch opens on a 90s bedroom with a retro TV before the home menu: the morning
   or night room by the player's clock, and the TV shows a new monster each day (the same one for everyone). The room is a picture
   rendered once from the 3D mock-up (assets/welcome/, the TV screen left black); only the TV screen is live, one 640x640 canvas
   placed over the screen in the picture, plus the VCR clock, the console light and the night glow. The TV switches on with a sound,
   the screen runs (tape counter, static, a rolling band, a tracking glitch), and a click or tap pushes into the screen and opens the
   home menu from white. Redraws about 20 times a second once the switch-on is done, stops when hidden, and reduced motion gets the
   still room and the text only.
   Second batch (Zack, 2026-12-06: "Yes, build it"; built by visual-design): a loading screen in brand colors while the room picture
   loads (the year rewinds to 2005); no button, just "Click anywhere to duel" and the whole screen takes the click; the TV shows only
   well-known monsters and changes every 10 seconds, starting on the day's; its bottom line reads LEARN RETRO YU-GI-OH!; the bedside
   clock and the VCR show the player's own time. */

// where the screen, the VCR clock and the console light sit in each picture (pixels of the picture; measured when it was rendered)
const GEO = {
  web: { w: 2400, h: 1350, screen: [[916.5, 427], [1314, 427], [1310.3, 825], [926.5, 825]], clock: [1234.46, 1043.18, 1291.73, 1062.61], led: [1240.12, 1008.88, 7.5], alarm: [[642.13, 860.34], [692.23, 856.74], [693.18, 877.22], [643.18, 880.91]] },
  phone: { w: 900, h: 1950, screen: [[168, 754], [555.3, 754], [553, 1144], [174.2, 1144]], clock: [485.16, 1373.8, 543.64, 1393.86], led: [490.96, 1339.04, 7.6] }
};
// the TV's monsters (art in assets/art/): only ones most players know on sight; the same list as the mock-up
const POOL = [46986414, 89631139, 74677422, 33396948, 38033121, 72989439, 82301904, 70781052, 77585513, 44508094, 73580471, 70902743, 89943723, 70095154, 65192027, 57774843, 23995346, 6368038, 78193831, 45231177];
const CYC = 10;   // seconds each monster stays on the TV
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = x => x * x * x;

// the CSS matrix that lays a 640x640 box onto four corners (top-left, top-right, bottom-right, bottom-left)
function quad(p) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = p, dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2, sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / den, h = (dx1 * sy - sx * dy1) / den, k = 1 / 640;
  const a = x1 - x0 + g * x1, b = x3 - x0 + h * x3, d = y1 - y0 + g * y1, e = y3 - y0 + h * y3;
  return `matrix3d(${[a * k, d * k, 0, g * k, b * k, e * k, 0, h * k, 0, 0, 1, 0, x0, y0, 0, 1].join(',')})`;
}

/* Show it. o: { mobile, touch, reduced, ver (the version label), S (the sound module), quick (the update reload: no rewind again), done () => {} once the home menu shows } */
export function welcome(o) {
  const hr = new Date().getHours(), night = o.room ? o.room === 'a' : !(hr >= 6 && hr < 18), d0 = new Date(), day = Math.floor(Date.UTC(d0.getFullYear(), d0.getMonth(), d0.getDate()) / 864e5);
  // random and cycled on every launch (Zack, 2026-12-08: "welcome screen loads on the same monsters every time, needs to be random and cycled"):
  // the first monster comes from this browser's own shuffled walk through the pool (LR_CYC in index.html), the rest in a fresh random order
  const first = self.LR_CYC ? self.LR_CYC('welcome', POOL, 1)[0] : POOL[day % POOL.length], rest = POOL.filter(x => x !== first);
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  const order = [first, ...rest], anim = !o.reduced;
  const el = document.createElement('div'); el.id = 'welcome'; el.className = (o.mobile ? 'wm' : '') + (night ? ' wn' : '');
  el.innerHTML = `<div class="wframe"><div class="wstage"><img class="wroom" alt=""><div class="wscr"><canvas width="640" height="640"></canvas><i class="wglass"></i></div><i class="wclock"></i><i class="walarm"></i><i class="wled"></i><i class="wglow"></i></div>
    <div class="wvig"></div><button class="wkey" type="button"><span><b></b>${o.touch ? 'Tap' : 'Click'} anywhere to duel</span></button><div class="wver">${o.ver || ''}</div><button class="wfull" type="button" hidden><svg><use href="#i-full"/></svg>Full screen</button><div class="wintro"></div><div class="wout"></div>
    <div class="wload"><div class="wlt"><b><svg class="uiIcon ui-rewind" aria-hidden="true"><use href="#i-rewind"/></svg> REW</b><i>SP</i></div><div class="wlc"><img src="assets/logo-t4.png" alt=""><div class="wyr"></div><div class="wls">REWINDING</div><div class="wbar"><u></u></div></div><div class="wlb">LEARN RETRO</div></div></div>`;
  document.body.appendChild(el);
  const $ = s => el.querySelector(s), wframe = $('.wframe'), stage = $('.wstage'), room = $('.wroom'), scr = $('.wscr'), cv = $('canvas'), cx = cv.getContext('2d'), key = $('.wkey'), ver = $('.wver'), intro = $('.wintro'), out = $('.wout'), clock = $('.wclock'), alarm = $('.walarm'), load = $('.wload'), yr = $('.wyr'), bar = $('.wbar u'), rew = $('.wlt b'), led = $('.wled'), glow = $('.wglow');
  let G = null, view = { s: 1, ox: 0, oy: 0 }, C = [0, 0], zoomTo = 3;
  // the monsters load one ahead of the one showing
  const arts = []; const artAt = i => { i %= order.length; if (!arts[i]) { arts[i] = new Image(); arts[i].src = `assets/art/${order[i]}.webp`; } return arts[i]; }; artAt(0);
  // both clocks show the player's own time
  let clk = ''; function setClock() { const d = new Date(), s = ((d.getHours() + 11) % 12 + 1) + ':' + String(d.getMinutes()).padStart(2, '0'); if (s !== clk) { clk = s; clock.textContent = s; alarm.textContent = s; } } setClock();
  /* on computers the room sits in the game's own 1920x1080 frame, scaled and centered the same way (Zack, 2026-12-07: "follow the
     same framing/sizing as the regular game... resize without losing anything"); phones fill the screen as before */
  let FW = innerWidth, FH = innerHeight;
  function frameBox() {
    if (o.mobile || innerHeight > innerWidth) { FW = innerWidth; FH = innerHeight; Object.assign(wframe.style, { left: '0px', top: '0px', width: FW + 'px', height: FH + 'px' }); return; }
    const k = Math.min(innerWidth / 1920, innerHeight / 1080); FW = Math.round(1920 * k); FH = Math.round(1080 * k);
    Object.assign(wframe.style, { left: Math.round((innerWidth - FW) / 2) + 'px', top: Math.round((innerHeight - FH) / 2) + 'px', width: FW + 'px', height: FH + 'px' });
  }
  function layout() {
    frameBox();
    const port = innerHeight > innerWidth, g = port ? GEO.phone : GEO.web, name = (port ? 'phone-' : 'web-') + (night ? 'night' : 'morning');
    if (G !== g) { G = g; room.src = `assets/welcome/${name}.webp?v=10&b=1797628842`; stage.style.width = g.w + 'px'; stage.style.height = g.h + 'px'; scr.style.transform = quad(g.screen);
      const [cx0, cy0, cx1, cy1] = g.clock; Object.assign(clock.style, { left: cx0 - 2 + 'px', top: cy0 - 2 + 'px', width: cx1 - cx0 + 4 + 'px', height: cy1 - cy0 + 4 + 'px', lineHeight: cy1 - cy0 + 4 + 'px', fontSize: (cy1 - cy0) * .82 + 'px' });
      if (g.alarm) { alarm.style.display = ''; alarm.style.transform = quad(g.alarm).replace(/matrix3d\(([^)]+)\)/, (m, v) => { const a = v.split(',').map(Number); for (const k of [0, 1, 3]) a[k] *= 640 / 128; for (const k of [4, 5, 7]) a[k] *= 640 / 56; return `matrix3d(${a.join(',')})`; }); } else alarm.style.display = 'none';
      const [lx, ly, lr] = g.led; Object.assign(led.style, { left: lx - lr * 2 + 'px', top: ly - lr * 2 + 'px', width: lr * 4 + 'px', height: lr * 4 + 'px' });
      const sx = g.screen.map(p => p[0]), sy = g.screen.map(p => p[1]); C = [(Math.min(...sx) + Math.max(...sx)) / 2, (Math.min(...sy) + Math.max(...sy)) / 2];
      Object.assign(glow.style, { left: C[0] - g.w * .45 + 'px', top: C[1] - g.w * .45 + 'px', width: g.w * .9 + 'px', height: g.w * .9 + 'px' });
      zoomTo = 0; G.sh = Math.max(...sy) - Math.min(...sy); G.sw = Math.max(...sx) - Math.min(...sx); }
    // phones: cover the screen, the TV kept in view; computers: the whole room fits the frame, nothing cut off
    const s = (o.mobile || port ? Math.max : Math.min)(FW / G.w, FH / G.h); view = { s, ox: (FW - G.w * s) / 2, oy: (FH - G.h * s) / 2 };
    zoomTo = Math.max(FH / (G.sh * s), FW / (G.sw * s)) * 1.08;
  }
  function place(z) { stage.style.transform = `translate(${view.ox}px,${view.oy}px) scale(${view.s}) translate(${C[0]}px,${C[1]}px) scale(${1 + (zoomTo - 1) * z}) translate(${-C[0]}px,${-C[1]}px)`; }
  layout(); place(0); addEventListener('resize', onResize); function onResize() { layout(); place(0); }

  // the screen: the mock-up's drawScreen, 2D only. t = seconds since it opened, ck = seconds since the click (null before)
  const sn = document.createElement('canvas'); sn.width = sn.height = 128; const snx = sn.getContext('2d'), snd = snx.createImageData(128, 128);
  function snow(a) { const d = snd.data; for (let i = 0; i < d.length; i += 4) { const v = Math.random() * 255 | 0; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; } snx.putImageData(snd, 0, 0); cx.globalAlpha = a; cx.imageSmoothingEnabled = false; cx.drawImage(sn, 0, 0, 640, 640); cx.imageSmoothingEnabled = true; cx.globalAlpha = 1; }
  function screen(t, ck) {
    const cy = anim ? Math.max(0, t - 1.7) / CYC : 0, ci = Math.floor(cy), sw = cy >= 1 ? (cy % 1) * CYC : 9, art = artAt(ci); artAt(ci + 1);
    if (anim && t < .35) { cx.fillStyle = '#050404'; cx.fillRect(0, 0, 640, 640); return 0; }
    if (anim && t < .62) { const p = (t - .35) / .27; cx.fillStyle = '#050404'; cx.fillRect(0, 0, 640, 640); const w = 640 * clamp(p * 2.2), h = 4 + 636 * Math.pow(clamp((p - .45) / .55), 2); cx.fillStyle = '#f6fbff'; cx.fillRect(320 - w / 2, 320 - h / 2, w, h); return .5 + p * .5; }
    const glitch = anim && ck == null && (t % 6.5) > 3.4 && (t % 6.5) < 3.58, ok = art.complete && art.naturalWidth;
    if (!ok) { cx.fillStyle = '#0d0b0a'; cx.fillRect(0, 0, 640, 640); }
    else if (glitch) { for (let y = 0; y < 640; y += 40) { const off = (Math.random() - .5) * 46; cx.drawImage(art, 0, y / 640 * art.height, art.width, 40 / 640 * art.height, off, y, 640, 40); } }
    else cx.drawImage(art, 0, 0, 640, 640);
    if (anim) { const band = ((t * 70) % 900) - 130, bg = cx.createLinearGradient(0, band, 0, band + 130); bg.addColorStop(0, 'rgba(255,255,255,0)'); bg.addColorStop(.5, 'rgba(255,255,255,.10)'); bg.addColorStop(1, 'rgba(255,255,255,0)'); cx.fillStyle = bg; cx.fillRect(0, band, 640, 130);
      snow(t < 1.15 ? 1 : t < 1.7 ? 1 - (t - 1.15) / .55 * .94 : sw < .5 ? 1 : sw < .95 ? 1 - (sw - .5) / .45 * .94 : glitch ? .35 : .06); }
    cx.fillStyle = 'rgba(0,0,0,.22)'; for (let y = 0; y < 640; y += 6) cx.fillRect(0, y, 640, 2);
    const vg = cx.createRadialGradient(320, 320, 200, 320, 320, 460); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.6)'); cx.fillStyle = vg; cx.fillRect(0, 0, 640, 640);
    if (!anim || t > 1.3) { const sec = anim ? Math.floor(t - 1.3) : 0, cnt = `SP 0:${String(sec / 60 | 0).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
      cx.font = "700 36px 'Space Mono', monospace"; cx.lineWidth = 6; cx.strokeStyle = '#000'; cx.fillStyle = '#f3ead9'; cx.textAlign = 'left';
      if (t % 1.4 < .85 || !anim) { cx.strokeText('PLAY', 40, 70); cx.fillText('PLAY', 40, 70);
        const x = 54 + cx.measureText('PLAY').width;
        cx.beginPath(); cx.moveTo(x, 44); cx.lineTo(x+21, 57); cx.lineTo(x, 70); cx.closePath(); cx.stroke(); cx.fill(); }
      cx.textAlign = 'right'; cx.strokeText(cnt, 600, 70); cx.fillText(cnt, 600, 70); cx.textAlign = 'left'; cx.font = "700 28px 'Space Mono', monospace"; cx.strokeText('LEARN RETRO YU-GI-OH!', 40, 600); cx.fillText('LEARN RETRO YU-GI-OH!', 40, 600); }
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
        key.style.translate = `-50% ${(1 - k) * 24 + (ck != null ? 6 : 0)}px`;
        setClock(); led.style.opacity = .35 + .65 * Math.sin(t * 3) ** 2;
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
  if (!anim) { intro.style.opacity = 0; key.style.opacity = 1; ver.style.opacity = 1; glow.style.opacity = night ? .9 : 0; }
  else { key.style.opacity = 0; ver.style.opacity = 0; }
  // The loading screen shows until the room picture is in (at least 2.6 s so the rewind reads, with a VHS rewind sound), then the room starts and the TV switches on.
  // Reduced motion: no rewind, the screen just waits for the picture.
  let started = false; const L0 = performance.now(), MINL = anim && !o.quick ? 2.6 : 0, y0 = new Date().getFullYear();
  const ready = () => room.complete && room.naturalWidth > 0 || roomErr; let roomErr = false; room.onerror = () => { roomErr = true; };
  const go = () => { if (started) return; started = true; load.remove(); t0 = performance.now(); if (anim) { try { o.S.tv('on'); } catch (e) {} } raf = requestAnimationFrame(frame); };
  // the rewind sound: at once when sound is already allowed, else from the player's first tap while it loads
  const rewS = tap => { if (!anim || o.quick || started) return; const left = MINL - (performance.now() - L0) / 1000; if (left > .5) { try { o.S.tv('rew', left, tap); } catch (e) {} } };
  rewS(); const rewTap = () => rewS(true); el.addEventListener('pointerdown', rewTap, { once: true });
  (function loading() { if (gone || started) return; const t = (performance.now() - L0) / 1000, p = Math.min(MINL ? t / MINL : 1, ready() ? 1 : .9), e = 1 - Math.pow(1 - p, 2.2);
    if (anim) { yr.textContent = Math.round(y0 - (y0 - 2005) * e); bar.style.width = p * 100 + '%'; rew.style.opacity = t % .5 < .32 ? 1 : .15; } else { yr.textContent = '2005'; bar.style.width = '100%'; }
    if (p >= 1) { if (!anim) return go(); const f = (t - Math.max(MINL, load._t || (load._t = t))) / .18; load.style.opacity = 1 - clamp(f); if (f >= 1) return go(); }
    setTimeout(loading, 33); })();

  function enter() { if (clickAt != null || !started) return; clickAt = performance.now(); full.hidden = true; try { o.S.unlock(); o.S.tv('click'); } catch (e) {}
    key.disabled = true; if (!raf) raf = requestAnimationFrame(frame); }
  key.addEventListener('click', enter); el.addEventListener('click', e => { if (!e.target.closest('.wkey') && !e.target.closest('.wfull')) enter(); });
  // Full screen, top right (Zack, 2026-12-06), on computers whose browser allows it; hidden once in full screen and as the player goes in
  const full = $('.wfull'), canFull = !o.touch && !o.mobile && document.fullscreenEnabled && document.documentElement.requestFullscreen;
  const fullUpd = () => { full.hidden = !canFull || !!document.fullscreenElement || clickAt != null; };
  if (canFull) { fullUpd(); document.addEventListener('fullscreenchange', fullUpd);
    full.addEventListener('click', e => { e.stopPropagation(); try { o.S.unlock(); } catch (x) {} document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}); }); }
  // keys belong to the welcome screen while it shows: Enter or Space goes in, nothing reaches the home menu underneath
  function onKey(e) { if (gone) return; e.stopImmediatePropagation(); if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); enter(); } }
  addEventListener('keydown', onKey, true);
  function finish() { if (gone) return; gone = true; if (raf) cancelAnimationFrame(raf); removeEventListener('keydown', onKey, true); removeEventListener('resize', onResize); document.removeEventListener('visibilitychange', onVis);
    el.remove(); try { o.done && o.done(); } catch (e) {} }
  return { el, enter };
}
