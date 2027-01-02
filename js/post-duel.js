// The screen after a duel (1.98.1). Built from game-design's approved drawing, mockups/post-duel/scene.js: the card that ended the duel in front of a
// huge VICTORY or DEFEAT, the losing side's card in pieces behind it, the prizes as objects, one XP bar. It only draws what it is given:
// js/game.js says who won and how (endFacts), the engine decided it.
import { CUTS } from './cut-list.js?v=1277&b=1798868486';
import { duelSkills, duelStrip, duelList } from './skills-ui.js?v=1277&b=1798868486';

const L = { swap: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>', deck: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 12 10 5 10-5"/><path d="m2 17 10 5 10-5"/>', chart: '<path d="M3 3v18h18"/><path d="m7 15 4-5 4 3 5-7"/>', play: '<path d="m6 3 14 9-14 9z"/>', eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', log: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>', back: '<path d="m11 19-9-7 9-7zM22 19l-9-7 9-7z"/>', share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>', down: '<path d="M12 3v12m-5-5 5 5 5-5M5 21h14"/>', users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/>', flag: '<path d="M4 22V4c4-3 8 3 16 0v10c-8 3-12-3-16 0"/>', home: '<path d="m3 10 9-7 9 7v11h-6v-7H9v7H3z"/>', more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>', star: '<circle cx="12" cy="8" r="6"/><path d="m8.5 13-1.5 9 5-3 5 3-1.5-9"/>', next: '<path d="m9 5 7 7-7 7"/>' };
const I = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${L[n] || ''}</svg>`;
const POLY = ['0 0,58% 0,34% 40%,0 26%', '58% 0,100% 0,100% 34%,52% 46%,34% 40%', '0 26%,34% 40%,28% 74%,0 62%', '34% 40%,52% 46%,64% 78%,28% 74%', '52% 46%,100% 34%,100% 72%,64% 78%', '0 62%,28% 74%,40% 100%,0 100%', '28% 74%,64% 78%,76% 100%,40% 100%', '64% 78%,100% 72%,100% 100%,76% 100%'];
const num = n => Number(n || 0).toLocaleString('en-US');
const rnd = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5; return x - Math.floor(x); };
const at = (x, y, w, h) => `left:${x}px;top:${y}px;width:${w}px;height:${h}px;`;
export const hasCut = id => CUTS.has(+id);

/* m: { res: 'win'|'loss'|'draw', hero: { id, img } | null, limbs: [img x4], broken: url, line: [card name, the rest], sub, dots: [won games, 'w'|'l'|''],
   me: { name, pic, lp }, op: { same }, prizes: [], xp, keys: () => ({ main, side: [], more: [] }) } a key: { id, icon, text, off, note, run } */
export function postDuel(G) {
  const { esc, S } = G; let cur = null;
  const M = () => !!G.MOBILE;
  const u = s => `url(&quot;${esc(new URL(String(s), document.baseURI).href)}&quot;)`;   // whole address: a CSS variable's url() is looked up from the css folder
  const rays = (cx, cy, d, a, b) => `<i class="pd-rays" style="${at(cx - d / 2, cy - d / 2, d, d)}--r1:${a};--r2:${b}"></i>`;
  const embers = (n, c = '') => Array.from({ length: n }, (_, i) => { const z = 3 + rnd(i, 3) * 6; return `<i class="pd-em" style="left:${rnd(i, 1) * 100}%;top:${rnd(i, 2) * 92}%;width:${z}px;height:${z}px;opacity:${.35 + rnd(i, 4) * .65};${c}"></i>`; }).join('');
  const shards = (img, cx, cy, s, sp, f) => POLY.map((p, i) => { const dx = [-1.5, 1.35, -1.95, -1.25, 1.9, -1.45, 1.05, 1.6][i] * sp, dy = [-1, -1.05, -.1, .75, -.2, 1.05, 1.1, .7][i] * sp;
    return `<i class="pd-shard" style="${at(cx - s / 2 + dx, cy - s * .73 + dy, s, s * 1.458)}--fx:${-dx}px;--fy:${-dy}px;background-image:${u(img)};clip-path:polygon(${p});transform:rotate(${[-24, 19, -38, 30, 42, -15, 24, -33][i]}deg);${f}"></i>`; }).join('');
  const key = (k, cls = '', st = '', icon) => `<button type="button" class="pd-k ${cls}" data-pd="${k.id}"${/^(rew|review)$/.test(k.id) ? ' data-lg="do"' : ''} style="${st}"${k.off ? ' disabled' : ''}${icon ? ` title="${esc(k.text)}" aria-label="${esc(k.text)}"` : ''}>${k.icon ? I(k.icon) : ''}${icon ? '' : `<span>${esc(k.text)}</span>`}</button>`;

  // the drawing has two phone heights; screens between them take a size in between
  const sizes = () => { const W = G.stage.clientWidth, p = M(), css = getComputedStyle(G.stage), px = n => parseFloat(css.getPropertyValue(n)) || 10;
    const probe = document.createElement('i'); probe.style.cssText = 'position:absolute;visibility:hidden;height:calc(var(--sat,10px) + var(--sab,10px))'; if (p) { G.stage.append(probe); }
    const H = p ? G.stage.clientHeight - Math.max(0, probe.offsetHeight - 20) : 1080; probe.remove(); void px;
    const t = Math.max(0, Math.min(1.25, (H - 553) / 291)); return { W: p ? W : 1920, H, p, t, l: (a, b) => a + (b - a) * t }; };

  function prizeH(z, Q, i, n) {
    const { p, l } = Q, k = p ? 1 : n > 4 ? .7 : 1, e = z.e || '#ff9a5c'; let art = '';
    if (z.kind === 'pack') { const w = p ? l(40, 58) : 150 * k; art = `<span class="pd-pack" style="width:${w}px;--i:${u(z.img)};--e:${e}"></span>`; }
    else if (z.kind === 'sleeve' || z.kind === 'board') { const w = (p ? l(45, 65) : 172 * k) * (z.kind === 'board' ? 1.3 : 1); art = `<span class="pd-slv${z.kind === 'board' ? ' wide' : ''}" style="width:${w}px;--i:${u(z.img)};--e:${e}"></span>`; }
    else if (z.kind === 'tickets') { const w = p ? (n === 1 ? 92 : l(62, 80)) : 180 * k; art = `<span class="pd-tk" style="width:${w}px;height:${w * .5}px"><i style="transform:translate(-8px,9px) rotate(-11deg)"></i><i style="transform:translate(5px,3px) rotate(6deg)"></i><i></i><em style="font-size:${w * .22}px">+${num(z.n)}</em></span><i style="height:${w * .03}px"></i>`; }
    else { const w = p ? l(46, 62) : 128 * k; art = `<span class="pd-bdg" style="width:${w}px;height:${w}px">${z.svg || I('star')}</span>`; }
    return `<div class="pd-pz ${p ? 'm' : ''}" style="--i:${i};${!p && n === 3 && i === 2 ? 'grid-column:1/-1' : ''}">${art}<div><b>${esc(p ? z.short || z.name : z.name)}</b><small>${esc(p ? z.shortNote || z.note : z.note)}</small></div></div>`;
  }
  function prizesH(list, Q, late) {
    const { p, l } = Q, cap = p ? 4 : 6; let a = list || []; if (!a.length) return '';
    if (a.length > cap) { const rest = a.length - cap + 1; a = [...a.slice(0, cap - 1), { kind: 'badge', name: `${rest} more`, note: 'In your collection' }]; }
    const n = a.length, h = a.map((z, i) => prizeH(z, Q, i, n)).join('');
    return p ? `<div class="pd-row${late ? ' pd-late' : ''}" style="position:absolute;left:8px;right:8px;bottom:calc(${l(180, 212)}px + var(--sk,0px));display:grid;grid-template-columns:repeat(${n},minmax(0,1fr));gap:4px;align-items:end">${h}</div>`
      : `<div class="pd-got${late ? ' pd-late' : ''}" style="position:absolute;right:64px;top:${n <= 2 ? 360 : 170}px;width:480px"><div style="font-weight:700;font-size:26px;margin-bottom:24px;text-align:center">You earned</div><div style="display:grid;grid-template-columns:repeat(${n === 1 ? 1 : n > 4 ? 3 : 2},minmax(0,1fr));gap:38px 10px;align-items:end">${h}</div></div>`;
  }
  function xpH(x, Q) {
    if (!x) return ''; const { p, l } = Q, st = p ? `left:14px;right:14px;bottom:${l(122, 146)}px` : 'left:56px;right:56px;bottom:122px';
    if (x.guest) return x.n ? `<div class="pd-xp" style="${st}"><div class="pd-guest" style="flex:1"><span><b>+${num(x.n)} XP</b><small>${p ? 'Make a free profile to keep it' : 'Make a free profile in this browser to keep it, plus every duel after'}</small></span><button type="button" class="pd-k" data-pd="@signup">Create a profile</button>${p ? '' : '<button type="button" class="pd-k" data-pd="@signin">Sign in</button>'}</div></div>` : '';
    const big = p ? 46 : 62, f = v => Math.max(0, Math.min(100, v)), before = f(100 * x.from.into / x.from.need), up = x.to.level > x.from.level, after = up ? 100 : f(100 * x.to.into / x.to.need), left = x.to.need - x.to.into;
    const show = cur?.leveled ? x.to : x.from, note = !x.n && x.why ? x.why : cur?.leveled || !up ? `${num(left)}${p ? '' : ' XP'} to level ${x.to.level + 1}` : `Level ${x.to.level}`;
    const a = cur?.leveled && up ? 0 : before, b = cur?.leveled && up ? f(100 * x.to.into / x.to.need) : after;
    return `<div class="pd-xp" style="${st}"><span class="pd-lv" style="width:${big}px;height:${big}px;font-size:${big * (show.level > 99 ? .32 : .4)}px">${show.level}</span><div style="flex:1;min-width:0"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:12px;margin-bottom:${p ? 5 : 8}px;white-space:nowrap"><b style="font-size:${p ? 19 : 26}px;color:#ffd978">${x.n ? `+${num(x.n)} XP` : `Level ${x.to.level}`}</b><span style="font-size:${p ? 14 : 17}px;color:#ffdcb4;overflow:hidden;text-overflow:ellipsis">${esc(note)}</span></div><div class="pd-bar" style="height:${p ? 16 : 22}px;display:block">${a > 0 ? `<i class="pd-a" style="width:calc(${a}% - 3px)"></i>` : ''}${b > a ? `<i class="pd-b" style="left:calc(${a}% + ${a > 0 ? 0 : 3}px);width:calc(${b - a}% - ${a > 0 ? 3 : 6}px)"></i>` : ''}</div></div></div>`;
  }
  // what each skill earned (js/skills-ui.js): on phones the prizes and the line over them make room for it (--sk)
  function skH(Q) { const L = duelSkills(cur.born), { p, l } = Q; cur.el.style.setProperty('--sk', p && L.length ? '50px' : '0px');
    { const top = l(104, 196), room = Q.H - l(cur.m.dots ? 335 : 317, 398) - 50 - top - 6; cur.el.style.setProperty('--hs', p && L.length ? Math.min(1, room / l(124, 246)).toFixed(3) : '1'); }   // the card in the middle shrinks a little, so the line stays under it
    return L.length ? `<div class="pd-sk" style="position:absolute;${p ? `left:12px;right:12px;bottom:${l(174, 200)}px` : 'right:56px;bottom:202px'}">${duelStrip(L, p, G.online?.())}</div>` : ''; }
  function skAgain() { if (!cur?.el.isConnected || !cur.el.querySelector('.pd-keys')) return; cur.el.querySelector('.pd-sk')?.remove(); cur.el.querySelector('.pd-keys').insertAdjacentHTML('beforebegin', skH(sizes())); }
  function skOpen() { S.play('click'); const v = document.createElement('div'); v.className = 'pd-skl'; v.innerHTML = duelList(duelSkills(cur.born), G.online?.()); v.onclick = e => { e.stopPropagation(); if (!e.target.closest('.sx-list') || e.target.closest('[data-pd]')) skClose(); }; cur.el.append(v); v.querySelector('button').focus({ preventScroll: true }); }
  const skClose = () => { const v = cur?.el.querySelector('.pd-skl'); if (v) { v.remove(); S.play('click'); cur.el.focus({ preventScroll: true }); } return !!v; };
  function keysH(ks, Q) {
    const { p, l } = Q, { main, side = [], more = [], ask } = ks, sk = k => k.pulse ? 'pd-go pulse' : '';
    // the other player's rematch ask: big words over the keys (a player's idea, I-2917, 2026-12-29)
    const askH = ask ? `<div class="pd-ask" role="status" style="position:absolute;${p ? `left:12px;right:12px;bottom:${l(176, 206)}px` : 'left:960px;bottom:214px'}">${I('swap')}<span><b>${esc(ask)} wants a rematch</b><small>Press Rematch to play again.</small></span></div>` : '';
    if (!p) return `${askH}<div class="pd-keys" style="position:absolute;left:56px;right:56px;bottom:34px;display:flex;gap:12px;height:64px">${key(main, 'pd-go' + (main.pulse ? ' pulse' : ''), 'min-width:270px;font-size:23px')}${side.map(k => key(k, sk(k), 'min-width:170px;padding:0 26px')).join('')}<span style="flex:1"></span>${more.map(k => key(k, 'pd-ic', '', true)).join('')}</div>${main.note ? `<div class="pd-note" style="position:absolute;left:56px;bottom:9px">${esc(main.note)}</div>` : ''}`;
    if (side[0]?.id === 'deck' && side[1]) side.splice(0, 2, side[1], side[0]);   // phones: Duel review sits left
    const first = side.slice(0, 2), all = [...side.slice(2), ...more], home = all.length > 1 && all.find(k => k.id === 'home'), rest = all.filter(k => k !== home), one = rest.length === 1 ? rest[0] : null;   // Home has its own key beside the main one, not just a line in More (a player's report, 2026-12-24)
    return `${askH}<div class="pd-keys" style="position:absolute;left:12px;right:12px;bottom:${l(10, 22)}px;display:grid;gap:9px"><div style="display:flex;gap:9px;height:${l(48, 56)}px">${key(main, 'pd-go' + (main.pulse ? ' pulse' : ''), 'flex:1;min-width:0;font-size:20px')}${home ? key(home, '', 'font-size:16px;padding:0 14px;gap:8px') : ''}${one ? key(one, '', 'width:56px;padding:0', true) : rest.length ? key({ id: '@more', icon: 'more', text: 'More' }, '', 'width:56px;padding:0', true) : ''}</div>${first.length ? `<div style="display:flex;gap:9px;height:${l(44, 48)}px">${first.map(k => key(k, sk(k), 'flex:1;min-width:0;font-size:16px;padding:0 8px')).join('')}</div>` : ''}</div>${main.note ? `<div class="pd-note" style="position:absolute;left:12px;right:12px;bottom:${l(-3, 3)}px">${esc(main.note)}</div>` : ''}`;
  }
  const lineH = m => `<b class="pd-line" style="font-size:${M() ? 18 : 34}px;letter-spacing:-.02em;text-shadow:0 3px 12px #000">${m.line[0] ? `<span>${esc(m.line[0])}</span>` : ''}<i>${m.line[0] ? ' ' : ''}${esc(m.line[1])}</i></b>`;
  const subH = m => `<span style="font-size:${M() ? 15 : 19}px;color:#ffdcb4;text-shadow:0 2px 8px #000">${esc(m.sub || '')}${m.dots ? `<span class="pd-pips">${m.dots.map(d => `<i class="${d}"></i>`).join('')}</span>` : ''}</span>`;

  function body(m, Q) {
    const { W, H, p, l, t } = Q, short = p ? l(1, 0) : 0; void short;
    const bottom = `<div class="pd-fill" style="background:linear-gradient(#0000 ${p ? l(34, 42) : 54}%,#0b0604d9 ${p ? l(54, 62) : 80}%,#0b0604 ${p ? 86 : 97}%),linear-gradient(#0b0604e6,#0b060466 ${p ? 9 : 8}%,#0000 ${p ? 15 : 14}%)${p ? '' : ',linear-gradient(270deg,#0b0604d9,#0b060480 24%,#0000 42%)'}"></div>`;
    const low = prizesH(m.prizes, Q) + skH(Q) + xpH(m.xp, Q) + keysH(m.keys(), Q);
    if (m.res === 'draw') {
      const my = p ? l(205, 350) : 520, z = p ? l(104, 138) : 300, gap = p ? W * .25 : 330, X = W / 2;
      const disc = (x, c, e, who) => `<div class="pd-hero" style="overflow:visible;left:${x - z / 2}px;top:${my - z / 2}px;width:${z}px;height:${z}px;border-radius:50%;display:grid;place-items:center;align-content:center;background:radial-gradient(circle at 36% 28%,${c});box-shadow:0 0 0 ${p ? 3 : 6}px #0d0a09,0 0 0 ${p ? 5 : 10}px ${e},0 0 ${p ? 36 : 90}px ${e}88,0 24px 40px #000b"><b style="font:700 ${z * (String(who.lp).length > 3 ? .28 : .42)}px/1 'Space Mono'">${who.lp}</b><small style="font-size:${p ? 14 : 24}px;margin-top:${p ? 2 : 8}px;max-width:${z * .8}px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${lrFdr.name(who, esc(who.name))}</small></div>`;
      return `<div class="pd-fill" style="background:linear-gradient(100deg,#8a4a22 0,#3a2016 ${p ? 40 : 42}%,#120d0d 50%,#1b2836 ${p ? 60 : 58}%,#41607c 100%)"></div><div class="pd-in">${rays(X, my, p ? 1100 : 2300, '#ffe2c022', '#d8e8ff2e')}
 <i style="position:absolute;left:${X - (p ? 1.5 : 3)}px;top:${my - z * (p ? .95 : 1)}px;width:${p ? 3 : 6}px;height:${z * (p ? 1.9 : 2)}px;border-radius:6px;transform:rotate(12deg);background:linear-gradient(#fff0,#fff,#fff0);box-shadow:0 0 ${p ? 22 : 50}px ${p ? 5 : 12}px #ffffff66"></i>
 ${disc(X - gap, '#c98350,#7a4122 55%,#3a1c0e', '#f0a869', m.me)}${disc(X + gap, '#7f9fbd,#3e5a75 55%,#17263a', '#9dc0e0', m.op)}
 <div class="pd-word pd-sad" style="top:${p ? l(66, 128) : 112}px;font-size:${p ? l(84, 124) : 300}px">DRAW</div>${embers(p ? 16 : 34, 'background:#e6eef7;box-shadow:0 0 10px 2px #8fb0d0')}</div>
 <div class="pd-fill" style="background:linear-gradient(#0000 ${p ? 48 : 60}%,#0b0807d9 ${p ? 66 : 82}%,#0b0807 97%)"></div><div class="pd-in"><div class="pd-blow" style="position:absolute;left:0;right:0;text-align:center;top:${p ? l(272, 462) + Math.max(0, H - 844) * .4 : 780}px"><b class="pd-line" style="justify-content:center;font-size:${p ? 18 : 34}px;letter-spacing:-.02em;text-shadow:0 3px 12px #000"><i>${esc(m.line[1])}</i></b>${subH(m)}</div>${low}</div>`;
    }
    const win = m.res === 'win', cx = p ? W / 2 : 720, my = p ? l(150, 300) : 500, limb = m.limbs, mh = limb ? (p ? l(170, 330) : 700) : p ? l(290, 520) : 930, ch = p ? l(124, 246) : 600, lw = p ? l(62, 92) : 190;
    const filt = `drop-shadow(0 0 ${p ? 20 : 46}px ${win ? '#fff0b8cc' : '#0a1626'}) drop-shadow(0 24px 40px #000b)${win ? '' : ' saturate(.75) brightness(.86)'}`;
    const LP = p ? [[-1.5, -.42], [1.5, -.42], [-1.55, .72], [1.55, .72]] : [[-2.35, -.3], [2.3, -.3], [-2.3, .98], [2.3, .98]];
    const limbs = (limb || []).map((img, i) => { const dx = LP[i][0] * lw, dy = LP[i][1] * lw * 1.458; return `<img class="pd-limb" alt="" src="${esc(img)}" style="${at(cx - lw / 2 + dx, my - lw * .73 + dy + (p ? 20 : 40), lw, lw * 1.458)}--fx:${-dx}px;--fy:${-dy}px;transform:rotate(${[-9, 9, -14, 14][i]}deg)">`; }).join('');
    const back = win ? `<div class="pd-fill" style="background:radial-gradient(${p ? '120% 62%' : '78% 96%'} at ${cx}px ${my}px,#fff0b8 0,#ffb340 12%,#ef6a1a 30%,#8d2a0d 54%,#2b0d09 78%,#0d0605)"></div>` : `<div class="pd-fill" style="background:radial-gradient(${p ? '120% 62%' : '78% 96%'} at ${cx}px ${my}px,#7fa3c4 0,#3f6284 18%,#1f344b 42%,#0f1825 70%,#070a10)"></div>`;
    const word = `<div class="pd-word ${win ? '' : 'pd-sad'}" style="top:${p ? l(62, 112) : 112}px;${p ? '' : 'left:56px;right:auto;width:1330px;'}font-size:${p ? Math.min(W * .235, 130) : 342}px">${win ? 'VICTORY' : 'DEFEAT'}</div>`;
    const hero = !m.hero ? '' : hasCut(m.hero.id) ? `<img class="pd-mon" alt="" src="assets/cut/${+m.hero.id}.webp" style="height:${mh}px;${p ? `max-width:${Math.round(W * 1.25)}px;object-fit:contain;` : ''}left:${cx}px;top:${limb ? (p ? l(98, 186) : 290) : p ? l(96, 176) : 236}px;transform:translateX(-50%);filter:${filt}${limb ? ';-webkit-mask:linear-gradient(90deg,#0000,#000 14% 86%,#0000)' : ''}">`
      : `<div class="pd-hero" style="left:${cx - ch * .343}px;top:${p ? l(104, 196) : 250}px;width:${ch * .686}px;height:${ch}px;transform:rotate(-5deg);box-shadow:0 0 ${p ? 40 : 90}px ${win ? '#ffe08acc' : '#9cc4e666'},0 26px 50px #000b${win ? '' : ';filter:saturate(.75) brightness(.86)'}"><img alt="" src="${esc(m.hero.img)}"></div>`;
    const lp = (w, e) => `<div class="pd-lp"><span class="pd-pf"${w.fdr ? ' data-fda="s"' : ''} style="width:56px;height:56px;--e:${e};${w.fdr ? '' : esc(w.pic || '')}">${w.fdr ? lrFdr.pic(esc(w.pic || '')) : ''}</span><div><small>${lrFdr.name(w, esc(w.name))}</small><b style="font-size:32px">${w.lp}</b></div></div>`;
    // phones: the line sits just above the prizes at any height; higher on small ones when the match score is under it
    const blowTop = p ? H - l(m.dots ? 335 : 317, 398) : 744;
    return back + `<div class="pd-in">${rays(cx, my, p ? 1200 : 2600, win ? '#fff3c84d' : '#cfe6ff1c', win ? '#fff8' : '#e8f4ff2b')}${m.broken ? shards(m.broken, cx, my - (p ? 0 : 10), p ? l(130, 190) : 330, p ? l(62, 88) : 255, win ? 'filter:drop-shadow(0 10px 12px #0009)' : 'filter:saturate(.6) brightness(.8)') : ''}${limbs}${word}${hero}${embers(p ? 22 : 46, win ? '' : 'background:#cfe6ff;box-shadow:0 0 10px 2px #6fa4d4')}</div>${bottom}<div class="pd-in"><div class="pd-blow" style="position:absolute;${p ? `left:0;right:0;text-align:center;top:calc(${blowTop}px - var(--sk,0px))` : 'left:60px;top:744px;width:640px'}">${lineH(m)}${!p || m.dots ? subH(m) : ''}</div>${p ? '' : `<div class="pd-lps" style="position:absolute;display:flex;gap:40px;left:60px;top:830px">${lp(m.me, '#c9a2ff')}${lp(m.op, '#ff8f78')}</div>`}<i class="pd-flash"></i>${low}</div>`;
  }
  function levelH(x, Q) {
    const { W, H, p, l } = Q, my = p ? l(232, 360) : 470, z = p ? l(150, 200) : 340, coin = (n, c) => `<b class="pd-lv ${c}" style="width:${z}px;height:${z}px;font-size:${z * (n > 999 ? .27 : n > 99 ? .34 : .42)}px;box-shadow:0 0 0 ${p ? 5 : 9}px #2a170c,0 0 0 ${p ? 9 : 15}px #e9a955,0 0 ${p ? 50 : 120}px #ffb84c99,0 24px 44px #000b">${n}</b>`; void H;
    return `<div class="pd-fill" style="background:radial-gradient(${p ? '120% 60%' : '70% 90%'} at 50% ${my}px,#a8641f 0,#5a2a10 34%,#1d0f0a 68%,#0a0605)"></div>${rays(W / 2, my, p ? 1100 : 2300, '#ffe7b033', '#fff3d044')}${embers(p ? 22 : 46)}
 <div class="pd-word" style="top:${p ? l(72, 128) : 96}px;font-size:${p ? l(46, 58) : 110}px;letter-spacing:-.045em;line-height:1">Level up</div>
 <div class="pd-coin" style="${at(W / 2 - z / 2, my - z / 2, z, z)}"><span>${coin(x.to.level, '')}${coin(x.from.level, 'was')}</span></div>
 <div class="pd-blow" style="position:absolute;left:0;right:0;top:${my + z / 2 + (p ? 24 : 44)}px;text-align:center;font-size:${p ? 18 : 28}px;font-weight:600">${x.from.level} to ${x.to.level}${x.to.rank !== x.from.rank ? `<div style="font-size:${p ? 15 : 21}px;color:#ffd978;margin-top:6px">New rank: ${esc(x.to.rank)}</div>` : ''}</div>
 <div class="pd-xp" style="${p ? `left:24px;right:24px;bottom:${l(84, 170)}px` : 'left:560px;right:560px;bottom:170px'}"><div style="flex:1"><div style="display:flex;justify-content:space-between;margin-bottom:8px;white-space:nowrap"><b style="font-size:${p ? 19 : 26}px;color:#ffd978">+${num(x.n)} XP</b><span style="font-size:${p ? 14 : 18}px;color:#ffdcb4">${num(x.to.into)} of ${num(x.to.need)}</span></div><div class="pd-bar" style="display:block;height:${p ? 16 : 22}px"><i class="pd-b" style="left:3px;width:calc(${Math.min(100, 100 * x.to.into / x.to.need)}% - 6px)"></i></div></div></div>
 <div style="position:absolute;left:0;right:0;bottom:${p ? l(30, 80) : 90}px;text-align:center;font-size:${p ? 15 : 20}px;color:#ffdcb4">${G.touch?.() ? 'Tap' : 'Click'} to continue</div>`;
  }

  const all = () => { const k = cur.m.keys(); return [k.main, ...(k.side || []), ...(k.more || [])]; };
  let c0 = null;
  function press(id) {
    if (!cur) return; if (id === '@more') { S.play('click'); const k = cur.m.keys(); return G.menu([...(k.side || []).slice(2), ...(k.more || [])].filter(x => x.id !== 'home'), x => press(x)); }
    if (id === '@skills') return skOpen();
    if (id === '@signup' || id === '@signin') { S.play('click'); return id === '@signup' ? G.signUp() : G.signIn(); }
    let ks; try { ks = all(); c0 = ks; } catch (e) { console.error('post-duel keys', e); ks = c0 || []; }   // what the keys were when they were last read
    const k = ks.find(x => x.id === id); if (!k || k.off) return; S.play('click'); k.run();
  }
  // straight to the finished picture
  function finish() { if (!cur || cur.done) return; cur.done = true; clearTimeout(cur.tm); cur.el.classList.remove('go'); cur.el.classList.add('pd-done'); cur.tm = setTimeout(level, 250); }
  function level() {
    const c = cur; if (!c || c.leveled || c.el.hidden || !c.m.xp || c.m.xp.guest || !(c.m.xp.to.level > c.m.xp.from.level)) return;
    if (G.busy()) { c.tm = setTimeout(level, 500); return; }
    c.leveled = true; c.m.lvShown?.(); const v = document.createElement('div'); v.className = 'pd-lvup' + (c.still ? '' : ' go'); v.innerHTML = `<div class="pd-in">${levelH(c.m.xp, sizes())}</div>`; v.dataset.t = performance.now(); c.el.append(v); S.play('summon'); xpAgain();
  }
  const closeLevel = () => { const v = cur?.el.querySelector('.pd-lvup'); if (!v) return false; if (performance.now() - v.dataset.t > 350) { v.remove(); S.play('click'); } return true; };
  function xpAgain() { const Q = sizes(), o = cur.el.querySelector('.pd-xp'), h = xpH(cur.m.xp, Q); if (o) o.outerHTML = h; else cur.el.querySelector('.pd-keys').insertAdjacentHTML('beforebegin', h); }
  function key0(e) {
    const c = cur; if (!c || c.el.hidden || G.busy() || !c.el.isConnected) return;
    if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.('input,textarea,select,.dcx,.dc-key')) return;   // the chat over this picture has its own keys
    if (['Shift', 'Tab', 'F11', 'F12'].includes(e.key)) return;
    const on = document.activeElement, mine = c.el.contains(on) && on.matches('button');
    if (['Enter', ' '].includes(e.key) && mine && !e.repeat && !c.el.querySelector('.pd-lvup')) { e.stopImmediatePropagation(); return; }   // the focused key presses itself
    e.stopImmediatePropagation(); e.preventDefault(); if (e.repeat) return;
    if (skClose()) return; if (closeLevel()) return;
    const ks = all(), hit = ks.find(k => k.key && k.key === e.key.toLowerCase()); if (hit) return press(hit.id);
    if (e.key === 'Escape') { const b = ks.find(k => k.id === 'board'); return b ? press('board') : finish(); }
    finish();
  }
  function draw() { const c = cur, Q = sizes(); c.el.innerHTML = body(c.m, Q) + '<div class="pd-top"></div>'; const top = c.el.querySelector('.pd-top'); if (!c.m.bare) try { top.innerHTML = Q.p ? self.lrBarRow() : self.lrBarHome(1); self.lrBarSync?.(); } catch (e) { console.error('post-duel bar', e); } }
  let rz = 0; const refit = () => { clearTimeout(rz); rz = setTimeout(() => { if (cur && !cur.el.hidden) { const lv = cur.el.querySelector('.pd-lvup'); cur.el.classList.remove('go'); draw(); if (lv) lv.remove(); } }, 120); };
  function close() { document.getElementById('pdVeil')?.remove(); if (!cur) return; clearTimeout(cur.tm); removeEventListener('keydown', key0, true); removeEventListener('resize', refit); removeEventListener('lr:skills', skAgain); cur.el.remove(); const c = cur; cur = null; c.m.closed?.(); }
  return {
    veil(host) { document.getElementById('pdVeil')?.remove(); const v = document.createElement('div'); v.id = 'pdVeil'; host.append(v); return () => v.remove(); },
    async show(host, m) {
      close(); const still = G.still(), el = document.createElement('div'); el.id = 'pd'; el.className = (M() ? 'pd-m' : '') + (still ? ' pd-done' : ''); el.tabIndex = -1; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Duel result');
      const c = cur = { el, m, still, done: still, leveled: !!m.lvSeen, tm: 0, born: Date.now() };
      // the pictures first (a second at most), so nothing pops in after the landing
      const srcs = [m.hero && (hasCut(m.hero.id) ? `assets/cut/${+m.hero.id}.webp` : m.hero.img), m.broken, ...(m.limbs || [])].filter(Boolean);
      await Promise.race([Promise.all(srcs.map(s => { const i = new Image(); i.src = s; return i.decode().catch(() => {}); })), new Promise(r => setTimeout(r, 1000))]);
      if (cur !== c) return false;
      if (m.ok && !m.ok()) { cur = null; document.getElementById('pdVeil')?.remove(); return false; }
      /* the keys work before anything is drawn: a part of the picture that failed to draw left the whole picture up with dead keys, over the siding screen, and the match was lost on
         time (a player's Discord report, 2027-01-01: "completely frozen on this screen"). Guard: CASE=broken tools/test_side_return.mjs */
      el.addEventListener('click', e => { e.stopPropagation(); if (closeLevel()) return; const b = e.target.closest('[data-pd]'); if (b) return press(b.dataset.pd); if (self.lrBarTap?.(e)) return; finish(); });
      addEventListener('keydown', key0, true); addEventListener('resize', refit); c0 = null; try { c0 = all(); } catch (e) { /* read again on a press */ }
      host.append(el); draw(); if (!still) { el.classList.add('go'); if (m.calm) el.classList.add('calm'); if (m.res !== 'win') el.classList.add('sad'); }
      document.getElementById('pdVeil')?.remove();
      addEventListener('lr:skills', skAgain); el.focus({ preventScroll: true });
      c.tm = setTimeout(() => { if (cur === c) { c.done = true; level(); } }, still ? 500 : 2700);
      if (!still) setTimeout(() => { if (cur === c) el.classList.add('pd-done'); }, 7200);
      return true;
    },
    // later news: the server's XP count, or prizes that came in after the picture
    update(x) { const c = cur; if (!c) return; if (x.xp !== undefined && !c.leveled) { c.m.xp = x.xp; if (c.el.isConnected) { xpAgain(); if (c.done) { clearTimeout(c.tm); c.tm = setTimeout(level, 900); } } }
      if (x.prizes) { c.m.prizes = x.prizes; if (c.el.isConnected) { c.el.querySelector('.pd-got,.pd-row')?.remove(); c.el.querySelector('.pd-keys').insertAdjacentHTML('beforebegin', prizesH(x.prizes, sizes(), true)); } }
      if (x.keys && c.el.isConnected) { c.el.querySelectorAll('.pd-note,.pd-ask').forEach(e => e.remove()); c.el.querySelector('.pd-keys').outerHTML = keysH(c.m.keys(), sizes()).replace('class="pd-keys"', 'class="pd-keys" data-now'); } },
    hide() { if (cur) cur.el.hidden = true; }, reveal() { if (!cur) return false; finish(); cur.el.hidden = false; cur.el.focus({ preventScroll: true }); return true; },
    close, get open() { return !!cur && !cur.el.hidden; }, get kept() { return !!cur; },
  };
}
