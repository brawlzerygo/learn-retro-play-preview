/* The dark panes, folder tabs, rows and buttons the menu screens share (approved pictures 2026-12-22, mockups/refresh and mockups/friends2).
   Screens write their markup with short class names and pass it through pz(), which adds the pz- prefix css/panes.css uses. */
import { xpRank } from './xp.js?v=1017&b=1798102276';
const LU = {   // Lucide (ISC)
  plus: '<path d="M5 12h14M12 5v14"/>', send: '<path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"/><path d="m21.854 2.147-10.94 10.939"/>',
  eye: '<path d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0"/><circle cx="12" cy="12" r="3"/>', more: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
  copy: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>', check: '<path d="M20 6 9 17l-5-5"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8"/>', swap: '<path d="m16 3 4 4-4 4"/><path d="M20 7H4"/><path d="m8 21-4-4 4-4"/><path d="M4 17h16"/>', search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  shuffle: '<path d="m18 14 4 4-4 4"/><path d="m18 2 4 4-4 4"/><path d="M2 18h1.973a4 4 0 0 0 3.3-1.7l5.454-8.6a4 4 0 0 1 3.3-1.7H22"/><path d="M2 6h1.972a4 4 0 0 1 3.6 2.2"/><path d="M22 18h-6.041a4 4 0 0 1-3.3-1.8l-.359-.45"/>',
  chev: '<path d="m9 18 6-6-6-6"/>', add: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/>', minus: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 11h-6"/>', ban: '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
  idcard: '<path d="M16 10h2"/><path d="M16 14h2"/><path d="M6.17 15a3 3 0 0 1 5.66 0"/><circle cx="9" cy="11" r="2"/><rect x="2" y="5" width="20" height="14" rx="2"/>',
  trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.66V17c0 1-3 1.5-3 5M14 14.66V17c0 1 3 1.5 3 5M18 2H6v7a6 6 0 0 0 12 0V2Z"/>', down: '<path d="m6 9 6 6 6-6"/>',
  monitor: '<rect width="20" height="14" x="2" y="3" rx="2"/><path d="M8 21h8M12 17v4"/>', globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20M2 12h20"/>', play: '<path d="M6 3 20 12 6 21z"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>', login: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3"/>',
  trash: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
 sliders: '<path d="M20 7h-9M14 17H5"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/>',
 cloud: '<path d="M12 13v8l-4-4M12 21l4-4M4.393 15.269A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.436 8.284"/>',
 list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>', pen: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>', filter: '<path d="M21 4h-7M10 4H3M21 12h-9M8 12H3M21 20h-5M12 20H3M14 2v4M8 10v4M16 18v4"/>',
  mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-10 6L2 7"/>', lock: '<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>' };
export const ic = (k, s = 18) => `<svg viewBox="0 0 24 24" aria-hidden="true" style="width:${s}px;height:${s}px">${LU[k] || ''}</svg>`;
export const pz = h => h.replace(/class="([^"]*)"/g, (m, c) => 'class="' + c.split(/\s+/).filter(Boolean).map(x => 'pz-' + x).join(' ') + '"');
export const RING = { 'Player 1': '#d9cbb4', 'Player 2': '#5fc4b8', 'Bonus Round': '#b28ae8', 'High Score': '#ffcf3f', 'Boss Level': '#ffcf3f', 'Hall of Fame': '#ffcf3f' };
export const rankOf = p => p.rank || xpRank(p.level || 1);
// a player's picture in a ring of their rank's color. st: the picture's own style, '' when they have none
export const face = (p, s, st, dim) => p.fdr ? `<span class="av${dim ? ' dimmed' : ''}" ${lrFdr.ring(s)} style="width:${s}px;height:${s}px">${lrFdr.pic(st && st + ';background-size:cover;background-position:center 25%')}</span>` : `<span class="av${dim ? ' dimmed' : ''}" style="width:${s}px;height:${s}px;border-color:${RING[rankOf(p)] || RING['Player 1']}">${st ? `<i style="${st};background-size:cover;background-position:center 25%"></i>` : `<i class="nopic">${ic('user', Math.round(s * .5))}</i>`}</span>`;
export const cap = (t, n, hot) => `<div class="cp">${t}${n != null ? ` <u${hot ? ' class="hot"' : ''}>${n}</u>` : ''}</div>`;
export const box = (k, v, s) => `<div class="bx"><small>${k}</small><b>${v}</b><i>${s}</i></div>`;
export const bar = p => `<div class="fbar"><i style="width:${Math.max(0, Math.min(100, p || 0))}%"></i></div>`;
// L: [key, label, count?]; attr: the data- name the screen listens for
export const tabs = (L, cur, attr = 'tab') => `<div class="tb2" role="tablist">${L.map(([k, t, n, cls]) => `<button type="button" role="tab" aria-selected="${k === cur}" class="${cls || ''}${k === cur ? ' on' : ''}" data-${attr}="${k}">${t}${n ? `<u>${n}</u>` : ''}</button>`).join('')}</div>`;
export const seg = (L, cur, attr) => `<div class="sg" role="group">${L.map(([k, t]) => `<button type="button" aria-pressed="${k === cur}" class="${k === cur ? 'on' : ''}" data-${attr}="${k}">${t}</button>`).join('')}</div>`;
export const note = (icon, t, d, b = '') => `<div class="nt"><div class="ni">${ic(icon, 34)}</div><b>${t}</b><p>${d}</p>${b ? `<div class="nb2">${b}</div>` : ''}</div>`;
