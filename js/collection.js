/* Collection (1.95, phase 1; Zack approved the mock-ups 2026-12-12: "Approve"; spec notes/sessions/game-design/specs/collection.md).
   The shelf hub drawn exactly as play/mockups/collection/inject.js colHub (shots hub-web.jpg, hub-phone.jpg): wooden bays, each kind of reward drawn
   as the real thing (binders, a sleeve box, a playmat, name plates on a rail, a pin board, a trophy case) with a plate under it: icon, name,
   have / total and the newest. Phase 1 shows what already exists (boards, titles, badges, ranks reached); Binders, Sleeves and Challenges stand
   on the shelf tagged "Coming in the next update". Read-only: no server work. The mock-up's styles are kept as written and scoped to #s-coll. */
import { list as ownList, equipped, equip, mirror, SLEEVES, sleeveUrl } from './owned.js?v=791&b=1797137970';
let G = null;
const host = () => document.querySelector('#s-coll .colskh');
const CM = () => !!G.MOBILE;
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const cIc = id => `<svg viewBox="0 0 24 24"><use href="#i-${id}"/></svg>`;
// Lucide (ISC)
const LU = {
  library: '<path d="m16 6 4 14"/><path d="M12 6v14"/><path d="M8 8v12"/><path d="M4 4v16"/>',
  lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  award: '<circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/>',
  tag: '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/>',
  calendar: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
  trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
  crown: '<path d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z"/><path d="M5 21h14"/>',
};
const lu = (k, s) => `<svg viewBox="0 0 24 24"${s ? ` style="width:${s}px;height:${s}px"` : ''}>${LU[k]}</svg>`;
const P = (l, t, w, h) => `left:${l}px;top:${t}px${w != null ? `;width:${w}px` : ''}${h != null ? `;height:${h}px` : ''}`;

/* ---------- styles: the mock-up's CSS(), BCSS() and HCSS(), every selector scoped to #s-coll ---------- */
const scope = css => css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|})\s*([^{}]+)\{/g, (m0, b, sel) => b + sel.split(',').map(x => '#s-coll ' + x.trim()).join(',') + '{');
const CSS = m => `
  .colx{position:absolute;inset:0;z-index:40;font-family:'Space Grotesk',sans-serif;color:#f3ead9}
  .colx .bg{position:absolute;inset:0;background:radial-gradient(120% 90% at 50% 0%,#2a1d15,#150e0a 70%)}
  .colx .ttl{font-size:${m ? 21 : 42}px;font-weight:700;text-shadow:0 4px 0 rgba(0,0,0,.5)}
  .colx .kick{font:700 ${m ? 10 : 13}px 'Space Mono',monospace;letter-spacing:.2em;color:#ffb21f}
  .colx .kick [data-home]{cursor:pointer}
  .colx .mono{font-family:'Space Mono',monospace}
  .colx .mh{position:absolute;left:0;right:0;top:0;height:62px;display:flex;align-items:center;justify-content:center}
  .chip{display:inline-flex;align-items:center;gap:6px;font:700 ${m ? 10 : 13}px 'Space Mono';letter-spacing:.08em;background:#16100c;color:#f3ead9;border:1px solid #4a3c31;border-radius:6px;padding:${m ? '4px 7px' : '6px 10px'}}
  .chip svg{width:${m ? 12 : 15}px;height:${m ? 12 : 15}px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
  .colx .k > svg{fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
  .colx [data-k]{cursor:pointer}
  .colx .bay[data-k]:hover + .obj,.colx .obj[data-k]:hover{filter:brightness(1.08)}
  .colx .tagx[data-k]:active,.colx .obj[data-k]:active{transform:translateY(2px)}`;
