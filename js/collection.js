/* Collection (1.95, phase 1; Zack approved the mock-ups 2026-12-12: "Approve"; spec notes/sessions/game-design/specs/collection.md).
   The shelf hub drawn exactly as play/mockups/collection/inject.js colHub (shots hub-web.jpg, hub-phone.jpg): wooden bays, each kind of reward drawn
   as the real thing (binders, a sleeve box, a playmat, name plates on a rail, a pin board, a trophy case) with a plate under it: icon, name,
   have / total and the newest. Phase 1 shows what already exists (boards, titles, badges, ranks reached); Binders, Sleeves and Challenges stand
   on the shelf tagged "Coming in the next update". Read-only: no server work. The mock-up's styles are kept as written and scoped to #s-coll. */
import { list as ownList, has as ownHas, equipped, equip, mirror, SLEEVES, GX_SLEEVES, SET_SLEEVES, SK_SLEEVES, sleeveUrl } from './owned.js?v=1277&b=1798868486';
import { RANKS } from './xp.js?v=1277&b=1798868486';
import { CARDS, ownsCard, knownCard } from './player-cards.js?v=1277&b=1798868486';
import { items as thingItems, tallyOf, askOnline, coinUrl, boxUrl, main as mainThing } from './coin-box.js?v=1277&b=1798868486';
import { SKILL_TITLES, SKILL_IDS, SKILL_NAMES, SKILL_STEPS, skillArt, skillHow } from './skill-rewards.js?v=1277&b=1798868486';
import { homeHtml, navHtml, visit } from './collection-home.js?v=1277&b=1798868486';
import { skillTitles, skillCards, skillLevels } from './skills.js?v=1277&b=1798868486';
import { champBadges } from './gauntlet-rewards.js?v=1277&b=1798868486';
import { GI } from './xpicons.js?v=1277&b=1798868486';
import { sleevePrice } from './sleeve-set.js?v=1277&b=1798868486';
import { PAGES, viewCSS, duelCSS, sheetCSS, groupSheet, groupsOf, seasonOf, inDuel, lazyPics, isThing, dropRows } from './collection-view.js?v=1277&b=1798868486';   // the 1.98 look of these pages
import { artLab, artworks, loadStudy } from './alternate-art.js?v=1277&b=1798868486';
const openArt = () => import('./art-picker.js?v=1277&b=1798868486').then(mod => { if (G.cur() === 'coll') mod.showArtPicker(paint); });
let G = null;
const host = () => document.querySelector('#s-coll .colskh');
const CM = () => !!G.MOBILE;
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const cIc = id => `<svg viewBox="0 0 24 24"><use href="#i-${id}"/></svg>`;
// Lucide (ISC)
const LU = { coins: '<circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18M7 6h1v4M16.71 13.88l.7.71-2.82 2.82"/>',
  ticket: '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M14 5v2m0 4v2m0 4v2"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>',
  library: '<path d="m16 6 4 14"/><path d="M12 6v14"/><path d="M8 8v12"/><path d="M4 4v16"/>',
  lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  award: '<circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/>',
  tag: '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/>',
  calendar: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
  trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  eye: '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>',
  crown: '<path d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z"/><path d="M5 21h14"/>',
};
const lu = (k, s) => `<svg viewBox="0 0 24 24"${s ? ` style="width:${s}px;height:${s}px"` : ''}>${LU[k]}</svg>`;
const P = (l, t, w, h) => `left:${l}px;top:${t}px${w != null ? `;width:${w}px` : ''}${h != null ? `;height:${h}px` : ''}`;

