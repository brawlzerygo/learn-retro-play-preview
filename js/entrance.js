/* The way into a duel (Zack, 2026-12-22: "i approve the rewind duel entrance"; mock-up mockups/duel-entrance/enter.html, timing kept as filmed): both decks'
   monsters slam in, the coin is tossed, the winner picks, the tape rewinds the whole thing and the halves slide off onto the board. About 9 seconds plus
   the pick. Any tap or key skips ahead: to the pick if you won the toss, else to the duel. Instant speed shows only the pick.
   Light on purpose: everything moves and fades only. The blurred backs and the shadows are drawn once into small canvases, the coin has its own small 3D
   canvas for the toss alone, and nothing is left behind at the end. */
import { CUTS } from './cut-list.js?v=1277&b=1798868486';
import { makeCoin, preloadCoin, stills, tossAt, wobble, PROP } from './coin.js?v=1277&b=1798868486';
const cl = x => Math.max(0, Math.min(1, x)), k = (t, a, b) => cl((t - a) / (b - a)), out = x => 1 - (1 - x) ** 3, inn = x => x ** 3, back = x => 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2, io = x => x < .5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2, soft = x => x * x * (3 - 2 * x);
const rnd = n => { const x = Math.sin(n * 127.1) * 43758.5; return x - Math.floor(x); };
const K = { hit: .6, toss: 1.7, land: 3.5, ask: 4.0, press: 5.3, rew: 6.45, un: 7.65, off: 8.6, end: 9.2 };
const TAPE = new URL('../assets/coin/tape.webp?v=1&b=1798868486', import.meta.url).href;

const pics = new Map();
const pic = src => { let p = pics.get(src); if (!p) { const i = new Image(); i.src = src; p = i.decode().then(() => i, () => null); pics.set(src, p); } return p; };
// art: { id, src, card } src is the art-only picture, or the whole card (card: true) whose art box is cut out here
const cutOf = a => a && a.id && CUTS.has(+a.id) ? `assets/cut/${+a.id}.webp` : null;
/* while the deck screen is open: only the two monsters picked, the coin and the tape. Older picks are forgotten */
export function preload(arts, still) { const want = arts.filter(Boolean).flatMap(a => [cutOf(a), a.src]).filter(Boolean); for (const s of pics.keys()) if (s !== TAPE && !want.includes(s)) pics.delete(s); want.forEach(pic); pic(TAPE); preloadCoin(still); }

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const artBox = (im, a) => a.card ? [im.width * .1235, im.height * .1825, im.width * .753, im.width * .753] : im.width > im.height ? [(im.width - im.height) / 2, 0, im.height, im.height] : [0, (im.height - im.width) * .35, im.width, im.width];
// the art behind a monster: blurred and darkened once, in a tiny picture the browser stretches (never a live blur)
function blurred(im, w, h) {
  const W = 72, H = Math.max(8, Math.round(W * h / w)), c = canvas(W, H), x = c.getContext('2d', { willReadFrequently: true }); if (!im) { x.fillStyle = '#1a0f0a'; x.fillRect(0, 0, W, H); return c; }
  const iw = W * 1.7, ih = iw * im.height / im.width; x.drawImage(im, (W - iw) / 2, (H - ih) * .35, iw, ih);
  const d = x.getImageData(0, 0, W, H), p = d.data, rad = Math.max(1, Math.round(18.7 * W / w))   /* three passes make a 22 px blur */, tmp = new Float32Array(p.length);
  for (let i = 0; i < p.length; i += 4) { const g = .2126 * p[i] + .7152 * p[i + 1] + .0722 * p[i + 2]; for (let j = 0; j < 3; j++) p[i + j] = Math.max(0, Math.min(255, (g + (p[i + j] - g) * 1.25) * .5)); p[i + 3] = 255; }
  for (let n = 0; n < 3; n++) for (const [st, len, lines, ls] of [[4, W, H, W * 4], [W * 4, H, W, 4]]) { for (let l = 0; l < lines; l++) for (let i = 0; i < len; i++) for (let j = 0; j < 3; j++) { let s = 0; for (let q = -rad; q <= rad; q++) s += p[l * ls + Math.max(0, Math.min(len - 1, i + q)) * st + j]; tmp[l * ls + i * st + j] = s / (2 * rad + 1); } for (let i = 0; i < p.length; i += 4) for (let j = 0; j < 3; j++) p[i + j] = tmp[i + j]; }
  x.putImageData(d, 0, 0); return c;
}
/* the monster with its shadow, and a bare copy for the tape's ghost, both at the picture's own size. No cut-out: the card art, its edges faded away */
function figure(im, cut, a, h) {
  let s = im;
  if (!cut) { const n = 480, c = canvas(n, n), x = c.getContext('2d'), b = artBox(im, a); x.drawImage(im, ...b, 0, 0, n, n); x.globalCompositeOperation = 'destination-in';
    for (const [x1, y1] of [[n, 0], [0, n]]) { const g = x.createLinearGradient(0, 0, x1, y1); g.addColorStop(0, '#0000'); g.addColorStop(.16, '#000'); g.addColorStop(.84, '#000'); g.addColorStop(1, '#0000'); x.fillStyle = g; x.fillRect(0, 0, n, n); } s = c; }
  const ratio = s.width / s.height, z = s.height / h, pad = Math.ceil(60 * z), c = canvas(s.width + pad * 2, s.height + pad * 2), x = c.getContext('2d');
  if (cut) { x.shadowColor = '#000a'; x.shadowBlur = 60 * z; x.shadowOffsetY = 20 * z; } x.drawImage(s, pad, pad); return { c, bare: s, ratio, pd: pad };
}