const BCSS = m => `
  .bdr{position:relative;flex:none;border-radius:${m ? '4px 9px 9px 4px' : '6px 14px 14px 6px'};box-shadow:0 ${m ? 5 : 9}px 0 #0b0604,0 ${m ? 10 : 18}px ${m ? 14 : 26}px rgba(0,0,0,.6);color:#f3ead9}
  .bdr .cv{position:absolute;inset:0;border-radius:inherit;overflow:hidden;background:var(--c)}
  .bdr .cv:before{content:'';position:absolute;inset:0;background:linear-gradient(160deg,rgba(255,255,255,.22),rgba(255,255,255,0) 35%,rgba(0,0,0,0) 60%,rgba(0,0,0,.35));pointer-events:none;z-index:3}
  .bdr .spn{position:absolute;left:0;top:0;bottom:0;width:13%;border-radius:${m ? '4px 0 0 4px' : '6px 0 0 6px'};background:linear-gradient(90deg,rgba(0,0,0,.55),rgba(255,255,255,.12) 35%,rgba(0,0,0,.25) 70%,rgba(0,0,0,.6));box-shadow:inset -2px 0 0 rgba(0,0,0,.35);z-index:4}
  .bdr .rg{position:absolute;left:${m ? -3 : -6}px;width:${m ? 9 : 16}px;height:${m ? 14 : 26}px;border-radius:${m ? 5 : 9}px;border:${m ? 2 : 3.5}px solid #c9cdd1;border-right-color:#6b6f73;border-left-color:#eef0f2;box-shadow:0 2px 3px rgba(0,0,0,.6);z-index:5}
  .bdr .dz{position:absolute;left:21%;right:8%;top:6%;height:${m ? 47 : 52}%;z-index:2}
  .bdr.sp:after{content:'';position:absolute;inset:0;border-radius:inherit;padding:${m ? 2 : 4}px;background:conic-gradient(from 20deg,#ff5b8a,#ffd24a,#6dffb0,#4ac8ff,#a87bff,#ff5b8a);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;z-index:7;pointer-events:none}
  .bdr.gold:after{background:linear-gradient(135deg,#fff1a8,#d4a017,#fff6c8,#a87708,#ffe68a)}
  .bdr .gc{position:absolute;width:${m ? 16 : 30}px;height:${m ? 16 : 30}px;z-index:6;background:linear-gradient(135deg,#fff1a8,#d4a017 50%,#8a5f06);box-shadow:0 1px 2px rgba(0,0,0,.5)}
  .bdr .gc.tr{right:0;top:0;clip-path:polygon(0 0,100% 0,100% 100%);border-top-right-radius:${m ? 9 : 14}px}
  .bdr .gc.br{right:0;bottom:0;clip-path:polygon(100% 0,100% 100%,0 100%);border-bottom-right-radius:${m ? 9 : 14}px}
  .st-leather .cv{background:radial-gradient(120% 90% at 30% 20%,color-mix(in srgb,var(--c) 80%,#fff),var(--c) 45%,color-mix(in srgb,var(--c) 55%,#000));}
  .st-leather .cv:after{content:'';position:absolute;inset:0;background:repeating-radial-gradient(circle at 17% 23%,rgba(0,0,0,.06) 0 1px,transparent 1px 3px),repeating-radial-gradient(circle at 71% 61%,rgba(255,255,255,.04) 0 1px,transparent 1px 4px)}
  .stitch{position:absolute;left:16%;right:${m ? 4 : 7}px;top:${m ? 4 : 7}px;bottom:${m ? 4 : 7}px;border-radius:${m ? 6 : 10}px;z-index:2;background:repeating-linear-gradient(90deg,rgba(255,236,205,.55) 0 ${m ? 3 : 6}px,transparent 0 ${m ? 6 : 11}px) top/100% ${m ? 1 : 2}px no-repeat,repeating-linear-gradient(90deg,rgba(255,236,205,.55) 0 ${m ? 3 : 6}px,transparent 0 ${m ? 6 : 11}px) bottom/100% ${m ? 1 : 2}px no-repeat,repeating-linear-gradient(0deg,rgba(255,236,205,.55) 0 ${m ? 3 : 6}px,transparent 0 ${m ? 6 : 11}px) right/${m ? 1 : 2}px 100% no-repeat,repeating-linear-gradient(0deg,rgba(255,236,205,.55) 0 ${m ? 3 : 6}px,transparent 0 ${m ? 6 : 11}px) left/${m ? 1 : 2}px 100% no-repeat}
  .medal{position:absolute;left:50%;top:44%;transform:translate(-50%,-50%);width:${m ? 50 : 116}px;height:${m ? 50 : 116}px;border-radius:50%;display:grid;place-items:center;background:color-mix(in srgb,var(--c) 70%,#000);box-shadow:inset 0 ${m ? 2 : 4}px ${m ? 4 : 8}px rgba(0,0,0,.65),inset 0 -1px 0 rgba(255,255,255,.25),0 1px 0 rgba(255,255,255,.18);color:color-mix(in srgb,var(--c) 50%,#000)}
  .bdr .medal svg{width:${m ? 26 : 60}px;height:${m ? 26 : 60}px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round;filter:drop-shadow(0 1px 0 rgba(255,255,255,.25))}
  .foilw{position:absolute;left:0;right:0;bottom:0;text-align:center;font:700 ${m ? 9 : 17}px 'Space Mono';letter-spacing:.3em;background:linear-gradient(180deg,#fff6c8,#d4a017 55%,#a87708);-webkit-background-clip:text;color:transparent;filter:drop-shadow(0 1px 0 rgba(0,0,0,.6))}
  .st-pocket .cv{background:linear-gradient(135deg,color-mix(in srgb,var(--c) 75%,#fff),var(--c) 40%,color-mix(in srgb,var(--c) 60%,#000))}
  .pocket{position:absolute;left:10%;right:10%;top:2%;bottom:0;border-radius:${m ? 3 : 6}px;background:rgba(255,255,255,.08);box-shadow:inset 0 0 0 ${m ? 1 : 2}px rgba(255,255,255,.35),0 2px 4px rgba(0,0,0,.35);overflow:hidden}
  .pocket img{position:absolute;left:50%;top:52%;height:94%;transform:translate(-50%,-50%) rotate(-5deg);border-radius:3px;box-shadow:0 3px 6px rgba(0,0,0,.5)}
  .pocket:after{content:'';position:absolute;inset:0;background:linear-gradient(115deg,rgba(255,255,255,0) 30%,rgba(255,255,255,.38) 42%,rgba(255,255,255,0) 54%),linear-gradient(rgba(255,255,255,.16),rgba(255,255,255,0) 18%)}
  .pocket b{position:absolute;left:0;right:0;top:0;height:${m ? 5 : 9}px;background:rgba(255,255,255,.22);box-shadow:0 1px 0 rgba(255,255,255,.35)}
  .win{position:absolute;inset:0 6%;border-radius:${m ? '40px 40px 6px 6px' : '100px 100px 12px 12px'};background:center 30%/cover;box-shadow:inset 0 ${m ? 3 : 6}px ${m ? 5 : 10}px rgba(0,0,0,.75),inset 0 0 0 ${m ? 2 : 3}px rgba(0,0,0,.45),0 1px 0 rgba(255,255,255,.3)}
  .win.round{inset:2% 4%;border-radius:50%}
  .st-scales .cv{background:radial-gradient(circle at 50% 0,rgba(255,255,255,.18) 0 ${m ? 4 : 9}px,rgba(0,0,0,.35) ${m ? 6 : 13}px,transparent ${m ? 7 : 14}px) 0 0/${m ? 12 : 26}px ${m ? 10 : 22}px,radial-gradient(circle at 50% 0,rgba(255,255,255,.18) 0 ${m ? 4 : 9}px,rgba(0,0,0,.35) ${m ? 6 : 13}px,transparent ${m ? 7 : 14}px) ${m ? 6 : 13}px ${m ? 5 : 11}px/${m ? 12 : 26}px ${m ? 10 : 22}px,radial-gradient(120% 90% at 40% 20%,color-mix(in srgb,var(--c) 75%,#fff),var(--c) 45%,color-mix(in srgb,var(--c) 45%,#000))}`;