/* ---------- styles: the mock-up's CSS(), BCSS() and HCSS(), every selector scoped to #s-coll ---------- */
const scope = css => css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|})\s*([^{}]+)\{/g, (m0, b, sel) => b + sel.split(',').map(x => ':is(#s-coll,.cxSide) ' + x.trim()).join(',') + '{');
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
  .bdr .gc.br{right:0;bottom:0;left:auto;top:auto;clip-path:polygon(100% 0,100% 100%,0 100%);border-bottom-right-radius:${m ? 9 : 14}px}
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
  .tagx{position:absolute;z-index:6;display:flex;align-items:center;gap:14px;background:#f3ead9;color:#2a1c12;border:2px solid #2a1c12;border-radius:6px;box-shadow:0 5px 0 #150d08,0 10px 16px rgba(0,0,0,.45);padding:8px 14px}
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
  /* Sleeves on their stands (Zack's pick A, 2026-12-12; mock-up mockups/collection/sleeves-graphic): three sleeves, the middle one larger, each in a clear stand */
  .slv{position:absolute;bottom:42px;border-radius:6px;background:center/cover;box-shadow:0 0 0 2px #1a120d,0 8px 14px rgba(0,0,0,.7);z-index:2}
  .sstd{position:absolute;bottom:0;height:20px;border-radius:3px 3px 0 0;background:linear-gradient(rgba(233,238,244,.13),rgba(170,180,192,.27));border:1px solid rgba(255,255,255,.23);border-bottom:0;z-index:3}
  .sstd:before{content:'';position:absolute;left:10%;right:10%;top:-8px;height:8px;background:rgba(255,255,255,.15);border:1px solid rgba(255,255,255,.23);border-bottom:0;border-radius:2px 2px 0 0}
  .sglow{position:absolute;left:170px;bottom:10px;width:200px;height:280px;background:radial-gradient(closest-side,rgba(255,197,74,.25),transparent);z-index:1}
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
  const st = document.createElement('style'); st.id = 'colcss'; st.textContent = scope(CSS(m) + BCSS(m) + HCSS() + PCSS(m) + viewCSS(m) + `.pg-pn .en svg{fill:currentColor;stroke:none}.pg-pn .en svg path{fill:currentColor}.colpd .pg-sht{left:0}`) + `#s-coll .colskh.pgscr{overflow-y:auto!important;overflow-x:hidden!important;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y;scrollbar-width:thin;scrollbar-color:#4a3c31 transparent}#s-coll .colskh.pgscr::-webkit-scrollbar{width:6px}#s-coll .colskh.pgscr::-webkit-scrollbar-thumb{background:#4a3c31;border-radius:3px}` + duelCSS + sheetCSS + `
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
const RANKV = [['Challenger', '#b0672f'], ['Rival', '#c9d1d9'], ['Veteran', 'url(#gldF)'], ['Expert', 'url(#gldF)'], ['Grandmaster', 'url(#gldF)']];
function data() {
  const I = G.collInfo ? G.collInfo() : { got: [['rookie', null]], left: [], all: 1, name: () => 'Rookie', rar: () => 'c', rname: () => 'Common', how: () => '', icon: () => '', color: () => '#d9cbb4', loaded: true };
  const me = self.lrMe ? self.lrMe() : { level: 1, pic: '' }, lvl = me.level || 1;
  const B = G.collBoards ? G.collBoards() : { ids: [], lab: x => x };
  const ranks = RANKS, reached = ranks.filter(([, from]) => lvl >= from);
  // everything reads from the owned store (js/owned.js): boards, badges and titles are mirrored in from where the game already keeps them
  mirror('board', (B.stock || B.ids).map(id => [id, 0]), 'stock'); const at = x => Date.parse(x || 0) || 0;
  mirror('badge', I.got.map(([id, t]) => [id, at(t)]), 'achievement'); mirror('title', I.got.map(([id, t]) => [id, at(t)]), 'achievement');
  const own = { sleeve: ownList('sleeve'), board: B.unlocked || ownList('board'), title: ownList('title'), badge: ownList('badge') };
  const n = own.badge.length, top = I.got[0] ? I.got[0][0] : 'rookie';
  return { I, me, B, ranks, reached, n, top, own, sl: equipped('sleeve'), items: own.sleeve.length + own.board.length + own.title.length + own.badge.length + reached.length };
}

/* ---------- the shelf objects (the mock-up's OBJ, filled from data) ---------- */
const OBJ = {
  binders: () => BCOV.map((B, k) => binderEl(B, 252, 338, `zoom:.7;position:absolute;left:${(12 + k * 182) / .7}px;top:${100 / .7}px`)).join(''),
  // the three baseline sleeves (Zack, 2026-12-12: "just the blue eyes, dark [magician], red eyes"), each standing in its stand
  sleeves: () => { const S = [['blue-eyes', 34, 124, 181, 16, 160], ['dark-magician', 189, 162, 237, 168, 204], ['red-eyes', 382, 124, 181, 364, 160]];
    return `<div class="sglow"></div>${S.map(([s, l, w, h, sl, sw]) => `<div class="slv" style="left:${l}px;width:${w}px;height:${h}px;background-image:url(${sleeveUrl(s)})"></div><div class="sstd" style="left:${sl}px;width:${sw}px"></div>`).join('')}`; },
  boards: D => `<div class="mat" style="background-image:url(assets/scenes/prev-${D.B.ids.includes(BOARDS_NEWEST) ? BOARDS_NEWEST : D.B.ids[0] || 'rune'}-s.jpg?b=3)"></div><div class="roll"></div><div class="tube"><i></i></div>`,
  // titles: three engraved plaques, the title in use big and lit in front, two more earned (or the closest locked) behind it
  // (game-design's redraw, Zack 2026-12-12: "the badge and titles thumbnail needs some work visually"; mock-up inject.js OBJ.titles)
  titles: D => { const L = badgeItems(D), big = L.find(i => i.eq) || L[0], rest = L.filter(i => i !== big).slice(0, 2), pq = (it, o) => plaque(esc(it.name), it.r, { lk: !it.own, ...o });
    return `${PGDEFS}${rest[0] ? `<div class="pg-o" style="zoom:.78;left:${10 / .78}px;top:${60 / .78}px;width:290px;height:150px">${pq(rest[0])}</div>` : ''}
      ${rest[1] ? `<div class="pg-o" style="zoom:.78;left:${304 / .78}px;top:${60 / .78}px;width:290px;height:150px">${pq(rest[1])}</div>` : ''}
      <div class="pg-o" style="zoom:1.18;left:${84 / 1.18}px;top:${150 / 1.18}px;width:290px;height:150px">${pq(big, { lit: 1 }).replace(/<div class="pg-eq"[^>]*>EQUIPPED<\/div>/, '')}</div>`; },
  // badges: enamel pins in a felt case, earned first (mock-up inject.js OBJ.badges)
  badges: D => { const L = badgeOnly(D).slice(0, 8);
    return `<div style="position:absolute;left:30px;right:30px;top:0;height:120px;border-radius:12px 12px 0 0;border:10px solid #5a3116;border-bottom:0;background:linear-gradient(#24452f,#13301f);box-shadow:inset 0 0 26px rgba(0,0,0,.7);transform:perspective(600px) rotateX(-18deg);transform-origin:50% 100%"></div>
  <div style="position:absolute;left:20px;right:20px;top:118px;bottom:0;border-radius:6px;border:12px solid #6b3f1c;box-shadow:inset 0 0 0 2px #2a1608,inset 0 10px 24px rgba(0,0,0,.6),0 10px 18px rgba(0,0,0,.55);background:radial-gradient(rgba(255,255,255,.04) 1px,transparent 1.4px) 0 0/5px 5px,radial-gradient(120% 90% at 50% 20%,#2f5a3e,#163322 70%)"></div>
  ${L.map((it, i) => `<div class="pg-o" style="zoom:.62;left:${(52 + (i % 4) * 112) / .62}px;top:${(130 + Math.floor(i / 4) * 98) / .62}px;width:150px;height:150px">${pin(it, 124)}</div>`).join('')}`; },
  // the trophy case: five of the rank trophies, your picture on the medal
  rewards: D => { const T = [[24, 28, 122, 96], [310, 44, 106, 80], [40, 178, 128, 70], [170, 166, 140, 92], [316, 190, 116, 70]], ord = [2, 1, 0, 3, 4];
    const tro = (k, [l, t, h, w]) => { const [nm, fill] = RANKV[ord[k]], got = D.me.level >= [10, 20, 30, 40, 50][ord[k]];
      return `<div class="tro" style="left:${l}px;top:${t}px;height:${h}px;justify-content:flex-end${got ? '' : ';opacity:.35'}"><svg viewBox="0 0 24 24" style="width:${w}px;height:${w}px;fill:${got ? fill : '#555'}">${LU.trophy}</svg><u>${got ? nm.toUpperCase() : 'LV ' + [10, 20, 30, 40, 50][ord[k]]}</u></div>`; };
    return `<div class="tcase"><div class="sh" style="top:150px"></div>${tro(0, T[0])}<div class="medl" style="left:162px;top:30px"><i style="${D.me.pic || 'background-image:url(assets/logo-t4.png);background-size:70%;background-repeat:no-repeat;background-position:center'}"></i></div>${T.slice(1).map((p, k) => tro(k + 1, p)).join('')}<div class="gl"></div></div>
      <svg width="0" height="0" style="position:absolute"><defs><linearGradient id="gldF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff1a8"/><stop offset=".55" stop-color="#d4a017"/><stop offset="1" stop-color="#8a5f06"/></linearGradient></defs></svg>`; },
};
// [key, name, plate icon, colour] and, from data: have, total, the newest [thumb html, name, line] (null = coming in the next update)
const KINDS = [['binders', window.lrCards ? 'Cards' : 'Binders', 'library', '#c08a1e'], ['sleeves', 'Sleeves', 'cards', '#2f7fd6'], ['boards', 'Boards', 'grid', '#3f8f88'],
  ['titles', 'Titles', 'tag', '#7a4ea3'], ['badges', 'Badges', 'award', '#e3a008'], ['rewards', 'Rewards', 'trophy', '#c9382e']];
const icK = ic => (ic === 'cards' || ic === 'grid') ? cIc(ic) : lu(ic);
function kindRow(k, D) {
  if(k==='binders' && window.lrCards){
    const [count,packs]=window.lrCards.summary();
    return [count,0,cIc('cards'),packs+' pack'+(packs===1?'':'s'),'Open Cards'];
  }
  const box = (bg, inner) => `<span class="tth" style="display:grid;place-items:center;width:44px;height:44px;border-radius:6px;background:${bg};color:#fff;border:2px solid #2a1c12;flex:none">${inner}</span>`;
  if (window.lrPrints && k === 'binders') return [new Set(Object.entries(window.lrPrints.read().owned).filter(([,n])=>n>0).map(([key])=>key.split('.')[0])).size, window.lrPrints.pool.size, box('#714525', cIc('cards')), 'Cards', 'Open Exchange Plaza'];
  if (artLab && k === 'binders') return [Object.keys(loadStudy().preferred).length, artworks.filter(row => row.length > 2).length, box('#714525', cIc('cards')), 'Artwork', 'Choose card art'];
  if (k === 'sleeves') { const id = D.sl || 'blue-eyes', tot = Object.keys(SLEEVES).length + (self.__lrGx ? Object.keys(GX_SLEEVES).length : 0) + (self.LR_198 ? Object.keys(SET_SLEEVES).length : 0);
    return [lrFdr.on() ? tot : D.own.sleeve.length, tot, `<img src="${sleeveUrl(id)}" alt="" style="width:30px;height:44px;object-fit:cover;border:2px solid #2a1c12;border-radius:3px">`, D.sl ? (SLEEVES[id] || (GX_SLEEVES[id] || SET_SLEEVES[id] || [])[0]) : 'Normal back', D.sl ? 'Sleeve in use' : 'Tap to pick a sleeve']; }
  if (k === 'boards') { const id = D.B.ids.includes(BOARDS_NEWEST) ? BOARDS_NEWEST : D.B.ids[0];
    return [D.own.board.length, D.B.ids.length, `<img src="assets/scenes/prev-${id}-s.jpg?b=3" alt="" style="width:70px;height:44px;object-fit:cover;border:2px solid #2a1c12;border-radius:3px">`, D.B.lab(id), 'Duel table']; }
  if (k === 'titles') return [D.own.title.length, D.I.all, box('#7a4ea3', lu('tag', 22)), D.I.name(D.top), D.I.rname(D.I.rar(D.top)) + ' title'];
  if (k === 'badges') { const BI = badgeOnly(D); return [BI.filter(y => y.own).length, BI.length, box(D.I.color(D.top) || '#e3a008', `<span style="display:grid;place-items:center;color:#2a1c12">${D.I.icon(D.top).replace('<svg ', '<svg style="width:26px;height:26px;fill:currentColor" ')}</span>`), D.I.name(D.top), D.I.rname(D.I.rar(D.top)) + ' badge']; }
  if (k === 'rewards') { const r = D.reached[D.reached.length - 1][0]; return [D.reached.length, D.ranks.length, box('#c9382e', lu('trophy', 22)), r, 'Rank reached']; }
  return null;
}

/* ---------- the screen (the mock-up's colBase + colHub) ---------- */
/* the player card designs (js/player-cards.js): earned with a badge or bought with tickets */
const myLook = () => knownCard(self.lrPlayer?.mineNow?.()?.card?.look);
function cardItems() {
  const I = data().I, have = new Set([...I.got.map(([id]) => id), ...(self.lrPlayer?.mineNow?.()?.earned || []), ...skillCards()]), bought = self.lrCards?.pcards?.() || [], all = !!self.lrFdr?.on(), eq = myLook();
  return Object.entries(CARDS).map(([id, [name, r, by = {}]]) => { const own = all || ownsCard(id, have, bought) || id === eq, lv = by.skill ? skillLevels()[SKILL_IDS.indexOf(by.skill)] || 1 : 0, pr = own ? '' : by.skill ? `${lv} / 99` : !by.badge || !G.badgeProg ? '' : G.badgeProg(by.badge), how = by.cost ? `${by.cost} tickets` : by.skill ? skillHow('card', id) : by.badge ? I.how(by.badge) : 'Yours from the start';
    return { key: id, id, name, r, own, eq: id === eq, cost: by.cost || 0, badge: by.badge, skill: by.skill, how: own && by.cost ? 'Bought with tickets' : how, sub: own ? 'Unlocked' : pr || (by.cost ? how : 'Locked'), at: pr, n: 0, pct: own ? 0 : by.skill ? lv / .99 : !by.badge || !G.badgePct ? 0 : G.badgePct(by.badge) }; });
}
/* what you own with the day it came, for the newest five; and what you do not have yet with how far along it is, for the closest three (js/collection-home.js) */
const sleeveName = id => SLEEVES[id] || (GX_SLEEVES[id] || SET_SLEEVES[id] || SK_SLEEVES[id] || [])[0];
const badgePic = (D, id) => `<span class="zb">${pin({ id, r: D.I.rar(id), ic: D.I.icon(id) }, 100, true)}</span>`;
function homeItems(D) {
  const T = { coin: thingItems('coin'), box: thingItems('box') }, nm = kind => new Map(T[kind].map(x => [x.id, x.name])), N = { coin: nm('coin'), box: nm('box') }, B = new Set(D.B.ids);
  const pic = (kind, id) => kind === 'coin' ? coinUrl(id) : kind === 'box' ? boxUrl(id, 1) : kind === 'sleeve' ? sleeveUrl(id) : D.B.pic(id);
  const items = [...['coin', 'box'].flatMap(kind => T[kind].filter(x => x.own).map(x => ({ kind, id: x.id, name: x.name, at: ownList(kind).find(o => o.id === x.id)?.at || 0 }))),
    ...ownList('sleeve').filter(x => sleeveName(x.id)).map(x => ({ kind: 'sleeve', id: x.id, name: sleeveName(x.id), at: x.at || 0 })),
    ...ownList('board').filter(x => B.has(x.id)).map(x => ({ kind: 'board', id: x.id, name: D.B.lab(x.id), at: x.at || 0 }))].map(x => ({ ...x, pic: pic(x.kind, x.id) }))
    .concat(D.I.got.filter(([id]) => id !== 'rookie').map(([id, t]) => ({ kind: 'badge', id, name: D.I.name(id), at: Date.parse(t || 0) || 0, html: badgePic(D, id) })));
  const lv = skillLevels(), near = [];
  for (const kind of ['coin', 'box']) for (const x of T[kind]) if (!x.own && x.n && !x.id.startsWith('sk_')) near.push({ kind, id: x.id, name: x.name, at: x.at, n: x.n, how: x.how, pic: pic(kind, x.id) });
  SKILL_IDS.forEach((k, i) => { const r = SKILL_STEPS.find(([n, kind]) => n > lv[i] && (kind === 'title' || skillArt(kind).includes(k))); if (!r || lv[i] < 2) return; const id = 'sk_' + k, kind = r[1], name = SKILL_NAMES[k];
    near.push({ kind, id, name: kind === 'title' ? SKILL_TITLES[id][0] : name, at: lv[i], n: r[0], how: `<span>${name}</span> <span>lvl ${r[0]}</span>`, ...(kind === 'title' ? { html: `<span class="zz">${plaque(esc(SKILL_TITLES[id][0]), SKILL_TITLES[id][1])}</span>` } : kind === 'card' ? { html: `<span class="pct">${self.lrPlayer?.cardIn?.(96, id) || ''}</span>` } : { pic: pic(kind, id) }) }); });
  for (const y of badgeItems(D)) { if (y.own || y.sk) continue; const q = /^([\d,]+)\s*(?:\/|of)\s*([\d,]+)/.exec(G.badgeProg?.(y.id) || ''); if (q) near.push({ kind: 'badge', id: y.id, name: y.name, at: +q[1].replace(/,/g, ''), n: +q[2].replace(/,/g, ''), how: esc(y.need || D.I.how(y.id)), html: badgePic(D, y.id) }); }
  return { items, near };
}
/* the menu's numbers and pictures */
function navOf(D, { kinds, packs }) {
  const row = k => kindRow(k, D) || [0, 0], C = cardItems(), mine = (k, plain) => { const id = mainThing(k); return id === plain ? k === 'box' ? 'magician' : id : id; }, img = u => `<img src="${esc(u)}" alt="">`;
  const all = k => { const L = groupsOf(VIEW, k)[0].it; return [L.filter(x => x.own).length, L.length]; };   // the numbers the page itself shows
  const list = [['sleeves', 'Sleeves', img(sleeveUrl(D.sl || 'dark-magician')), ...all('sleeves')], ['boxes', 'Deck boxes', img(boxUrl(mine('box', 'black'), 1)), ...tallyOf('box')], ['coins', 'Coins', img(coinUrl(mainThing('coin'))), ...tallyOf('coin')],
    ['cards', 'Player cards', `<span class="pct">${self.lrPlayer?.cardIn?.(96, myLook()) || ''}</span>`, C.filter(x => x.own).length, C.length], ['boards', 'Boards', img(D.B.preview), ...all('boards')],
    ['titles', 'Titles', `${PGDEFS}<span class="zz">${plaque(esc(D.I.name('lv400') || 'Duel King'), 'm')}</span>`, ...all('titles')], ['badges', 'Badges', badgePic(D, 'lv100'), ...all('badges')], ['rewards', 'Rank rewards', img('assets/tablets/9.webp'), ...row('rewards').slice(0, 2)]];
  return { cards: kinds, packs: Number(packs) || 0, trade: !!window.lrFriends?.tradeOpen, kinds: list, ic: cIc };
}
function collectionHome(D, show) {
  return homeHtml({ ...navOf(D, show), bar: self.lrBar({ title: 'Collection', back: 'data-k="back"', key: 'tickets' }), fan: show.cards.map(({ scan }) => `<span><img src="img/${scan}.webp" alt=""></span>`).join(''), total: show.total, ...homeItems(D), esc });
}
/* computers: the menu beside a page, with that page marked. box: the screen it stands in; on: the page's key, or null to take it away (an open binder, a pack being
   opened, a live trade). The same element stays while its words do, so its scroll and the keyboard's place are kept */
function side(box, on) {
  let el = box?.querySelector(':scope>.cxSide'); if (!box || CM() || !on || !window.lrCards?.showcase) { el?.remove(); return box?.classList.toggle('sided', false); }
  styles(); if (!el) { el = document.createElement('div'); el.className = 'cxSide cH'; if (box.id !== 's-coll') el.onclick = e => { const t = e.target.closest('[data-k]'); if (t) go(t.dataset.k, on === t.dataset.k); }; }
  const html = navHtml(navOf(data(), window.lrCards.showcase()), on); if (el.was !== html) { const y = el.firstElementChild?.scrollTop || 0, at = el.contains(document.activeElement) && document.activeElement.dataset.k; el.innerHTML = el.was = html; el.firstElementChild.scrollTop = y; if (at) el.querySelector(`[data-k="${at}"]`)?.focus({ preventScroll: true }); }
  if (!el.isConnected) box.append(el); box.classList.add('sided');
}
self.lrCollSide = side;
// the menu on My cards, Binders, Packs, Market and Trade: those are screens of their own
function go(k, same) {
  if (same) return;
  if (['owned', 'directory', 'packs', 'shop'].includes(k)) { G.S?.play?.('click'); return window.lrCards.open(k); }
  G.show('coll'); if (k !== 'top') act(k);
}

function paint() {
  const h = host(); if (!h || !G.cur || G.cur() !== 'coll') return; styles();
  if (!PG) side(document.querySelector('#s-coll'), null);
  const was = document.querySelector('#s-coll .colpd'), old = was && was.dataset.key ? { key: was.dataset.key, at: Object.fromEntries([...was.querySelectorAll('[data-keep]')].map(e => [e.dataset.keep, [e.scrollTop, e.scrollLeft]])) } : null; was?.remove();
  if (PG) return isNew() ? paintView(h, old) : paintPage(h);
  h.classList.remove('pgscr');
  const m = CM(), D = data(), sc = h.scrollTop;
  if(window.lrPrints?.collectionRoom){
    h.innerHTML=window.lrPrints.collectionRoom(m,KINDS.map(([key,name,icon])=>({
      key,name:key==='binders'?'Cards':name,icon:icK(icon),stats:kindRow(key,D)
    })),cIc('back'));
    return;
  }
  if(window.lrCards?.showcase){
    const showcase=window.lrCards.showcase();
    h.innerHTML=collectionHome(D,showcase);
    showcase.decorate(h);
    h.scrollTop=sc;
    if (self.lrPlayer?.gotMine && !self.lrPlayer.gotMine()) self.lrPlayer.loadMine().then(() => { const e = document.querySelector('#s-coll .cxNav [data-k=cards] .pct'); if (e) e.innerHTML = self.lrPlayer.cardIn(96, myLook()); }, () => {});   // your own details, once per visit
    return;
  }
  const chKey = m ? `<div style="position:absolute;${P(16, 68, 358)};display:flex;gap:10px"><div class="k o sm" data-k="challenges" style="flex:1;justify-content:center;height:46px">${lu('calendar')}Challenges · Soon</div><div class="chip" style="height:46px">${lu('clock')}COMING SOON</div></div>`
    : `<div style="position:absolute;right:40px;top:34px;display:flex;gap:14px"><div class="chip" style="height:50px;font-size:15px">${lu('library')} ${D.items} ITEMS EARNED</div><div class="k o" data-k="challenges">${lu('calendar')}Challenges<span class="mono" style="font-size:12px;opacity:.9">soon</span></div></div>`;
  const hd = m ? `<div class="mh"><span class="ttl">Collection</span></div><div class="k sm ic" data-k="back" style="position:absolute;left:14px;top:10px" aria-label="Back">${cIc('back')}</div>${chKey}`
    : `<div class="k" data-k="back" style="position:absolute;left:40px;top:34px">${cIc('back')}Back</div><div style="position:absolute;left:190px;top:28px"><div class="kick"><span data-home role="button" title="Back to the home screen">HOME</span> · COLLECTION</div><div class="ttl">Collection</div></div>${chKey}`;
  let out = `<div class="colx"${m ? ` style="height:${Math.max(h.clientHeight, 700)}px;bottom:auto"` : ''}><div class="bg"></div>${hd}`;
  KINDS.forEach(([k, title, ic, col], i) => {
    const t = window.lrPrints && k === 'binders' ? 'Cards' : title;
    const row = kindRow(k, D), soon = !row;   // phone tiles: the name, then only its total under it (Zack, 2026-12-20: "move the total number to under the header")
    if (m) {
      const Z = .31, l = 12 + (i % 2) * 186, tp = 124 + Math.floor(i / 2) * 200, w = 180;
      out += `<div class="bay" data-k="${k}" style="${P(l, tp, w, 124)}"></div><div class="obj" data-k="${k}" style="zoom:${Z};left:${(l + 6) / Z}px;top:${(tp + 14) / Z}px">${OBJ[k](D)}</div>${soon ? `<span class="soon m" style="left:${l + w - 82}px;top:${tp + 6}px">COMING SOON</span>` : ''}`;
      out += `<div class="tagx m" data-k="${k}" style="${P(l + 4, tp + 134, w - 8)}"><span class="ti" style="background:${col}">${icK(ic)}</span><span class="tn" style="min-width:0"><b>${t}</b><span>${soon ? 'Coming soon' : !row[1] ? row[0] + ' collected' : row[0] + ' / ' + row[1]}</span></span></div>`;
      if (i % 2) out += `<div class="shelf" style="top:${tp + 124}px;height:12px"></div>`;
      return;
    }
    const l = 50 + (i % 3) * 612, tp = 140 + Math.floor(i / 3) * 450, w = 596;
    out += `<div class="bay" data-k="${k}" style="${P(l, tp - 4, w, 344)}"></div><div class="obj" data-k="${k}" style="left:${l + 28}px;top:${tp}px">${OBJ[k](D)}</div>${soon ? `<span class="soon" style="left:${l + w - 150}px;top:${tp + 14}px">COMING SOON</span>` : ''}`;
    out += `<div class="tagx" data-k="${k}" style="${P(l + 30, tp + 352, w - 60)}"><span class="ti" style="background:${col}">${icK(ic)}</span><span class="tn"><b>${t}</b>${soon ? '<span class="nxu">COMING SOON</span>' : !row[1] ? `<span>${row[0]} collected</span>` : `<span>${row[0]} / ${row[1]}</span><div class="tb"><i style="width:${Math.round(row[0] / Math.max(1, row[1]) * 100)}%"></i></div>`}</span>`
      + `<span class="tw">${soon ? `<span><small>COMING</small><b>Coming soon</b><em>Tap to see what's coming</em></span>` : `${row[2]}<span><small>${k === 'binders' ? 'AVAILABLE' : k === 'sleeves' ? 'IN USE' : 'NEWEST'}</small><b>${esc(row[3])}</b><em>${esc(row[4])}</em></span>`}</span></div>`;
    if (i % 3 === 2) out += `<div class="shelf" style="top:${tp + 340}px;left:30px;right:30px;height:22px"></div>`;
  });
  h.innerHTML = out + '</div>';
  if (m && sc) h.scrollTop = sc;
}

/* ---------- the shelf pages: Sleeves, Titles, Badges, Rewards (1.95; Zack approved 2026-12-13: "Approve"; built from play/mockups/collection/inject.js
   colPage and shots {sleeves,titles,badges,rewards}-{web,phone}.jpg, filled from the game's own data). Boards keeps its table picker. ---------- */
const RNM = { c: 'COMMON', r: 'RARE', e: 'EPIC', l: 'LEGENDARY', m: 'MYTHIC' }, RCOLX = { c: '#d9cbb4', r: '#5fc4b8', e: '#b28ae8', l: '#ffcf3f', m: '#ff7a90' }, slvCol = r => r === 'm' ? '#c8efff' : RCOLX[r];   // a Mythic sleeve is the icy white of a Mythic card (Zack, 2026-12-22)
// metal per rarity [highlight, mid, shadow, edge]; Rare is teal, not the mock-up's brass, to match Rare everywhere else in the game (game-design, 2026-12-13)
const MET = { c: ['#ffffff', '#c9d0d6', '#7d8790', '#4b535b'], r: ['#e4fbf7', '#5fc4b8', '#1f6e66', '#0f3d38'], e: ['#efe2ff', '#a582dc', '#5b3a8e', '#36205a'], l: ['#fffbe0', '#ffd23f', '#b98200', '#6b4a05'], m: ['#ffe6ee', '#ff8fa8', '#b8405e', '#6e1f34'] };
const metG = (r, a = 160) => { const [h, m, s] = MET[r]; return `linear-gradient(${a}deg,${h} 0%,${m} 28%,${s} 52%,${m} 74%,${h} 100%)`; };
const lockEl = (sz, l, t) => `<div class="pg-lock" style="${P(l, t, sz, sz)}">${lu('lock')}</div>`;
const cap = s => s[0] + s.slice(1).toLowerCase();
/* ---------- the pieces each page stands on its shelf (the mock-up's drawSleeve, plaque, pin and drawReward) ---------- */
const seenSl = new Set();   // sleeve pictures already on screen once: a repaint shows them at once, the rest wait for lazySleeves
const drawSleeve = it => `<div class="pg-sv${it.own ? '' : ' lk'}${it.set ? ' nw' : ''}" style="position:absolute;inset:0">${it.eq ? '<div class="pg-glow"></div>' : ''}<div class="stk"></div><div class="sl"${it.set && !it.now && !seenSl.has(it.id) ? ` data-bg="${sleeveUrl(it.id)}" data-sl="${it.id}"` : ` style="background-image:url(${sleeveUrl(it.id)})"`}></div><div class="lip"></div><div class="stb"></div>${it.own ? '' : lockEl(56, 72, 140)}${it.eq ? '<div class="pg-eq" style="left:50%;top:62px;transform:translateX(-50%)">EQUIPPED</div>' : ''}</div>`;
const drawTitle = it => plaque(esc(it.name), it.r, { lk: !it.own, lit: it.eq });
// a badge is an enamel pin: the shape by rarity, an enamel colour of its own, the badge's own icon struck in the rarity's metal
const SHP = { shield: 'polygon(50% 0,100% 13%,100% 56%,50% 100%,0 56%,0 13%)', hex: 'polygon(25% 4%,75% 4%,100% 50%,75% 96%,25% 96%,0 50%)', oct: 'polygon(30% 0,70% 0,100% 30%,100% 70%,70% 100%,30% 100%,0 70%,0 30%)',
  diamond: 'polygon(50% 0,100% 50%,50% 100%,0 50%)', star: 'polygon(50% 0,63% 33%,98% 36%,71% 59%,80% 95%,50% 76%,20% 95%,29% 59%,2% 36%,37% 33%)' };
const SHR = { c: 'circle', r: 'shield', e: 'hex', l: 'oct', m: 'star' };
const ENAM = ['#c9382e', '#1f6f9e', '#2f8f44', '#d9771f', '#5a3d8a', '#2fa58f', '#3a6fa8', '#7a3fc0', '#a01f3a', '#b8302a', '#2f6f5a', '#1d3f7a'];
const enam = id => { let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return ENAM[h % ENAM.length]; };
function pin(it, sz = 120, preview = false) {
  const locked=!preview&&!it.own;
  const r = it.r, sh = SHR[r] || 'circle', cp = sh === 'circle' ? 'border-radius:50%' : `clip-path:${SHP[sh]}`, inset = sh === 'star' ? Math.round(sz * .16) : Math.round(sz * .09), en = it.gray ? '#4a433d' : enam(it.id);
  return `<div class="pg-pn${locked ? ' lk' : ''}" style="position:absolute;left:50%;top:0;width:${sz}px;height:${sz}px;margin-left:-${sz / 2}px"><div style="position:absolute;left:0;top:0;width:${sz}px;height:${sz}px">
    <div class="rim" style="inset:0;${cp};background:${it.gray ? 'linear-gradient(135deg,#8b8178,#575049 55%,#776e66)' : metG(r, 135)}"></div>
    <div class="rim" style="inset:${Math.round(inset * .45)}px;${cp};background:${it.gray ? '#2c2723' : MET[r][3]}"></div>
    <div class="en" style="inset:${inset}px;${cp};background:radial-gradient(circle at 40% 30%,${en}ee,${en} 45%,#0d0806 140%);color:${it.gray ? '#a49a90' : MET[r][0]}">${it.ic || ''}</div>
    <div class="gl" style="inset:${inset}px;${cp}"></div></div></div>${!locked ? '' : lockEl(Math.round(sz * .34), sz / 2 - sz * .17, sz * .62)}`;
}
const drawBadge = it => `<div style="position:absolute;inset:0">${pin(it, 124)}${it.eq ? '<div class="pg-eq" style="left:50%;top:122px;transform:translateX(-50%)">ON PROFILE</div>' : ''}</div>`;
// rewards: one carved tablet per level name (Zack, 2026-12-31), assets/tablets/<place in the list>.webp. The name is cut into the stone in English,
// so the other languages get the same tablet with an empty name bar (-n) and read the name under it. Made by game-design, mockups/rewards-art/src/t2.py
const TABLET_V = 2;   // raise when the pictures change
const tabletUrl = (it, big) => `assets/tablets/${RANKS.findIndex(([n]) => n === it.id) + 1}${/^en|^$/.test(document.documentElement.lang) ? '' : '-n'}${big ? '-l' : ''}.webp?v=${TABLET_V}`;   // -l: 1200x1600, for the window
const drawReward = it => `<img class="tabl${it.own ? '' : ' lk'}" src="${tabletUrl(it)}" alt="" loading="lazy" decoding="async" draggable="false">`;

/* ---------- what each page holds, from the game's own data ---------- */
const signed = () => !!(G.signedIn && G.signedIn());
/* a skill's title (lvl 10) is a title and not a badge, so Badges leaves them out */
function skillTitleItems() { const mine = new Set(skillTitles()), eq = G.titleId ? G.titleId() : 'rookie';
  return Object.entries(SKILL_TITLES).map(([id, [name, r]]) => { const own = mine.has(id), how = skillHow('title', id); return { key: id, id, name, r, own, sk: 1, eq: own && id === eq && signed(), ic: '', sub: own ? cap(RNM[r]) : how, how: own ? 'Earned: ' + how : how, need: how }; }); }
const badgeOnly = D => badgeItems(D).filter(y => !y.sk);
function badgeItems(D) {
  const eq = G.titleId ? G.titleId() : 'rookie', ids = [...D.I.got.map(x => x[0]), ...D.I.left];
  return ids.map(id => { const own = D.I.got.some(x => x[0] === id), r = D.I.rar(id), how = D.I.how(id), pr = !own && G.badgeProg ? G.badgeProg(id) : '';
    return { key: id, id, name: D.I.name(id), r, own, eq: own && id === eq && signed(), ic: D.I.icon(id), sub: own ? cap(RNM[r]) : how, how: own ? 'Earned: ' + how : how + (pr ? ' · ' + pr : '') }; })
    .concat(champBadges().map(b => ({ key: b.id, id: b.title, name: b.name, r: b.r, own: b.own, eq: b.own && b.title === eq && signed(), ic: `<svg viewBox="0 0 512 512"><path d="${GI.trophy}"/></svg>`, sub: b.own ? cap(RNM[b.r]) : b.how, how: b.own ? 'Earned: ' + b.how : b.how, need: b.how })), skillTitleItems());
}
const PSPEC = {
  sleeves: { title: 'Sleeves', w: 200, h: 300, cw: 6, cm: 3, zw: 1, draw: drawSleeve,
    items: () => { const cur = equipped('sleeve') || null, have = tix().toLocaleString('en-US');
      return [...Object.keys(SLEEVES), null].map(id => ({ key: id || 'none', id, name: id ? SLEEVES[id] : 'Normal back', own: true, eq: (id || null) === cur, sub: id ? 'Bronze frame' : 'Standard back', how: id ? 'Starter sleeve: every player has it' : 'The card back every player starts with' }))
        .concat(Object.entries(self.__lrGx ? GX_SLEEVES : {}).map(([id, [name]]) => { const own = ownHas('sleeve', id); return { key: id, id, name, own, gx: 1, eq: own && id === cur, sub: own ? 'Gauntlet' : 'Locked', how: 'Won in the Gauntlet' }; }))
        .concat(Object.entries(SK_SLEEVES).map(([id, [name, r]]) => { const own = ownHas('sleeve', id), how = skillHow('sleeve', id); return { key: id, id, name, own, set: 'Skills', r, eq: own && id === cur, sub: own ? cap(RNM[r]) : how, how }; }))
        .concat(self.LR_198 ? Object.entries(SET_SLEEVES).map(([id, [name, set, r]]) => { const own = ownHas('sleeve', id), cost = sleevePrice(id); return { key: id, id, name, own, set, r, cost, eq: own && id === cur, sub: own ? cap(RNM[r]) : cost ? cost + ' tickets' : cap(RNM[r]), how: own ? 'You own this sleeve' : cost ? `${cost} tickets · you have ${have}` : 'Rare random drop after a duel' }; }) : []); },
    group: self.LR_198 ? it => it.set || (it.gx ? 'Gauntlet' : 'Starter') : null,   // the Gauntlet's sleeves (v1.96), locked until won; none on live until the Gauntlet ships (Zack, 2026-12-15: "there is gauntlet stuff in the game already")
    det: it => { const buying = PG.buy === it.id, short = it.cost - tix(); return it.set && !it.own && it.cost ? ({ kick: 'SLEEVE · ' + RNM[it.r], rc: slvCol(it.r), name: it.name, line: 'Shows on the back of every card in your Deck.', ic: 'ticket',
        btn: PG.busy ? 'Buying...' : short > 0 ? `Need ${short} more` : buying ? `Use ${it.cost} tickets` : `Buy: ${it.cost} tickets`, off: PG.busy || short > 0, alt: buying ? 'Cancel' : 'Preview', altIc: buying ? 'x' : 'eye' })
      : it.set ? ({ kick: 'SLEEVE · ' + RNM[it.r], rc: slvCol(it.r), name: it.name, line: 'Shows on the back of every card in your Deck.', btn: !it.own ? 'Locked' : it.eq ? 'Equipped' : 'Equip sleeve', off: !it.own || it.eq, alt: 'Preview' })
      : it.gx ? ({ kick: 'SLEEVE · GAUNTLET', rc: '#ffc54a', name: it.name + ' sleeve', line: it.own ? 'Won in the Gauntlet. Shows on the back of every card in your Deck.' : 'Win it in the Gauntlet to use it.', btn: !it.own ? 'Locked' : it.eq ? 'Equipped' : 'Equip sleeve', off: !it.own || it.eq, alt: 'Preview' })
      : ({ kick: 'SLEEVE · COMMON', rc: '#d9cbb4', name: it.id ? it.name + ' sleeve' : it.name, line: it.id ? 'Thick bronze frame. Shows on the back of every card in your Deck.' : 'The standard card back. Shows on every card in your Deck.', btn: it.eq ? 'Equipped' : 'Equip sleeve', off: it.eq, alt: 'Preview' }); } },
  titles: { title: 'Titles', w: 290, h: 150, cw: 5, cm: 2, zw: .86, bayTop: 34, draw: drawTitle, items: badgeItems,
    det: it => ({ kick: 'TITLE · ' + RNM[it.r], rc: RCOLX[it.r], name: it.name, line: 'Shows under your name on the leaderboards, in online duels and on your profile.',
      btn: !it.own ? 'Locked' : !signed() ? 'Sign in to use titles' : it.eq ? 'Showing now' : 'Equip title', off: !it.own || (signed() && it.eq) }) },
  badges: { title: 'Badges', w: 150, h: 150, cw: 6, cm: 3, zw: 1.12, bg: 'felt', draw: drawBadge, items: badgeOnly,
    det: it => ({ kick: 'BADGE · ' + RNM[it.r], rc: RCOLX[it.r], name: it.name, line: 'Each badge you earn unlocks the title of the same name, shown under your name.',
      btn: !it.own ? 'Locked' : !signed() ? 'Sign in to use titles' : it.eq ? 'Its title is showing' : 'Use its title', off: !it.own || (signed() && it.eq) }) },
  rewards: { title: 'Rewards', w: 200, h: 240, cw: 5, cm: 3, zw: 1.22, bg: 'cab', draw: drawReward,
    items: D => { const met = ['b', 'b', 's', 'l', 'l', 'm'], top = D.reached[D.reached.length - 1][0];
      return D.ranks.map(([n, from, k]) => { const own = D.me.level >= from;
        return { key: n, id: n, name: n, met: met[k], own, eq: n === top, sub: own ? 'Rank trophy' : 'Reach level ' + from, how: from === 1 ? 'Earned: every player starts here' : own ? 'Earned: reached level ' + from : 'Reach level ' + from, from }; }); },
    det: it => ({ kick: 'RANK TROPHY', rc: '#ffcf3f', name: it.name, line: 'Your rank shows on your frame in Ranks, online duels and your profile.', btn: 'See Ranks' }) },
};
const tix = () => self.lrCards?.wallet?.()?.tickets || 0;
let PG = null;   // the page open: { k, sel, f } (f: all | own | lk, web only)
function openPage(k) { self.lrStep?.(); PG = { g: null, vm: 'close', k, sel: null, f: 'all' }; if (k === 'cards') { const at = PG; self.lrPlayer?.loadMine?.().then(() => { if (PG === at) { if (!at.buy) at.sel = null; paint(); } }); } if (k === 'coins' || k === 'boxes') { const at = PG; askOnline(() => { if (PG === at) paint(); }); } const h = host(); if (h) h.scrollTop = 0; paint(); const pg = PG; self.lrSeasonLoad?.().then(() => { if (PG === pg && !PG.sel0) { PG.sel0 = 1; PG.g = null; PG.sel = null; paint(); } }); }

/* from a notice (js/coin-box.js): Collection, on the page the new items are on */
self.lrCollGo = k => { G.S?.play?.('open'); G.show('coll'); if (k) self.lrPass?.(); if (k) setTimeout(() => openPage(k), 60); };
/* 1.98: the new pages (js/collection-view.js). The live game keeps the shelf pages below until 1.98 ships. */
const isNew = () => !!(self.LR_198 && PG && PAGES[PG.k]);
const VIEW = { things: k => k === 'cards' ? cardItems() : thingItems(k === 'coins' ? 'coin' : 'box'), tix: () => tix(), sleeves: () => PSPEC.sleeves.items(data()), me: () => data().me, signed, pin, plaque: (y, gray) => plaque(esc(y.name), y.r, { gray }), trophy: drawReward, get defs() { return PGDEFS; }, board: () => G.collBoards ? G.collBoards().cur : 'rewind', seasonNow: () => self.lrSeasonNow?.() || null, seasons: kind => self.lrSeasons ? self.lrSeasons(kind, kind === 'board' ? G.collBoards().sea : equipped('sleeve')) : [], boards: () => G.collBoards().items(), board1: (id, small) => G.collBoards().img(id, small), rewards: () => PSPEC.rewards.items(data()),
  badges: () => { const D = data(); return badgeItems(D).map(y => ({ ...y, need: y.need || D.I.how(y.id), prog: y.own || !G.badgeProg ? '' : G.badgeProg(y.id), pct: y.own || !G.badgePct ? 0 : G.badgePct(y.id) })); } };
/* the header says Collection on every page (Zack, 2027-01-01: "stop changing the header every time someone changes a tab ... make that say collection persistently"); the menu marks
   the open page on computers, and phones, which have no menu, name it in the small line under the title */
function paintView(h, old) {
  const m = CM(), [title, draw] = PAGES[PG.k], key = PG.k + PG.g + PG.f, same = old && old.key === key;
  h.classList.remove('pgscr'); h.innerHTML = `<div class="cxHome colx"><header class="tbHold"></header>${self.lrBar({ title: 'Collection', sub: PG.k === 'rewards' ? 'Rank rewards' : title, back: 'data-k="pgback"', key: 'tickets' })}</div>`;
  shutPop(); const el = document.createElement('div'); el.className = 'vw colpd' + (m && seasonOf(VIEW, PG) ? ' vwsea' : ''); el.innerHTML = draw(VIEW, PG, m); el.dataset.key = PG.k + PG.g + PG.f; h.parentElement.append(el); side(h.parentElement, PG.k);
  if (m) {   // the room between the top bar and the tab bar, in the screen's own units
    const S = h.parentElement.getBoundingClientRect(), z = S.width / h.parentElement.offsetWidth || 1, bar = h.querySelector('.tbar').getBoundingClientRect(), tabs = document.querySelector('#mTabs')?.getBoundingClientRect();
    el.style.top = (bar.bottom - S.top) / z + 'px'; el.style.bottom = (tabs && tabs.height ? S.bottom - tabs.top : 0) / z + 'px';
  }
  for (const e of el.querySelectorAll('[data-keep]')) { const was = old?.at[e.dataset.keep]; if (was && (same || e.dataset.keep !== 'grid')) { e.scrollTop = was[0]; e.scrollLeft = was[1]; } }
  if (!same) {   // a newly opened set: bring its name and the picked item into view
    const g = el.querySelector('[data-keep=grid]'), p = g?.querySelector('[data-pi].on'); if (p && PG.g && p.offsetTop + p.offsetHeight > g.scrollTop + g.clientHeight) g.scrollTop = p.offsetTop - 14;
  }
  lazyPics(el); self.lrBarSync?.();
}
async function viewAct(t) {
  const d = t.dataset, snd = n => G.S && G.S.play && G.S.play(n), go = o => { snd('click'); Object.assign(PG, { buy: null }, o); paint(); };
  if (PG.busy) return;
  if (d.rw != null) return bigRank(VIEW.rewards()[+d.rw]);
  if (d.big != null || (d.pi === PG.sel && d.pi != null && isThing(PG.k))) return PG.k === 'boards' ? boardLook() : bigLook();
  if (d.grp != null) return CM() ? pickGroup() : drop(t, 'grp');
  if (d.ds != null || d.fl != null) return drop(t, d.ds != null ? 'ds' : 'fl');
  if (d.pi != null) { if (PG.sel === d.pi) return; snd('select'); PG.sel = d.pi; PG.buy = null; return paint(); }
  const sea = seasonOf(VIEW, PG);
  if (d.srk != null && sea) { if (sea.rk === +d.srk) return; snd('select'); PG.rk = { ...PG.rk, [sea.season]: +d.srk }; return paint(); }
  if (d.vm) return go({ vm: d.vm });
  if (t.hasAttribute('data-cx')) return go({});
  if (sea && t.hasAttribute('data-pe')) { snd('click'); if (PG.k === 'sleeves') equip('sleeve', sea.id); else if (PG.k === 'boards') G.collBoards().use(sea.id); else if (!signed()) return G.signIn && G.signIn(); else await self.lrSeasonTitle(sea.id); return paint(); }
  if (PG.k === 'boards') {
    if (!t.hasAttribute('data-pe')) return; const B = G.collBoards(), x = B.items().find(q => q.key === PG.sel), pg = PG; if (!x || x.eq) return;
    if (!x.own) {   // the first tap asks, the second buys
      if (!x.cost || tix() < x.cost) return; snd('click'); if (PG.buy !== x.id) { PG.buy = x.id; return paint(); }
      pg.busy = true; paint(); let ok = false; try { ok = await self.lrCards.buyBoard(x.id); } catch (e) {}
      pg.busy = false; pg.buy = null; if (PG !== pg) return; if (!ok) G.toast && G.toast("Couldn't buy the board. Your tickets are unchanged."); return paint();
    }
    B.use(x.id); return paint();
  }
  if (PG.k === 'cards') {
    if (!t.hasAttribute('data-pe')) return; const x = cardItems().find(q => q.key === PG.sel), pg = PG; if (!x || x.eq) return;
    if (!signed()) return G.signIn && G.signIn();   // your card is on your profile
    if (!x.own) {   // the first tap asks, the second buys
      if (!x.cost || tix() < x.cost) return; snd('click'); if (PG.buy !== x.id) { PG.buy = x.id; return paint(); }
      pg.busy = true; paint(); let ok = false; try { ok = await self.lrCards.buyCard(x.id); } catch (e) {}
      pg.busy = false; pg.buy = null; if (PG !== pg) return; if (!ok) G.toast && G.toast("Couldn't buy the card. Your tickets are unchanged."); return paint();
    }
    pg.busy = true; const ok = await self.lrPlayer.useCard(x.id); pg.busy = false; if (ok) snd('confirm'); if (PG === pg) paint(); return;
  }
  if (PG.k === 'coins' || PG.k === 'boxes') { if (!t.hasAttribute('data-pe')) return; const x = VIEW.things(PG.k).find(q => q.key === PG.sel); if (!x || !x.own || x.eq) return; snd('confirm'); equip(PG.k === 'coins' ? 'coin' : 'box', x.id === 'gold' || x.id === 'black' ? null : x.id); return paint(); }
  const it = sea ? { ...sea, name: `${sea.name} sleeve` } : PG.k === 'sleeves' ? VIEW.sleeves().find(x => x.key === PG.sel) : null;
  if (t.hasAttribute('data-pv')) return duelSheet(it);
  if (PG.k === 'rewards') { snd('click'); return G.show('ranks'); }
  pageAct(t);
}
/* computers: a dropdown over the grid. kind: 'grp' (the groups), 'ds' (a sleeve's set) or 'fl' (All, Owned and the like) */
let shutPop = () => {};
function drop(t, kind) {
  const open = t.getAttribute('aria-expanded') === 'true'; shutPop(); if (open) return;
  G.S?.play?.('click'); const vw = t.closest('.vw'), pan = t.closest('.pan'), p = document.createElement('div');
  p.className = 'gpop'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', t.querySelector('small').textContent); p.innerHTML = dropRows(VIEW, PG, kind);
  const x = pan.offsetLeft + t.offsetLeft, y = pan.offsetTop + t.offsetTop + t.offsetHeight + 6 - pan.scrollTop; p.style.left = x + 'px'; p.style.top = y + 'px'; p.style.maxHeight = pan.offsetTop + pan.offsetHeight - y - 12 + 'px';
  vw.append(p); p.style.left = Math.min(x, pan.offsetLeft + pan.offsetWidth - p.offsetWidth - 16) + 'px'; t.setAttribute('aria-expanded', 'true'); const list = () => [...p.querySelectorAll('button')]; (p.querySelector('[aria-pressed=true]') || list()[0])?.focus({ preventScroll: true });
  const out = e => { if (!p.contains(e.target) && !t.contains(e.target)) shutPop(); }, key = e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); shutPop(); t.focus({ preventScroll: true }); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); e.stopImmediatePropagation(); const L = list(), i = L.indexOf(document.activeElement); L[(i + (e.key === 'ArrowDown' ? 1 : -1) + L.length) % L.length].focus(); } };
  const gone = () => shutPop();
  shutPop = () => { shutPop = () => {}; document.removeEventListener('pointerdown', out, true); document.removeEventListener('keydown', key, true); removeEventListener('lr:show', gone); p.remove(); t.setAttribute('aria-expanded', 'false'); };
  document.addEventListener('pointerdown', out, true); document.addEventListener('keydown', key, true); addEventListener('lr:show', gone);
  p.onclick = e => { e.stopPropagation(); const b = e.target.closest('[data-v]'); if (!b) return; shutPop(); if (b.getAttribute('aria-pressed') === 'true') return t.focus({ preventScroll: true });
    G.S?.play?.('click'); Object.assign(PG, { buy: null }, kind === 'fl' ? { f: b.dataset.v } : kind === 'ds' ? { s: b.dataset.v || null, sel: null } : { g: +b.dataset.v, sel: null }); paint(); document.querySelector(`#s-coll .vw [data-${kind}]`)?.focus({ preventScroll: true }); };
}
/* a board on the whole screen, as it looks in a duel. Arrows or a swipe go to the next one in the open set; phones: a tap on the picture hides the buttons */
function boardLook() {
  const L = groupsOf(VIEW, 'boards', PG), g = L[PG.g] || L[0], stage = document.querySelector('#stage'), m = CM(), p = document.createElement('div'); let at = Math.max(0, g.it.findIndex(x => x.key === PG.sel)), x0 = null, moved = false;
  G.S?.play?.('open'); p.className = 'bdFull'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-modal', 'true'); p.setAttribute('aria-label', 'Board, full screen');
  p.innerHTML = `<img alt=""><button type="button" class="bfx" aria-label="Back">${cIc(m ? 'back' : 'x')}</button><div class="bfn">${g.it.length > 1 ? `<button type="button" data-st="-1" aria-label="Previous board">${cIc('back')}</button>` : ''}<b aria-live="polite"></b>${g.it.length > 1 ? `<button type="button" data-st="1" aria-label="Next board">${cIc('next')}</button>` : ''}</div>`;
  const img = p.querySelector('img'), draw = () => { const x = g.it[at]; img.onerror = () => { img.onerror = null; img.src = VIEW.board1(x.id, 1); }; img.src = VIEW.board1(x.id); img.alt = x.name; p.querySelector('b').textContent = x.name; for (const s of [-1, 1]) new Image().src = VIEW.board1(g.it[(at + s + g.it.length) % g.it.length].id); };
  const step = n => { if (g.it.length < 2) return; G.S?.play?.('hover'); at = (at + n + g.it.length) % g.it.length; draw(); };
  const done = () => { document.removeEventListener('keydown', key, true); removeEventListener('lr:show', done); p.remove(); if (PG?.k === 'boards' && PG.sel !== g.it[at].key) { PG.sel = g.it[at].key; PG.buy = null; paint(); } document.querySelector('#s-coll .vw [data-big]')?.focus({ preventScroll: true }); };
  const key = e => { e.stopImmediatePropagation(); if (e.key === 'Escape') { e.preventDefault(); done(); } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); step(e.key === 'ArrowLeft' ? -1 : 1); } else if (e.key === 'Tab') { e.preventDefault(); const B = [...p.querySelectorAll('button')]; B[(B.indexOf(document.activeElement) + (e.shiftKey ? -1 : 1) + B.length) % B.length].focus(); } };
  p.onpointerdown = e => { x0 = [e.clientX, e.clientY]; moved = false; }; p.onpointerup = e => { if (!x0) return; const dx = e.clientX - x0[0], dy = e.clientY - x0[1]; x0 = null; if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { moved = true; step(dx < 0 ? 1 : -1); } }; p.onpointercancel = () => { x0 = null; };
  p.onclick = e => { e.stopPropagation(); if (moved) { moved = false; return; } if (e.target.closest('.bfx')) return done(); const s = e.target.closest('[data-st]'); if (s) return step(+s.dataset.st); if (!e.target.closest('.bfn')) m ? p.classList.toggle('bare') : done(); };
  document.addEventListener('keydown', key, true); addEventListener('lr:show', done); stage.append(p); draw(); p.querySelector('.bfx').focus({ preventScroll: true });
}
// phones: every group of sleeves or titles, in a sheet
function pickGroup() {
  G.S?.play?.('open');
  const stage = document.querySelector('#stage'), title = PAGES[PG.k][0], v = document.createElement('div'), p = document.createElement('div');
  v.className = 'veil'; v.style.zIndex = 69; p.className = 'gsheet'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-modal', 'true'); p.setAttribute('aria-label', title);
  p.innerHTML = groupSheet(title, groupsOf(VIEW, PG.k, PG), PG.g);
  const done = () => { document.removeEventListener('keydown', key, true); removeEventListener('lr:show', done); v.remove(); p.remove(); };
  const key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); done(); } };
  document.addEventListener('keydown', key, true); addEventListener('lr:show', done); v.onclick = done;
  p.onclick = e => { const o = e.target.closest('[data-op]'); if (o) { G.S?.play?.('click'); const i = +o.dataset.op, was = o.getAttribute('aria-expanded') === 'true', q = document.createElement('div'); q.innerHTML = groupSheet(title, groupsOf(VIEW, PG.k, PG), PG.g, was ? -1 : i); p.querySelector('.gsGrid').replaceWith(q.querySelector('.gsGrid')); if (!e.detail) p.querySelector(`[data-op="${i}"]`)?.focus({ preventScroll: true }); return; }   // keyboard: stay on the rarity
    const b = e.target.closest('[data-g]'); if (!b) return; done(); if (+b.dataset.g === PG.g) return; G.S?.play?.('click'); Object.assign(PG, { g: +b.dataset.g, sel: null, buy: null }); paint(); };
  stage.append(v, p); G.phoneSheet?.(p, done);
}
// the coin or box you picked, large (Zack, 2026-12-31: "click the coin/deck box and view it enlarged"): press the big picture, or the picked one again
function bigLook() {
  const coin = PG.k === 'coins', card = PG.k === 'cards', x = VIEW.things(PG.k).find(q => q.key === PG.sel); if (!x) return;
  bigView(x.name, coin ? `<img src="${coinUrl(x.id, 0, 1)}" alt=""><img src="${coinUrl(x.id, 1, 1)}" alt="">` : card ? self.lrPlayer.cardIn(CM() ? 300 : 560, x.id) : `<img src="${boxUrl(x.id, 'xl')}" alt="">`, '', coin ? ' cn' : '');
}
// a rank reward in its own window: the tablet in a lit alcove of its tier's stone, and what it takes (Zack, 2027-01-01: "put like a little window or something
// behind them. With like a close button ... these are pretty big grind achievements")
const TIER = [1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7, 7, 8, 8];   // assets/tablets/bg-<tier>.webp, one per tablet shape
const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
function bigRank(y) {
  const lv = data().me.level || 1, left = y.from - lv, src = tabletUrl(y, 1);
  const pic = `<div class="rkS"><img class="rkB" src="assets/tablets/bg-${TIER[RANKS.findIndex(([n]) => n === y.id)]}.webp?v=${TABLET_V}" alt=""><div class="rkT"><img src="${src}" alt="">${y.own ? `<i style="-webkit-mask-image:url(${src});mask-image:url(${src})"></i>` : ''}</div></div>`;
  const line = y.own ? `<span class="rkY">${CHECK}<span>${y.from === 1 ? 'Where everyone starts' : 'Reached at level ' + y.from}</span></span>`
    : `<span>Reach level ${y.from} to unlock it</span><i class="rkP"><i style="width:${Math.max(2, 100 * lv / y.from)}%"></i></i><small class="rkL"><span>Level ${lv}</span><span>${left === 1 ? '1 level to go' : `${left} levels to go`}</span></small>`;
  bigView(y.name, pic, line, ' rk');
}
function bigView(name, pic, line, cls) {
  G.S?.play?.('open');
  const was = document.activeElement, stage = document.querySelector('#stage'), v = document.createElement('div'), p = document.createElement('div'); v.className = 'veil bigv'; v.style.zIndex = 69; p.className = 'bigl' + cls; p.setAttribute('role', 'dialog'); p.setAttribute('aria-modal', 'true'); p.setAttribute('aria-label', name);
  const win = cls === ' rk';   // a window of its own: a press inside it doesn't close it
  p.innerHTML = `${win ? '<div class="rkW">' : ''}<div class="bgp">${pic}</div><b>${esc(name)}</b>${line ? `<p class="bgh">${line}</p>` : ''}<button type="button" class="bgx" aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button>${win ? '</div>' : ''}`;
  const done = () => { document.removeEventListener('keydown', key, true); removeEventListener('lr:show', done); v.remove(); p.remove(); was?.isConnected && was.focus({ preventScroll: true }); };
  const key = e => { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); done(); } };
  document.addEventListener('keydown', key, true); addEventListener('lr:show', done); v.onclick = done; p.onclick = e => { if (!win || !e.target.closest('.rkW') || e.target.closest('.bgx')) done(); }; stage.append(v, p); p.querySelector('.bgx').focus({ preventScroll: true });
}
// phones: the sleeve on your own board, in a sheet
function duelSheet(it) {
  G.S && G.S.play && G.S.play('open');
  const stage = document.querySelector('#stage'), v = document.createElement('div'); v.className = 'veil'; v.style.zIndex = 69; const p = document.createElement('div'); p.className = 'pn dlg askd slDuel'; p.style.zIndex = 70;
  p.innerHTML = `<h3 class="askq">${esc(it.name)}</h3><div class="sdBox" style="position:relative;overflow:hidden;border-radius:12px;aspect-ratio:536/560;width:min(100%,calc((100vh - 240px) * .957));margin:12px auto 14px">${inDuel(it.id, VIEW.board())}</div><div class="btns"><button class="gb pri" data-y>Close<span class="shine"></span></button></div>`;
  const done = () => { document.removeEventListener('keydown', key, true); v.remove(); p.remove(); };
  const key = e => { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); done(); } };
  document.addEventListener('keydown', key, true); v.onclick = done; p.onclick = e => { if (e.target.closest('[data-y]')) done(); };
  stage.append(v, p); if (G.MOBILE && G.phoneSheet) G.phoneSheet(p, done); const b = p.querySelector('.sdBox'); b.firstElementChild.style.transform = `scale(${b.clientWidth / 536})`;
}