/* open(o) -> { ready(), first, reveal(fn), deal, done, skip() }
   o: { me, opp: { who, deck, art: {id, src, card}, pf: a style string }, toss: 'coin' | 'pick' | null, won, first (when nobody picks), lines: { won, lost }, still, reduced, instant, touch, snd }
   online (o.remote): the room says who goes first, so the other player's pick is waited for too. o.pick(g) sends your pick, o.clock() is the line with the
   time left, settle(g) is the room's answer (it always wins) and close() takes it all away (the toss was called off) */
export function open(o) {
  const el = document.createElement('div'); el.id = 'enterDuel'; el.innerHTML = `<div class="en-half a"><div class="en-bg"></div><div class="en-sh"></div><div class="en-fig"></div><div class="en-nm"></div><div class="en-dim"></div></div><div class="en-half b"><div class="en-bg"></div><div class="en-sh"></div><div class="en-fig"></div><div class="en-nm"></div><div class="en-dim"></div></div>
    <div class="en-seam"></div><div class="en-ring"></div><div class="en-bk"></div><div class="en-co"></div><div class="en-say" aria-live="polite"></div><div class="en-clk"></div><div class="en-keys" id="tossBox" hidden><button class="tossk" data-go="0">Go first<small>You start</small></button><button class="tossk" data-go="1">Go second<small>${o.lines.starts}</small></button></div>
    <div class="en-vh"><div class="en-ln"></div><div class="en-bl"></div><div class="en-bl"></div>${'<div class="en-bn"></div>'.repeat(4)}<div class="en-rw"><svg viewBox="0 0 46 40" aria-hidden="true"><path d="M22 2v36L2 20zM44 2v36L24 20z"/></svg><span>REWIND</span></div></div><div class="en-fl"></div>`;
  const q = s => el.querySelector(s), qa = s => [...el.querySelectorAll(s)], A = q('.a'), B = q('.b'), S = o.snd;
  let W, H, P, u, sz, cy, gh = [], fig = [], coin = null, cvs = null, flat = false, raf = 0, last = 0, t = -1, mode = 'wait', drift = 0, sway = 0, said = '', gone = false, goes = null, shown = false, tapeOn = false, imgs = null;
  const tails = o.toss === 'coin' && !o.won, mine = !!(o.toss && o.won), noCoin = o.toss !== 'coin', far = !!o.remote; let told0 = null;   // told0: the room's answer, kept until the picture gets there
  let _first, _deal, _done, _rev = null; const first = new Promise(r => { _first = r; }), deal = new Promise(r => { _deal = r; }), done = new Promise(r => { _done = r; });
  const css = (e, s) => e && Object.assign(e.style, s), px = n => n + 'px';

  function lay() {   // the sizes, from the window (again when it turns or resizes)
    W = innerWidth; H = innerHeight; P = H > W; u = P ? Math.min(W / 390, H / 553) : Math.min(W / 1920, H / 1080); sz = P ? Math.min(330 * u, H * .42) : 700 * u; cy = H * (P ? .43 : .40); const hw = P ? W : W / 2, hh = P ? H / 2 : H;
    [[A, 0, o.me, '#7b46ff'], [B, 1, o.opp, '#4aa8ff']].forEach(([e, opp, s, tint], i) => {
      css(e, P ? { left: 0, width: px(W), height: px(hh), top: px(opp ? 0 : hh) } : { top: 0, height: px(H), width: px(hw), left: px(opp ? hw : 0) });
      e.querySelector('.en-sh').style.background = P ? `linear-gradient(${opp ? 180 : 0}deg,#0b0705e0,transparent 45%),radial-gradient(circle at 50% 55%,${tint}66,transparent 65%)` : `linear-gradient(0deg,#0b0705f0,transparent 45%),radial-gradient(circle at 50% 45%,${tint}66,transparent 62%)`;
      if (fig[i]) { const r = fig[i].ratio, box = P ? hh : H * .92, h = Math.min(box, hw * 1.12 / r), w = h * r, left = r >= .8 && r <= 1.05 && h === box ? hw / 2 - h * .43 : (hw - w) / 2, top = (P ? (opp ? H * .045 : -H * .01) : H * .02) + (box - h) * .6, z = h / fig[i].bare.height;
        const g = e.querySelector('.en-fig'); css(g, { left: px(left), top: px(top), width: px(w), height: px(h) }); css(g.children[0], { left: px(-fig[i].pd * z), top: px(-fig[i].pd * z), width: px(w + fig[i].pd * 2 * z), height: px(h + fig[i].pd * 2 * z) }); css(g.children[1], { left: 0, top: 0, width: px(w), height: px(h) }); }
      const n = e.querySelector('.en-nm'), pf = (P ? 58 : 128) * u; css(n, { fontSize: px((P ? 27 : 66) * u), left: '', right: '', top: '', bottom: '' }); css(n.querySelector('i'), { width: px(pf), height: px(pf), order: opp && !P ? 2 : 0 }); css(n.querySelector('small'), { fontSize: px((P ? 15 : 28) * u), marginBottom: px(6 * u) });
      if (P) { n.style.left = px(20 * u); n.style[opp ? 'top' : 'bottom'] = opp ? `calc(${54 * u}px + env(safe-area-inset-top,0px))` : px(44 * u); } else { n.style.bottom = px(70 * u); n.style[opp ? 'right' : 'left'] = px(80 * u); n.style.textAlign = opp ? 'right' : ''; }
      const b = n.querySelector('b'), max = hw - (P ? 40 : 160) * u - pf - 24 * u; b.style.fontSize = ''; if (b.scrollWidth > max) b.style.fontSize = Math.max(.5, max / b.scrollWidth) + 'em'; b.style.overflow = b.scrollWidth > max + 30 * u ? '' : 'visible'; b.style.maxWidth = px(max + 30 * u);
    });
    css(q('.en-seam'), P ? { left: 0, right: 0, top: px(H / 2 - 2 * u), height: px(4 * u), bottom: 'auto', width: 'auto' } : { top: 0, bottom: 0, left: px(W / 2 - 3), width: '6px', height: 'auto', right: 'auto' });
    css(q('.en-co'), { width: px(sz), height: px(sz), left: px((W - sz) / 2), top: px(cy - sz / 2) }); css(q('.en-ring'), { width: px(sz * .76), height: px(sz * .76), left: px((W - sz * .76) / 2), top: px(cy - sz * .38) });
    const say = q('.en-say'); css(say, { top: px(cy + sz * .40), fontSize: px((P ? 34 : 80) * u) }); fitSay();
    css(q('.en-keys'), { top: px(cy + sz * .40 + (P ? 58 : 122) * u), gap: px((P ? 12 : 24) * u) }); for (const b of qa('.tossk')) { css(b, { width: px((P ? 158 : 320) * u), padding: `${(P ? 13 : 22) * u}px 0`, fontSize: px((P ? 21 : 38) * u) }); css(b.firstElementChild, { fontSize: px((P ? 13.5 : 21) * u) }); }
    if (far) { const c = q('.en-clk'), y = cy + sz * .40 + (P ? mine ? 142 : 52 : mine ? 262 : 122) * u, low = P && mine && y + 22 * u > H - 106 * u; css(c, { fontSize: px((P ? 14 : 26) * u), top: low ? 'auto' : px(y), bottom: low ? `calc(${10 * u}px + env(safe-area-inset-bottom,0px))` : 'auto' }); }
    css(q('.en-rw'), P ? { left: 0, right: 0, top: px(H / 2 - 16 * u), justifyContent: 'center', gap: px(10 * u), fontSize: px(32 * u) } : { left: px(64 * u), right: 'auto', top: px(64 * u), justifyContent: '', gap: px(20 * u), fontSize: px(64 * u) }); q('.en-rw svg').style.height = px((P ? 28 : 54) * u);
    qa('.en-bn').forEach((n, i) => { n.style.height = px((i % 2 ? 46 : 90) * (P ? .7 : 1) * u); }); qa('.en-bl').forEach(n => { n.style.height = px(H * .22); });
  }
  function fitSay() { const s = q('.en-say'); s.style.fontSize = px((P ? 34 : 80) * u); const m = document.createRange(); m.selectNodeContents(s); const w = m.getBoundingClientRect().width / (sayZ || 1); if (w > W - 28) s.style.fontSize = px((P ? 34 : 80) * u * (W - 28) / w); }
  let sayZ = 1;
  const tell = x => { if (said === x) return; said = x; const s = q('.en-say'); s.textContent = x; s.style.transform = 'none'; sayZ = 1; fitSay(); };

  async function build() {
    const got = await Promise.all([o.me, o.opp].map(async s => { const c = cutOf(s.art), im = c && await pic(c), art = s.art && await pic(s.art.src); return { cut: !!im, im: im || art, art }; })); if (gone) return; const tall = innerHeight > innerWidth;
    got.forEach((g, i) => { const e = i ? B : A, s = i ? o.opp : o.me, bg = blurred(g.art || g.im, tall ? innerWidth * 1.16 : innerWidth * .58, innerHeight * (tall ? .58 : 1.16)); bg.className = 'en-blur'; e.querySelector('.en-bg').replaceChildren(bg);
      if (g.im) { const f = figure(g.im, g.cut, s.art, tall ? innerHeight / 2 : innerHeight * .92); const ghost = canvas(f.bare.width, f.bare.height); ghost.getContext('2d').drawImage(f.bare, 0, 0); ghost.className = 'en-gh'; e.querySelector('.en-fig').replaceChildren(f.c, ghost); fig[i] = f; gh[i] = ghost; }
      const n = e.querySelector('.en-nm'); n.innerHTML = '<i></i><div><small></small><b></b></div>'; n.querySelector('i').setAttribute('style', s.pf || ''); n.querySelector('small').textContent = s.who; n.querySelector('b').textContent = s.deck;
      if (s.fdr) {   // the Founder (js/founder-look.js): against the computer the name is the small line, online the big one
        const i = n.querySelector('i'), w = n.querySelector(s.fdr === 'who' ? 'small' : 'b'), t = n.querySelector('small'); i.removeAttribute('style'); i.setAttribute('data-fda', 'l'); i.innerHTML = '<i></i>'; i.firstChild.setAttribute('style', s.pf || '');
        w.innerHTML = lrFdr.name(s, w.innerHTML); if (s.fdr !== 'who') t.innerHTML = t.innerHTML.replace('Founder', lrFdr.title()); } });
    qa('.en-bn').forEach(n => { n.style.backgroundImage = `url(${TAPE})`; });
    if (o.toss === 'coin') { cvs = canvas(8, 8); q('.en-co').replaceChildren(cvs); if (!o.still) coin = await makeCoin(cvs); if (gone) { if (coin) coin.free(); coin = null; return; } if (!coin) still(); }
    lay();
  }
  const still = () => { flat = true; const s = stills(); q('.en-co').innerHTML = `<span class="coin2"><img alt="" src="${s[0]}"><img alt="" src="${s[1]}"></span>`; };

  const set = (e, x) => { if (e) for (const n in x) if (e['_' + n] !== x[n]) { e['_' + n] = x[n]; e.style[n] = x[n]; } };
  const nms = qa('.en-nm'), bn = qa('.en-bn'), bl = qa('.en-bl'), figs = qa('.en-fig'), seam = q('.en-seam'), ring = q('.en-ring'), bk = q('.en-bk'), co = q('.en-co'), say = q('.en-say'), keys = q('.en-keys'), clk = q('.en-clk'), vh = q('.en-vh'), rw = q('.en-rw'), fl = q('.en-fl');
  function frame() {
    // v: the moment of the intro on screen. Forward, held, then played backward by the tape
    const R = t > K.rew, r1 = k(t, K.rew, K.un), v = !R ? t : t < K.un ? 3.45 - (3.45 - K.hit) * (r1 * r1 * (1.6 - .6 * r1)) : K.hit - .5 * io(k(t, K.un, K.off)), tape = soft(k(t, K.rew - .05, K.rew + .12)) * (1 - soft(k(t, K.off - .3, K.off)));
    const come = R && t >= K.un ? 1 - io(k(t, K.un, K.off)) : inn(k(v, .1, K.hit)), hit = k(v, K.hit, K.hit + .45), st = Math.floor(t * 30), jit = tape * (rnd(st) - .5) * 16 * u, sk = !R && t > K.hit && hit < 1 ? Math.sin(t * 80) * 13 * u * (1 - hit) : 0, rec = Math.sin(Math.PI * k(v, K.hit, K.hit + .5)) * 2.2;
    const mv = (e, d) => { const x = d * (1 - come) * 102, w = `skewX(${tape * (rnd(st + 9) - .5) * 1.6}deg)`; set(e, { transform: P ? `translateY(${x}%) translateX(${sk + jit}px) ${w}` : `translateX(calc(${x}% + ${jit}px)) translateY(${sk}px) ${w}` }); }; mv(A, P ? 1 : -1); mv(B, P ? -1 : 1);
    const dr = R ? k(v, K.hit, K.rew) : drift, pick = out(k(t, K.press + .1, K.press + .6)) * (1 - soft(k(t, K.rew, K.rew + .4))), lunge = (1 - out(hit)) * .12 * (v > K.hit ? 1 : 0), mineFirst = goes === 0;
    [[P ? -1 : 1, mineFirst ? pick : 0], [P ? 1 : -1, mineFirst ? 0 : pick]].forEach(([s, p], i) => { set(figs[i], { transform: `translate${P ? 'Y' : 'X'}(${s * rec}%) scale(${1 + lunge + .06 * dr + .06 * p})` }); set(gh[i], { transform: `translateX(${(18 + 26 * rnd(st + i)) * u * (i ? 1 : -1)}px)`, opacity: tape * .38 }); });
    const dim = [A, B].map(e => e.lastElementChild); set(dim[0], { opacity: mineFirst ? 0 : .6 * pick }); set(dim[1], { opacity: mineFirst ? .6 * pick : 0 });
    nms.forEach((n, i) => { const x = out(k(v, K.hit + .15, K.hit + .6)); set(n, { opacity: x * (P ? 1 : 1 - soft(k(v, K.toss, K.toss + .35))), transform: `translateX(${(1 - x) * (P ? -60 : i ? 120 : -120) * u}px)` }); });
    set(fl, { opacity: !R && t > K.hit - .02 ? .7 * (1 - k(t, K.hit, K.hit + .35)) : R ? .30 * Math.sin(Math.PI * k(t, K.un - .06, K.un + .22)) : 0 }); set(seam, { opacity: R ? 1 - k(t, K.un, K.un + .15) : t > K.hit - .02 ? 1 : 0 });
    set(bk, { opacity: .5 * soft(k(v, K.toss, K.toss + .4)) * (R ? soft(k(t, K.rew, K.rew + .15)) : 1 - soft(k(t, K.press, K.press + .4))) });
    if (noCoin) set(co, { opacity: 0 });
    else {
      const f = k(v, K.toss, K.land), p = tossAt(f, tails), w = wobble(R ? 1 : k(t, K.land, K.land + .7)); set(co, { opacity: v < K.toss ? 0 : 1, transform: `translate(${jit}px,${p.y * H * .75 - p.hop * H * .09}px) scale(${p.sc})` });
      if (v >= K.toss && !(R && t > K.un)) { const rx = p.rx + w * .16, ry = R ? 0 : .26 * Math.sin(sway * 1.5) * k(t, K.land - .2, K.land + .3) * (1 - k(t, K.rew - .4, K.rew)) + w * .1; if (coin && coin.lost()) { coin = null; still(); } if (coin) coin.draw(Math.round(sz * Math.min(2, devicePixelRatio || 1)), rx, ry, p.rz); else if (flat) co.firstElementChild.style.setProperty('--rx', rx + 'rad'); }
      const r = R ? 0 : k(t, K.land, K.land + .6); set(ring, { opacity: r > 0 && r < 1 ? 1 - r : 0, transform: `scale(${1 + out(r) * 1.2})` });
    }
    const told = t < K.press + .15, a = o.toss ? k(t, K.land + .15, K.land + .4) : 0; if (o.toss && told) tell(mine ? o.lines.won : o.lines.lost); else if (!told && goes != null) tell(goes === 0 ? 'You go first' : o.lines.first);
    const w2 = told ? back(a) : back(k(t, K.press + .15, K.press + .45)); sayZ = .7 + .3 * w2; set(say, { opacity: (told ? Math.min(1, a) : 1) * (1 - k(t, K.rew - .1, K.rew + .05)), transform: `scale(${sayZ})` });
    if (mine) set(keys, { opacity: soft(k(t, K.ask, K.ask + .3)) * (1 - k(t, K.press + .12, K.press + .35)) });
    if (far && o.toss) { const x = goes == null && t >= K.land + .3 ? o.clock() : ''; if (x && clk.textContent !== x) clk.textContent = x; set(clk, { opacity: goes == null ? soft(k(t, K.ask, K.ask + .3)) : 0 }); }
    // the tape: noise bands and tracking lines run up the screen while it rewinds
    set(vh, { opacity: tape }); if (tape) { const g = t - K.rew; bn.forEach((n, i) => { const h = (i % 2 ? 46 : 90) * (P ? .7 : 1) * u, p = 1 - ((Math.max(0, g) * (1.7 + i * .55) + i * .29) % 1); set(n, { transform: `translate(${(rnd(st + i * 5) - .5) * 8}%,${p * (H + h) - h}px) scaleX(${i % 2 ? -1 : 1})` }); });
      bl.forEach((n, i) => { const h = H * .22, p = 1 - ((Math.max(0, g) * 1.25 + i * .5) % 1); set(n, { transform: `translateY(${p * (H + h) - h}px)` }); }); set(rw, { opacity: tape * (Math.floor(g * 5) % 2 && g > .3 ? .55 : 1) * (P ? 1 - k(t, K.un, K.un + .2) : 1) }); }
  }
  const cue = {}, once = (n, at, f) => { if (!cue[n] && t >= at) { cue[n] = 1; f(); } };
  const lostGo = () => told0 != null ? told0 : o.toss ? 1 : o.first;
  function decide(g) { if (goes != null) return; goes = g; keys.classList.add('on'); _first(g); }
  function step(now) {
    if (gone) return; raf = requestAnimationFrame(step); const dt = last ? Math.min(.05, (now - last) / 1000) : 0; last = now; if (mode !== 'run') return;
    let n = t + dt; sway += t > K.land ? dt : 0; if (t > K.hit && t < K.rew) drift = Math.min(1, drift + dt / 5.85);
    if (noCoin && n >= 2.1 && n < K.land) n = o.toss ? K.land : K.press;
    if (far && mine && told0 != null && goes == null && t >= K.ask) { t = n = K.press; decide(told0); }   // the time ran out: the room picked
    if (mine && goes == null || far && o.toss && told0 == null && goes == null) n = Math.min(n, K.press - .12);   // it waits for the pick
    if (goes != null && !_rev) n = Math.min(n, K.rew);          // and for the board behind it
    t = n; once('hit', K.hit - .03, () => S('versus')); if (!noCoin) once('toss', K.toss, () => S('coin')); if (o.toss) once('land', K.land + .1, () => S('turn'));
    if (mine && goes == null) once('ask', K.ask, () => { keys.hidden = false; if (!o.touch) keys.querySelector('.tossk').focus({ preventScroll: true }); });
    if (!mine) once('dec', noCoin ? K.press : K.press - .1, () => decide(lostGo()));
    if (goes != null && _rev) once('tape', K.rew, () => { keys.hidden = true; S('rew', K.off - K.rew); });
    if (t >= K.un - .05 && !shown) { shown = true; el.classList.add('open'); _rev && _rev(); }
    if (t >= K.off) _deal();   // the opening hands are dealt on the open board, in full view (Zack, 2026-12-22)
    if (t >= K.un && coin) { coin.free(); coin = null; }
    frame(); if (t >= K.off) el.style.pointerEvents = 'none'; if (t >= K.end) end();
  }
  function end() { if (gone) return; gone = true; cancelAnimationFrame(raf); if (coin) coin.free(); coin = null; if (!shown) { shown = true; if (_rev) _rev(); } _first(goes == null ? lostGo() : goes); _deal(); removeEventListener('resize', lay2); removeEventListener('keydown', key, true); el.remove(); for (const c of [...fig.flatMap(f => f ? [f.c, f.bare] : []), ...gh, cvs]) if (c && c.getContext) c.width = c.height = 0;   /* the monsters' pictures leave memory with the screen, not whenever the browser gets to it (iPhones are slow to) */ _done(); }
  const quick = () => { if (gone || quick.on) return; quick.on = true; mode = 'out'; if (!shown) { shown = true; if (_rev) _rev(); } _deal(); el.style.transition = 'opacity .2s'; el.style.opacity = 0; el.style.pointerEvents = 'none'; setTimeout(end, 220); };
  // a tap or a key skips ahead: to the pick, or out to the duel
  function skip() {
    if (mode !== 'run') return; if (goes == null && (mine || far && o.toss && told0 == null)) { if (t < K.ask + .3) { cue.hit = cue.toss = 1; t = K.ask + .3; } return; }
    if (goes == null) decide(lostGo()); if (_rev) quick(); else wantOut = true;
  }
  let wantOut = false;
  const pickKey = g => { if (goes != null) return; S('click'); if (o.pick) o.pick(g); keys.querySelectorAll('.tossk')[g].classList.add('sel'); if (o.reduced || o.instant) { decide(g); wantOut = true; if (_rev) quick(); return; } t = K.press; decide(g); };
  el.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b && !keys.hidden) return pickKey(+b.dataset.go); skip(); });
  const key = e => { if (e.metaKey || e.ctrlKey || e.altKey || t >= K.off) return; e.stopImmediatePropagation(); if (e.key === 'Tab') return; const on = document.activeElement, b = on && on.closest && on.closest('.tossk');
    if (e.repeat) return e.preventDefault(); if (mine && goes == null && !keys.hidden && (/^Arrow/.test(e.key) || b && (e.key === 'Enter' || e.key === ' '))) { if (/^Arrow/.test(e.key)) { const l = qa('.tossk'); l[/Left|Up/.test(e.key) ? 0 : 1].focus({ preventScroll: true }); } else pickKey(+b.dataset.go); } else if (!/^(Shift|CapsLock|F\d+)$/.test(e.key)) skip(); e.preventDefault(); };
  const lay2 = () => { if (!gone && W) { lay(); if (mode === 'held') frame(); } };
  addEventListener('resize', lay2); addEventListener('keydown', key, true); document.body.appendChild(el); imgs = build();
  // the room's answer: an early pick by the other player is kept until your side has seen the toss
  function settle(g) { told0 = g; if (goes != null && goes !== g) { goes = g; said = ''; } if (o.reduced || o.instant) { if (goes == null) decide(g); wantOut = true; } }
  const close = () => { if (gone) return; _rev = _rev || (() => {}); shown = true; end(); };
  return { el, first, deal, done, skip, settle, close, get gone() { return gone; }, get t() { return t; },
    // the board is built: start. If it takes long the loading screen shows instead (hide), so a real problem is never covered up
    hide(x) { el.classList.toggle('off', x); },
    async ready() { await Promise.race([imgs, new Promise(r => setTimeout(r, 4000))]); if (gone) return; if (!W) { end(); return; } el.classList.remove('off');
      if (o.instant && !mine && !(far && o.toss)) { decide(o.toss ? 1 : o.first); wantOut = true; el.classList.add('off'); return; }
      t = 0; if (far && o.toss) { if (o.reduced || o.instant || o.late && o.late()) { cue.hit = cue.toss = 1; t = K.ask + .3; drift = .5; } }
      else if (o.reduced || o.instant) { cue.hit = cue.toss = 1; t = mine ? K.ask + .3 : K.land + .7; drift = .5; if (!mine) { S('turn'); cue.land = 1; if (!o.toss) t = K.press + .5; frame(); mode = 'held'; setTimeout(() => { if (goes == null) decide(o.toss ? 1 : o.first); wantOut = true; if (_rev) quick(); }, 1400); if (!o.toss) { decide(o.first); frame(); } return; } }
      mode = 'run'; raf = requestAnimationFrame(step); },
    // the duel is set up behind it: rewind, then fn runs as the halves start to open
    reveal(fn) { _rev = fn || (() => {}); if (wantOut) quick(); } };
}