const HCSS = () => `
  .obj{position:absolute;width:540px;height:340px}
  .obj *{box-sizing:border-box}
  .bay{position:absolute;border-radius:10px 10px 0 0;background:linear-gradient(#1a110b,#24160d 70%,#2c1a0e);box-shadow:inset 0 10px 24px rgba(0,0,0,.7),inset 0 -14px 20px rgba(0,0,0,.5)}
  .tagx{position:absolute;z-index:6;display:flex;align-items:center;gap:14px;background:linear-gradient(#fbf4e4,#e6d8bd);color:#2a1c12;border:2px solid #2a1c12;border-radius:6px;box-shadow:0 5px 0 #150d08,0 10px 16px rgba(0,0,0,.45);padding:8px 14px}
  .tagx .ti{display:grid;place-items:center;width:40px;height:40px;border-radius:8px;color:#fff7ec;border:2px solid #2a1c12;flex:none}
  .tagx .ti svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
  .tagx .tn b{display:block;font:700 22px/1 'Space Grotesk'}
  .tagx .tn span{display:block;font:700 13px 'Space Mono';margin-top:5px;opacity:.75}
  .tagx .tb{width:90px;height:8px;border-radius:4px;background:#2a1c12;overflow:hidden;margin-top:6px}.tagx .tb i{display:block;height:100%;background:linear-gradient(90deg,#ffb21f,#ff5b1f)}
  .tagx .tw{margin-left:auto;display:flex;align-items:center;gap:10px;padding-left:14px;border-left:2px solid rgba(42,28,18,.25)}
  .tagx .tw small{display:block;font:700 10px 'Space Mono';letter-spacing:.14em;color:#c43e08}
  .tagx .tw b{display:block;font:700 15px/1.15 'Space Grotesk'}
  .tagx .tw em{display:block;font:400 11px 'Space Mono';font-style:normal;opacity:.7}
  .tagx .tw .tth svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
  .tagx .tw .tth svg[viewBox="0 0 512 512"]{fill:currentColor;stroke:none}
  .tagx .nxu{display:inline-block;font:700 10px 'Space Mono';letter-spacing:.12em;background:#ffd21f;color:#2a1c12;border:1.5px solid #2a1c12;border-radius:4px;padding:2px 6px;margin-top:6px}
  .tagx.m{gap:7px;padding:5px 7px;border-radius:5px;box-shadow:0 3px 0 #150d08}
  .tagx.m .ti{width:26px;height:26px;border-radius:6px}.tagx.m .ti svg{width:15px;height:15px}
  .tagx.m .tn b{font-size:13.5px}.tagx.m .tn span{font-size:9.5px;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .soon{position:absolute;z-index:7;font:700 11px 'Space Mono';letter-spacing:.12em;background:#ffd21f;color:#2a1c12;border:2px solid #2a1c12;border-radius:4px;padding:4px 8px;box-shadow:0 3px 0 rgba(0,0,0,.5);transform:rotate(4deg);pointer-events:none}
  .soon.m{font-size:8px;padding:2px 5px;border-width:1.5px}
  .sbox{position:absolute;left:110px;bottom:0;width:300px;height:150px;border-radius:6px;background:linear-gradient(180deg,#2f7fd6,#1d4f8f);border:3px solid #10223d;box-shadow:inset 0 3px 0 rgba(255,255,255,.25),0 8px 14px rgba(0,0,0,.5);z-index:3;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff7ec}
  .sbox:before{content:'';position:absolute;left:0;right:0;top:0;height:18px;background:rgba(0,0,0,.25)}
  .sbox b{font:700 30px 'Space Grotesk';letter-spacing:.08em}.sbox span{font:700 13px 'Space Mono';letter-spacing:.2em;opacity:.85;margin-top:4px}
  .slv{position:absolute;width:116px;height:170px;left:202px;bottom:70px;transform-origin:50% 100%;border-radius:6px;background:center/cover;border:2px solid rgba(0,0,0,.6);box-shadow:0 4px 10px rgba(0,0,0,.5);z-index:2}
  .slv:after{content:'';position:absolute;inset:0;border-radius:4px;background:linear-gradient(120deg,rgba(255,255,255,0) 35%,rgba(255,255,255,.35) 48%,rgba(255,255,255,0) 60%)}
  .lid{position:absolute;left:400px;bottom:0;width:126px;height:200px;border-radius:6px;background:linear-gradient(180deg,#3a8ee8,#1d4f8f);border:3px solid #10223d;transform:rotate(9deg);transform-origin:0 100%;box-shadow:0 6px 12px rgba(0,0,0,.5);z-index:1;display:grid;place-items:center}
  .lid img{width:60px;opacity:.9}
  .mat{position:absolute;left:30px;bottom:0;width:400px;height:250px;transform:perspective(700px) rotateX(38deg);transform-origin:50% 100%;border-radius:14px;background:center/cover;border:6px solid #111;box-shadow:0 20px 30px rgba(0,0,0,.6)}
  .roll{position:absolute;left:22px;width:416px;height:46px;top:86px;border-radius:23px;background:linear-gradient(#5a6068,#1b1d20 40%,#0b0c0d 60%,#3a3e44);box-shadow:0 8px 12px rgba(0,0,0,.6);z-index:2}
  .roll:before{content:'';position:absolute;left:-4px;top:0;width:46px;height:46px;border-radius:50%;background:radial-gradient(circle,#0b0c0d 0 6px,#2a2d31 7px 12px,#111 13px 16px,#2a2d31 17px);box-shadow:0 0 0 2px #000}
  .tube{position:absolute;right:10px;bottom:0;width:62px;height:300px;border-radius:12px;background:linear-gradient(90deg,#2a1c12,#7a4ea3 30%,#4a2a6e 70%,#1a1020);box-shadow:0 8px 12px rgba(0,0,0,.6)}
  .tube:before{content:'';position:absolute;left:0;right:0;top:0;height:26px;border-radius:50%;background:radial-gradient(ellipse,#0b0c0d 0 30%,#3a2a4e 35% 55%,#1a1020 60%)}
  .tube i{position:absolute;left:0;right:0;top:120px;height:12px;background:#ff5b1f;box-shadow:0 2px 0 rgba(0,0,0,.4)}
  .rail{position:absolute;left:20px;right:20px;top:34px;height:14px;border-radius:7px;background:linear-gradient(#fff1a8,#b8860b 55%,#6b4a05);box-shadow:0 4px 6px rgba(0,0,0,.6)}
  .rail:before,.rail:after{content:'';position:absolute;top:-8px;width:30px;height:30px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#fff1a8,#a87708)}
  .rail:before{left:-10px}.rail:after{right:-10px}
  .tpl{position:absolute;display:flex;align-items:center;justify-content:center;text-align:center;border-radius:6px;font:700 26px 'Space Grotesk';box-shadow:0 8px 14px rgba(0,0,0,.6),inset 0 2px 0 rgba(255,255,255,.5),inset 0 -3px 0 rgba(0,0,0,.25);transform-origin:50% -40px}
  .tpl:before,.tpl:after{content:'';position:absolute;top:-44px;width:3px;height:44px;background:linear-gradient(#d9d9d9,#7a7a7a)}
  .tpl:before{left:22%}.tpl:after{right:22%}.tpl.fr:before{left:35%}.tpl.fr:after{right:35%}
  .tpl b{color:rgba(0,0,0,.72);text-shadow:0 1px 0 rgba(255,255,255,.55);padding:0 10px;line-height:1.05}
  .tpl small{position:absolute;top:7px;left:0;right:0;font:700 11px 'Space Mono';letter-spacing:.18em;color:rgba(0,0,0,.7)}
  .tpl.p-c{background:linear-gradient(#eef1f3,#9aa3ad)}.tpl.p-r{background:linear-gradient(#c9f2ec,#4fa89e)}.tpl.p-e{background:linear-gradient(#d9c6ff,#7a4ea3)}
  .tpl.p-l{background:linear-gradient(#fff1a8,#d4a017 60%,#a87708)}.tpl.p-m{background:linear-gradient(135deg,#ffb3c4,#ffe39a,#b5ffd9,#a9dcff,#d6c2ff)}
  .tpl.lk{filter:grayscale(1) brightness(.55)}
  .cork{position:absolute;left:30px;top:10px;width:480px;height:300px;border-radius:6px;border:14px solid #6b3f1c;background:radial-gradient(circle at 20% 30%,rgba(0,0,0,.08) 0 2px,transparent 3px) 0 0/14px 14px,radial-gradient(circle at 70% 60%,rgba(255,255,255,.06) 0 2px,transparent 3px) 0 0/11px 11px,linear-gradient(135deg,#c9955a,#a8743c);box-shadow:inset 0 0 18px rgba(0,0,0,.45),0 10px 18px rgba(0,0,0,.55)}
  .pin{position:absolute;width:86px;height:86px;border-radius:50%;display:grid;place-items:center;color:#fff7ec;border:4px solid #2a1c12;box-shadow:0 6px 8px rgba(0,0,0,.5),inset 0 3px 0 rgba(255,255,255,.35)}
  .obj .pin svg{width:44px;height:44px;fill:currentColor;stroke:none}
  .obj .pin.lk svg{fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round;width:34px;height:34px}
  .pin:after{content:'';position:absolute;top:-8px;left:50%;width:16px;height:16px;margin-left:-8px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#ff9a7a,#c9382e);box-shadow:0 2px 3px rgba(0,0,0,.6)}
  .pin.c{background:#8a6a4a}.pin.r{background:linear-gradient(135deg,#eef1f3,#8d96a0);color:#2a1c12}.pin.e{background:linear-gradient(135deg,#b48cff,#5b2a86)}.pin.l{background:linear-gradient(135deg,#fff1a8,#d4a017 55%,#a87708);color:#2a1c12}.pin.m{background:conic-gradient(#ff5b8a,#ffd24a,#6dffb0,#4ac8ff,#a87bff,#ff5b8a);color:#2a1c12}
  .pin.lk{background:#3a2a20;color:#a89c8d;opacity:.55}
  .pennant{position:absolute;width:150px;height:62px;clip-path:polygon(0 0,100% 50%,0 100%);background:#ff5b1f;display:flex;align-items:center;padding-left:12px;font:700 15px 'Space Mono';letter-spacing:.12em;color:#fff7ec}
  .tcase{position:absolute;left:40px;top:0;width:460px;height:340px;border-radius:10px 10px 4px 4px;border:14px solid #5a3116;background:linear-gradient(#20140c,#120a06);box-shadow:inset 0 0 30px rgba(0,0,0,.8),0 10px 18px rgba(0,0,0,.55)}
  .tcase .gl{position:absolute;inset:0;background:linear-gradient(115deg,rgba(255,255,255,0) 20%,rgba(255,255,255,.12) 30%,rgba(255,255,255,0) 40%,rgba(255,255,255,0) 60%,rgba(255,255,255,.08) 66%,rgba(255,255,255,0) 72%);z-index:5;pointer-events:none}
  .tcase .sh{position:absolute;left:0;right:0;height:10px;background:linear-gradient(#8e4f22,#5a3116);box-shadow:0 4px 6px rgba(0,0,0,.6)}
  .tro{position:absolute;bottom:0;display:flex;flex-direction:column;align-items:center}
  .tro svg{stroke:#3a2608;stroke-width:1.3;filter:drop-shadow(0 4px 4px rgba(0,0,0,.6))}
  .tro u{display:block;text-decoration:none;margin-top:-2px;font:700 10px 'Space Mono';letter-spacing:.1em;background:#16100c;color:#f3ead9;border:1px solid #4a3c31;padding:2px 6px;border-radius:3px;white-space:nowrap}
  .medl{position:absolute;width:118px;height:118px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff6c8,#d4a017 50%,#7a5205);display:grid;place-items:center;box-shadow:0 6px 10px rgba(0,0,0,.6)}
  .medl i{width:94px;height:94px;border-radius:50%;background:#2a1c12 center/cover;box-shadow:inset 0 0 0 4px #7a5205}
  .medl:before{content:'';position:absolute;top:-40px;left:50%;margin-left:-14px;width:28px;height:48px;background:linear-gradient(90deg,#c9382e 0 33%,#f3ead9 33% 66%,#2f7fd6 66%);clip-path:polygon(0 0,100% 0,100% 80%,50% 100%,0 80%);z-index:-1}`;