function paintPage(h) {
  const m = CM(), S = PSPEC[PG.k], T = S.title, D = data(), all = S.items(D);
  const items = PG.f === 'own' ? all.filter(i => i.own) : PG.f === 'lk' ? all.filter(i => !i.own) : all;
  const sel = all.find(i => i.key === PG.sel) || all.find(i => i.eq) || all[0]; PG.sel = sel.key;
  const count = `${all.filter(i => i.own).length} / ${all.length} OWNED`, sc = h.scrollTop;
  const fk = (f, l) => `<div class="k sm${PG.f === f ? ' o' : ''}" data-pf="${f}">${l}</div>`;
  const hd = m ? `<div class="mh"><span class="ttl">${T}</span></div><div class="k sm ic" data-k="pgback" style="position:absolute;left:14px;top:10px" aria-label="Back">${cIc('back')}</div>
      <div class="kick" style="position:absolute;left:16px;top:70px"><span data-k="pgback" role="button">COLLECTION</span> · ${T.toUpperCase()}</div><div class="chip" style="position:absolute;right:16px;top:62px;height:30px;font-size:11px">${count}</div>`
    : `<div class="k" data-k="pgback" style="position:absolute;left:40px;top:34px">${cIc('back')}Back</div><div style="position:absolute;left:190px;top:28px"><div class="kick"><span data-home role="button">HOME</span> · <span data-k="pgback" role="button">COLLECTION</span> · ${T.toUpperCase()}</div><div class="ttl">${T}</div></div>
      <div style="position:absolute;right:40px;top:34px;display:flex;gap:12px;align-items:center"><div class="chip" style="height:50px;font-size:15px">${count}</div>${fk('all', 'All')}${fk('own', 'Owned')}${fk('lk', 'Locked')}</div>`;
  const cols = m ? S.cm : S.cw, L = m ? 10 : 50, W = m ? 370 : 1330, top = m ? 116 : 150;
  const slotW = W / cols, z = m ? Math.min((slotW - 8) / S.w, 1) : S.zw, bw = S.w * z, bh = S.h * z;
  const ph = m ? 9 : 14, lh = m ? 32 : 44, gap = m ? 16 : 30, bt = (S.bayTop || 14) * (m ? .6 : 1), rowH = bt + bh + ph + lh + gap, hh = m ? 34 : 58;
  // grouped pages (Sleeves, 1.98): each set starts a new row under its own name; every other page is one group with no name
  const groups = []; if (S.group) for (const it of items) { const n = S.group(it), g = groups.at(-1); if (g && g.name === n) g.items.push(it); else groups.push({ name: n, items: [it] }); } else groups.push({ items });
  const rowY = [], at = new Map(); let y0g = top;
  for (const g of groups) { if (g.name) { g.y = y0g; y0g += hh; } g.items.forEach((it, i) => { if (i % cols === 0) { rowY.push(y0g); y0g += rowH; } at.set(it, [i % cols, rowY.at(-1)]); }); }
  if (!rowY.length) { rowY.push(top); y0g = top + rowH; } const span = y0g - top;
  const sheetH = 262, tabs = m ? (document.querySelector('#mTabs')?.offsetHeight || 0) : 0, need = top + span + (m ? sheetH + tabs + 10 : 40);
  let out = `<div class="colx" style="height:${Math.max(h.clientHeight, need)}px;bottom:auto"><div class="bg"></div>${PGDEFS}${hd}`;
  const box = `${P(L - (m ? 6 : 16), top - (m ? 8 : 16), W + (m ? 12 : 32), span + (m ? 8 : 24))}`;
  if (S.bg === 'felt') out += `<div style="position:absolute;${box};border-radius:10px;border:${m ? 7 : 14}px solid #5a3116;box-shadow:inset 0 0 0 2px #2a1608,inset 0 12px 30px rgba(0,0,0,.6),0 14px 30px rgba(0,0,0,.6);background:radial-gradient(rgba(255,255,255,.035) 1px,transparent 1.4px) 0 0/5px 5px,radial-gradient(120% 90% at 50% 20%,#2f5a3e,#163322 70%,#0f2418)"><div style="position:absolute;inset:0;background:linear-gradient(115deg,rgba(255,255,255,0) 30%,rgba(255,255,255,.06) 40%,rgba(255,255,255,0) 50%)"></div></div>`;
  if (S.bg === 'cab') out += `<div style="position:absolute;${box};border-radius:12px 12px 6px 6px;border:${m ? 8 : 16}px solid #4a2810;box-shadow:inset 0 0 0 2px #2a1608,inset 0 0 50px rgba(0,0,0,.8),0 14px 30px rgba(0,0,0,.6);background:linear-gradient(#24170e,#100906)"><div style="position:absolute;left:0;right:0;top:0;height:${m ? 4 : 6}px;background:linear-gradient(90deg,transparent,#ffe9b0,transparent);box-shadow:0 0 30px 10px rgba(255,220,150,.18)"></div></div>`;
  for (const g of groups) if (g.name) out += `<div class="pg-gh" style="${P(L, g.y, W, hh)}"><b>${esc(g.name)}</b>${g.items[0].r ? `<i style="background:${g.items[0].set ? slvCol(g.items[0].r) : RCOLX[g.items[0].r]}">${RNM[g.items[0].r]}</i>` : ''}<span>${all.filter(i => S.group(i) === g.name && i.own).length} / ${all.filter(i => S.group(i) === g.name).length}</span></div>`;
  for (const ry of rowY) {
    if (!S.bg) out += `<div class="pg-bay" style="${P(L, ry, W, bt + bh)}"></div><div class="pg-pl" style="${P(L - 4, ry + bt + bh, W + 8, ph)}"></div>`;
    if (S.bg === 'cab') out += `<div style="position:absolute;${P(L, ry + bt + bh, W, ph)};background:linear-gradient(rgba(220,240,255,.5),rgba(180,210,230,.12));border-top:2px solid rgba(255,255,255,.75);box-shadow:0 8px 14px rgba(0,0,0,.5)"></div>`;
  }
  if (!items.length) out += `<div class="pg-lb" style="${P(L, top + 40, W)}"><b>${PG.f === 'own' ? 'Nothing earned here yet' : 'Nothing locked: you have them all'}</b></div>`;
  items.forEach(it => {
    const [c, ry] = at.get(it), sx = L + c * slotW + (slotW - bw) / 2, sy = ry + (S.bayTop || 14) * (m ? .6 : 1);
    out += `<div class="pg-o" data-pi="${esc(it.key)}" style="zoom:${z};${P(sx / z, sy / z, S.w, S.h)};cursor:pointer">${S.draw(it)}</div>`;
    const lb = S.bg === 'felt' ? `<div class="pg-card"><b>${esc(it.name)}</b><span>${it.own ? '' : lu('lock')}${esc(it.sub)}</span></div>` : `<b>${esc(it.name)}</b><span>${it.own ? '' : lu('lock')}${esc(it.sub)}</span>`;
    out += `<div class="pg-lb${it.own ? '' : ' lk'}" data-pi="${esc(it.key)}" style="${P(L + c * slotW + 3, sy + bh + ph + (m ? 4 : 8), slotW - 6)};cursor:pointer">${lb}</div>`;
    if (it === sel) out += `<div class="pg-sel" style="${P(L + c * slotW + 2, sy - (m ? 6 : 10), slotW - 4, bh + ph + lh + (m ? 12 : 22))}"></div>`;
  });
  h.classList.add('pgscr'); h.innerHTML = out + '</div>';
  h.scrollTop = sc; if (PG.k === 'sleeves') lazySleeves(h);
  // the detail: a side panel on the web, a bottom sheet with a grab line on phones; outside the scroller so it stays put
  const Dt = S.det(sel), dz = m ? Math.min(96 / S.w, 120 / S.h) : Math.min(380 / S.w, 330 / S.h);
  const art = `<div class="pg-o" style="zoom:${dz};left:50%;top:50%;width:${S.w}px;height:${S.h}px;margin-left:-${S.w / 2}px;margin-top:-${S.h / 2}px">${S.draw({ ...sel, eq: false, now: 1 })}</div>`;
  const btns = `<div class="k o big${Dt.off ? ' off' : ''}" data-pe style="flex:1${Dt.off ? ';opacity:.55;pointer-events:none' : ''}">${lu(Dt.ic || (Dt.off && !sel.own ? 'lock' : 'check'))}${Dt.btn}</div>${Dt.alt ? `<div class="k big" data-pv style="padding:0 ${m ? 14 : 22}px">${lu(Dt.altIc || 'eye')}${Dt.alt}</div>` : ''}`;
  const wrap = document.createElement('div'); wrap.className = 'skh colx colpd'; wrap.style.cssText = 'inset:auto;left:0;top:0;width:0;height:0;overflow:visible;z-index:45';
  if (m) wrap.innerHTML = `${PGDEFS}<div class="pg-sht" style="bottom:${tabs}px;height:${sheetH}px;width:390px"><div class="grab"></div>
      <div class="pg-dt" style="${P(14, 24, 112, 140)}"><div class="stg" style="width:112px;height:140px">${art}</div></div>
      <div class="pg-dt" style="${P(138, 26, 238)}"><span class="rk" style="background:${Dt.rc}">${Dt.kick}</span><div style="font:700 21px 'Space Grotesk';margin-top:6px">${esc(Dt.name)}</div><div style="font-size:12.5px;line-height:1.3;color:#d9ccb6;margin-top:4px">${Dt.line}</div><div style="font:700 10.5px 'Space Mono';color:${sel.own ? '#7fe08a' : '#c9b99f'};margin-top:5px">${esc(sel.how)}</div></div>
      <div class="pg-dt" style="${P(14, 186, 362)};display:flex;gap:10px">${btns}</div></div>`;
  else wrap.innerHTML = `${PGDEFS}<div class="pan pg-dt" style="${P(1410, 150, 460, 880)};padding:24px">
      <div class="stg" style="height:380px">${art}</div>
      <span class="rk" style="margin-top:22px;background:${Dt.rc}">${Dt.kick}</span>
      <div style="font:700 34px 'Space Grotesk';margin-top:8px">${esc(Dt.name)}</div>
      <div style="font-size:16px;line-height:1.4;color:#d9ccb6;margin-top:8px">${Dt.line}</div>
      <div class="hw" style="margin-top:18px">${lu(sel.own ? 'check' : 'lock')}<span>${esc(sel.how)}</span></div>
      <div style="position:absolute;left:24px;right:24px;bottom:24px;display:flex;gap:12px">${btns}</div></div>`;
  h.parentElement.appendChild(wrap);
  if (m) { const sh = wrap.querySelector('.pg-sht'); wrap.style.width = h.clientWidth + 'px'; wrap.style.height = h.parentElement.clientHeight + 'px'; wrap.style.pointerEvents = 'none'; sh.style.width = h.clientWidth + 'px'; sh.style.pointerEvents = 'auto';
    /* swipe the sheet down to tuck it away, leaving its grab line (Zack, 2026-12-14: "In collection can't swipe down on any of them"); tap the
       line or any item to bring it back */
    const DOWN = sheetH - 30, put = (y, anim) => { sh.style.transition = anim ? 'transform .22s cubic-bezier(.2,.8,.2,1)' : 'none'; sh.style.transform = `translateY(${y}px)`; };
    if (PG.down) put(DOWN, false);
    let y0 = null, dy = 0;
    sh.addEventListener('touchstart', e => { y0 = e.touches[0].clientY; dy = 0; }, { passive: true });
    sh.addEventListener('touchmove', e => { if (y0 == null) return; dy = e.touches[0].clientY - y0; const y = Math.max(0, Math.min(DOWN, (PG.down ? DOWN : 0) + dy)); if (e.cancelable) e.preventDefault(); put(y, false); }, { passive: false });
    sh.addEventListener('touchend', () => { if (y0 == null) return; y0 = null; if (Math.abs(dy) < 8) { if (PG.down) { PG.down = false; put(0, true); } return; } PG.down = PG.down ? dy < -40 ? false : true : dy > 50; put(PG.down ? DOWN : 0, true); });
    sh.querySelector('.grab').style.cssText += ';width:60px;margin-left:-30px;height:6px'; }
}
// a sleeve's picture loads when its row comes near the screen: 108 pictures never load at once (1.98)
let slIO = null;
function lazySleeves(h) { slIO?.disconnect(); slIO = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { const t = e.target; slIO.unobserve(t); seenSl.add(t.dataset.sl); t.style.backgroundImage = `url(${t.dataset.bg})`; } }, { root: h, rootMargin: '200px 0px' }); for (const t of h.querySelectorAll('[data-bg]')) slIO.observe(t); }
// Preview: the sleeve big, as it shows on your cards
function sleevePreview(id) {
  const stage = document.querySelector('#stage'), v = document.createElement('div'); v.className = 'veil'; v.style.zIndex = 69;
  const p = document.createElement('div'); p.style.cssText = `position:absolute;left:50%;top:50%;z-index:70;transform:translate(-50%,-50%);width:${CM() ? 220 : 340}px;aspect-ratio:421/614;border-radius:10px;background:center/cover url(${sleeveUrl(id)});box-shadow:0 20px 50px rgba(0,0,0,.7);cursor:pointer`;
  const done = () => { document.removeEventListener('keydown', key, true); v.remove(); p.remove(); };
  const key = e => { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); done(); } };
  document.addEventListener('keydown', key, true); v.onclick = p.onclick = done; stage.append(v, p);
}
async function pageAct(t) {
  const S = PSPEC[PG.k], it = S.items(data()).find(i => i.key === PG.sel);
  if (t.dataset.pi != null) { if (PG.sel !== t.dataset.pi || PG.down) { G.S && G.S.play && G.S.play('select'); PG.sel = t.dataset.pi; PG.buy = null; PG.down = false; paint(); } return; }
  if (t.dataset.pf) { G.S && G.S.play && G.S.play('click'); PG.f = t.dataset.pf; paint(); return; }
  if (t.hasAttribute('data-pv') && PG.buy) { G.S && G.S.play && G.S.play('click'); PG.buy = null; return paint(); }
  if (t.hasAttribute('data-pv')) { G.S && G.S.play && G.S.play('open'); return sleevePreview(it.id); }
  if (!t.hasAttribute('data-pe') || !it) return;
  G.S && G.S.play && G.S.play('click');
  if (PG.k === 'sleeves' && !it.own) {   // the first tap asks, the second buys
    if (!it.cost || PG.busy || tix() < it.cost) return;
    if (PG.buy !== it.id) { PG.buy = it.id; return paint(); }
    const pg = PG; pg.busy = true; paint(); let ok = false;
    try { ok = await self.lrCards.buySleeve(it.id); } catch (e) {}
    pg.busy = false; pg.buy = null; if (PG !== pg) return;
    if (!ok) G.toast && G.toast("Couldn't buy the sleeve. Your tickets are unchanged."); paint(); return;
  }
  if (PG.k === 'sleeves') { equip('sleeve', it.id); return paint(); }
  if (PG.k === 'rewards') return G.show('ranks');
  if (!it.own) return;
  if (!signed()) return G.signIn && G.signIn();
  if (await (G.titlePick ? G.titlePick(it.id) : false)) paint();
}

