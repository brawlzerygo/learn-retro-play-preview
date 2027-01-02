/* The Collection's Sleeves, Titles, Badges and Rewards pages (1.98). Drawn from the approved mock-up (play/mockups/collection-view/view.js, option A;
   Zack, 2026-12-22): a list of sets, the open set as a grid, and a big preview; Titles (the names you can wear) and Badges (the pins you earn) are two pages
   since Zack, 2026-12-24 ("two pages"), and earning a badge unlocks the title of the same name; Rewards is a track of 21 carved tablets, one per level name. js/collection.js holds the data, the buying and the equipping; this file only draws and
   keeps what is open.
   Light on purpose: only the small pictures near the screen load (assets/sleeves/s, 210 px), the full picture only for the sleeve being previewed, the set list
   shows small ones too, and "In a duel" is a still of your own board (assets/scenes/sleeve-<board>.webp) with the sleeve laid on it. */
import { sleeveUrl } from './owned.js?v=1277&b=1798868486';
import { boxUrl, coinUrl } from './coin-box.js?v=1277&b=1798868486';
import { RANKS, LEGEND } from './ranked-rules.js?v=1277&b=1798868486';
import { SLEEVE_SETS, GIFT_SLEEVES, GX_SLEEVE_R } from './sleeve-set.js?v=1277&b=1798868486';
const SMALL_V = 2, BOARD_V = 2;   // raise when tools/make_sleeve_small.py or tools/shot_sleeve_boards.mjs makes new pictures
export const sleeveSmall = id => /^season\d/.test(id || '') ? sleeveUrl(id).replace('.webp', 's.webp') : (id && sleeveUrl(id) !== 'img/back.webp' ? sleeveUrl(id).replace('assets/sleeves/', 'assets/sleeves/s/').replace('.v2.webp', '.webp').replace(/\?.*$/, '') : 'assets/sleeves/s/back.webp') + '?v=' + SMALL_V;
const RN = { c: 'Common', r: 'Rare', e: 'Epic', l: 'Legendary', m: 'Mythic' }, RC = { c: '#d9cbb4', r: '#5fc4b8', e: '#b28ae8', l: '#ffcf3f', m: '#c8efff' };
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// Lucide (ISC)
const I = { lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>', check: '<path d="m5 12 5 5L20 7"/>', tix: '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2M13 17v2M13 11v2"/>', r: '<path d="m9 18 6-6-6-6"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5"/>' };
const ic = (n, s = 18) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${I[n]}</svg>`;
const bg = id => `background-image:url(${sleeveSmall(id)})`;
/* All holds every sleeve, so a tile's picture loads only when it comes near the screen (lazyPics, called after each draw). One already loaded is drawn straight away */
const SEEN = new Set(), tileBg = id => { const u = sleeveSmall(id); return SEEN.has(u) ? `background-image:url(${u})` : `" data-lz="${u}`; };
let eye = null;
export function lazyPics(el) {
  eye?.disconnect(); const L = el.querySelectorAll('[data-lz]'); if (!L.length) return;
  eye = new IntersectionObserver((E, o) => { for (const e of E) if (e.isIntersecting) { const u = e.target.dataset.lz; SEEN.add(u); e.target.style.backgroundImage = `url(${u})`; delete e.target.dataset.lz; o.unobserve(e.target); } }, { root: el.querySelector('[data-keep=grid]'), rootMargin: '250px 0px' });
  for (const e of L) eye.observe(e);
}

/* ---------- the still of your board: a flat picture pinned to four corners [top left, top right, bottom right, bottom left] ---------- */
function pinned(w, h, [[x0, y0], [x1, y1], [x2, y2], [x3, y3]]) {
  const dx1 = x1 - x2, dx2 = x3 - x2, sx = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, sy = y0 - y1 + y2 - y3, d = dx1 * dy2 - dy1 * dx2;
  const g = (sx * dy2 - sy * dx2) / d, k = (dx1 * sy - dy1 * sx) / d;
  return `width:${w}px;height:${h}px;transform:matrix3d(${[(x1 - x0 + g * x1) / w, (y1 - y0 + g * y1) / w, 0, g / w, (x3 - x0 + k * x3) / h, (y3 - y0 + k * y3) / h, 0, k / h, 0, 0, 1, 0, x0, y0, 0, 1].map(n => +n.toFixed(6)).join()})`;
}
// where the camera puts them on every board (tools/shot_sleeve_boards.mjs prints these)
const SETC = pinned(140, 204, [[36.7, 219.9], [153, 219.9], [158.2, 390.4], [39.5, 390.4]]), DECK = pinned(140, 204, [[412, 247], [485, 247], [492.5, 354], [418, 354]]);
// the skill boards were taken with today's bigger Deck
const SETC2 = pinned(140, 204, [[19.7, 216.1], [136, 216.1], [141.2, 386.4], [22.5, 386.4]]), DECK2 = pinned(140, 204, [[385.1, 210.6], [502.8, 210.6], [515.7, 383], [395.4, 383]]);
const big = b => /^sk_/.test(b || '');
const LOW = new Set(['rewind', 'paper', 'locals', 'regionals', 'nationals', 'retrocity', 'retrocitynight']), up = b => LOW.has(b || 'rewind') || big(b) ? '' : ';top:-3.9px';   // the other boards sit a touch higher
export const inDuel = (id, board) => `<div class="vwd" style="background-image:url(assets/scenes/sleeve-${esc(board || 'rewind')}.webp?v=${BOARD_V})"><i class="vdp" style="${big(board) ? DECK2 : DECK};${bg(id)}${up(board)}"></i><i class="vdp vds" style="${big(board) ? SETC2 : SETC};${bg(id)}${up(board)}"></i>${[0, 1, 2, 3, 4].map(i => { const a = i - 2; return `<i class="vdh" style="left:${209 + a * 79}px;transform:translateY(${a * a * 7}px) rotate(${a * 5}deg);${bg(id)}"></i>`; }).join('')}</div>`;

export const viewCSS = m => `
  .vw,.vw *{box-sizing:border-box}
  .vw{pointer-events:none;position:absolute;inset:0;z-index:5;color:#fff4df;font-family:'Space Grotesk',sans-serif;text-align:left;-webkit-tap-highlight-color:transparent}
  .vw button{appearance:none;background:none;border:0;margin:0;padding:0;font:inherit;color:inherit;text-align:inherit;letter-spacing:0;text-transform:none;cursor:pointer;touch-action:manipulation}
  .vw>*{pointer-events:auto}
  .vw svg{flex:none}
  .vw .pan{position:absolute;background:rgba(24,16,11,.86);border:1px solid #4a3528;border-radius:14px}
  .vw .sc{overflow:hidden auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#4a3c31 transparent}
  .vw button.set{display:flex;align-items:center;gap:14px;width:100%;height:62px;padding:0 14px 0 10px;border-radius:10px;border:1px solid transparent}
  .vw .set .fan{position:relative;width:62px;height:50px;flex:none}
  .vw .set .fan i{position:absolute;top:3px;width:30px;height:44px;border-radius:3px;box-shadow:0 2px 6px #000a}
  .vw .set b{display:block;font-weight:600;font-size:17px;line-height:1.2}
  .vw .set .chv{margin-left:auto;flex:none;width:20px;height:20px;fill:none;stroke:#c9b99f;stroke-width:2.2}.vw button.set.kid{height:46px;margin-left:26px;width:calc(100% - 26px);padding:0 14px;justify-content:space-between}.vw .set.kid b{font-size:16px}
  .vw .set small{font-size:14px;color:#c9b99f}
  .vw button.set.on{background:#3b281c;border-color:#ff6a2a}
  .vw button.set{position:relative}.vw .set b{white-space:nowrap}.vw .set .rch{position:absolute;right:10px;bottom:9px;padding:2px 8px;border-radius:999px;font:700 12px/1.25 'Space Grotesk',sans-serif;font-style:normal;white-space:nowrap}
  .vw .kick .sn{color:#c9b99f}
  .vw .kick{font:700 14px 'Space Mono',monospace;letter-spacing:.04em}
  .vw button.btn{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;height:62px;border-radius:10px;background:#e8561c;font-weight:700;font-size:20px;line-height:1.15;box-shadow:0 4px 0 #9c3208;color:#fff8ee}
  .vw button.btn.dkk{background:#33241a;border:1px solid #5a4333;box-shadow:none}
  .vw button.btn[disabled]{cursor:default;opacity:1;color:#fff8ee}
  .vw .btn:not([disabled]):active{transform:translateY(2px)}
  .vw .seg{display:inline-flex;background:#1a110c;border:1px solid #5a4333;border-radius:9px;padding:3px}
  .vw .seg button{padding:0 16px;height:36px;display:flex;align-items:center;border-radius:7px;font-weight:600;font-size:15px;color:#d8c8ae;white-space:nowrap}
  .vw .seg button.on{background:#f4581a;color:#fff}
  .vw .sl{position:relative;border-radius:5%/3.5%;background:#1c130d center/cover;box-shadow:0 6px 14px rgba(0,0,0,.55)}
  .vw .tag{position:absolute;right:-6px;top:-8px;height:26px;padding:0 8px;border-radius:13px;background:#1a110cf2;border:1px solid #a9774d;display:flex;align-items:center;gap:5px;font:700 13px 'Space Mono',monospace;color:#ffe9c8}
  .vw .tag.eq{background:#f4581a;border-color:#f4581a;color:#fff;font:600 13px 'Space Grotesk',sans-serif}
  .vw button.cell{display:flex;flex-direction:column;align-items:center;gap:${m ? 6 : 7}px;min-width:0}
  .vw .cell .n{font-size:${m ? 12 : 15}px;font-weight:500;line-height:1.15;text-align:center;${m ? 'width:calc(100% + 12px);margin-left:-6px;margin-right:-6px' : 'max-width:100%'};height:2.3em;text-wrap:balance}
  .vw .cell.on .sl{outline:${m ? 2 : 3}px solid #ff6a2a;outline-offset:${m ? 2 : 4}px}
  .vw .rkrow{display:flex;gap:${m ? 4 : 6}px}
  .vw .rkrow button{position:relative;flex:1 1 0;max-width:64px;aspect-ratio:1;min-width:0;overflow:hidden;border:1px solid #4a3426;border-radius:10px;background:#120b08}
  .vw .rkrow button.on{border:2px solid #ff6a26;background:#3b281c}
  .vw .rkrow img{position:absolute;left:50%;top:50%;width:112%;max-width:none;transform:translate(-50%,-50%)}
  .vw .plc{position:absolute;left:0;right:0;top:89.6%;transform:translateY(-50%);text-align:center;font-style:normal;font-weight:700;line-height:1;letter-spacing:.06em;color:#b8953c;text-shadow:0 -1px 0 #0008}
  .vw .cell .n small{display:block;font-weight:500;color:#c9b99f;font-size:${m ? 11.5 : 14.5}px}
  .vw .spin img{position:absolute;left:50%;top:50%;width:122%;max-width:none;transform:translate(-50%,-50%)}
  /* phones: a season has one more row, so this page scrolls as one and its tiles never end up behind the tab bar */
  .vw.vwsea{overflow:hidden auto;scrollbar-width:none;pointer-events:auto}
  .vw.vwsea>.sc[data-keep=grid]{bottom:auto!important;overflow:visible}
  .vw .stagebg{position:absolute;inset:0;overflow:hidden;border-radius:12px}
  .vw .stagebg:before{content:'';position:absolute;inset:-60px;background:var(--a) center/cover;filter:blur(26px) brightness(.42) saturate(1.2)}
  .vw .bar{height:8px;border-radius:4px;background:#150d08;overflow:hidden}
  .vw .bar i{display:block;height:100%;background:#ffb43c}
  .vw button.grp{display:flex;align-items:center;gap:8px;width:calc(100% - 28px);margin:0 14px;min-height:46px;padding:0 14px;background:#0f0a07;border:1px solid #6a4838;border-radius:10px;color:#fff3e2;font-weight:600;font-size:16px;text-align:left}
  .vw .grp small{font:700 13px 'Space Mono',monospace;color:#ffb27a}
  .vw .grp em{margin-left:auto;font-style:normal;font-weight:500;font-size:13px;color:#a8947f}
  .vw .grp svg{width:18px;height:18px;flex:none;fill:none;stroke:#ff8a45;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
  .vw .ddr{display:flex;align-items:center;gap:10px;min-height:54px}.vw .ddg{display:flex;gap:10px;margin-left:auto;min-width:0}
  .vw .crn{min-width:0;font:700 24px/1.15 'Space Grotesk',sans-serif;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .vw button.dd{display:inline-flex;align-items:center;justify-content:space-between;gap:16px;min-width:0;height:54px;padding:0 14px;border:1px solid #6a4838;border-radius:12px;background:#100a07;color:#fff3e2;white-space:nowrap}.vw .dd>span{min-width:0}
  .vw .dd small{display:block;font:700 12px/1.25 'Space Mono',monospace;letter-spacing:.08em;color:#c9b99f;text-transform:uppercase}.vw .dd b{display:block;overflow:hidden;text-overflow:ellipsis;font:700 19px/1.15 'Space Grotesk',sans-serif}
  .vw .dd svg{width:18px;height:18px;fill:none;stroke:#ff9a5a;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}.vw button.dd[aria-expanded=true]{border-color:#ff8d45}
  .vw .bdt{background:radial-gradient(circle at ${m ? '20% 40%' : '50% 40%'},#5a3a22,#1b110b 78%)}
  .vw button.bdp{border-radius:${m ? 9 : 12}px;background:#120b08 center/cover;box-shadow:${m ? '0 8px 18px #000a' : '0 16px 36px #000c'};cursor:zoom-in}
  .vw button.bdf{position:absolute;bottom:${18}px;height:44px;padding:0 18px;border-radius:9px;background:#120b08e0;font-weight:600;font-size:16px;color:#fff3e2}
  .vw .bdx{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:4;overflow:hidden;font-size:12.5px;line-height:1.2;color:#e5d6c1;margin-top:2px}
  .vw .bd{position:relative;display:block;width:100%;aspect-ratio:${m ? '1' : '16/9'};border-radius:${m ? 9 : 10}px;background:#1c130d center/cover}
  .vw .bdc.on .bd{box-shadow:0 0 0 ${m ? 2.5 : 3}px #ff8d45}.vw .bdc .n{height:auto;min-height:1.15em;font-weight:600;font-size:${m ? 13 : 17}px}
  .vw .bt{position:absolute;right:${m ? 6 : 8}px;top:${m ? 6 : 8}px;display:flex;align-items:center;gap:5px;padding:${m ? '3px 7px' : '3px 9px'};border-radius:7px;background:#120b08e0;font:700 ${m ? 12 : 14}px/1.3 'Space Grotesk',sans-serif;color:#f3ead9}.vw .bt.eq{background:#e8591c;color:#fff}
  .vw button.ttl{display:flex;align-items:center;gap:${m ? 12 : 16}px;width:100%;min-width:0;padding:${m ? '10px 12px' : '13px 16px'};border-radius:12px;background:#1d130dd9;border:1px solid #4a3528;font-size:${m ? 14 : 15}px;font-weight:400;text-shadow:none}
  .vw button.ttl.on{background:#3b281c;border-color:#ff6a2a}
  .vw button.ttl>span{overflow-wrap:break-word;white-space:normal}
  .vw button.ttl.lkd b{color:#b5a797}
  .vw .gh{grid-column:1/-1;display:flex;align-items:baseline;gap:10px;margin:${m ? '10px 2px 0' : '14px 4px 0'};font-weight:700;font-size:${m ? 17 : 20}px}.vw .gh:first-child{margin-top:0}
  .vw .gh small{font:400 ${m ? 13 : 14}px 'Space Mono',monospace;color:#c9b99f}
  .vw .vlk{position:absolute;right:-4px;bottom:-2px;width:24px;height:24px;display:grid;place-items:center;border-radius:50%;background:#1a110c;border:1px solid #7a6250;color:#e2d3bd}
  .vw .none{grid-column:1/-1;padding:60px 20px;text-align:center;font-size:${m ? 15 : 18}px;color:#c9b99f}
  .vw button.ttl.tcl{flex-direction:column;gap:${m ? 6 : 8}px;padding:${m ? '8px 6px 10px' : '10px 8px 14px'}}
  .vw .vpin,.vw .vtro,.vw .vplq{position:relative;flex:none}
  .vw .vplq>.colx{width:290px;height:150px}
  .vw .rkttl{position:absolute;left:0;top:0;width:290px;height:150px;transform-origin:0 0;box-sizing:border-box;display:flex;align-items:center;gap:8px;padding:0 14px 0 8px;border:2px solid #5f4837;border-radius:14px;background:linear-gradient(#3a2b21,#1c120c)}
  .vw .rkttl img{width:128px;height:128px;margin:0 -8px;flex:none}
  .vw .rkttl span{min-width:0;font:600 22px/1.15 'Space Grotesk',sans-serif;color:#e8d8c2;text-align:left}
  .vw .rkttl b{display:block;font-size:30px;line-height:1.15}
  .vw .vtro{display:flex;justify-content:center}
  .vw .vpin>.colx,.vw .vplq>.colx{inset:auto;left:0;top:0;transform-origin:0 0;z-index:0}
  .vw .vpin>.colx{width:120px;height:120px}`;
// the board still also shows in the phone's sheet, outside the page: plain rules, not scoped
/* a dropdown's rows, [value, name, count], for 'grp' (the groups), 'ds' (a sleeve's set) and 'fl' (All, Owned and the like) */
export function dropRows(C, PG, kind) {
  const L = groupsOf(C, PG.k, PG), num = a => `${n(a)}/${a.length}`, R = kind === 'fl' ? showsOf(PG.k).map(([v, t]) => [v, t, '', v === PG.f]) : kind === 'ds' ? [['', 'All', num((L[PG.g] || L[0]).it), !PG.s], ...setsIn(L[PG.g] || L[0]).map(([q, [a, b]]) => [q, q, `${a}/${b}`, q === PG.s])]
    : L.map((g, i) => g.par != null ? null : [i, g.n, g.season ? g.it.length : num(g.it), i === PG.g, g.col]).filter(Boolean);
  return `<div class="gsGrid">${R.map(([v, t, c, on, col]) => `<button type="button" data-v="${esc(v)}" aria-pressed="${!!on}"${col ? ` style="color:${col}"` : ''}><span>${esc(t)}</span>${c ? `<small>${c}</small>` : ''}</button>`).join('')}</div>`;
}
export const sheetCSS = `#stage .gpop{position:absolute;z-index:9;box-sizing:border-box;width:max-content;min-width:200px;padding:8px;border:1px solid #6a4838;border-radius:12px;background:#1a110c;box-shadow:0 18px 40px #000c;overflow:hidden auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#4a3c31 transparent}
#stage#stage .gpop .gsGrid{display:grid;grid-template-columns:1fr;gap:2px}#stage#stage .gpop .gsGrid button{min-height:46px;padding:0 14px;font-size:18px;cursor:pointer}#stage#stage .gpop .gsGrid small{margin-left:24px;font-size:15px}
#stage .gpop button:focus-visible{outline:3px solid #ff6a2b;outline-offset:-3px}@media(hover:hover){#stage .gpop button:not([aria-pressed=true]):hover{background:#ffffff12}}
#stage.m .gsheet{position:absolute;z-index:70;left:0;right:0;bottom:0;box-sizing:border-box;max-height:85%;overflow-y:auto;background:#1a130f;border-top:1px solid #6a4838;border-radius:18px 18px 0 0;padding:4px 14px max(18px,calc(var(--sab,0px) + 8px));color:#fff3e2;font-family:'Space Grotesk',sans-serif}
#stage.m .gsheet h3{margin:0 0 8px 4px;font:700 19px 'Space Grotesk',sans-serif;color:#fff3e2;text-transform:none;letter-spacing:normal}
#stage.m .gsheet>.grab::before{background:#987558}
#stage#stage .gsGrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 6px}
#stage#stage .gsGrid button{appearance:none;margin:0;border:0;background:none;display:flex;align-items:center;justify-content:space-between;gap:6px;min-height:44px;padding:0 10px;border-radius:8px;font:600 14px/1.15 'Space Grotesk',sans-serif;letter-spacing:normal;text-transform:none;text-align:left;color:#e9dccb}
#stage#stage .gsGrid.fold{grid-template-columns:1fr;gap:2px}#stage#stage .gsGrid.fold button{font-size:15.5px}#stage#stage .gsGrid.fold span{flex:1}#stage#stage .gsGrid.fold small{font-size:13.5px}
#stage#stage .gsGrid.fold .gsTop{min-height:48px;font-size:17px}#stage#stage .gsGrid.fold .gsTop i{width:20px}#stage#stage .gsGrid .chv{flex:none;width:20px;height:20px;fill:none;stroke:#c9b99f;stroke-width:2.2}
#stage.m .gsIn{margin:0 0 6px 12px;padding-left:8px;border-left:2px solid;display:grid;gap:2px}
#stage#stage .gsGrid small{flex:none;font-size:12px;color:#a8947f}
#stage#stage .gsGrid [aria-pressed=true]{background:#48220e;box-shadow:inset 0 0 0 1px #ff8d45;color:#fff3e2}#stage#stage .gsGrid [aria-pressed=true] small{color:#ffb27a}`;
export const duelCSS = `.vwd{position:absolute;left:0;top:0;width:536px;height:560px;overflow:hidden;background:#140d09 center/100% 100%;transform-origin:0 0}
.vwd i{position:absolute;left:0;top:0;background:#1c130d center/100% 100%;border-radius:5px;transform-origin:0 0}
.vwd .vds{box-shadow:0 6px 16px #000a}
.vwd .vdh{top:404px;width:118px;height:172px;border-radius:6px;box-shadow:-3px 4px 12px #000b;transform-origin:50% 160%}`;

/* ---------- the pages. C: what js/collection.js passes in. PG: what is open { k, g (set), sel, f (filter), vm (up close | duel), buy, busy } ---------- */
const act = (x, PG, tix) => PG.busy ? ['Getting it...', 'tix', 1] : x.eq ? ['In use', 'check', 1] : x.own ? ['Use this sleeve', 'check'] : x.cost > tix ? [`Need ${(x.cost - tix).toLocaleString('en-US')} more tickets`, 'tix', 1]
  : x.cost ? PG.buy === x.id ? [`Use ${x.cost} tickets`, 'check'] : [`Get it for ${x.cost} tickets`, 'tix'] : [x.how, x.drop ? 'gift' : 'lock', 1];
const btn = ([t, i, off], s = '', d = 'data-pe', dark = off, z = 22) => `<button type="button" class="btn${dark ? ' dkk' : ''}" ${d}${off ? ' disabled' : ''} style="${s}">${ic(i, z)}<span>${t}</span></button>`;
const tag = x => x.eq ? '<span class="tag eq">In use</span>' : x.own ? '' : x.cost ? `<span class="tag">${ic('tix', 13)}${x.cost}</span>` : `<span class="tag" style="padding:0 6px">${ic(x.drop ? 'gift' : 'lock', 14)}</span>`;
// the menu stands on its own at the left (js/collection.js side()); the grid and the details beside it are one joined panel (Zack, 2026-12-31, mock-up collection-oneplace)
const pane = (x, r) => `${x};top:88px;height:calc(854px + var(--tall,0px));border-radius:${r}`, PANE = { mid: pane('left:360px;right:575px', '20px 0 0 20px'), det: pane('right:40px;width:536px', '0 20px 20px 0') };
/* the row over the grid on computers: back to Collection, the page's name, then the dropdowns (Zack, 2026-12-31: "I really like A for the collection button", with "the
   drop downs on the same line as the collection button"). Sleeves have a rarity and a set, each its own dropdown; the last one is All, Owned and the like */
const DOWN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>', dd = (lab, val, attr, col = '') => `<button type="button" class="dd" ${attr} aria-haspopup="dialog" aria-expanded="false"><span><small data-lg="group">${lab}</small><b${col ? ` style="color:${col}"` : ''}>${val}</b></span>${DOWN}</button>`;
const WORD = { sleeves: 'Rarity', coins: 'Rarity', boxes: 'Rarity', boards: 'Set' };
export const crumb = name => `<b class="crn">${name}</b>`;   // no Collection button: the menu beside it is the way back (Zack, 2027-01-01)
const SHOWS = { sleeves: [['all', 'All'], ['own', 'Owned'], ['get', 'Can get now']], things: [['all', 'All'], ['own', 'Owned']], titles: [['all', 'All'], ['own', 'Earned'], ['get', 'Closest']] };
export const showsOf = k => SHOWS[k === 'boards' ? 'sleeves' : k === 'badges' ? 'titles' : SHOWS[k] ? k : 'things'];
/* a set's name cuts across rarities, so the two can be used together: the sets that have sleeves in the open rarity */
export const setsIn = g => { const S = new Map(); for (const x of g.it) if (x.sn) S.set(x.sn, [(S.get(x.sn)?.[0] || 0) + !!x.own, (S.get(x.sn)?.[1] || 0) + 1]); return [...S]; };
const heads = (L, PG) => { const g = L[PG.g] || L[0], sets = PG.k === 'sleeves' ? setsIn(g) : []; if (PG.s && !sets.some(([q]) => q === PG.s)) PG.s = null;
  return `<div class="ddr">${crumb(PAGES[PG.k][0])}<span class="ddg">${dd(WORD[PG.k] || 'Group', esc(g.n), 'data-grp', g.col)}${sets.length > 1 || PG.s ? dd('Set', esc(PG.s || 'All'), 'data-ds') : ''}${dd('Show', showsOf(PG.k).find(x => x[0] === PG.f)[1], 'data-fl')}</span></div>`; };
// what you have comes first on every page (Zack, 2026-12-31), each half in its usual order
const mineFirst = L => [...L].sort((p, q) => !!q.own - !!p.own), halves = L => [['Unlocked', L.filter(x => x.own)], ['Locked', L.filter(x => !x.own)]].filter(h => h[1].length).map(([n, it]) => ({ n, it }));
const n = L => L.filter(x => x.own).length;
// phones: the open group is one button; every group is in the sheet it opens
const pick = (L, on, word = `${L.length} groups`) => `<button type="button" class="grp" data-grp aria-haspopup="dialog"><span>${esc(L[on].n)}</span><small>${L[on].season ? L[on].it.length : `${n(L[on].it)}/${L[on].it.length}`}</small><em>${word}</em><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>`;
/* open: the rarity whose sets are showing. Sleeves only: rarities fold, one open at a time (Zack, 2026-12-31: "make the rarity menus collapsible"); other pages have no sets inside */
export const groupSheet = (title, L, on, open = L[on]?.par ?? on) => { if (!L.some(g => g.par != null)) return flatSheet(title, L, on);
  const num = g => `${n(g.it)}/${g.it.length}`;
  return `<h3>${title}</h3><div class="gsGrid fold">${L.map((g, i) => { if (g.par != null) return ''; const kids = L.map((q, k) => [q, k]).filter(([q]) => q.par === i), o = i === open && kids.length > 0;
    return `<button type="button" class="gsTop" ${kids.length ? `data-op="${i}" aria-expanded="${o}"` : `data-g="${i}" aria-pressed="${i === on}"`} style="color:${g.col || '#fff3e2'}"><span>${esc(g.n)}</span><small>${num(g)}</small>${kids.length ? chev(o) : '<i></i>'}</button>${o ? `<div class="gsIn" style="border-color:${g.col || '#c9b99f'}66">${[[{ n: ALLOF[g.r], it: g.it }, i], ...kids].map(([q, k]) => `<button type="button" data-g="${k}" aria-pressed="${k === on}"><span>${esc(q.n)}</span><small>${num(q)}</small></button>`).join('')}</div>` : ''}`; }).join('')}</div>`; };
const ALLOF = { c: 'All Common', r: 'All Rare', e: 'All Epic', l: 'All Legendary', m: 'All Mythic' }, chev = o => `<svg class="chv" viewBox="0 0 24 24" aria-hidden="true"><path d="${o ? 'm6 15 6-6 6 6' : 'm6 9 6 6 6-6'}"/></svg>`;
const flatSheet = (title, L, on) => `<h3>${title}</h3><div class="gsGrid">${L.map((g, i) => `<button type="button" data-g="${i}" aria-pressed="${i === on}">${esc(g.n)}<small>${g.season ? g.it.length : `${n(g.it)}/${g.it.length}`}</small></button>`).join('')}</div>`;
const seg = (L, on, d) => `<div class="seg">${L.map(([k, t]) => `<button type="button" class="${k === on ? 'on' : ''}" ${d}="${k}" aria-pressed="${k === on}">${t}</button>`).join('')}</div>`;

/* Season rewards (ranked; approved 2026-12-23, mockups/ranked/season/shots/sec6-*): one tile a season, every rank reached folded inside.
   C.seasons(kind): [{ n, high (best rank 0 to 6), place, worn (the rank in use, or null) }], newest last. PG.rk: the rank looked at, by season */
const SNAME = 'Season rewards', seasonIt = (C, PG, kind) => (C.seasons ? C.seasons(kind) : []).map(s => { const rk = PG.rk?.[s.n] ?? s.worn ?? s.high, at = r => `season${s.n}-${r}`, tile = s.worn ?? s.high;
  return { key: 'season' + s.n, season: s.n, high: s.high, rk, id: at(rk), tile: at(tile), tileRk: tile, name: `Season ${s.n}`, own: true, eq: s.worn === rk, used: s.worn != null, place: s.place, r: 'l' }; });
const placeOn = (x, rk, w) => rk === LEGEND && x.place ? `<em class="plc" style="font-size:${(w * .067).toFixed(1)}px">#${x.place}</em>` : '';
const rankRow = (x, s = '') => x.high > 0 ? `<div class="rkrow" style="${s}">${Array.from({ length: x.high + 1 }, (_, i) => `<button type="button" data-srk="${i}" class="${i === x.rk ? 'on' : ''}" aria-pressed="${i === x.rk}" aria-label="${RANKS[i][0]}"><img src="assets/ranked/b${i}s.webp" alt="" draggable="false"></button>`).join('')}</div>` : '';
const rankTxt = x => RANKS[x.rk][0] + (x.rk === LEGEND && x.place ? ' #' + x.place : '');
const reached = (x, w) => x.high > 0 ? `You reached ${x.high + 1} ranks. Pick one to ${w}.` : `You finished in ${RANKS[0][0]}.`;
const cnt = g => g.season ? `${g.it.length} season${g.it.length === 1 ? '' : 's'}` : `${n(g.it)} of ${g.it.length}`;
// a Special sleeve's holiday and year: under its name in the list, and on its page once you have it (until then the button says it)
const when = x => GIFT_SLEEVES[x.id] ? `<small style="display:block;font-size:.88em;color:#c9b99f">${GIFT_SLEEVES[x.id][1]}</small>` : '', year = x => x.own && GIFT_SLEEVES[x.id] ? ' · ' + GIFT_SLEEVES[x.id][1] : '';
/* Sleeves by rarity, its sets inside (Zack, 2026-12-31, mock-up sleeves-rarity B): All, the five rarities, and Ranked. A set is an entry of its own right after its
   rarity (par: where that is), so the menu can fold it away. Ranked shows this season's seven sleeves to everyone, locked until the season ends (Zack: "get that
   live but locked to show players what they can get"), and the seasons you finished. now: { n, high, ends } or null while ranked is off */
const LINE = { c: 'Starters are free, the rest cost 100 tickets', r: '250 tickets, or won in the Gauntlet', e: '500 tickets, or won in the Gauntlet', l: 'Never sold: rare drops and the Gauntlet', m: 'Never sold: rare drops only' };
const soon = w => Array.from({ length: LEGEND + 1 }, (_, i) => ({ key: `next${w.n}-${i}`, id: `season${w.n}-${i}`, nx: w, rank: i, name: RANKS[i][0], own: false, eq: false, r: 'l', got: w.high >= i, how: w.high >= i ? 'Yours when the season ends' : `Reach ${RANKS[i][0]}` }));
function sleeveSets(items, seasons = [], now = null) {
  const S = setsOf(items), own = seasons.filter(x => x.own), every = mineFirst([...S.flatMap(g => g.it), ...own]), out = [{ n: 'All', it: every, sub: halves(every), b: 'Every sleeve you have, then the rest' }];
  for (const r of ['c', 'r', 'e', 'l', 'm']) {
    const sub = S.map(g => ({ n: g.n, r, b: g.b, it: g.it.filter(x => x.r === r) })).filter(q => q.it.length).sort((p, q) => (p.n === 'Gauntlet') - (q.n === 'Gauntlet')); if (!sub.length) continue;
    const par = out.length; out.push({ n: RN[r], r, col: RC[r], it: sub.flatMap(q => q.it), sub, b: LINE[r] }, ...(sub.length > 1 ? sub.map(q => ({ ...q, par })) : []));
  }
  if (now || seasons.length) { const next = now ? soon(now) : [], past = [...seasons].reverse(), sub = [past.length && { n: 'Seasons you finished', it: past, t: String(past.length) }, now && { n: `Season ${now.n}`, it: next, t: now.ends, next: 1 }].filter(Boolean); out.push({ n: 'Ranked', col: '#ff9a4a', it: [...past, ...next], sub, ranked: 1, b: 'Play ranked to earn these' }); }
  return out;
}
function setsOf(items) {
  const G = [];
  for (const x of items) { const name = x.set || (x.gx ? 'Gauntlet' : 'Starter'); let g = G.find(q => q.n === name); if (!g) G.push(g = { n: name, it: [] });
    const r = x.r || (x.gx ? GX_SLEEVE_R[x.id] || 'l' : 'c'); g.it.push({ ...x, r, sn: name, drop: !!x.set && !x.cost && x.set !== 'Skills', how: x.set === 'Skills' ? x.how : x.gx ? 'Win it in the Gauntlet' : GIFT_SLEEVES[x.id]?.[1] || 'Rare drop after a duel' });
    if (GIFT_SLEEVES[x.id]) { g.b = 'Gifts from holidays and events'; }
    if (x.set === 'Skills') { g.b = 'One for each skill, at lvl 75'; }
    if (!g.b) { g.b = x.set ? `${RN[r]} · ${x.cost ? x.cost + ' tickets each' : 'found as rare drops'}` : x.gx ? 'Won by beating the Gauntlet' : 'Yours from day one'; if (x.set) { g.c = RC[r]; g.rn = RN[r]; } } }
  for (const g of G) g.it = mineFirst(g.it);
  return G;
}
function sleeves(C, PG, m) {
  const L = sleeveSets(C.sleeves(), seasonIt(C, PG, 'sleeve'), C.seasonNow()), tix = C.tix(), all = L[0].it;
  if (PG.g == null) { const s = all.find(x => x.key === PG.sel) || all[0]; PG.g = 0; PG.sel = s.key; }
  const g = L[PG.g] || L[0], x = g.it.find(q => q.key === PG.sel) || (!m && PG.s && g.it.find(q => q.sn === PG.s)) || g.it[0], rk = x.nx ? RANKS[x.rank] : null, kick = rk ? rk[1] : x.season ? RANKS[x.rk][1] : RC[x.r], kt = rk ? `Season ${x.nx.n}` : x.season ? rankTxt(x) : RN[x.r]; PG.sel = x.key;
  if (!m && PG.s && !setsIn(g).some(([q]) => q === PG.s)) PG.s = null;
  const inSet = m || !PG.s ? g.it : g.it.filter(q => q.sn === PG.s), show = m || PG.f === 'all' ? inSet : inSet.filter(q => PG.f === 'own' ? q.own : !q.own && q.cost && q.cost <= tix), cells = f => g.sub ? g.sub.map(q => { const l = q.it.filter(z => show.includes(z)); return l.length ? `<div class="gh"><span data-lg="group">${q.n}</span><small>${q.t || (PG.g ? `${n(q.it)} of ${q.it.length}` : l.length)}</small></div>${l.map(f).join('')}` : ''; }).join('') : show.map(f).join(''),   // one heading per set
    a = act(x, PG, tix), ask = !!x.cost && !x.own && PG.buy === x.id && !PG.busy;
  const rkSay = x.got ? 'You reached this rank. The sleeve is yours when the season ends.' : 'Reach this rank in ranked and the sleeve is yours when the season ends, with every rank below it.';
  if (m) return `<div style="position:absolute;left:14px;right:14px;top:4px;height:226px;border-radius:14px;border:1px solid #4a3528;--a:url(${sleeveSmall(x.id)})"><div class="stagebg"></div><div class="sl big" style="position:absolute;left:18px;top:16px;width:131px;height:192px;transform:rotate(-3deg);background-image:url(${sleeveUrl(x.id)}),url(${sleeveSmall(x.id)})">${placeOn(x, x.rk, 131)}</div>
      <div style="position:absolute;left:168px;right:12px;top:14px"><div class="kick" style="font-size:12px;color:${kick}${x.season ? ";font-family:'Space Grotesk';letter-spacing:0;font-size:" + (m ? 14 : 18) + 'px' : ''}">${kt}</div><div class="nm" style="font-weight:700;font-size:22px;line-height:1.15;margin-top:2px">${esc(x.name)}</div>${x.own ? when(x).replace('.88em', '14px;margin-top:3px') : ''}</div>
      <div style="position:absolute;left:168px;right:12px;bottom:14px;display:grid;gap:9px">${ask ? btn(['Cancel', 'x'], 'height:44px;font-size:14.5px;gap:7px', 'data-cx', 1, 18) : btn(['See it in a duel', 'r'], 'height:44px;font-size:14.5px;flex-direction:row-reverse;gap:4px', 'data-pv', 1)}${btn([a[0].replace('Get it for ', 'Get · '), a[1], a[2]], 'height:46px;font-size:15px;gap:7px', 'data-pe', a[2])}</div></div>
    ${x.season ? rankRow(x, 'position:absolute;left:14px;right:14px;top:238px') : ''}<div style="position:absolute;left:0;right:0;top:${x.season && x.high ? 300 : 242}px">${pick(L, L[PG.g] ? PG.g : 0, 'Rarities and sets')}</div>
    <div class="sc" data-keep="grid" style="position:absolute;left:0;right:0;top:${x.season && x.high ? 354 : 296}px;bottom:0;padding:14px 14px 34px">${rk ? `<div style="font-size:14.5px;line-height:1.35;color:#d8c8ae;margin-bottom:12px">${rkSay}</div>` : ''}<div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:15px 12px">${cells(y => `<button type="button" class="cell${y === x ? ' on' : ''}" data-pi="${esc(y.key)}" aria-pressed="${y === x}"><span class="sl" style="width:100%;aspect-ratio:421/614;${tileBg(y.tile || y.id)}">${placeOn(y, y.tileRk, 79)}${tag(y.season ? { own: true, eq: y.used } : y)}</span><span class="n">${esc(y.name)}${y.season ? `<small>${RANKS[y.tileRk][0]}</small>` : when(y)}</span></button>`)}</div></div>`;
  const top = x.season && x.high ? 480 : 560, many = g.it.length > 11, four = g.ranked && g.it.length < 9, cw = many ? 112 : four ? 164 : g.it.length > 10 ? 132 : 140;   // the row of ranks needs room above the button
  return `<div class="pan sc" data-keep="grid" style="${PANE.mid};padding:20px 26px">${heads(L, PG)}
      <div style="display:grid;grid-template-columns:repeat(${many ? 7 : four ? 4 : 5},minmax(0,1fr));gap:${many ? 10 : g.it.length > 8 ? 9 : 22}px 8px;margin-top:22px">${cells(y => `<button type="button" class="cell${y === x ? ' on' : ''}" data-pi="${esc(y.key)}" aria-pressed="${y === x}"><span class="sl" style="width:${cw}px;aspect-ratio:421/614;${tileBg(y.tile || y.id)}">${placeOn(y, y.tileRk, cw)}${tag(y.season ? { own: true, eq: y.used } : y)}</span><span class="n">${esc(y.name)}${y.season ? `<small>${RANKS[y.tileRk][0]}</small>` : when(y)}</span></button>`) || `<div class="none">${g.ranked ? 'Season rewards come from playing ranked, not from tickets.' : PG.f === 'own' ? "You don't have any sleeves from this set yet." : g.it.every(q => q.own) ? 'You have this whole set.' : g.it.some(q => q.cost) ? 'Nothing you can get with your tickets yet.' : "These can't be bought with tickets."}</div>`}</div></div>
    <div class="pan" style="${PANE.det};--a:url(${sleeveSmall(x.id)})"><div class="stagebg" style="height:${top}px;bottom:auto;border-radius:0 19px 0 0"><div style="position:absolute;left:0;right:0;top:0;height:560px;transform-origin:50% 0${top < 560 ? `;transform:scale(${top / 560})` : ''}">${PG.vm === 'duel' ? inDuel(x.id, C.board()) : `<div style="position:absolute;inset:0;perspective:1100px"><div class="sl" style="position:absolute;left:58px;top:66px;width:270px;aspect-ratio:421/614;transform:rotate(-9deg);filter:brightness(.6);${bg(x.id)}"></div><div class="sl big" style="position:absolute;left:122px;top:42px;width:312px;aspect-ratio:421/614;transform:rotateY(-13deg) rotateX(4deg);box-shadow:14px 22px 40px #000b;background-image:url(${sleeveUrl(x.id)}),url(${sleeveSmall(x.id)})"><i style="position:absolute;inset:0;border-radius:inherit;background:linear-gradient(115deg,transparent 30%,#fff4 44%,transparent 56%)"></i>${placeOn(x, x.rk, 312)}</div></div>`}</div></div>
      <div style="position:absolute;left:0;right:0;top:${top - 54}px;text-align:center">${seg([['close', 'Up close'], ['duel', 'In a duel']], PG.vm, 'data-vm')}</div>
      <div style="position:absolute;left:28px;right:28px;top:${top + 26}px"><div class="kick" style="color:${kick}${x.season ? ";font-family:'Space Grotesk';letter-spacing:0;font-size:" + (m ? 14 : 18) + 'px' : ''}">${kt}${x.sn ? `<span class="sn"> · <span>${x.sn}</span></span>` : ''}${year(x)}</div><div class="nm" style="font-weight:700;font-size:34px;line-height:1.15;margin-top:4px">${esc(x.name)}</div><div style="font-size:17px;color:#d8c8ae;margin-top:8px;line-height:1.4">${rk ? rkSay : x.season ? reached(x, 'use') : 'Goes on the back of every card in your Deck.'}</div>${x.season ? rankRow(x, 'margin-top:14px') : ''}</div>
      <div style="position:absolute;left:28px;right:28px;bottom:28px;display:flex;gap:12px">${btn(a, 'flex:1')}${ask ? btn(['Cancel', 'x'], 'width:150px', 'data-cx', 1) : ''}</div></div>`;
}

// which list a badge sits in, from how it is earned
export const badgeSet = how => /^reach lvl/i.test(how) ? 'Skills' : /everyone|reach level/i.test(how) ? 'Levels' : /in a row|streak|without/i.test(how) ? 'Streaks' : /#1|top \d|leaderboard|finish/i.test(how) ? 'Leaderboards' : /^win|beat/i.test(how) ? 'Wins' : 'Special';
const titleSets = (B, seasons = []) => ['Levels', 'Skills', 'Wins', 'Streaks', 'Leaderboards', 'Special'].map(k => ({ n: k, it: mineFirst(B.filter(y => badgeSet(y.need) === k)) })).filter(q => q.it.length).concat(seasons.length ? [{ n: SNAME, season: 1, it: seasons }] : []);
const seasonTitles = (C, PG) => seasonIt(C, PG, 'title').map(x => ({ ...x, eq: x.used && x.eq, need: '', name: `${x.name} ${RANKS[x.rk][0]}` }));
// All comes first and holds every badge under its group's name (Zack, 2026-12-24: "make an all option at the top that shows every one of them")
const badgeSets = (B, seasons = []) => { const G = titleSets(B, seasons); const it = mineFirst(G.flatMap(q => q.it)); return [{ n: 'All', it, sub: halves(it) }, ...G]; };
export const groupsOf = (C, k, PG = {}) => k === 'boards' ? boardSets(C, PG) : isThing(k) ? thingSets(C.things(k), k) : k === 'sleeves' ? sleeveSets(C.sleeves(), seasonIt(C, PG, 'sleeve'), C.seasonNow()) : badgeSets(k === 'titles' ? C.badges() : C.badges().filter(y => !y.sk), k === 'titles' ? seasonTitles(C, PG) : []);
export const seasonOf = (C, PG) => /^season\d+$/.test(PG.sel || '') ? seasonIt(C, PG, PG.k === 'sleeves' ? 'sleeve' : PG.k === 'boards' ? 'board' : 'title').find(x => x.key === PG.sel) : null;
function titles(C, PG, m) {
  const T = PG.k === 'titles';
  const L = badgeSets(T ? C.badges() : C.badges().filter(y => !y.sk), T ? seasonTitles(C, PG) : []);
  if (PG.g == null) PG.g = 0;   // every page opens on its first group (Zack, 2026-12-24: "it should never start like in the middle")
  const g = L[PG.g] || L[0], y = g.it.find(q => q.key === PG.sel) || g.it[0]; PG.sel = y.key;
  const show = m || PG.f === 'all' ? g.it : PG.f === 'own' ? g.it.filter(q => q.own) : g.it.filter(q => !q.own).sort((a, b) => b.pct - a.pct);
  const cells = g.sub && PG.f !== 'get' ? () => g.sub.map(q => { const l = q.it.filter(z => show.includes(z)); return l.length ? `<div class="gh"><span data-lg="group">${q.n}</span><small>${q.it.length}</small></div>${l.map(cell).join('')}` : ''; }).join('') : () => show.map(cell).join('');
  // not earned yet: drawn gray with a lock (Zack, 2026-12-24: "grayed out and locked"), as gray paint because Safari draws nothing at all under a CSS filter here
  const pin = (q, s, bright) => `<div class="vpin" style="width:${s}px;height:${s}px"><div class="colx" style="transform:scale(${s / 124})">${C.pin({ ...q, own: true, gray: !q.own && !bright }, 124)}</div>${q.own || bright ? '' : `<i class="vlk">${ic('lock', 14)}</i>`}</div>`;
  // a season's title: the rank's badge beside its name
  const plq = (q, w, bright) => q.season ? `<div class="vplq" style="width:${w}px;height:${w * 150 / 290}px"><div class="rkttl" style="transform:scale(${w / 290})"><img src="assets/ranked/b${q.rk}.webp" alt=""><span>Season ${q.season}<b style="color:${RANKS[q.rk][1]}">${RANKS[q.rk][0]}</b></span></div></div>` : `<div class="vplq" style="width:${w}px;height:${w * 150 / 290}px"><div class="colx" style="transform:scale(${w / 290})">${C.plaque(q, !q.own && !bright)}</div>${q.own || bright ? '' : `<i class="vlk">${ic('lock', 14)}</i>`}</div>`;
  const s = m ? 54 : 74, cell = q => T ? `<button type="button" class="ttl tcl${q === y ? ' on' : ''}${q.own ? '' : ' lkd'}" data-pi="${esc(q.key)}" aria-pressed="${q === y}" aria-label="${esc(q.name)}">${plq(q, m ? 150 : 212)}<span style="display:block;text-align:center;color:#c9b99f;line-height:1.25">${q.season && q.used && !q.eq ? `Showing ${RANKS[q.tileRk][0]} now` : q.eq ? 'Showing now' : q.own ? 'You can wear this' : esc(q.need)}</span></button>` : `<button type="button" class="ttl${q === y ? ' on' : ''}${q.own ? '' : ' lkd'}" data-pi="${esc(q.key)}" aria-pressed="${q === y}">${pin(q, s)}<span style="flex:1;min-width:0"><b style="display:block;font-weight:700;font-size:${m ? 17 : 19}px;line-height:1.15">${esc(q.name)}</b><span style="display:block;color:#c9b99f;line-height:1.25;margin-top:3px">${q.own ? 'You have this one' : esc(q.need)}</span>${q.own || !(q.pct > 0) ? '' : `<span class="bar" style="display:block;margin-top:8px"><i style="width:${Math.max(3, Math.min(100, q.pct))}%"></i></span>`}</span></button>`;
  const me = C.me(), plate = z => `<div style="display:flex;align-items:center;gap:${14 * z}px;background:linear-gradient(#3a2b21,#2a1d15);border:1px solid #6b5140;border-radius:14px;padding:${12 * z}px ${18 * z}px"><div style="width:${66 * z}px;height:${66 * z}px;flex:none;border-radius:50%;border:3px solid #ff8a3c;background:url(assets/art/89631139.webp) center/cover;${me.pic || ''}"></div><div style="min-width:0"><div style="display:flex;align-items:baseline;gap:6px;font-weight:700;font-size:${20 * z}px;line-height:1.28"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(me.name || 'Your name')}</span><small style="flex:none;font:400 ${14 * z}px 'Space Mono',monospace;color:#c9b99f">Lv ${me.level || 1}</small></div><div class="pt" style="font-weight:600;font-size:${16 * z}px;line-height:1.28;color:#ffc36b">${esc(y.name)}</div><div style="font:700 ${30 * z}px 'Space Grotesk',sans-serif;color:#ffb861;line-height:1.05">8000</div></div></div>`;
  const a = !y.own ? ['Keep going', 'lock', 1] : !C.signed() ? ['Sign in to use titles', 'user'] : y.eq ? ['Showing now', 'check', 1] : ['Wear this title', 'check'];
  const sr = y.season && y.high ? 58 : 0, top = sr ? 480 : 560, dark = y.season ? rankTxt(y) : !y.own ? 'Not earned yet' : 'Earned', grid = `${y.season ? rankRow(y, 'position:absolute;left:14px;right:14px;top:190px') : ''}<div style="position:absolute;left:0;right:0;top:${T ? 194 + sr : 146}px">${pick(L, L[PG.g] ? PG.g : 0)}</div><div class="sc" data-keep="grid" style="position:absolute;left:0;right:0;top:${T ? 248 + sr : 200}px;bottom:0;padding:10px 14px 34px;display:grid;grid-template-columns:repeat(${T ? 2 : 1},minmax(0,1fr));gap:9px;align-content:start">${cells()}</div>`;
  const prog = y.own || !(y.pct > 0) ? '' : `<div class="bar" style="margin-top:${m ? 8 : 16}px"><i style="width:${Math.max(3, Math.min(100, y.pct))}%"></i></div>`;
  if (m && !T) return `<div style="position:absolute;left:14px;right:14px;top:4px;height:130px;border-radius:14px;border:1px solid #4a3528;background:radial-gradient(circle at 22% 50%,#5a3a22,#1b110b 78%)"><div style="position:absolute;left:14px;top:15px">${pin(y, 98, 1)}</div><div style="position:absolute;left:128px;right:14px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center"><div class="kick" style="font-size:12px;color:${y.own ? '#8fdc9a' : '#d9cbb4'}">${dark}</div><div class="nm" style="font-weight:700;font-size:21px;line-height:1.2">${esc(y.name)}</div><div style="font-size:14px;line-height:1.3;color:#d8c8ae;margin-top:3px">${esc(y.need)}</div>${prog}</div></div>${grid}`;
  if (m) return `<div style="position:absolute;left:14px;right:14px;top:4px;height:178px;border-radius:14px;border:1px solid #4a3528;background:radial-gradient(circle at 22% 40%,#5a3a22,#1b110b 78%)"><div style="position:absolute;left:14px;right:14px;top:12px">${plate(.9)}</div><div style="position:absolute;left:14px;right:14px;bottom:13px">${btn(a, 'height:46px;font-size:16px')}</div></div>${grid}`;
  return `<div class="pan sc" data-keep="grid" style="${PANE.mid};padding:20px 22px">${heads(L, PG)}<div style="height:20px"></div><div style="display:grid;grid-template-columns:repeat(${T ? 4 : 3},minmax(0,1fr));gap:12px">${cells() || `<div class="none">${PG.f === 'own' ? 'Nothing earned here yet.' : 'You have all of these.'}</div>`}</div></div>
    <div class="pan" style="${PANE.det}"><div style="position:absolute;inset:0 0 auto;height:${top}px;border-radius:0 19px 0 0;background:radial-gradient(circle at 50% 36%,#5a3a22,#1b110b 72%)">${T ? `<div style="position:absolute;left:93px;top:70px">${plq(y, 350, 1)}</div><div style="position:absolute;left:0;right:0;top:310px;text-align:center;font-size:16px;color:#c9b99f">What other players see</div><div style="position:absolute;left:68px;top:348px;width:400px">${plate(1.15)}</div>` : `<div style="position:absolute;left:108px;top:110px">${pin(y, 320, 1)}</div>`}</div><div style="position:absolute;left:28px;right:28px;top:${top + 26}px"><div class="kick" style="color:${y.season ? RANKS[y.rk][1] + ";font-family:'Space Grotesk';letter-spacing:0;font-size:18px" : y.own ? '#8fdc9a' : '#d9cbb4'}">${dark}</div><div class="nm" style="font-weight:700;font-size:34px;line-height:1.28;margin-top:4px">${esc(y.name)}</div><div style="font-size:17px;color:#d8c8ae;margin-top:8px;line-height:1.4">${y.season ? reached(y, 'wear') : !y.own ? esc(y.need + (y.prog ? ' · ' + y.prog : '')) : T ? 'Shows under your name online and on your profile.' : /^gx_champ_/.test(y.id) ? esc(y.how) : 'Shows on your profile. It also unlocks the title of the same name.'}</div>${y.season ? rankRow(y, 'margin-top:14px') : ''}${prog}</div>${T ? `<div style="position:absolute;left:28px;right:28px;bottom:28px">${btn(a)}</div>` : ''}</div>`;
}

function rewards(C, PG, m) {
  const R = C.rewards(), lv = C.me().level || 1, at = Math.max(0, R.findLastIndex(y => y.own)), now = R[at], next = R[at + 1], left = next ? next.from - lv : 0, part = next ? (lv - now.from) / (next.from - now.from) : 1, lvls = left + (left === 1 ? ' level' : ' levels');
  const tro = (y, w, h) => `<div class="vtro" style="width:${w}px;height:${h}px">${C.trophy(y)}</div>`;   // sizes from the approved mock-up (mockups/rewards-art/round2)
  const how = y => y === now ? 'You are here' : y.own ? y.from === 1 ? 'Where everyone starts' : 'Reached at level ' + y.from : 'Reach level ' + y.from;
  if (m) return C.defs + `<div class="sc" data-keep="grid" style="position:absolute;inset:0;padding:4px 14px 34px"><div style="border-radius:14px;border:1px solid #4a3528;background:radial-gradient(circle at 24% 50%,#5a3a22,#1b110b 78%);height:170px;display:flex;align-items:center;gap:12px;padding:0 14px">${tro(now, 118, 160)}<div style="flex:1;min-width:0"><div style="font-weight:700;font-size:23px;line-height:1.1">You're ${esc(now.name)}</div><div style="font-size:15px;color:#d8c8ae;margin:6px 0 12px">${next ? `${lvls} to ${esc(next.name)}` : 'You reached every rank'}</div><div class="bar"><i style="width:${Math.max(10, part * 100)}%"></i></div></div></div>
      ${R.filter(y => y !== now).map(y => `<button type="button" class="rw" data-rw="${R.indexOf(y)}" style="display:flex;align-items:center;gap:14px;width:100%;height:104px;margin-top:9px;padding:0 14px;border-radius:12px;background:#1d130de0;border:1px solid #4a3528">${tro(y, 74, 100)}<div style="flex:1;text-align:left"><div style="font-weight:700;font-size:18px">${esc(y.name)}</div><div style="font-size:14.5px;color:#c9b99f;margin-top:3px">${how(y)}</div></div><span style="color:${y.own ? '#ffb43c' : '#a08b74'}">${ic(y.own ? 'check' : 'lock')}</span></button>`).join('')}</div>`;
  // rows of seven, each on its own rail (21 level names since 2026-12-31; one row held six)
  const N = 7, rows = Array.from({ length: Math.ceil(R.length / N) }, (_, r) => R.slice(r * N, r * N + N)), done = at + .5 + (next ? part : 1), RH = 226, long = (L, r) => L.length - .5 - (r ? 0 : .5) + (r < rows.length - 1 ? .5 : 0);
  return C.defs + `<div class="pan" style="left:360px;right:40px;top:88px;height:calc(854px + var(--tall,0px));border-radius:20px;background:radial-gradient(ellipse at 50% 30%,#4a2f1cee,#160e09f2 70%)"><div style="position:absolute;left:26px;right:26px;top:20px;display:flex;justify-content:space-between;align-items:center"><div class="ddr">${crumb('Rank rewards')}</div><div style="display:flex;align-items:center;gap:26px"><div style="text-align:right"><div style="font-weight:700;font-size:26px;line-height:1.2">You're ${esc(now.name)}</div><div style="font-size:17px;color:#d8c8ae;margin-top:2px">${next ? `${lvls} to go until ${esc(next.name)}` : 'You reached every rank'}</div></div>${btn(['See Ranks', 'r'], 'width:200px;height:54px;font-size:17px;flex-direction:row-reverse', 'data-pe', 1)}</div></div>
      ${rows.map((L, r) => `<div style="position:absolute;left:28px;right:28px;top:${112 + r * RH}px;height:${RH}px"><div style="position:absolute;left:${r ? 0 : 50 / N}%;width:${long(L, r) * 100 / N}%;top:151px;height:8px;border-radius:4px;background:#0e0805;border:1px solid #5a4333;overflow:hidden"><i style="display:block;height:100%;width:${Math.max(0, Math.min(100, (done - r * N - (r ? 0 : .5)) * 100 / long(L, r)))}%;background:#ffb43c"></i></div>
        <div style="position:absolute;inset:0;display:grid;grid-template-columns:repeat(${N},1fr)">${L.map(y => `<button type="button" class="rw" data-rw="${R.indexOf(y)}" style="display:flex;flex-direction:column;align-items:center"><div style="height:140px;display:flex;align-items:flex-end">${tro(y, 150, 140)}</div><div style="width:28px;height:28px;border-radius:50%;margin-top:1px;position:relative;z-index:2;display:grid;place-items:center;background:${y.own ? '#ffb43c' : '#33241a'};border:2px solid ${y.own ? '#ffdf9c' : '#6b5140'};color:${y.own ? '#2a1608' : '#d8c8ae'}">${ic(y.own ? 'check' : 'lock', 14)}</div><div style="font-weight:700;font-size:19px;line-height:1.2;margin-top:4px;white-space:nowrap;color:${y === now ? '#ffb43c' : '#fff7ec'}">${esc(y.name)}</div><div style="font-size:15px;line-height:1.2;color:#c9b99f;white-space:nowrap">${how(y)}</div></button>`).join('')}</div></div>`).join('')}</div>`;
}
/* Coins and Deck boxes (Zack, 2026-12-31; mock-up mockups/coins-boxes): the same page as Sleeves. The coin lies face on, front and back; the box stands tilted */
const THING = { coins: { b: 'The coin you flip to see who goes first', p: 'The coin you flip at the start of a duel. Same 50/50 chance.', use: 'Use this coin' },
  boxes: { b: 'The box your deck sits in', p: 'Shows on your decks and when an online match is found. A deck can have its own box in Deck look.', use: 'Use this box' },
  cards: { b: 'What other players see when they look you up', p: 'Your name, level and record. The design you pick shows everywhere your card does.', use: 'Use this card' } };
export const isThing = k => Object.hasOwn(THING, k);
function thingSets(L, k) {
  if (k === 'cards') { const it = mineFirst(L); return [{ n: 'All', it, sub: halves(it) }, ...[['Starter', x => !x.cost && !x.badge && !x.skill], ['Achievements', x => x.badge], ['Skills', x => x.skill], ['Tickets', x => x.cost]].map(([n, f]) => ({ n, it: it.filter(f) }))]; }   // by how you get them
  const it = mineFirst(['c', 'r', 'e', 'l', 'm'].flatMap(r => L.filter(x => x.r === r)));
  return [{ n: 'All', it, sub: halves(it) }, ...['c', 'r', 'e', 'l', 'm'].map(r => ({ n: RN[r], it: it.filter(x => x.r === r), col: RC[r] })).filter(g => g.it.length)];
}
function things(C, PG, m) {
  const k = PG.k, T = THING[k], coin = k === 'coins', card = k === 'cards', tix = card ? C.tix() : 0, L = thingSets(C.things(k), k), all = L[0].it;
  if (PG.sel == null || !all.some(q => q.key === PG.sel)) PG.sel = (all.find(x => x.eq) || all[0]).key;
  if (PG.g == null) PG.g = 0;
  const g = L[PG.g] || L[0], x = g.it.find(q => q.key === PG.sel) || g.it[0]; PG.sel = x.key;
  const a = card && !x.own && x.cost ? PG.busy ? ['Getting it...', 'tix', 1] : x.cost > tix && C.signed() ? [`Need ${(x.cost - tix).toLocaleString('en-US')} more tickets`, 'tix', 1] : PG.buy === x.id ? [`Use ${x.cost} tickets`, 'check'] : [`Get it for ${x.cost} tickets`, 'tix'] : !x.own ? [card ? 'Locked' : x.how, 'lock', 1] : x.eq ? ['In use', 'check', 1] : [T.use, 'check'];
  const pic = (y, big, s = '') => card ? self.lrPlayer.cardIn(big ? m ? 134 : 290 : m ? 74 : 100, y.id) : `<img src="${coin ? coinUrl(y.id) : boxUrl(y.id, big)}" alt="" draggable="false" style="${s}">`;
  const show = m || PG.f === 'all' ? g.it : g.it.filter(q => q.own);
  const cell = y => `<button type="button" class="cell thg${coin ? ' cn' : ''}${y === x ? ' on' : ''}${y.own ? '' : ' lkd'}" data-pi="${esc(y.key)}" aria-pressed="${y === x}"><span class="im">${pic(y)}${y.eq ? '<span class="tag eq">In use</span>' : y.own ? '' : `<i class="thl">${ic('lock', 20)}</i>`}</span><span class="n">${esc(y.name)}<small><b style="color:${RC[y.r]}">${RN[y.r]}</b>${y.own ? '' : ` · ${esc(y.sub)}`}</small></span></button>`;
  const cells = g.sub ? g.sub.map(q => { const l = q.it.filter(z => show.includes(z)); return l.length ? `<div class="gh"><span data-lg="group">${q.n}</span><small>${l.length}</small></div>${l.map(cell).join('')}` : ''; }).join('') : show.map(cell).join('');
  const big = `<button type="button" class="thz" data-big aria-label="Full size">${coin ? `<span class="cnpr">${pic(x)}<img src="${coinUrl(x.id, 1)}" alt="" draggable="false"></span>` : pic(x, 1, `height:${m ? 196 : 440}px`)}<i class="thx"><svg viewBox="0 0 24 24"><use href="#i-expand"/></svg></i></button>`, kick = `<div class="kick" style="${m ? 'font-size:12px;' : ''}color:${RC[x.r]}">${RN[x.r]}</div>`;
  const prog = card ? `<div class="thh">${esc(x.how)}</div>${!x.own && (x.badge || x.skill) ? `${x.at ? `<div class="thp1">${esc(x.at)}</div>` : ''}<div class="bar" style="margin-top:8px"><i style="width:${Math.round(x.pct)}%"></i></div>` : ''}` : x.own ? `<div class="thh">${esc(x.how)}</div>` : `<div class="thh">${x.at} / ${x.n}</div><div class="bar" style="margin-top:8px"><i style="width:${Math.round(x.at / x.n * 100)}%"></i></div>`;
  if (m) return `<div class="thp" style="position:absolute;left:14px;right:14px;top:4px;height:226px;border-radius:14px;border:1px solid #4a3528;overflow:hidden"><div style="position:absolute;left:0;top:0;bottom:0;width:158px">${big}</div>
      <div style="position:absolute;left:168px;right:12px;top:14px">${kick}<div style="font-weight:700;font-size:21px;line-height:1.15;margin-top:2px">${esc(x.name)}</div>${prog}</div>
      <div style="position:absolute;left:168px;right:12px;bottom:14px">${btn(a, 'height:46px;font-size:15px;gap:7px;line-height:1.1')}</div></div>
    <div style="position:absolute;left:0;right:0;top:242px">${pick(L, L[PG.g] ? PG.g : 0)}</div>
    <div class="sc" data-keep="grid" style="position:absolute;left:0;right:0;top:296px;bottom:0;padding:14px 14px 34px"><div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:15px 12px">${cells}</div></div>`;
  return `<div class="pan sc" data-keep="grid" style="${PANE.mid};padding:20px 26px">${heads(L, PG)}
      <div style="display:grid;grid-template-columns:repeat(${coin ? 5 : 6},minmax(0,1fr));gap:18px 8px;margin-top:18px">${cells || '<div class="none">Nothing earned here yet.</div>'}</div></div>
    <div class="pan" style="${PANE.det}"><div class="thp" style="position:absolute;left:0;right:0;top:0;height:530px;border-radius:0 19px 0 0">${big}</div>
      <div style="position:absolute;left:28px;right:28px;top:552px">${kick}<div style="font-weight:700;font-size:34px;line-height:1.15;margin-top:4px">${esc(x.name)}</div><div style="font-size:17px;color:#d8c8ae;margin-top:8px;line-height:1.4">${card && !x.own && (x.badge || x.skill) ? '' : T.p}</div>${prog}</div>
      <div style="position:absolute;left:28px;right:28px;bottom:28px">${btn(a)}</div></div>`;
}
/* Boards (Zack, 2026-12-31: "get the boards page to match the same style as the rest of the item pages"; mock-up mockups/collection-oneplace). C.boards() is the game's
   list, C.board1(id, small) a board's picture. Settings and the new-board pop-up keep their own picker (js/game.js boardPicker) */
function boardSets(C, PG) {
  const B = C.boards(), sea = seasonIt(C, PG, 'board').map(x => ({ ...x, set: SNAME })), by = [...new Set(B.map(x => x.set))].map(n => ({ n, it: mineFirst(B.filter(x => x.set === n)) })), it = mineFirst([...B, ...sea]);
  return [{ n: 'All', it, sub: halves(it) }, ...by, ...(sea.length ? [{ n: SNAME, season: 1, it: sea }] : [])];
}
function boards(C, PG, m) {
  const L = boardSets(C, PG), tix = C.tix(), all = L[0].it;
  if (PG.g == null) PG.g = 0; if (!all.some(q => q.key === PG.sel)) PG.sel = (all.find(x => x.eq) || all[0]).key;
  const g = L[PG.g] || L[0], x = g.it.find(q => q.key === PG.sel) || g.it.find(q => q.eq) || g.it[0], ask = !!x.cost && !x.own && PG.buy === x.id && !PG.busy; PG.sel = x.key;
  const a = PG.busy ? ['Getting it...', 'tix', 1] : x.eq ? ['In use', 'check', 1] : x.own ? ['Use this board', 'check'] : !x.cost ? ['Locked', 'lock', 1] : x.cost > tix ? [`Need ${(x.cost - tix).toLocaleString('en-US')} more tickets`, 'tix', 1] : ask ? [`Use ${x.cost} tickets`, 'check'] : [`Get it for ${x.cost} tickets`, 'tix'];
  const LV = `lvl ${90}`, bt = y => (y.season ? y.used : y.eq) ? '<span class="bt eq">In use</span>' : y.own ? '' : y.cost ? `<span class="bt">${ic('tix', 15)}${y.cost}</span>` : `<span class="bt">${ic('lock', 14)}${y.sk ? LV : 'Gauntlet'}</span>`;
  const pic = y => { const u = C.board1(y.tile || y.id, 1); return SEEN.has(u) ? `style="background-image:url(${u})"` : `data-lz="${u}"`; };
  const cell = y => `<button type="button" class="cell bdc${y === x ? ' on' : ''}" data-pi="${esc(y.key)}" aria-pressed="${y === x}"><span class="bd" ${pic(y)}>${bt(y)}</span><span class="n">${esc(y.name)}${y.season ? `<small>${RANKS[y.tileRk][0]}</small>` : ''}</span></button>`;
  const show = m || PG.f === 'all' ? g.it : g.it.filter(q => PG.f === 'own' ? q.own : !q.own && q.cost && q.cost <= tix), cells = g.sub ? g.sub.map(q => { const l = q.it.filter(z => show.includes(z)); return l.length ? `<div class="gh"><span data-lg="group">${q.n}</span><small>${l.length}</small></div>${l.map(cell).join('')}` : ''; }).join('') : show.map(cell).join('');
  const kick = `<div class="kick" style="${x.season ? `color:${RANKS[x.rk][1]};font-family:'Space Grotesk';letter-spacing:0;font-size:${m ? 14 : 18}px` : m ? 'font-size:12px;color:#d8c8ae' : 'color:#c9b99f'}">${x.season ? rankTxt(x) : x.set}</div>`, text = x.season ? reached(x, 'use') : x.text;
  const back = `background-image:url(${C.board1(x.id)}),url(${C.board1(x.id, 1)})`;
  if (m) return `<div class="bdt" style="position:absolute;left:14px;right:14px;top:4px;height:226px;border-radius:14px;border:1px solid #4a3528"><button type="button" class="bdp" data-big aria-label="See it full screen" style="position:absolute;left:12px;top:12px;width:140px;height:200px;${back}"></button>
      <div style="position:absolute;left:166px;right:12px;top:12px">${kick}<div class="nm" style="font-weight:700;font-size:21px;line-height:1.15;margin-top:2px">${esc(x.name)}</div><div class="bdx">${esc(text)}</div></div>
      <div style="position:absolute;left:166px;right:12px;bottom:12px;display:grid;gap:7px">${ask ? btn(['Cancel', 'x'], 'height:44px;font-size:14.5px;gap:7px', 'data-cx', 1, 18) : `<button type="button" class="btn dkk" data-big style="height:44px;font-size:14.5px">See it full screen</button>`}${btn([a[0].replace('Get it for ', 'Get · '), a[1], a[2]], 'height:44px;font-size:15px;gap:7px')}</div></div>
    ${x.season ? rankRow(x, 'position:absolute;left:14px;right:14px;top:238px') : ''}<div style="position:absolute;left:0;right:0;top:${x.season && x.high ? 300 : 242}px">${pick(L, L[PG.g] ? PG.g : 0, 'Sets')}</div>
    <div class="sc" data-keep="grid" style="position:absolute;left:0;right:0;top:${x.season && x.high ? 354 : 296}px;bottom:0;padding:14px 14px 34px"><div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px 10px">${cells}</div></div>`;
  return `<div class="pan sc" data-keep="grid" style="${PANE.mid};padding:20px 26px">${heads(L, PG)}
      <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px;margin-top:20px">${cells || `<div class="none">${PG.f === 'own' ? 'Nothing earned here yet.' : g.it.every(q => q.own) ? 'You have this whole set.' : g.it.some(q => q.cost) ? 'Nothing you can get with your tickets yet.' : "These can't be bought with tickets."}</div>`}</div></div>
    <div class="pan" style="${PANE.det}"><div class="bdt" style="position:absolute;left:0;right:0;top:0;height:420px;display:grid;place-items:center;border-radius:0 19px 0 0"><button type="button" class="bdp" data-big aria-label="See it full screen" style="width:480px;aspect-ratio:16/9;${back}"></button><button type="button" class="bdf" data-big>See it full screen</button></div>
      <div style="position:absolute;left:28px;right:28px;top:446px">${kick}<div class="nm" style="font-weight:700;font-size:34px;line-height:1.2;margin:6px 0 10px">${esc(x.name)}</div><div style="font-size:18px;line-height:1.45;color:#e5d6c1">${esc(text)}</div>${x.season ? rankRow(x, 'margin-top:14px') : ''}</div>
      <div style="position:absolute;left:28px;right:28px;bottom:28px;display:flex;gap:12px">${btn(a, 'flex:1')}${ask ? btn(['Cancel', 'x'], 'width:150px', 'data-cx', 1) : ''}</div></div>`;
}
export const PAGES = { coins: ['Coins', things], boxes: ['Deck boxes', things], cards: ['Player cards', things], sleeves: ['Sleeves', sleeves], titles: ['Titles', titles], badges: ['Badges', titles], boards: ['Boards', boards], rewards: ['Rewards', rewards] };