let cssFor = null;
function styles() { const m = CM(); if (cssFor === m) return; cssFor = m; document.querySelector('#colcss')?.remove();
  const st = document.createElement('style'); st.id = 'colcss'; st.textContent = scope(CSS(m) + BCSS(m) + HCSS()) + `
  .colsl{width:${m ? 'auto' : '620px'}}
  .colsl .colslg{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:${m ? 8 : 14}px;margin:6px 0 14px}
  .colsl .colsle{display:flex;flex-direction:column;align-items:center;gap:5px;background:none;border:0;padding:6px 2px;border-radius:8px;cursor:pointer;color:#2a1c12;font-family:'Space Grotesk',sans-serif}
  .colsl .colsle i{display:block;width:100%;aspect-ratio:421/614;border-radius:5px;background:center/cover;box-shadow:0 3px 0 #150d08,0 6px 10px rgba(0,0,0,.35);outline:3px solid transparent;outline-offset:2px}
  .colsl .colsle.on i{outline-color:#ff5b1f}
  .colsl .colsle b{font-size:${m ? 12 : 14}px;line-height:1.1;text-align:center}
  .colsl .colsle em{font:700 ${m ? 9 : 10}px 'Space Mono';letter-spacing:.1em;text-transform:uppercase;font-style:normal;color:#7a6250}
  .colsl .colsle.on em{color:#c43e08}`; document.head.appendChild(st); }