const PCSS = m => `
  .pg-o{position:absolute}
  .pg-o *{box-sizing:border-box}
  .pg-bay{position:absolute;border-radius:${m ? 8 : 12}px ${m ? 8 : 12}px 0 0;background:linear-gradient(#1a110b,#24160d 70%,#2c1a0e);box-shadow:inset 0 10px 24px rgba(0,0,0,.7),inset 0 -14px 20px rgba(0,0,0,.5)}
  .pg-pl{position:absolute;border-radius:3px;background:linear-gradient(#c27a3c,#8e4f22);box-shadow:inset 0 3px 0 #dd9656,0 ${m ? 5 : 8}px 0 #4a2710,0 ${m ? 12 : 20}px 22px rgba(0,0,0,.5)}
  .pg-lb{position:absolute;text-align:center;line-height:1.15}
  .pg-lb b{display:block;font:700 ${m ? 12 : 16}px 'Space Grotesk';white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .pg-lb span{display:flex;align-items:center;justify-content:center;gap:4px;margin-top:${m ? 2 : 4}px;font:700 ${m ? 8.5 : 11}px 'Space Mono';letter-spacing:${m ? 0 : '.06em'};color:#c9b99f;white-space:nowrap;overflow:hidden}
  .colx .pg-lb span svg{width:${m ? 10 : 13}px;height:${m ? 10 : 13}px;flex:none}
  .pg-lb.lk b{color:#9d8f7b}
  .pg-sel{position:absolute;border:3px solid #ff5b1f;border-radius:12px;box-shadow:0 0 0 3px rgba(255,91,31,.25),0 0 30px rgba(255,91,31,.35);pointer-events:none;z-index:4}
  .pg-eq{position:absolute;z-index:5;background:#ffd21f;color:#2a1c12;border:2px solid #2a1c12;border-radius:5px;font:700 ${m ? 9 : 12}px 'Space Mono';letter-spacing:.1em;padding:${m ? '2px 5px' : '3px 8px'};box-shadow:0 3px 0 rgba(0,0,0,.5);white-space:nowrap}
  .pg-lock{position:absolute;display:grid;place-items:center;border-radius:50%;background:rgba(20,13,9,.85);border:2px solid #6b5848;color:#e8dcc6}
  .pg-lock svg{width:55%!important;height:55%!important}
  /* sleeves in stands */
  .pg-sv .stb{position:absolute;left:18px;bottom:0;width:164px;height:24px;border-radius:4px;background:linear-gradient(rgba(255,255,255,.42),rgba(190,220,255,.12));border:1px solid rgba(255,255,255,.5);box-shadow:0 8px 12px rgba(0,0,0,.55),inset 0 2px 0 rgba(255,255,255,.6)}
  .pg-sv .stk{position:absolute;left:46px;bottom:14px;width:108px;height:110px;border-radius:3px;background:linear-gradient(90deg,rgba(255,255,255,.06),rgba(200,230,255,.22),rgba(255,255,255,.06));border:1px solid rgba(255,255,255,.3);transform:skewX(-6deg)}
  .pg-sv .sl{position:absolute;left:30px;bottom:18px;width:140px;height:204px;border-radius:7px;background:center/cover;border:2px solid rgba(0,0,0,.65);box-shadow:0 10px 16px rgba(0,0,0,.6)}
  .pg-sv .sl:after{content:'';position:absolute;inset:0;border-radius:5px;background:linear-gradient(115deg,rgba(255,255,255,0) 30%,rgba(255,255,255,.38) 44%,rgba(255,255,255,0) 58%)}
  .pg-sv .lip{position:absolute;left:24px;bottom:14px;width:152px;height:18px;border-radius:3px;background:linear-gradient(rgba(255,255,255,.35),rgba(255,255,255,.1));border:1px solid rgba(255,255,255,.45)}
  .pg-sv.nw.lk .sl{filter:brightness(.42) saturate(.6)!important}
  .pg-sv .sl[data-bg]:not([style]){background-color:#1c130d}
  .pg-gh{position:absolute;display:flex;align-items:center;gap:${m ? 8 : 14}px}
  .pg-gh b{font:700 ${m ? 16 : 24}px 'Space Grotesk';color:#fff1dc}
  .pg-gh i{font:700 ${m ? 9.5 : 12}px 'Space Mono';letter-spacing:.12em;padding:${m ? '1px 6px' : '3px 9px'};border-radius:4px;color:#16100c}
  .pg-gh span{font:700 ${m ? 10.5 : 13}px 'Space Mono';color:#c9b99f}
  .pg-sv.lk .sl{filter:grayscale(1) brightness(.32) contrast(1.2) blur(1.5px)}
  .pg-glow{position:absolute;left:-10px;right:-10px;top:-6px;height:100%;background:radial-gradient(60% 55% at 50% 40%,rgba(255,210,31,.35),transparent 70%);pointer-events:none}
  .pg-cone{position:absolute;left:50%;top:-20px;width:240px;margin-left:-120px;height:110%;background:linear-gradient(rgba(255,236,170,.28),rgba(255,236,170,0));clip-path:polygon(38% 0,62% 0,100% 100%,0 100%);pointer-events:none}
  /* plaques */
  .pg-pq .base{position:absolute;left:0;right:0;bottom:0;height:24px;border-radius:4px 4px 3px 3px;background:linear-gradient(#5a3116,#3a1e0c);box-shadow:inset 0 3px 0 #7d4722,0 8px 12px rgba(0,0,0,.55)}
  .pg-pq .plt{position:absolute;left:16px;right:16px;top:8px;bottom:26px;border-radius:7px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;transform:perspective(500px) rotateX(8deg);transform-origin:50% 100%}
  .pg-pq .plt .bev{position:absolute;inset:7px;border-radius:4px;box-shadow:inset 1px 1px 0 rgba(0,0,0,.35),inset -1px -1px 0 rgba(255,255,255,.55)}
  .pg-pq .plt .sh{position:absolute;inset:0;border-radius:7px;background:linear-gradient(120deg,rgba(255,255,255,0) 25%,rgba(255,255,255,.45) 38%,rgba(255,255,255,0) 50%);pointer-events:none}
  .pg-pq .plt i{position:absolute;width:9px;height:9px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#fff,#888 60%,#333);box-shadow:0 1px 1px rgba(0,0,0,.5)}
  .pg-pq .plt small{position:relative;font:700 10px 'Space Mono';letter-spacing:.22em;color:rgba(0,0,0,.6);text-shadow:0 1px 0 rgba(255,255,255,.5)}
  .pg-pq .plt b{position:relative;margin-top:3px;font:700 26px/1.05 'Space Grotesk';color:rgba(22,12,4,.9);text-shadow:0 1px 0 rgba(255,255,255,.7),0 -1px 0 rgba(0,0,0,.35);padding:0 14px}
  .pg-pq.lk .plt{filter:grayscale(1) brightness(.33)}
  .pg-pq.lit .plt{box-shadow:0 0 34px rgba(255,210,31,.7),0 10px 16px rgba(0,0,0,.5)}
  /* enamel pins */
  .pg-pn{filter:drop-shadow(0 6px 5px rgba(0,0,0,.6))}
  .pg-pn .rim,.pg-pn .en,.pg-pn .gl{position:absolute}
  .pg-pn .en{inset:11px;display:grid;place-items:center}
  .pg-pn .gl{inset:11px;background:linear-gradient(150deg,rgba(255,255,255,.55) 0%,rgba(255,255,255,.12) 32%,rgba(255,255,255,0) 50%);pointer-events:none}
  .colx .pg-pn .en svg{width:46%;height:46%;stroke-width:2.4;filter:drop-shadow(0 1px 0 rgba(0,0,0,.45))}
  .pg-pn .rib{position:absolute;top:-2px;width:30px;height:44px}
  .pg-pn.lk{filter:grayscale(1) brightness(.42) drop-shadow(0 6px 5px rgba(0,0,0,.6))}
  .pg-card{display:inline-block;background:#fbf4e4;color:#2a1c12;border-radius:4px;padding:${m ? '3px 6px' : '5px 10px'};box-shadow:0 3px 0 rgba(0,0,0,.45);max-width:100%}
  .pg-card b{color:#2a1c12!important}
  .pg-card span{color:#6b5848!important}
  .tabl{display:block;height:100%;aspect-ratio:3/4;flex:none;object-fit:contain}
  .tabl.lk{filter:grayscale(.75) brightness(.72)}
  .pg-rw.lk>*,.pg-rw.lk svg.tr{filter:grayscale(1) brightness(.3)}
  /* detail */
  .pg-dt{position:absolute;z-index:50}
  .pg-dt .stg{position:relative;overflow:hidden;border-radius:10px;background:radial-gradient(70% 70% at 50% 40%,#3a2616,#140c07 75%);box-shadow:inset 0 0 30px rgba(0,0,0,.8)}
  .pg-dt .rk{display:inline-block;font:700 ${m ? 10 : 12}px 'Space Mono';letter-spacing:.14em;padding:${m ? '2px 6px' : '3px 9px'};border-radius:4px;color:#16100c}
  .pg-dt .hw{display:flex;gap:10px;align-items:flex-start;background:#16100c;border:1px solid #4a3c31;border-radius:8px;padding:${m ? '8px 10px' : '12px 14px'};font-size:${m ? 12.5 : 15}px;line-height:1.3;color:#e8dcc6}
  .colx .pg-dt .hw svg{width:${m ? 16 : 20}px;height:${m ? 16 : 20}px;flex:none;color:#7fe08a}
  .pg-sht{position:absolute;left:0;right:0;z-index:50;border-radius:20px 20px 0 0;background:linear-gradient(#2c2017,#18110c);border-top:2px solid #5a3116;box-shadow:0 -12px 30px rgba(0,0,0,.6)}
  .pg-sht .grab{position:absolute;left:50%;top:8px;width:44px;height:5px;margin-left:-22px;border-radius:3px;background:#6b5848}
  .colx .k.big{height:${m ? 48 : 58}px;font-size:${m ? 16 : 19}px;justify-content:center}
  .colx .k svg{flex:none}
  `;
