// What a ranked result does on screen: the points run, a new rank breaks out of the old badge, a drop falls away. Once per match, only transform and
// opacity move, everything added is taken away again, a tap on it jumps to the end, and nothing moves for people who ask for less motion.
const still = () => matchMedia('(prefers-reduced-motion:reduce)').matches, R = (a, b) => a + Math.random() * (b - a);
const OUT = 'cubic-bezier(.15,.8,.25,1)';
// the parts that fly: put round the badge `at` inside its (positioned) parent
function stageFor(at, src, col) {
  const box = at.parentElement, s = Math.round((at.querySelector('img') || at).offsetWidth), x = at.offsetLeft + at.offsetWidth / 2, y = at.offsetTop + at.offsetHeight / 2, made = [], run = [];
  const add = (cls, css, front) => { const e = document.createElement('i'); e.className = 'rkq ' + cls; e.style.cssText = `left:${x}px;top:${y}px;--s:${s}px;--c:${col};${css || ''}`; front ? box.append(e) : box.prepend(e); made.push(e); return e; };
  const go = (e, k, o) => { if (e) run.push(e.animate(k, { fill: 'both', easing: OUT, ...o })); };
  return { s, add, go, run, made,
    rays(t, big) { for (const d of big ? [1, -1] : [1]) go(add('rkq-rays'), [{ opacity: 0, transform: `scale(.3) rotate(0deg)` }, { opacity: big ? .36 : .46, transform: `scale(1) rotate(${18 * d}deg)`, offset: .22 }, { opacity: 0, transform: `scale(1.15) rotate(${62 * d}deg)` }], { duration: big ? 3600 : 2700, delay: t, easing: 'linear' }); },
    ring(t, to = 2.3) { go(add('rkq-ring', '', 1), [{ opacity: .95, transform: 'scale(.35)' }, { opacity: 0, transform: `scale(${to})` }], { duration: 750, delay: t, fill: 'none' }); },
    flash(t, d = 480) { go(add('rkq-fl', `-webkit-mask-image:url(${src});mask-image:url(${src})`, 1), [{ opacity: 0 }, { opacity: 1, offset: .25 }, { opacity: 0 }], { duration: d, delay: t }); },
    shine(t) { const m = add('rkq-sh', `-webkit-mask-image:url(${src});mask-image:url(${src})`, 1); m.innerHTML = '<b></b>'; go(m.firstChild, [{ transform: 'translateX(-130%) skewX(-18deg)' }, { transform: 'translateX(330%) skewX(-18deg)' }], { duration: 900, delay: t, easing: 'ease-in-out' }); },
    sparks(t, n, far = 1.25) { for (let i = 0; i < n; i++) { const a = i / n * 6.283 + R(-.2, .2), d = s * R(.5, far), z = R(4, 9); go(add('rkq-sp', `width:${z}px;height:${z}px;margin:${-z / 2}px!important`, 1), [{ opacity: 0, transform: `translate(${Math.cos(a) * s * .2}px,${Math.sin(a) * s * .2}px) rotate(45deg)` }, { opacity: 1, offset: .12 }, { opacity: 1, offset: .55 }, { opacity: 0, transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d + s * .12}px) rotate(${R(120, 320)}deg) scale(.3)` }], { duration: R(900, 1500), delay: t + R(0, 90) }); } },
    // the old badge breaks: the same picture cut in wedges, each thrown outward
    shatter(t, pic) { const n = 11, c = []; for (let i = 0; i <= n; i++) c.push(i === n ? c[0] + 6.283 : (i + R(-.22, .22)) / n * 6.283); const P = (a, r) => `${50 + Math.cos(a) * r}% ${50 + Math.sin(a) * r}%`;
      for (let i = 0; i < n; i++) { const m = (c[i] + c[i + 1]) / 2, far = s * R(.45, .85), ox = R(47, 53), oy = R(47, 53); go(add('rkq-pc', `background-image:url(${pic});clip-path:polygon(${ox}% ${oy}%,${P(c[i], 75)},${P(m, 78)},${P(c[i + 1], 75)})`, 1), [{ opacity: 1, transform: 'none' }, { opacity: 1, offset: .5 }, { opacity: 0, transform: `translate(${Math.cos(m) * far}px,${Math.sin(m) * far + s * .22}px) rotate(${R(-70, 70)}deg) scale(.75)` }], { duration: 850, delay: t, fill: 'none' }); } },
    };
}
const glow = (i, color) => i === 6 ? '#ff4630' : color(i);   // Legend glows red like its lightning
const play = (S, k, t, host) => S && S.play && setTimeout(() => host.isConnected && S.play(k), t);
const slam = (F, el, t, from = 2.5) => F.go(el, [{ opacity: 0, transform: `scale(${from})` }, { opacity: 1, transform: `scale(${1 + (from - 1) * .72})`, offset: .26, easing: 'ease-in' }, { opacity: 1, transform: 'scale(.93)', offset: .55, easing: 'ease-out' }, { transform: 'scale(1.05)', offset: .76 }, { opacity: 1, transform: 'none' }], { duration: 640, delay: t, easing: 'linear' });
const shake = (F, el, t, d) => F.go(el, [0, -1, .8, -.6, .4, 0].map((k, i) => ({ transform: `translate(${k * d}px,${(i % 2 ? -1 : 1) * k * d * .6}px)` })), { duration: 340, delay: t, easing: 'linear', fill: 'none' });
const rise = (F, el, t) => F.go(el, [{ opacity: 0, transform: 'translateY(16px) scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 480, delay: t });
function finish(F, hero) { const end = () => { F.made.forEach(e => e.remove()); F.run.forEach(a => a.cancel()); hero.removeEventListener('pointerdown', skip); }, skip = () => F.run.forEach(a => a.finish()); hero.addEventListener('pointerdown', skip); Promise.allSettled(F.run.map(a => a.finished)).then(end); }

// the hero of the result: data-fx up | first | step | drop | win | loss | place, data-now, data-was (rank numbers), data-f and data-t (the bar, 0 to 100), data-dp (points)
export function rankFx(root, S, color) {
  const h = root.querySelector('[data-fx]'); if (!h || !h.animate || still()) return; const d = h.dataset, k = d.fx, q = s => h.querySelector(s); delete d.fx;
  const now = q('.pz-now'), was = q('.pz-was'), rk = +d.now, img = i => `assets/ranked/b${i < 0 ? 'x' : i}.webp`, F = stageFor(now, img(rk), glow(rk, color)), fill = q('.pz-fbar i'), f = +d.f / 100, to = Math.max(.001, +d.t / 100), big = rk >= 5;
  // until the break you still see where you were: the old rank's stone and your points
  const before = (t, words) => { const st = q('.pz-rkst'), n = q('.pz-rksy'); if (st) { const o = st.cloneNode(); o.style.backgroundImage = st.style.backgroundImage.replace(/t1-[x\d]/, `t1-${+d.was < 0 ? 'x' : d.was}`); st.after(o); F.made.push(o); const a = parseFloat(getComputedStyle(st).opacity); F.go(o, [{ opacity: a }, { opacity: 0 }], { duration: 420, delay: t }); F.go(st, [{ opacity: 0 }, { opacity: a }], { duration: 300, delay: t }); }
    if (words && n) { const e = document.createElement('b'); e.className = 'rkq-was'; e.textContent = words; e.style.cssText = `top:${n.offsetTop}px;height:${n.offsetHeight}px;line-height:${n.offsetHeight}px;font-size:${getComputedStyle(n).fontSize}`; h.append(e); F.made.push(e); F.go(e, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-12px)' }], { duration: 260, delay: t - 60 }); } };
  const texts = [q('.pz-rksy'), q('.pz-rknm'), q('.pz-tw')], bar = (frames, o) => { if (fill) { fill.style.transformOrigin = '0 0'; F.go(fill, frames, o); } }, X = n => ({ transform: `scaleX(${n / to})` });
  if (k === 'up' || k === 'first') {
    const B = big ? 1750 : 1500;   // the moment the old badge breaks
    if (k === 'up') bar([{ ...X(f), easing: 'cubic-bezier(.3,0,.3,1)' }, { ...X(1), offset: .36 }, { ...X(1), offset: .52, easing: 'steps(1,end)' }, { ...X(0), offset: .58, easing: OUT }, { transform: 'none' }], { duration: 2900, delay: 250, easing: 'linear' });
    before(B, d.say);
    F.go(was, [{ opacity: 1, transform: 'none' }, { opacity: 1, transform: 'none', offset: .5 }, ...[1, -1, 1.4, -1.4, 1.8, -1.8, 2.2, -2.2].map((r, i) => ({ opacity: 1, transform: `rotate(${r}deg) scale(${1 + i * .012})`, offset: .55 + i * .055 })), { opacity: 1, transform: 'scale(1.1)' }], { duration: B, easing: 'linear', fill: 'backwards' });
    const o = stageFor(was, img(+d.was), color(rk)); o.go(o.add('rkq-fl', `-webkit-mask-image:url(${img(+d.was)});mask-image:url(${img(+d.was)})`, 1), [{ opacity: 0 }, { opacity: .85 }], { duration: 620, delay: B - 620, easing: 'ease-in', fill: 'backwards' }); F.made.push(...o.made); F.run.push(...o.run);
    F.shatter(B, img(+d.was)); F.rays(B, big); F.ring(B); if (big) F.ring(B + 380, 3); F.sparks(B, big ? 34 : 20, big ? 1.6 : 1.25); slam(F, now, B + 60); F.flash(B + 330); shake(F, q('.pz-rkbg'), B + 400, big ? 11 : 6); F.shine(B + 1050);
    texts.forEach((e, i) => rise(F, e, B + 480 + i * 110)); if (k === 'first' && !fill) rise(F, q('.pz-rkpl'), B + 640); play(S, 'synchro', B, h);
  } else if (k === 'step') {
    bar([{ ...X(f), easing: 'cubic-bezier(.3,0,.3,1)' }, { ...X(1), offset: .42, easing: 'steps(1,end)' }, { ...X(0), offset: .5, easing: OUT }, { transform: 'none' }], { duration: 2200, delay: 250, easing: 'linear' });
    F.go(now, [{ transform: 'none' }, { transform: 'scale(1.14)', offset: .3 }, { transform: 'none' }], { duration: 620, delay: 1150 }); F.flash(1130, 520); F.ring(1200, 1.8); F.sparks(1180, 12, 1); F.shine(1650); texts.forEach((e, i) => rise(F, e, 1230 + i * 90)); play(S, 'summon', 1150, h);
  } else if (k === 'drop') {
    bar([X(f), { ...X(0), offset: .4, easing: 'steps(1,end)' }, { ...X(1), offset: .5 }, { transform: 'none' }], { duration: 1900, delay: 250 });
    before(1400, d.say);
    F.go(was, [{ opacity: 1, transform: 'none' }, { opacity: 1, transform: 'rotate(-3deg)', offset: .3 }, { opacity: 0, transform: `translateY(${F.s * .32}px) rotate(9deg) scale(.92)` }], { duration: 850, delay: 700, easing: 'ease-in', fill: 'backwards' });
    F.go(now, [{ opacity: 0, transform: 'scale(.92)' }, { opacity: 1, transform: 'none' }], { duration: 600, delay: 1450 }); texts.forEach((e, i) => rise(F, e, 1500 + i * 90));
  } else if (k === 'place') {
    const p = [...h.querySelectorAll('.pz-rkpl i.pz-on')].pop(); if (p) { p.style.transformOrigin = '0 50%'; F.go(p, [{ transform: 'scaleX(0)' }, { transform: 'none' }], { duration: 520, delay: 450 }); }
    F.go(now, [{ transform: 'none' }, { transform: 'scale(1.06)', offset: .35 }, { transform: 'none' }], { duration: 560, delay: 850 }); F.shine(900); play(S, 'place', 450, h);
  } else {
    bar([X(f), { transform: 'none' }], { duration: 1000, delay: 350, easing: 'cubic-bezier(.2,.8,.2,1)' }); if (k === 'win') { F.go(now, [{ transform: 'none' }, { transform: 'scale(1.06)', offset: .35 }, { transform: 'none' }], { duration: 560, delay: 1200 }); F.shine(1250); }
    const n = q('[data-n]'), end = n && +n.dataset.n, a = F.run[0]; if (n && a) { const tick = () => { if (!n.isConnected) return; const p = a.playState === 'finished' || a.playState === 'idle' ? 1 : Math.max(0, Math.min(1, ((a.currentTime || 0) - 350) / 1000)), v = Math.round(end * (1 - (1 - p) ** 3)); n.textContent = (v > 0 ? '+' : '') + v; if (p < 1) requestAnimationFrame(tick); }; tick(); }
  }
  finish(F, h);
}
// the season is over: the badge lands, then what you earned comes in one at a time
export function seasonFx(root, S, rank, color) {
  const now = root.querySelector('.pz-now'); if (!now || !now.animate || still()) return; const F = stageFor(now, `assets/ranked/b${rank}.webp`, glow(rank, color)), big = rank >= 5, all = s => [...root.querySelectorAll(s)];
  slam(F, now, 300, 2.1); F.rays(560, big); F.ring(650); F.flash(620); F.sparks(640, big ? 28 : 16, 1.2); F.shine(1300); all('.pz-rkEh>:not(.pz-now):not(.pz-rkst):not(.pz-rkcv):not(.rkq)').forEach((e, i) => rise(F, e, 800 + i * 100));
  all('.pz-rkEr>div').forEach((e, i) => F.go(e, [{ opacity: 0, transform: 'translateY(22px) scale(.8)' }, { opacity: 1, transform: 'translateY(-3px) scale(1.04)', offset: .7 }, { opacity: 1, transform: 'none' }], { duration: 460, delay: 1250 + i * 170 }));
  all('.pz-rkEg .pz-rkb').forEach((e, i) => F.go(e, [{ opacity: 0, transform: 'scale(.3)' }, { opacity: 1, transform: 'scale(1.15)', offset: .7 }, { opacity: 1, transform: 'none' }], { duration: 340, delay: 1850 + i * 80 })); play(S, 'synchro', 620, root); finish(F, root);
}