/* ---------- the binder covers on the Binders shelf (the mock-up's binderEl, mini, three of its covers) ---------- */
const BCOV = [['Dragons of Edison', 'scales', '#8e1d17', 'gold', [44508094]], ['Goat Core', 'leather', '#2f6e3a', 0, ['crown', 'GOAT']], ['Spellcasters', 'pocket', '#1f4f9a', 'holo', [46986414]]];
function binderEl([, st, col, sp, d], w, h, sty) {
  const m = CM(); let dz = '';
  if (st === 'leather') dz = `<div class="medal">${lu(d[0])}</div><div class="foilw">${d[1]}</div>`;
  else if (st === 'pocket') dz = `<div class="pocket"><img src="img/${d[0]}.webp" alt=""><b></b></div>`;
  else if (st === 'scales') dz = `<div class="win round" style="background-image:url(assets/art/${d[0]}.webp);box-shadow:inset 0 4px 10px rgba(0,0,0,.75),0 0 0 ${m ? 2 : 4}px #d4a017,0 0 0 ${m ? 3 : 6}px #7a5205"></div>`;
  const rings = [.18, .5, .82].map(f => `<i class="rg" style="top:calc(${f * 100}% - ${m ? 7 : 13}px)"></i>`).join('');
  const extra = (st === 'leather' ? '<div class="stitch"></div>' : '') + (sp === 'gold' ? '<div class="gc tr"></div><div class="gc br"></div>' : '');
  return `<div class="bdr st-${st}${sp ? ' sp' : ''}${sp === 'gold' ? ' gold' : ''}" style="width:${w}px;height:${h}px;--c:${col};${sty}"><div class="cv"></div>${extra}<div class="dz">${dz}</div><div class="spn"></div>${rings}</div>`;
}

/* ---------- what the player holds ---------- */
const BOARDS_NEWEST = 'paper';   // the last board added to the game (Paper mat)
const RANKV = [['Player 2', '#b0672f'], ['Bonus Round', '#c9d1d9'], ['High Score', 'url(#gldF)'], ['Boss Level', 'url(#gldF)'], ['Hall of Fame', 'url(#gldF)']];
function data() {
  const I = G.collInfo ? G.collInfo() : { got: [['rookie', null]], left: [], all: 1, name: () => 'Rookie', rar: () => 'c', rname: () => 'Common', how: () => '', icon: () => '', color: () => '#d9cbb4', loaded: true };
  const me = self.lrMe ? self.lrMe() : { level: 1, pic: '' }, lvl = me.level || 1;
  const B = G.collBoards ? G.collBoards() : { ids: [], lab: x => x };
  const ranks = [['Player 1', 1], ['Player 2', 10], ['Bonus Round', 20], ['High Score', 30], ['Boss Level', 40], ['Hall of Fame', 50]], reached = ranks.filter(([, from]) => lvl >= from);
  // everything reads from the owned store (js/owned.js): boards, badges and titles are mirrored in from where the game already keeps them
  mirror('board', B.ids.map(id => [id, 0]), 'stock'); const at = x => Date.parse(x || 0) || 0;
  mirror('badge', I.got.map(([id, t]) => [id, at(t)]), 'achievement'); mirror('title', I.got.map(([id, t]) => [id, at(t)]), 'achievement');
  const own = { sleeve: ownList('sleeve'), board: ownList('board'), title: ownList('title'), badge: ownList('badge') };
  const n = own.badge.length, top = I.got[0] ? I.got[0][0] : 'rookie';
  return { I, me, B, ranks, reached, n, top, own, sl: equipped('sleeve'), items: own.sleeve.length + own.board.length + own.title.length + own.badge.length + reached.length };
}