function plaque(name, r, o = {}) {
  const fs = name.length > 13 ? 21 : name.length > 10 ? 25 : 29;
  return `<div class="pg-pq${o.lk ? ' lk' : ''}${o.lit ? ' lit' : ''}" style="position:absolute;inset:0">${o.lit ? '<div class="pg-glow" style="top:-20px"></div>' : ''}<div class="base"></div>
    <div class="plt" style="background:${o.gray ? 'linear-gradient(160deg,#6f665d,#4a433c 45%,#5f564e)' : metG(r)};border:3px solid ${o.gray ? '#2c2723' : MET[r][3]}"><div class="bev"></div><i style="left:12px;top:12px"></i><i style="right:12px;top:12px"></i><i style="left:12px;bottom:12px"></i><i style="right:12px;bottom:12px"></i>
    <small>${RNM[r]}</small><b style="font-size:${fs}px">${name}</b><div class="sh"></div></div>${o.lk ? lockEl(40, 238, -6) : ''}${o.lit ? '<div class="pg-eq" style="right:6px;top:-10px">EQUIPPED</div>' : ''}</div>`;
}

const PGDEFS = `<svg width="0" height="0" style="position:absolute"><defs>
  <linearGradient id="pg-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff6c8"/><stop offset=".45" stop-color="#ffcf3f"/><stop offset=".7" stop-color="#b98200"/><stop offset="1" stop-color="#ffe58a"/></linearGradient>
  <linearGradient id="pg-silv" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#c9d0d6"/><stop offset=".7" stop-color="#6d7780"/><stop offset="1" stop-color="#e8edf0"/></linearGradient>
  <linearGradient id="pg-brz" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd9b0"/><stop offset=".45" stop-color="#c0773a"/><stop offset=".7" stop-color="#7a4418"/><stop offset="1" stop-color="#e0a070"/></linearGradient></defs></svg>`;

