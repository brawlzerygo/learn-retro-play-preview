/* The Duel picture on Home moves like the start screen (Zack, 2026-12-24: "animate the duel background on the home screen... the same way we animated the start screen").
   Only the background streams (js/riftflow.js); the monsters are a still layer in front of it. The whole still picture stays underneath, so nothing shows while the
   layers load, with reduced motion, or without a graphics chip. It draws only while Home is on screen with nothing covering it, slows to a stop after REST with no touch, and leaves the graphics
   chip when a duel opens (a player's phone battery, 2026-12-31). Battery saver keeps the plain picture. */
import { riftFlow } from './riftflow.js?v=1277&b=1798868486';
const pic = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => (i.decode ? i.decode() : Promise.resolve()).then(() => ok(i), () => ok(i)); i.onerror = no; i.src = src; });
const REST = 8000;
let live = null, ask = null;   // live: { flow, top, box, shape } or a build still on its way; ask: what Home last asked for
const drop = () => { const l = live; live = null; if (l) { l.top?.remove(); l.flow?.free(); } };

function sync() {
  const { box, phone, showing, still } = ask || {}, s = phone ? '-phone' : '';
  if (!box || still?.() || matchMedia('(prefers-reduced-motion: reduce)').matches) return drop();
  if (live && live.shape === s) { if (live.flow && live.box !== box && box.isConnected) { box.append(live.flow.el, live.top); live.box = box; } return; }
  drop(); const me = live = { shape: s };
  Promise.all(['back.webp', 'flow.png', 'front.webp'].map(f => pic(`assets/home/duel${s}-${f}`))).then(([back, map, front]) => {
    if (live !== me) return; const at = ask.box, f = at.isConnected && riftFlow(back, map, phone ? 1100 : 1836, showing, REST); if (!f) { live = null; return; }
    const top = document.createElement('i'); top.className = 'hfront'; top.style.setProperty('--front', `url(${front.src})`);
    f.el.addEventListener('webglcontextlost', () => { top.remove(); if (live === me) live = null; }); Object.assign(me, { flow: f, top, box: at }); at.append(f.el, top);
  }).catch(() => { if (live === me) live = null; });
}
// still(): Battery saver is on
export function homeFlow(box, phone, showing, still) { if (!box) return; ask = { box, phone, showing, still }; sync(); }
addEventListener('lr:show', e => { if (e.detail === 'duel' || e.detail === 'load') drop(); else if (e.detail === 'title' && ask) sync(); });