/* ---------- the shelf objects (the mock-up's OBJ, filled from data) ---------- */
const OBJ = {
  binders: () => BCOV.map((B, k) => binderEl(B, 252, 338, `zoom:.7;position:absolute;left:${(12 + k * 182) / .7}px;top:${100 / .7}px`)).join(''),
  // the three baseline sleeves (Zack, 2026-12-12: "just the blue eyes, dark [magician], red eyes"), fanned in the box
  sleeves: () => { const S = ['dark-magician', 'red-eyes', 'blue-eyes', 'dark-magician', 'red-eyes'];
    return `<div class="lid"><img src="assets/logo-t4.png" alt=""></div>${S.map((s, k) => `<div class="slv" style="background-image:url(${sleeveUrl(s)});transform:rotate(${(k - 2) * 13}deg) translateY(${Math.abs(k - 2) * 8}px)"></div>`).join('')}<div class="sbox"><b>SLEEVES</b><span>60 COUNT · LEARN RETRO</span></div>`; },
  boards: D => `<div class="mat" style="background-image:url(assets/scenes/prev-${D.B.ids.includes(BOARDS_NEWEST) ? BOARDS_NEWEST : D.B.ids[0] || 'rune'}-s.jpg)"></div><div class="roll"></div><div class="tube"><i></i></div>`,
  // three plates on the rail: the newest title big in the middle, the two before it at the sides (titles not earned yet hang greyed)
  titles: D => { const g = D.I.got.map(x => x[0]), pool = [...g, ...D.I.left], [c, l, r] = [pool[0], pool[1], pool[2]];
    const pl = (id, sty, big) => { if (!id) return ''; const got = g.includes(id), rr = D.I.rar(id);
      return `<div class="tpl p-${rr}${big ? ' fr' : ''}${got ? '' : ' lk'}" style="${sty}"><small>${got ? D.I.rname(rr).toUpperCase() + (big ? ' · NEWEST' : '') : 'LOCKED'}</small><b style="font-size:${big ? (D.I.name(id).length > 14 ? 28 : 38) : (D.I.name(id).length > 12 ? 19 : 24)}px">${esc(D.I.name(id))}</b></div>`; };
    return `<div class="rail"></div>${pl(l, 'left:24px;top:78px;width:176px;height:84px;transform:rotate(-4deg)')}${pl(r, 'left:340px;top:78px;width:176px;height:84px;transform:rotate(3deg)')}${pl(c, 'left:110px;top:150px;width:320px;height:120px;transform:rotate(-1deg);z-index:2', 1)}`; },
  // the pin board: the newest seven badges, empty spots greyed with a lock
  badges: D => { const S = [[90, 70], [200, 54], [312, 70], [400, 150], [140, 170], [250, 186], [50, 190]], ids = D.I.got.slice(0, 7).map(x => x[0]);
    return `<div class="cork"></div><div class="pennant" style="left:300px;top:200px;transform:rotate(-6deg)">RETRO</div>${S.map(([x, y], k) => { const id = ids[k];
      return id ? `<div class="pin ${D.I.rar(id)}" style="left:${x + 30}px;top:${y}px" title="${esc(D.I.name(id))}">${D.I.icon(id)}</div>` : `<div class="pin lk" style="left:${x + 30}px;top:${y}px">${lu('lock')}</div>`; }).join('')}`; },
  // the trophy case: a trophy per rank past Player 1, your picture on the medal
  rewards: D => { const T = [[24, 28, 122, 96], [310, 44, 106, 80], [40, 178, 128, 70], [170, 166, 140, 92], [316, 190, 116, 70]], ord = [2, 1, 0, 3, 4];
    const tro = (k, [l, t, h, w]) => { const [nm, fill] = RANKV[ord[k]], got = D.me.level >= [10, 20, 30, 40, 50][ord[k]];
      return `<div class="tro" style="left:${l}px;top:${t}px;height:${h}px;justify-content:flex-end${got ? '' : ';opacity:.35'}"><svg viewBox="0 0 24 24" style="width:${w}px;height:${w}px;fill:${got ? fill : '#555'}">${LU.trophy}</svg><u>${got ? nm.toUpperCase() : 'LV ' + [10, 20, 30, 40, 50][ord[k]]}</u></div>`; };
    return `<div class="tcase"><div class="sh" style="top:150px"></div>${tro(0, T[0])}<div class="medl" style="left:162px;top:30px"><i style="${D.me.pic || 'background-image:url(assets/logo-t4.png);background-size:70%;background-repeat:no-repeat;background-position:center'}"></i></div>${T.slice(1).map((p, k) => tro(k + 1, p)).join('')}<div class="gl"></div></div>
      <svg width="0" height="0" style="position:absolute"><defs><linearGradient id="gldF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff1a8"/><stop offset=".55" stop-color="#d4a017"/><stop offset="1" stop-color="#8a5f06"/></linearGradient></defs></svg>`; },
};
// [key, name, plate icon, colour] and, from data: have, total, the newest [thumb html, name, line] (null = coming in the next update)
const KINDS = [['binders', 'Binders', 'library', '#c08a1e'], ['sleeves', 'Sleeves', 'cards', '#2f7fd6'], ['boards', 'Boards', 'grid', '#3f8f88'],
  ['titles', 'Titles', 'tag', '#7a4ea3'], ['badges', 'Badges', 'award', '#e3a008'], ['rewards', 'Rewards', 'trophy', '#c9382e']];
