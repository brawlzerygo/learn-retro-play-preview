/* Kari, the Gauntlet's guide (v1.96; game-design's spec notes/sessions/game-design/specs/guide-character.md, mock-ups play/mockups/guide/).
   Zack, 2026-12-13: "lets get her built, placed within the gauntlet flow, and really build/flush out the story element of the mode".
   One dialogue box for every moment: a cream plate, a name tag, a pixel portrait in a small TV frame, an optional spotlight hole,
   an optional second speaker (a boss). Each line types out at about 45 letters a second; the portrait bobs while it talks; a tap,
   Space or Enter shows the whole line, the next tap moves on; buttons show when the line is done. Gauntlet only. */
let C = null;   // { stage(), phone(), on(), seen(k), mark(k), blip() }
const FACE = k => `assets/gauntlet-faces/${k}.png`;
const CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>';
const KARI = { k: 'kari', name: 'Kari', role: 'Shop clerk at The Locals', mrole: 'Shop clerk' };
const STILL = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
let LAYER = null, END = null;

export function initKari(ctx) {
  C = ctx;
  if (!document.querySelector('link[data-kari]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'css/kari.css?v=1277&b=1798868486'; l.dataset.kari = 1; document.head.appendChild(l); }
}
export const kariOn = () => !!(C && C.on());
/* on the preview Kari always talks (Zack, 2026-12-13: "on preview always show karis dialogue"): what she has said is kept for this visit only, never saved, so every new visit plays every line again */
const PV = typeof location !== 'undefined' && location.hostname === 'preview-play.learnretro.com', PSEEN = new Set();
export const seen = k => PV ? PSEEN.has(k) : !!(C && C.seen(k));
export const mark = k => PV ? PSEEN.add(k) : C && C.mark(k);
export const busy = () => !!LAYER;
export function close() { if (END) END(null); }

/* where an element sits on the stage, in stage pixels */
function rectOf(el) {
  const st = C.stage(), sr = st.getBoundingClientRect(), k = sr.width / st.offsetWidth || 1, r = el.getBoundingClientRect();
  return { x: (r.left - sr.left) / k, y: (r.top - sr.top) / k, w: r.width / k, h: r.height / k };
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/* say(o): shows one moment and resolves with the key of the button pressed (or 'next' for tap-through, null when closed).
   o.lines: [{ html, who }] (who: undefined = Kari, or { k, name, role } for another speaker, drawn on the other side)
   o.btns: [{ k, t, s: 'p'|'s'|'t' }], o.dots: [count, on], o.hole: element or rect, o.big: the big portrait layout (hello, win),
   o.small: a corner box that hides by itself after 5 s, o.box: { web, phone } inline style to place the box by hand, o.note: small text by the buttons */
export function say(o) {
  close();
  const ph = C.phone(), st = C.stage(), W = st.offsetWidth, H = st.offsetHeight;
  return new Promise(res => {
    const lay = document.createElement('div'); lay.id = 'kari'; lay.className = 'kari' + (ph ? ' m' : '') + (o.small ? ' small' : '') + (o.big || o.dim ? ' dim' : '');
    st.appendChild(lay); LAYER = lay;
    let hole = null; if (o.hole) { hole = o.hole.nodeType ? rectOf(o.hole) : o.hole; const p = ph ? 4 : 6;
      const x = hole.x - p, y = hole.y - p, w = hole.w + p * 2, h = hole.h + p * 2, r = Math.min(ph ? 12 : 18, w / 2, h / 2);
      // the dark around the spotlight is one drawing the size of the screen. It was a 4000px shadow on a layer that fades in, far larger than any phone (2026-12-26, players' reports: iPhones froze as Kari opened)
      lay.insertAdjacentHTML('beforeend', `<svg class="kshade" width="${W}" height="${H}" aria-hidden="true"><path fill-rule="evenodd" d="M0 0H${W}V${H}H0ZM${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}Z"/></svg>`);
      lay.insertAdjacentHTML('beforeend', `<div class="khole" style="left:${hole.x - p}px;top:${hole.y - p}px;width:${hole.w + p * 2}px;height:${hole.h + p * 2}px"></div>`); lay.classList.remove('dim'); }
    else if (!o.small && !o.clear) lay.classList.add('dim');
    const lines = o.lines.map(l => typeof l === 'string' ? { html: l } : l), two = lines.length > 1 && lines.some(l => l.who);
    const boxes = [];
    const finish = k => { if (LAYER !== lay) return; LAYER = null; END = null; clearTimeout(lay._t); removeEventListener('keydown', key, true); lay.classList.add('out'); setTimeout(() => lay.remove(), 200); res(k); };
    END = finish;
    if (o.big) lay.insertAdjacentHTML('beforeend', `<div class="kpf kbig" style="${ph ? 'left:24px;bottom:VAR;width:170px;height:170px' : 'left:110px;top:250px;width:440px;height:440px'}"><div class="scr"><img src="${FACE('kari')}" alt=""></div></div>`);
    lines.forEach((l, i) => {
      const who = l.who || KARI, kari = who.k === 'kari', right = two && !kari, last = i === lines.length - 1;
      const sz = o.big ? 0 : (o.ps || (ph ? (two ? 64 : o.small ? 60 : 72) : two ? 120 : o.small ? 100 : 130));
      const role = ((ph && two) || o.small) && who.mrole ? who.mrole : who.role;   // the small corner box uses the short role, so the tag never runs past its edge
      const btns = last && o.btns ? `<div class="kbtns">${o.btns.map(b => `<button class="kk ${b.s || 'p'}" data-k="${b.k}">${esc(b.t)}</button>`).join('')}${o.note ? `<span class="knote">${esc(o.note)}</span>` : ''}${o.dots ? `<div class="kdots">${Array.from({ length: o.dots[0] }, (_, j) => `<i${j <= o.dots[1] ? ' class="on"' : ''}></i>`).join('')}</div>` : ''}</div>` : '';
      const next = !btns ? `<div class="knext${right ? ' l' : ''}">Tap to continue${CHEV}</div>` : '';
      const side = two ? (kari ? 'right' : 'left') : 'left';
      const pf = sz ? `<div class="kpf" style="${side}:${ph ? 12 : two ? 26 : 30}px;top:${ph ? 22 : two ? 36 : 40}px;width:${sz}px;height:${sz}px"><div class="scr"><img src="${FACE(who.k)}" alt=""></div></div>` : '';
      const pad = sz ? `padding-${side}:${sz + (ph ? (two ? 22 : 24) : two ? 56 : 60)}px;min-height:${sz + (ph ? 44 : 80)}px;` : '';
      const b = document.createElement('div'); b.className = 'kbox' + (o.big ? ' big' : '') + (sz && !o.big ? ' inb' : '');
      b.setAttribute('style', pad); b.dataset.i = i;
      b.innerHTML = `<div class="ktag${kari ? '' : ' dk'}${right ? ' r' : ''}">${esc(who.name)}<span>${esc(role)}</span></div>${pf}<div class="ksay">${l.html}</div>${btns}${next}`;
      b.style.visibility = 'hidden'; lay.appendChild(b); boxes.push(b);
    });
    /* place each box */
    const place = (b, i) => {
      const hand = o.box && (ph ? o.box.phone : o.box.web);
      if (two) { const boss = i === 0; b.style.cssText += ph ? `left:12px;right:12px;top:${boss ? Math.round(H * .39) : Math.round(H * .39) + 190}px`
        : `left:${boss ? 260 : 660}px;width:1000px;top:${boss ? 330 : 600}px`; return; }
      if (hand) { b.style.cssText += hand; return; }
      if (o.big) { b.style.cssText += ph ? 'left:12px;right:12px;bottom:18px' : 'left:600px;right:110px;top:520px'; return; }
      if (o.small) { b.style.cssText += ph ? `left:12px;right:12px;bottom:${o.lift || 96}px` : `left:40px;width:640px;bottom:${o.lift || 40}px`; return; }
      if (ph) { b.style.cssText += 'left:12px;right:12px'; const bh = b.offsetHeight;
        // The name tag sticks out above the box. Keep it and the buttons
        // within the stop's safe area even when the highlighted grid is tall.
        const stop = o.hole?.closest?.('#s-gstop');
        if (stop && hole) {
          const bounds = rectOf(stop), min = bounds.y + 28, max = bounds.y + bounds.h - bh - 14;
          const below = hole.y + hole.h + 32, above = hole.y - bh - 14;
          const top = below <= max ? below : above >= min ? above : hole.y < H / 2 ? max : min;
          b.style.top = Math.round(Math.max(min,Math.min(top,max))) + 'px'; return;
        }
        let top = hole ? hole.y + hole.h + 18 : H - bh - (o.lift || 96); if (top + bh > H - 12) top = hole ? Math.max(12, hole.y - bh - 18) : H - bh - 12; b.style.top = Math.round(top) + 'px'; return; }
      const w = o.w || 640; b.style.width = w + 'px'; const bh = b.offsetHeight;
      if (!hole) { b.style.left = Math.round((W - w) / 2) + 'px'; b.style.top = Math.round(H - bh - 80) + 'px'; return; }
      if (o.below) { b.style.left = Math.round(hole.x) + 'px'; b.style.width = Math.round(hole.w) + 'px'; b.style.top = Math.round(hole.y + hole.h + 30) + 'px'; return; }
      const cy = Math.max(110, Math.min(H - bh - 30, hole.y + Math.min(40, hole.h / 2 - 60)));
      if (W - (hole.x + hole.w) >= w + 80) { b.style.left = Math.round(hole.x + hole.w + 40) + 'px'; b.style.top = Math.round(cy) + 'px'; ptr(hole.x + hole.w + 4, cy + 90, true); }
      else if (hole.x >= w + 60) { b.style.left = Math.round(hole.x - 40 - w) + 'px'; b.style.top = Math.round(cy) + 'px'; ptr(hole.x - 44, cy + 90, false); }
      else { b.style.left = Math.round(Math.max(30, Math.min(W - w - 30, hole.x))) + 'px'; b.style.width = Math.min(w + 260, hole.w) + 'px'; const t = hole.y + hole.h + 30, bh2 = b.offsetHeight, up = hole.y - bh2 - 30;   /* below, else above, else over the bottom of a tall area (2026-12-13: the Trader's line went off the top) */
        b.style.top = Math.round(t + bh2 <= H - 20 ? t : up >= 12 ? up : Math.max(12, H - bh2 - 24)) + 'px'; }
    };
    const ptr = (x, y, flip) => lay.insertAdjacentHTML('beforeend', `<div class="kptr${flip ? ' f' : ''}" style="left:${flip ? x - 4 : x + 4}px;top:${y}px"></div>`);
    boxes.forEach((b, i) => { place(b, i); });
    const big = lay.querySelector('.kbig'); if (big && ph) { const bx = boxes[0]; big.style.bottom = (H - bx.offsetTop + 18) + 'px'; }
    /* type the lines one after another */
    let cur = -1, typing = null;
    const blipN = { n: 0 };
    function typeBox(i) {
      cur = i; const b = boxes[i]; b.style.visibility = ''; b.classList.add('in');
      if (i > 0 && two) boxes[i - 1].classList.add('said');
      const el = b.querySelector('.ksay'), html = el.innerHTML, parts = html.split(/(<[^>]+>)/);
      el.style.minHeight = el.offsetHeight + 'px';   // the box keeps its finished size, so nothing jumps while it types
      const talker = b.querySelector('.kpf') || big;
      const done = () => { clearTimeout(lay._t); typing = null; el.innerHTML = html; b.classList.remove('typing'); b.classList.add('done'); if (talker) talker.classList.remove('talk');
        if (o.small) lay._t = setTimeout(() => finish('auto'), 5000); if (i === boxes.length - 1 && o.onDone) o.onDone(); };
      if (STILL() || o.still) { b.classList.add('done'); typing = null; if (o.small) lay._t = setTimeout(() => finish('auto'), 5000); if (i === boxes.length - 1 && o.onDone) o.onDone(); return; }
      b.classList.add('typing'); if (talker) talker.classList.add('talk');
      let out = '', a = 0, j = 0, tx = null, txt = '';
      const step = () => {
        if (a >= parts.length) return done();
        const p = parts[a];
        if (p.startsWith('<')) { out += p; a++; j = 0; return step(); }
        // each run of words is one piece of text that grows: rewriting the line for every letter made the browser restyle the whole page (2026-12-26)
        if (!j) { el.innerHTML = out + '<span class="kcur"></span>'; tx = document.createTextNode(''); el.querySelector('.kcur').before(tx); const d = document.createElement('i'); d.innerHTML = p; txt = d.textContent; }
        if (j >= txt.length) { out += p; a++; j = 0; return step(); }
        const c = txt[j++]; tx.data = txt.slice(0, j);
        if (c !== ' ' && ++blipN.n % 2 === 0 && C.blip) C.blip();
        lay._t = setTimeout(step, '.!?'.includes(c) ? 320 : c === ',' ? 160 : 22);
      };
      el.innerHTML = '<span class="kcur"></span>'; typing = done; lay._t = setTimeout(step, 350);
    }
    const advance = () => { if (typing) return typing(); if (cur < boxes.length - 1) return typeBox(cur + 1); if (!boxes[cur].querySelector('.kbtns')) finish('next'); };
    lay.addEventListener('click', e => { const k = e.target.closest('[data-k]'); if (k && !typing) { finish(k.dataset.k); return; }
      if (e.target.closest('.kbox') || o.big || two) { e.stopPropagation(); advance(); } else if (o.small) finish('tap'); else advance(); });
    function key(e) { if (LAYER !== lay) return; if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation();
      if (!typing && cur === boxes.length - 1 && o.btns) { finish(o.btns[0].k); return; } advance(); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(o.btns ? (o.btns.find(b => b.esc) || o.btns[o.btns.length - 1]).k : 'next'); } }
    addEventListener('keydown', key, true);
    typeBox(0);
  });
}
