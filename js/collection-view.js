/* The Collection's Sleeves, Titles, Badges and Rewards pages (1.98). Drawn from the approved mock-up (play/mockups/collection-view/view.js, option A;
   Zack, 2026-12-22): a list of sets, the open set as a grid, and a big preview; Titles (the names you can wear) and Badges (the pins you earn) are two pages
   since Zack, 2026-12-24 ("two pages"), and earning a badge unlocks the title of the same name; Rewards is a track of six trophies. js/collection.js holds the data, the buying and the equipping; this file only draws and
   keeps what is open.
   Light on purpose: only the open set's small pictures load (assets/sleeves/s, 210 px), the full picture only for the sleeve being previewed, the set list
   is one strip (assets/sleeves/sets.webp), and "In a duel" is a still of your own board (assets/scenes/sleeve-<board>.webp) with the sleeve laid on it. */
import { sleeveUrl } from './owned.js?v=1019&b=1798102948';
import { SLEEVE_SETS } from './sleeve-set.js?v=1019&b=1798102948';
const SMALL_V = 1, BOARD_V = 2;   // raise when tools/make_sleeve_small.py or tools/shot_sleeve_boards.mjs makes new pictures
export const sleeveSmall = id => (id && sleeveUrl(id) !== 'img/back.webp' ? sleeveUrl(id).replace('assets/sleeves/', 'assets/sleeves/s/').replace('.v2.webp', '.webp').replace(/\?.*$/, '') : 'assets/sleeves/s/back.webp') + '?v=' + SMALL_V;
const STRIP = ['Starter', 'Gauntlet', ...SLEEVE_SETS.map(s => s[0])];   // the strip's rows, in the order the tool writes them
const RN = { c: 'Common', r: 'Rare', e: 'Epic', l: 'Legendary', m: 'Mythic' }, RC = { c: '#d9cbb4', r: '#5fc4b8', e: '#b28ae8', l: '#ffcf3f', m: '#c8efff' };
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// Lucide (ISC)
const I = { lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>', check: '<path d="m5 12 5 5L20 7"/>', tix: '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2M13 17v2M13 11v2"/>', r: '<path d="m9 18 6-6-6-6"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5"/>' };
const ic = (n, s = 18) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${I[n]}</svg>`;
const bg = id => `background-image:url(${sleeveSmall(id)})`;

/* ---------- the still of your board: a flat picture pinned to four corners [top left, top right, bottom right, bottom left] ---------- */
function pinned(w, h, [[x0, y0], [x1, y1], [x2, y2], [x3, y3]]) {
  const dx1 = x1 - x2, dx2 = x3 - x2, sx = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, sy = y0 - y1 + y2 - y3, d = dx1 * dy2 - dy1 * dx2;
  const g = (sx * dy2 - sy * dx2) / d, k = (dx1 * sy - dy1 * sx) / d;
  return `width:${w}px;height:${h}px;transform:matrix3d(${[(x1 - x0 + g * x1) / w, (y1 - y0 + g * y1) / w, 0, g / w, (x3 - x0 + k * x3) / h, (y3 - y0 + k * y3) / h, 0, k / h, 0, 0, 1, 0, x0, y0, 0, 1].map(n => +n.toFixed(6)).join()})`;
}
// where the camera puts them on every board (tools/shot_sleeve_boards.mjs prints these)
const SETC = pinned(140, 204, [[36.7, 219.9], [153, 219.9], [158.2, 390.4], [39.5, 390.4]]), DECK = pinned(140, 204, [[412, 247], [485, 247], [492.5, 354], [418, 354]]);
const LOW = new Set(['rewind', 'paper', 'locals', 'regionals', 'nationals', 'retrocity', 'retrocitynight']), up = b => LOW.has(b || 'rewind') ? '' : ';top:-3.9px';   // the other boards sit a touch higher
export const inDuel = (id, board) => `<div class="vwd" style="background-image:url(assets/scenes/sleeve-${esc(board || 'rewind')}.webp?v=${BOARD_V})"><i class="vdp" style="${DECK};${bg(id)}${up(board)}"></i><i class="vdp vds" style="${SETC};${bg(id)}${up(board)}"></i>${[0, 1, 2, 3, 4].map(i => { const a = i - 2; return `<i class="vdh" style="left:${209 + a * 79}px;transform:translateY(${a * a * 7}px) rotate(${a * 5}deg);${bg(id)}"></i>`; }).join('')}</div>`;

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
  .vw .set .fan i{position:absolute;top:3px;width:30px;height:44px;border-radius:3px;background:url(assets/sleeves/sets.webp?v=${SMALL_V}) 0 0/90px auto;box-shadow:0 2px 6px #000a}
  .vw .set b{display:block;font-weight:600;font-size:17px;line-height:1.2}
  .vw .set small{font-size:14px;color:#c9b99f}
  .vw button.set.on{background:#3b281c;border-color:#ff6a2a}
  .vw button.set{position:relative}.vw .set b{white-space:nowrap}.vw .set .rch{position:absolute;right:10px;bottom:9px;padding:2px 8px;border-radius:999px;font:700 12px/1.25 'Space Grotesk',sans-serif;font-style:normal;white-space:nowrap}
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
  .vw .cell .n{font-size:${m ? 12 : 15}px;font-weight:500;line-height:1.15;text-align:center;max-width:100%;height:2.3em;text-wrap:balance}
  .vw .cell.on .sl{outline:${m ? 2 : 3}px solid #ff6a2a;outline-offset:${m ? 2 : 4}px}
  .vw .stagebg{position:absolute;inset:0;overflow:hidden;border-radius:12px}
  .vw .stagebg:before{content:'';position:absolute;inset:-60px;background:var(--a) center/cover;filter:blur(26px) brightness(.42) saturate(1.2)}
  .vw .bar{height:8px;border-radius:4px;background:#150d08;overflow:hidden}
  .vw .bar i{display:block;height:100%;background:#ffb43c}
  .vw button.grp{display:flex;align-items:center;gap:8px;width:calc(100% - 28px);margin:0 14px;min-height:46px;padding:0 14px;background:#0f0a07;border:1px solid #6a4838;border-radius:10px;color:#fff3e2;font-weight:600;font-size:16px;text-align:left}
  .vw .grp small{font:700 13px 'Space Mono',monospace;color:#ffb27a}
  .vw .grp em{margin-left:auto;font-style:normal;font-weight:500;font-size:13px;color:#a8947f}
  .vw .grp svg{width:18px;height:18px;flex:none;fill:none;stroke:#ff8a45;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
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
  .vw .vpin>.colx,.vw .vtro>.colx,.vw .vplq>.colx{inset:auto;left:0;top:0;transform-origin:0 0;z-index:0}
  .vw .vpin>.colx{width:120px;height:120px}
  .vw .vtro>.colx{width:200px;height:240px}`;
// the board still also shows in the phone's sheet, outside the page: plain rules, not scoped
export const sheetCSS = `#stage.m .gsheet{position:absolute;z-index:70;left:0;right:0;bottom:0;box-sizing:border-box;max-height:85%;overflow-y:auto;background:#1a130f;border-top:1px solid #6a4838;border-radius:18px 18px 0 0;padding:4px 14px max(18px,calc(var(--sab,0px) + 8px));color:#fff3e2;font-family:'Space Grotesk',sans-serif}
#stage.m .gsheet h3{margin:0 0 8px 4px;font:700 19px 'Space Grotesk',sans-serif;color:#fff3e2;text-transform:none;letter-spacing:normal}
#stage.m .gsheet>.grab::before{background:#987558}
#stage.m .gsGrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 6px}
#stage.m .gsGrid button{appearance:none;margin:0;border:0;background:none;display:flex;align-items:center;justify-content:space-between;gap:6px;min-height:44px;padding:0 10px;border-radius:8px;font:600 14px/1.15 'Space Grotesk',sans-serif;letter-spacing:normal;text-transform:none;text-align:left;color:#e9dccb}
#stage.m .gsGrid small{flex:none;font-size:12px;color:#a8947f}
#stage.m .gsGrid [aria-pressed=true]{background:#48220e;box-shadow:inset 0 0 0 1px #ff8d45;color:#fff3e2}#stage.m .gsGrid [aria-pressed=true] small{color:#ffb27a}`;
export const duelCSS = `.vwd{position:absolute;left:0;top:0;width:536px;height:560px;overflow:hidden;background:#140d09 center/100% 100%;transform-origin:0 0}
.vwd i{position:absolute;left:0;top:0;background:#1c130d center/100% 100%;border-radius:5px;transform-origin:0 0}
.vwd .vds{box-shadow:0 6px 16px #000a}
.vwd .vdh{top:404px;width:118px;height:172px;border-radius:6px;box-shadow:-3px 4px 12px #000b;transform-origin:50% 160%}`;

/* ---------- the pages. C: what js/collection.js passes in. PG: what is open { k, g (set), sel, f (filter), vm (up close | duel), buy, busy } ---------- */
const act = (x, PG, tix) => PG.busy ? ['Getting it...', 'tix', 1] : x.eq ? ['In use', 'check', 1] : x.own ? ['Use this sleeve', 'check'] : x.cost > tix ? [`Need ${(x.cost - tix).toLocaleString('en-US')} more tickets`, 'tix', 1]
  : x.cost ? PG.buy === x.id ? [`Use ${x.cost} tickets`, 'check'] : [`Get it for ${x.cost} tickets`, 'tix'] : [x.how, x.drop ? 'gift' : 'lock', 1];
const btn = ([t, i, off], s = '', d = 'data-pe', dark = off, z = 22) => `<button type="button" class="btn${dark ? ' dkk' : ''}" ${d}${off ? ' disabled' : ''} style="${s}">${ic(i, z)}<span>${t}</span></button>`;
const tag = x => x.eq ? '<span class="tag eq">In use</span>' : x.own ? '' : x.cost ? `<span class="tag">${ic('tix', 13)}${x.cost}</span>` : `<span class="tag" style="padding:0 6px">${ic(x.drop ? 'gift' : 'lock', 14)}</span>`;
const n = L => L.filter(x => x.own).length;
const list = (L, on, thumb) => L.map((g, i) => `<button type="button" class="set${i === on ? ' on' : ''}" data-set="${i}" aria-pressed="${i === on}"><span class="fan">${thumb(g)}</span><span style="min-width:0"><b>${esc(g.n)}</b><small>${n(g.it)} of ${g.it.length}</small></span>${g.c ? `<i class="rch" style="color:${g.c};background:${g.c}29;box-shadow:inset 0 0 0 1px ${g.c}8c">${g.rn}</i>` : ''}</button>`).join('');
// phones: the open group is one button; every group is in the sheet it opens
const pick = (L, on) => `<button type="button" class="grp" data-grp aria-haspopup="dialog"><span>${esc(L[on].n)}</span><small>${n(L[on].it)}/${L[on].it.length}</small><em>${L.length} groups</em><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>`;
export const groupSheet = (title, L, on) => `<h3>${title}</h3><div class="gsGrid">${L.map((g, i) => `<button type="button" data-g="${i}" aria-pressed="${i === on}">${esc(g.n)}<small>${n(g.it)}/${g.it.length}</small></button>`).join('')}</div>`;
const seg = (L, on, d) => `<div class="seg">${L.map(([k, t]) => `<button type="button" class="${k === on ? 'on' : ''}" ${d}="${k}" aria-pressed="${k === on}">${t}</button>`).join('')}</div>`;

function sleeveSets(items) {
  const G = [];
  for (const x of items) { const name = x.set || (x.gx ? 'Gauntlet' : 'Starter'); let g = G.find(q => q.n === name); if (!g) G.push(g = { n: name, it: [] });
    const r = x.r || (x.gx ? 'l' : 'c'); g.it.push({ ...x, r, drop: !!x.set && !x.cost, how: x.gx ? 'Win it in the Gauntlet' : 'Rare drop after a duel' });
    if (!g.b) { g.b = x.set ? `${RN[r]} · ${x.cost ? x.cost + ' tickets each' : 'found as rare drops'}` : x.gx ? 'Won by beating the Gauntlet' : 'Yours from day one'; if (x.set) { g.c = RC[r]; g.rn = RN[r]; } } }
  return G;
}
function sleeves(C, PG, m) {
  const L = sleeveSets(C.sleeves()), tix = C.tix(), all = L.flatMap(g => g.it);
  if (PG.g == null) { const s = all.find(x => x.key === PG.sel) || all[0]; PG.g = L.findIndex(g => g.it.includes(s)); PG.sel = s.key; }
  const g = L[PG.g] || L[0], x = g.it.find(q => q.key === PG.sel) || g.it[0]; PG.sel = x.key;
  const show = m || PG.f === 'all' ? g.it : g.it.filter(q => PG.f === 'own' ? q.own : !q.own && q.cost && q.cost <= tix), a = act(x, PG, tix), ask = !!x.cost && !x.own && PG.buy === x.id && !PG.busy;
  if (m) return `<div style="position:absolute;left:14px;right:14px;top:4px;height:226px;border-radius:14px;border:1px solid #4a3528;--a:url(${sleeveSmall(x.id)})"><div class="stagebg"></div><div class="sl big" style="position:absolute;left:18px;top:16px;width:131px;height:192px;transform:rotate(-3deg);background-image:url(${sleeveUrl(x.id)}),url(${sleeveSmall(x.id)})"></div>
      <div style="position:absolute;left:168px;right:12px;top:14px"><div class="kick" style="font-size:12px;color:${RC[x.r]}">${RN[x.r]}</div><div class="nm" style="font-weight:700;font-size:22px;line-height:1.15;margin-top:2px">${esc(x.name)}</div></div>
      <div style="position:absolute;left:168px;right:12px;bottom:14px;display:grid;gap:9px">${ask ? btn(['Cancel', 'x'], 'height:44px;font-size:14.5px;gap:7px', 'data-cx', 1, 18) : btn(['See it in a duel', 'r'], 'height:44px;font-size:14.5px;flex-direction:row-reverse;gap:4px', 'data-pv', 1)}${btn([a[0].replace('Get it for ', 'Get · '), a[1], a[2]], 'height:46px;font-size:15px;gap:7px', 'data-pe', a[2])}</div></div>
    <div style="position:absolute;left:0;right:0;top:242px">${pick(L, L[PG.g] ? PG.g : 0)}</div>
    <div class="sc" data-keep="grid" style="position:absolute;left:0;right:0;top:296px;bottom:0;padding:14px 14px 34px"><div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:15px 12px">${show.map(y => `<button type="button" class="cell${y === x ? ' on' : ''}" data-pi="${esc(y.key)}" aria-pressed="${y === x}"><span class="sl" style="width:100%;aspect-ratio:421/614;${bg(y.id)}">${tag(y)}</span><span class="n">${esc(y.name)}</span></button>`).join('')}</div></div>`;
  const many = g.it.length > 15, fan = q => [0, 1, 2].map(i => `<i style="left:${i * 15}px;transform:rotate(${(i - 1) * 7}deg);background-position:${-i * 30}px ${-STRIP.indexOf(q.n) * 44}px"></i>`).join('');
  return `<div class="pan sc" data-keep="sets" style="left:136px;top:136px;width:290px;height:calc(804px + var(--tall,0px));padding:8px">${list(L, PG.g, fan)}</div>
    <div class="pan sc" data-keep="grid" style="left:442px;top:136px;width:790px;height:calc(804px + var(--tall,0px));padding:20px 26px"><div style="display:flex;align-items:center;justify-content:space-between"><div><div style="font-weight:700;font-size:28px;line-height:1.1">${esc(g.n)}</div><div style="font-size:16px;color:${g.c || '#d8c8ae'};margin-top:4px">${g.b}</div></div>${seg([['all', 'All'], ['own', 'Owned'], ['get', 'Can get now']], PG.f, 'data-pf')}</div>
      <div style="display:grid;grid-template-columns:repeat(${many ? 5 : 4},minmax(0,1fr));gap:${many ? 10 : g.it.length > 8 ? 9 : 22}px 8px;margin-top:22px">${show.map(y => `<button type="button" class="cell${y === x ? ' on' : ''}" data-pi="${esc(y.key)}" aria-pressed="${y === x}"><span class="sl" style="width:${many ? 95 : 140}px;aspect-ratio:421/614;${bg(y.id)}">${tag(y)}</span><span class="n">${esc(y.name)}</span></button>`).join('') || `<div class="none">${PG.f === 'own' ? "You don't have any sleeves from this set yet." : g.it.every(q => q.own) ? 'You have this whole set.' : g.it.some(q => q.cost) ? 'Nothing you can get with your tickets yet.' : "These can't be bought with tickets."}</div>`}</div></div>
    <div class="pan" style="left:1248px;top:136px;width:536px;height:calc(804px + var(--tall,0px));--a:url(${sleeveSmall(x.id)})"><div class="stagebg" style="height:560px;bottom:auto;border-radius:13px 13px 0 0">${PG.vm === 'duel' ? inDuel(x.id, C.board()) : `<div style="position:absolute;inset:0;perspective:1100px"><div class="sl" style="position:absolute;left:58px;top:66px;width:270px;aspect-ratio:421/614;transform:rotate(-9deg);filter:brightness(.6);${bg(x.id)}"></div><div class="sl big" style="position:absolute;left:122px;top:42px;width:312px;aspect-ratio:421/614;transform:rotateY(-13deg) rotateX(4deg);box-shadow:14px 22px 40px #000b;background-image:url(${sleeveUrl(x.id)}),url(${sleeveSmall(x.id)})"><i style="position:absolute;inset:0;border-radius:inherit;background:linear-gradient(115deg,transparent 30%,#fff4 44%,transparent 56%)"></i></div></div>`}</div>
      <div style="position:absolute;left:0;right:0;top:506px;text-align:center">${seg([['close', 'Up close'], ['duel', 'In a duel']], PG.vm, 'data-vm')}</div>
      <div style="position:absolute;left:28px;right:28px;top:586px"><div class="kick" style="color:${RC[x.r]}">${RN[x.r]}</div><div class="nm" style="font-weight:700;font-size:34px;line-height:1.15;margin-top:4px">${esc(x.name)}</div><div style="font-size:17px;color:#d8c8ae;margin-top:8px;line-height:1.4">Goes on the back of every card in your Deck.</div></div>
      <div style="position:absolute;left:28px;right:28px;bottom:28px;display:flex;gap:12px">${btn(a, 'flex:1')}${ask ? btn(['Cancel', 'x'], 'width:150px', 'data-cx', 1) : ''}</div></div>`;
}

// which list a badge sits in, from how it is earned
export const badgeSet = how => /everyone|reach level/i.test(how) ? 'Levels' : /in a row|streak|without/i.test(how) ? 'Streaks' : /#1|top \d|leaderboard|finish/i.test(how) ? 'Leaderboards' : /^win|beat/i.test(how) ? 'Wins' : 'Special';
const titleSets = B => ['Levels', 'Wins', 'Streaks', 'Leaderboards', 'Special'].map(k => ({ n: k, it: B.filter(y => badgeSet(y.need) === k) })).filter(q => q.it.length);
// All comes first and holds every badge under its group's name (Zack, 2026-12-24: "make an all option at the top that shows every one of them")
const badgeSets = B => { const G = titleSets(B); return [{ n: 'All', it: G.flatMap(q => q.it), sub: G }, ...G]; };
export const groupsOf = (C, k) => k === 'sleeves' ? sleeveSets(C.sleeves()) : badgeSets(C.badges());
function titles(C, PG, m) {
  const T = PG.k === 'titles';
  const B = C.badges(), L = badgeSets(B);
  if (PG.g == null) PG.g = 0;   // every page opens on its first group (Zack, 2026-12-24: "it should never start like in the middle")
  const g = L[PG.g] || L[0], y = g.it.find(q => q.key === PG.sel) || g.it[0]; PG.sel = y.key;
  const show = m || PG.f === 'all' ? g.it : PG.f === 'own' ? g.it.filter(q => q.own) : g.it.filter(q => !q.own).sort((a, b) => b.pct - a.pct);
  const cells = g.sub && PG.f !== 'get' ? () => g.sub.map(q => { const l = q.it.filter(z => show.includes(z)); return l.length ? `<div class="gh">${q.n}<small>${n(q.it)} of ${q.it.length}</small></div>${l.map(cell).join('')}` : ''; }).join('') : () => show.map(cell).join('');
  // not earned yet: drawn gray with a lock (Zack, 2026-12-24: "grayed out and locked"), as gray paint because Safari draws nothing at all under a CSS filter here
  const pin = (q, s, bright) => `<div class="vpin" style="width:${s}px;height:${s}px"><div class="colx" style="transform:scale(${s / 124})">${C.pin({ ...q, own: true, gray: !q.own && !bright }, 124)}</div>${q.own || bright ? '' : `<i class="vlk">${ic('lock', 14)}</i>`}</div>`;
  const plq = (q, w, bright) => `<div class="vplq" style="width:${w}px;height:${w * 150 / 290}px"><div class="colx" style="transform:scale(${w / 290})">${C.plaque(q, !q.own && !bright)}</div>${q.own || bright ? '' : `<i class="vlk">${ic('lock', 14)}</i>`}</div>`;
  const s = m ? 54 : 74, cell = q => T ? `<button type="button" class="ttl tcl${q === y ? ' on' : ''}${q.own ? '' : ' lkd'}" data-pi="${esc(q.key)}" aria-pressed="${q === y}" aria-label="${esc(q.name)}">${plq(q, m ? 150 : 218)}<span style="display:block;text-align:center;color:#c9b99f;line-height:1.25">${q.eq ? 'Showing now' : q.own ? 'You can wear this' : esc(q.need)}</span></button>` : `<button type="button" class="ttl${q === y ? ' on' : ''}${q.own ? '' : ' lkd'}" data-pi="${esc(q.key)}" aria-pressed="${q === y}">${pin(q, s)}<span style="flex:1;min-width:0"><b style="display:block;font-weight:700;font-size:${m ? 17 : 19}px;line-height:1.15">${esc(q.name)}</b><span style="display:block;color:#c9b99f;line-height:1.25;margin-top:3px">${q.own ? 'You have this one' : esc(q.need)}</span>${q.own || !(q.pct > 0) ? '' : `<span class="bar" style="display:block;margin-top:8px"><i style="width:${Math.max(3, Math.min(100, q.pct))}%"></i></span>`}</span></button>`;
  const me = C.me(), plate = z => `<div style="display:flex;align-items:center;gap:${14 * z}px;background:linear-gradient(#3a2b21,#2a1d15);border:1px solid #6b5140;border-radius:14px;padding:${12 * z}px ${18 * z}px"><div style="width:${66 * z}px;height:${66 * z}px;flex:none;border-radius:50%;border:3px solid #ff8a3c;background:url(assets/art/89631139.webp) center/cover;${me.pic || ''}"></div><div style="min-width:0"><div style="display:flex;align-items:baseline;gap:6px;font-weight:700;font-size:${20 * z}px;line-height:1.28"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(me.name || 'Your name')}</span><small style="flex:none;font:400 ${14 * z}px 'Space Mono',monospace;color:#c9b99f">Lv ${me.level || 1}</small></div><div class="pt" style="font-weight:600;font-size:${16 * z}px;line-height:1.28;color:#ffc36b">${esc(y.name)}</div><div style="font:700 ${30 * z}px 'Space Grotesk',sans-serif;color:#ffb861;line-height:1.05">8000</div></div></div>`;
  const a = !y.own ? ['Keep going', 'lock', 1] : !C.signed() ? ['Sign in to use titles', 'user'] : y.eq ? ['Showing now', 'check', 1] : ['Wear this title', 'check'];
  const dark = !y.own ? 'Not earned yet' : 'Earned', grid = `<div style="position:absolute;left:0;right:0;top:${T ? 194 : 146}px">${pick(L, L[PG.g] ? PG.g : 0)}</div><div class="sc" data-keep="grid" style="position:absolute;left:0;right:0;top:${T ? 248 : 200}px;bottom:0;padding:10px 14px 34px;display:grid;grid-template-columns:repeat(${T ? 2 : 1},minmax(0,1fr));gap:9px;align-content:start">${cells()}</div>`;
  const prog = y.own || !(y.pct > 0) ? '' : `<div class="bar" style="margin-top:${m ? 8 : 16}px"><i style="width:${Math.max(3, Math.min(100, y.pct))}%"></i></div>`;
  if (m && !T) return `<div style="position:absolute;left:14px;right:14px;top:4px;height:130px;border-radius:14px;border:1px solid #4a3528;background:radial-gradient(circle at 22% 50%,#5a3a22,#1b110b 78%)"><div style="position:absolute;left:14px;top:15px">${pin(y, 98, 1)}</div><div style="position:absolute;left:128px;right:14px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center"><div class="kick" style="font-size:12px;color:${y.own ? '#8fdc9a' : '#d9cbb4'}">${dark}</div><div class="nm" style="font-weight:700;font-size:21px;line-height:1.2">${esc(y.name)}</div><div style="font-size:14px;line-height:1.3;color:#d8c8ae;margin-top:3px">${esc(y.need)}</div>${prog}</div></div>${grid}`;
  if (m) return `<div style="position:absolute;left:14px;right:14px;top:4px;height:178px;border-radius:14px;border:1px solid #4a3528;background:radial-gradient(circle at 22% 40%,#5a3a22,#1b110b 78%)"><div style="position:absolute;left:14px;right:14px;top:12px">${plate(.9)}</div><div style="position:absolute;left:14px;right:14px;bottom:13px">${btn(a, 'height:46px;font-size:16px')}</div></div>${grid}`;
  return `<div class="pan" style="left:136px;top:136px;width:290px;height:calc(804px + var(--tall,0px));padding:8px">${list(L, PG.g, q => T ? `<span style="position:absolute;left:0;top:8px">${plq(q.it[0], 62, 1)}</span>` : `<span style="position:absolute;left:6px;top:0">${pin(q.it[0], 50, 1)}</span>`)}</div>
    <div class="pan sc" data-keep="grid" style="left:442px;top:136px;width:790px;height:calc(804px + var(--tall,0px));padding:20px 22px"><div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:20px"><div style="font-weight:700;font-size:28px">${g.n}</div>${seg([['all', 'All'], ['own', 'Earned'], ['get', 'Closest']], PG.f, 'data-pf')}</div><div style="display:grid;grid-template-columns:repeat(${T ? 3 : 2},minmax(0,1fr));gap:12px">${cells() || `<div class="none">${PG.f === 'own' ? 'Nothing earned here yet.' : 'You have all of these.'}</div>`}</div></div>
    <div class="pan" style="left:1248px;top:136px;width:536px;height:calc(804px + var(--tall,0px))"><div style="position:absolute;inset:0 0 auto;height:560px;border-radius:13px 13px 0 0;background:radial-gradient(circle at 50% 36%,#5a3a22,#1b110b 72%)">${T ? `<div style="position:absolute;left:93px;top:70px">${plq(y, 350, 1)}</div><div style="position:absolute;left:0;right:0;top:310px;text-align:center;font-size:16px;color:#c9b99f">What other players see</div><div style="position:absolute;left:68px;top:348px;width:400px">${plate(1.15)}</div>` : `<div style="position:absolute;left:108px;top:110px">${pin(y, 320, 1)}</div>`}</div><div style="position:absolute;left:28px;right:28px;top:586px"><div class="kick" style="color:${y.own ? '#8fdc9a' : '#d9cbb4'}">${dark}</div><div class="nm" style="font-weight:700;font-size:34px;line-height:1.28;margin-top:4px">${esc(y.name)}</div><div style="font-size:17px;color:#d8c8ae;margin-top:8px;line-height:1.4">${!y.own ? esc(y.need + (y.prog ? ' · ' + y.prog : '')) : T ? 'Shows under your name online and on your profile.' : 'Shows on your profile. It also unlocks the title of the same name.'}</div>${prog}</div>${T ? `<div style="position:absolute;left:28px;right:28px;bottom:28px">${btn(a)}</div>` : ''}</div>`;
}

function rewards(C, PG, m) {
  const R = C.rewards(), lv = C.me().level || 1, at = Math.max(0, R.findLastIndex(y => y.own)), now = R[at], next = R[at + 1], left = next ? next.from - lv : 0, part = next ? (lv - now.from) / (next.from - now.from) : 1, lvls = left + (left === 1 ? ' level' : ' levels');
  const tro = (y, s, dim) => `<div class="vtro" style="width:${s}px;height:${s * 1.2}px"><div class="colx" style="transform:scale(${s / 200})${dim ? ';filter:saturate(.7) brightness(.62)' : ''}">${C.trophy({ ...y, own: true, eq: false })}</div></div>`;
  const how = y => y === now ? 'You are here' : y.own ? y.from === 1 ? 'Where everyone starts' : 'Reached at level ' + y.from : 'Reach level ' + y.from;
  if (m) return C.defs + `<div class="sc" data-keep="grid" style="position:absolute;inset:0;padding:4px 14px 34px"><div style="border-radius:14px;border:1px solid #4a3528;background:radial-gradient(circle at 24% 50%,#5a3a22,#1b110b 78%);height:170px;display:flex;align-items:center;gap:12px;padding:0 14px">${tro(now, 118)}<div style="flex:1;min-width:0"><div style="font-weight:700;font-size:23px;line-height:1.1">You're ${esc(now.name)}</div><div style="font-size:15px;color:#d8c8ae;margin:6px 0 12px">${next ? `${lvls} to ${esc(next.name)}` : 'You reached every rank'}</div><div class="bar"><i style="width:${Math.max(10, part * 100)}%"></i></div></div></div>
      ${R.filter(y => y !== now).map(y => `<div class="rw" style="display:flex;align-items:center;gap:14px;height:104px;margin-top:9px;padding:0 14px;border-radius:12px;background:#1d130de0;border:1px solid #4a3528">${tro(y, 74, !y.own)}<div style="flex:1"><div style="font-weight:700;font-size:18px">${esc(y.name)}</div><div style="font-size:14.5px;color:#c9b99f;margin-top:3px">${how(y)}</div></div><span style="color:${y.own ? '#ffb43c' : '#a08b74'}">${ic(y.own ? 'check' : 'lock')}</span></div>`).join('')}</div>`;
  const step = 1590 / R.length, fill = Math.min(100, (28 + step * (at + .5 + (next ? part : 0)) - 56) / 1534 * 100);
  return C.defs + `<div class="pan" style="left:136px;right:136px;top:136px;height:calc(804px + var(--tall,0px));background:radial-gradient(ellipse at 50% 30%,#4a2f1cee,#160e09f2 70%)"><div style="position:absolute;left:56px;right:56px;top:40px;display:flex;justify-content:space-between;align-items:flex-end"><div><div style="font-weight:700;font-size:36px;line-height:1.28">You're ${esc(now.name)}</div><div style="font-size:18px;color:#d8c8ae;margin-top:6px">${next ? `${lvls} to go until ${esc(next.name)}` : 'You reached every rank'}</div></div>${btn(['See Ranks', 'r'], 'width:200px;height:54px;font-size:17px;flex-direction:row-reverse', 'data-pe', 1)}</div>
      <div style="position:absolute;left:56px;right:56px;top:586px;height:12px;border-radius:6px;background:#0e0805;border:1px solid #5a4333"><i style="display:block;height:100%;width:${fill}%;border-radius:6px;background:#ffb43c"></i></div>
      <div style="position:absolute;left:28px;right:28px;top:146px;display:grid;grid-template-columns:repeat(${R.length},1fr)">${R.map(y => `<div class="rw" style="display:flex;flex-direction:column;align-items:center;height:640px"><div style="height:420px;display:flex;align-items:flex-end">${tro(y, 262, !y.own)}</div><div style="width:34px;height:34px;border-radius:50%;margin-top:9px;position:relative;z-index:2;display:grid;place-items:center;background:${y.own ? '#ffb43c' : '#33241a'};border:2px solid ${y.own ? '#ffdf9c' : '#6b5140'};color:${y.own ? '#2a1608' : '#d8c8ae'}">${ic(y.own ? 'check' : 'lock', 16)}</div><div style="font-weight:700;font-size:22px;margin-top:14px">${esc(y.name)}</div><div style="font-size:16px;color:#c9b99f;margin-top:4px">${how(y)}</div></div>`).join('')}</div></div>`;
}
export const PAGES = { sleeves: ['Sleeves', sleeves], titles: ['Titles', titles], badges: ['Badges', titles], rewards: ['Rewards', rewards] };