const icK = ic => (ic === 'cards' || ic === 'grid') ? cIc(ic) : lu(ic);
function kindRow(k, D) {
  const box = (bg, inner) => `<span class="tth" style="display:grid;place-items:center;width:44px;height:44px;border-radius:6px;background:${bg};color:#fff;border:2px solid #2a1c12;flex:none">${inner}</span>`;
  if (k === 'sleeves') { const id = D.sl || 'blue-eyes', tot = Object.keys(SLEEVES).length;
    return [D.own.sleeve.length, tot, `<img src="${sleeveUrl(id)}" alt="" style="width:30px;height:44px;object-fit:cover;border:2px solid #2a1c12;border-radius:3px">`, D.sl ? SLEEVES[id] : 'Normal back', D.sl ? 'Sleeve in use' : 'Tap to pick a sleeve']; }
  if (k === 'boards') { const id = D.B.ids.includes(BOARDS_NEWEST) ? BOARDS_NEWEST : D.B.ids[0];
    return [D.own.board.length, D.B.ids.length, `<img src="assets/scenes/prev-${id}-s.jpg" alt="" style="width:70px;height:44px;object-fit:cover;border:2px solid #2a1c12;border-radius:3px">`, D.B.lab(id), 'Duel table']; }
  if (k === 'titles') return [D.own.title.length, D.I.all, box('#7a4ea3', lu('tag', 22)), D.I.name(D.top), D.I.rname(D.I.rar(D.top)) + ' title'];
  if (k === 'badges') return [D.n, D.I.all, box(D.I.color(D.top) || '#e3a008', `<span style="display:grid;place-items:center;color:#2a1c12">${D.I.icon(D.top).replace('<svg ', '<svg style="width:26px;height:26px;fill:currentColor" ')}</span>`), D.I.name(D.top), D.I.rname(D.I.rar(D.top)) + ' badge'];
  if (k === 'rewards') { const r = D.reached[D.reached.length - 1][0]; return [D.reached.length, D.ranks.length, box('#c9382e', lu('trophy', 22)), r, 'Rank reached']; }
  return null;
}

/* ---------- the screen (the mock-up's colBase + colHub) ---------- */
function paint() {
  const h = host(); if (!h || !G.cur || G.cur() !== 'coll') return; styles();
  const m = CM(), D = data(), sc = h.scrollTop;
  const chKey = m ? `<div style="position:absolute;${P(16, 68, 358)};display:flex;gap:10px"><div class="k o sm" data-k="challenges" style="flex:1;justify-content:center;height:46px">${lu('calendar')}Challenges · Soon</div><div class="chip" style="height:46px">${lu('clock')}COMING SOON</div></div>`
    : `<div style="position:absolute;right:40px;top:34px;display:flex;gap:14px"><div class="chip" style="height:50px;font-size:15px">${lu('library')} ${D.items} ITEMS EARNED</div><div class="k o" data-k="challenges">${lu('calendar')}Challenges<span class="mono" style="font-size:12px;opacity:.9">soon</span></div></div>`;
  const hd = m ? `<div class="mh"><span class="ttl">Collection</span></div><div class="k sm ic" data-k="back" style="position:absolute;left:14px;top:10px" aria-label="Back">${cIc('back')}</div>${chKey}`
    : `<div class="k" data-k="back" style="position:absolute;left:40px;top:34px">${cIc('back')}Back</div><div style="position:absolute;left:190px;top:28px"><div class="kick"><span data-home role="button" title="Back to the home screen">HOME</span> · COLLECTION</div><div class="ttl">Collection</div></div>${chKey}`;
  let out = `<div class="colx"${m ? ` style="height:${Math.max(h.clientHeight, 700)}px;bottom:auto"` : ''}><div class="bg"></div>${hd}`;
  KINDS.forEach(([k, t, ic, col], i) => {
    const row = kindRow(k, D), soon = !row;
    if (m) {
      const Z = .31, l = 12 + (i % 2) * 186, tp = 124 + Math.floor(i / 2) * 200, w = 180;
      out += `<div class="bay" data-k="${k}" style="${P(l, tp, w, 124)}"></div><div class="obj" data-k="${k}" style="zoom:${Z};left:${(l + 6) / Z}px;top:${(tp + 14) / Z}px">${OBJ[k](D)}</div>${soon ? `<span class="soon m" style="left:${l + w - 82}px;top:${tp + 6}px">COMING SOON</span>` : ''}`;
      out += `<div class="tagx m" data-k="${k}" style="${P(l + 4, tp + 134, w - 8)}"><span class="ti" style="background:${col}">${icK(ic)}</span><span class="tn" style="min-width:0"><b>${t}${soon ? '' : ` <span style="display:inline;font-size:10px;opacity:.75">${row[0]}/${row[1]}</span>`}</b><span>${soon ? 'Coming soon' : (k === 'sleeves' ? 'In use: ' : 'New: ') + esc(row[3])}</span></span></div>`;
      if (i % 2) out += `<div class="shelf" style="top:${tp + 124}px;height:12px"></div>`;
      return;
    }
    const l = 50 + (i % 3) * 612, tp = 140 + Math.floor(i / 3) * 450, w = 596;
    out += `<div class="bay" data-k="${k}" style="${P(l, tp - 4, w, 344)}"></div><div class="obj" data-k="${k}" style="left:${l + 28}px;top:${tp}px">${OBJ[k](D)}</div>${soon ? `<span class="soon" style="left:${l + w - 150}px;top:${tp + 14}px">COMING SOON</span>` : ''}`;
    out += `<div class="tagx" data-k="${k}" style="${P(l + 30, tp + 352, w - 60)}"><span class="ti" style="background:${col}">${icK(ic)}</span><span class="tn"><b>${t}</b>${soon ? '<span class="nxu">COMING SOON</span>' : `<span>${row[0]} / ${row[1]}</span><div class="tb"><i style="width:${Math.round(row[0] / Math.max(1, row[1]) * 100)}%"></i></div>`}</span>`
      + `<span class="tw">${soon ? `<span><small>COMING</small><b>Coming soon</b><em>Tap to see what's coming</em></span>` : `${row[2]}<span><small>${k === 'sleeves' ? 'IN USE' : 'NEWEST'}</small><b>${esc(row[3])}</b><em>${esc(row[4])}</em></span>`}</span></div>`;
    if (i % 3 === 2) out += `<div class="shelf" style="top:${tp + 340}px;left:30px;right:30px;height:22px"></div>`;
  });
  h.innerHTML = out + '</div>';
  if (m && sc) h.scrollTop = sc;
}