/* ---------- taps ---------- */
const SOON = {
  binders: ['Binders', 'Collect special finishes for your favorite cards and organize them in binders. Every base card stays free to play.'],
  challenges: ['Challenges', 'Earn new card finishes through daily and weekly challenges.'],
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
/* a tap on one item of the main page: its page, on that item */
function openItem(k, id) {
  G.S?.play?.('click'); openPage(k); if (!isNew()) return; const L = groupsOf(VIEW, PG.k, PG), at = L.findIndex(g => g.it.some(x => x.key === id)); if (at >= 0) { PG.g = at; PG.sel = id; PG.sel0 = 1; paint(); }
}
const toTop = () => { self.lrStep?.(); PG = null; const h = host(); if (h) h.scrollTop = 0; paint(); };   // the overview
function act(k) {
  if (k === 'top') { if (!PG) return; G.S?.play?.('click'); return toTop(); }
  if (PG && k === PG.k) return;
  G.S && G.S.play && G.S.play('click');
  if(k==='trade')return window.lrFriends?.tradeOpen?.();
  if(window.lrCards&&['owned','directory','packs','shop','binders'].includes(k))return window.lrCards.open(k);
  if (k === 'back') return self.lrBack('title');
  if (window.lrPrints && ['binders','cardpacks','cardtrade'].includes(k)) return window.lrPrints.open(k==='cardpacks'?'packs':k==='cardtrade'?'trade':'shelf',paint);
  if (artLab && k === 'binders') return openArt();
  if (SOON[k]) return soonInfo(k);
  if (k === 'pgback') return self.lrBack(toTop);
  if (PSPEC[k] || PAGES[k]) return openPage(k);
}

export function initCollection(g) {
  G = g;
  // for Back (js/game.js TRAIL): the page that was open, with what was picked and how far down it was
  const places = self.lrPlaces = self.lrPlaces || {}, grid = () => document.querySelector('#s-coll .vw [data-keep=grid]');
  places.coll = { get: () => PG ? { ...PG, busy: false, buy: null, y: grid()?.scrollTop || 0 } : '',
    go: was => { if (G.cur() !== 'coll') G.show('coll'); PG = was || null; paint(); const g = grid(); if (was && g) g.scrollTop = was.y; } };
  places.cards = { get: () => window.lrCards?.at?.() ?? null, go: k => { if (!['coll', 'cards', 'trade'].includes(G.cur())) G.show('coll'); window.lrCards.open(k); } };
  places.trade = { get: () => '', go: () => window.lrFriends.tradeOpen() };
  places.player = { get: () => self.lrPlayer?.state?.name || null, go: n => self.lrPlayer.open(n) };
  const h = host(); if (!h) return;
  h.parentElement.addEventListener('click', e => { if (!PG) { const t = e.target.closest('[data-k]'); if (t) t.dataset.to ? openItem(t.dataset.to, t.dataset.id) : act(t.dataset.k); return; }
    const t = e.target.closest('[data-k],[data-pi],[data-ds],[data-fl],[data-srk],[data-pv],[data-pe],[data-grp],[data-vm],[data-cx],[data-big],[data-rw]'); if (!t) return; if (t.dataset.k) return act(t.dataset.k); isNew() ? viewAct(t) : pageAct(t); });
  addEventListener('lr:show', e => { if (e.detail === 'coll') { PG = null; visit(); paint(); if (G.rewardsLoad) G.rewardsLoad(paint); } });
  G.champTitles = () => champBadges().filter(b => b.own).map(b => b.title).concat(skillTitles());   // for the title pickers (js/ranks.js, js/player.js)
  G.refreshCollection = () => { if(G.cur()==='coll')paint(); };
  addEventListener('lr:acct', () => paint());
  addEventListener('lr:collectionChanged', () => { if(!PG)paint(); });
  addEventListener('resize', () => { if (G.cur && G.cur() === 'coll') paint(); });
  if (/[?&]coll\b/.test(location.search)) setTimeout(() => { G.show('coll'); const k = (location.search.match(/[?&]coll=(\w+)/) || [])[1]; if (window.lrPrints && k==='binders') window.lrPrints.open(new URLSearchParams(location.search).get('tab') || 'shelf',paint); else if (artLab && k === 'binders') openArt(); else if (k && (PSPEC[k] || PAGES[k])) setTimeout(() => openPage(k), 400); }, 1800);   // testing: open the screen straight away
}