/* ---------- taps ---------- */
const SOON = {
  binders: ['Binders', 'Earn special prints of your favorite cards and fill a binder for each format and theme. Every card stays playable for everyone; prints are for collecting.'],
  challenges: ['Challenges', 'Daily and weekly challenges that earn card prints for your binders.'],
};
function soonInfo(k) {
  const [t, line] = SOON[k], stage = document.querySelector('#stage'); G.S && G.S.play && G.S.play('open');
  const v = document.createElement('div'); v.className = 'veil'; v.style.zIndex = 69; const p = document.createElement('div'); p.className = 'pn dlg askd'; p.style.zIndex = 70;
  p.innerHTML = `<h3 class="askq">${esc(t)}</h3><p class="askm">${esc(line)}</p><p class="askm"><b>Coming soon.</b></p><div class="btns"><button class="gb pri" data-y>Got it<span class="shine"></span></button></div>`;
  const done = () => { document.removeEventListener('keydown', key, true); v.remove(); p.remove(); };
  const key = e => { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); done(); } };
  document.addEventListener('keydown', key, true); v.onclick = done; p.onclick = e => { if (e.target.closest('[data-y]')) done(); };
  stage.append(v, p); if (G.MOBILE && G.phoneSheet) G.phoneSheet(p, done);
}
/* Collection > Sleeves: pick the card back you duel with (1.95). The normal back is the default; the pick shows on your
   face-down cards, Deck and Extra Deck from the next card drawn (js/table.js setSleeve), never on the opponent's. */
function sleevePick() {
  const stage = document.querySelector('#stage'), m = CM(); G.S && G.S.play && G.S.play('open');
  const v = document.createElement('div'); v.className = 'veil'; v.style.zIndex = 69; const p = document.createElement('div'); p.className = 'pn dlg askd colsl'; p.style.zIndex = 70;
  const ids = [null, ...Object.keys(SLEEVES)];
  const draw = () => { const cur = equipped('sleeve');
    p.innerHTML = `<h3 class="askq">Sleeves</h3><p class="askm">Pick the card back you duel with. Your face-down cards and your Deck show it; your opponent sees theirs.</p>
      <div class="colslg">${ids.map(id => `<button type="button" class="colsle${(id || null) === (cur || null) ? ' on' : ''}" data-sl="${id || ''}"><i style="background-image:url(${sleeveUrl(id)})"></i><b>${id ? esc(SLEEVES[id]) : 'Normal back'}</b><em>${(id || null) === (cur || null) ? 'In use' : 'Use'}</em></button>`).join('')}</div>
      <div class="btns"><button class="gb pri" data-y>Done<span class="shine"></span></button></div>`; };
  const done = () => { document.removeEventListener('keydown', key, true); v.remove(); p.remove(); paint(); };
  const key = e => { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); done(); } };
  document.addEventListener('keydown', key, true); v.onclick = done;
  p.onclick = e => { const b = e.target.closest('[data-sl]'); if (b) { G.S && G.S.play && G.S.play('select'); equip('sleeve', b.dataset.sl || null); draw(); return; } if (e.target.closest('[data-y]')) done(); };
  draw(); stage.append(v, p); if (m && G.phoneSheet) G.phoneSheet(p, done);
}
function act(k) {
  G.S && G.S.play && G.S.play('click');
  if (k === 'back') return G.show('title');
  if (SOON[k]) return soonInfo(k);
  if (k === 'sleeves') return sleevePick();
  if (k === 'boards') return G.collBoards && G.collBoards().open();
  if (k === 'rewards') return G.show('ranks');
  if (k === 'titles' || k === 'badges') { if (G.signedIn && G.signedIn() && G.profileTab) return G.profileTab('rewards', 'coll'); return G.show('ranks'); }
}

export function initCollection(g) {
  G = g;
  const h = host(); if (!h) return;
  h.addEventListener('click', e => { const t = e.target.closest('[data-k]'); if (t) act(t.dataset.k); });
  addEventListener('lr:show', e => { if (e.detail === 'coll') { paint(); if (G.rewardsLoad) G.rewardsLoad(paint); } });
  addEventListener('lr:acct', () => paint());
  addEventListener('resize', () => { if (G.cur && G.cur() === 'coll') paint(); });
  if (/[?&]coll\b/.test(location.search)) setTimeout(() => G.show('coll'), 1800);   // testing: open the screen straight away
}
