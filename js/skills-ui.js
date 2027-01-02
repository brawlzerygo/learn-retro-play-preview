/* Skills on screen (Zack, 2026-12-31): the Skills page, the stone panel beside Duel on the web Home (slim, big or pinned to the side, the player's
   choice) and the banner under the tiles on phones. Numbers: js/skills.js. Look: css/skills.css. */
import { skillLevel, skillNeed, SKILLS } from './xp.js?v=1277&b=1798868486';
import { SKILL_IDS, SKILL_NAMES, SKILL_STEPS, SKILL_TITLES, skillArt, skillGot } from './skill-rewards.js?v=1277&b=1798868486';
import { skillXp, lastDuel, seenLast } from './skills.js?v=1277&b=1798868486';
import { coinUrl, boxUrl } from './coin-box.js?v=1277&b=1798868486';
import { sleeveUrl } from './owned.js?v=1277&b=1798868486';
let G = { show() {}, play() {}, mobile: false, boardImg: () => '', back: () => 'title' };
const MAX = SKILLS.length * 99, num = n => Math.round(n).toLocaleString('en-US');
const TO = [0, 0]; for (let n = 1; n < 99; n++) TO[n + 1] = TO[n] + skillNeed(n);   // the XP that reaches each level
const tier = l => l >= 75 ? 'gold' : l >= 50 ? 'silver' : l >= 25 ? 'bronze' : 'stone';
export const skillCoin = (id, lv) => `assets/skills/${id}-${tier(lv)}.webp?v=1&b=1798868486`;
const all = () => skillXp().map((x, i) => { const L = skillLevel(x), id = SKILL_IDS[i]; return { i, id, n: SKILL_NAMES[id], x, lv: L.level, into: L.into, need: L.need, f: L.need ? L.into / L.need : 1, c: skillCoin(id, L.level) }; });
const sum = L => L.reduce((a, s) => a + s.lv, 0);
const ic = (d, s) => `<svg class="sx-i" viewBox="0 0 24 24" width="${s}" height="${s}" aria-hidden="true">${d}</svg>`, CHEV = '<path d="M9 5l7 7-7 7"/>', LESS = '<path d="M5 12h14"/>', MORE = '<path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/>';
const bar = f => `<i class="sx-bar"><i style="width:${Math.min(100, f * 100)}%"></i></i>`, coin = s => `<img src="${s.c}" alt="" draggable="false">`;
// a reward's own picture; until its batch of art is in, the skill's coin stands in, dimmed
const pic = (kind, s) => { const id = 'sk_' + s.id; if (kind === 'title') return `<b class="sx-ttl">${SKILL_TITLES[id][0]}</b>`; if (!skillArt(kind).includes(s.id)) return `<img class="wait" src="${skillCoin(s.id, 1)}" alt="">`;
  return kind === 'card' ? self.lrPlayer?.cardIn?.(G.mobile ? 30 : 96, id) || '' : `<img class="sxk-${kind}" src="${kind === 'coin' ? coinUrl(id) : kind === 'box' ? boxUrl(id) : kind === 'sleeve' ? sleeveUrl(id) : G.boardImg(id)}" alt="">`; };
/* what earns XP in each skill: js/xp.js skillGain. Guard: tools/test_skills_ui.mjs counts each line with it */
export const EARN = { swordplay: [['Destroy a monster by battle', 25], ['Every 100 battle damage', 1]], demolition: [['Destroy a Spell or Trap', 50], ['Destroy a monster with an effect', 40]], cunning: [['Resolve a Trap', 50]], sorcery: [['Resolve a Spell', 40]],
  conjuring: [['Normal or Flip Summon', 10], ['Special Summon', 15], ['Tribute Summon', 40], ['Ritual, Fusion or Synchro Summon', 75]], reflexes: [['Chain Link 2', 150], ['Chain Link 3 or higher', 300]], necromancy: [['Bring a card back from the Graveyard', 60], ['Use an effect in the Graveyard', 60]],
  instinct: [['Use a monster effect', 22]], fortitude: [['Take no damage from an attack', 45], ['Every 10 Life Points you gain', 1]] };
const row = (a, b) => `<div><span>${a}</span><b>${b}</b></div>`;

/* ---------- the page ---------- */
let on = 2, picked = false;   // the skill that is open; the closest to a reward until you pick one
const nextOf = s => SKILL_STEPS.find(([n]) => n > s.lv);
const closest = L => L.filter(nextOf).map(s => ({ s, r: nextOf(s) })).sort((p, q) => TO[p.r[0]] - p.s.x - (TO[q.r[0]] - q.s.x))[0];
const panelH = (L, sel) => `<div class="sx-p"><div class="sx-ph"><b>Skills</b><span><span>Total skill level</span> <b>${sum(L)}<small>/${MAX}</small></b></span></div>${L.map(s => `<button type="button" class="sx-c${s.i === sel ? ' on' : ''}" data-sk="${s.i}" style="--c:${s.i % 3};--r:${s.i / 3 | 0}" aria-label="${s.n}, level ${s.lv}"${s.i === sel ? ' aria-current="true"' : ''}><b class="sx-t">${s.n}</b>${coin(s)}<span class="sx-n"><b>${s.lv}<small>/99</small></b>${bar(s.f)}</span></button>`).join('')}</div>`;
function detailH(s) { const r = nextOf(s), left = s.need - s.into;
  return `<div class="sx-d"><div class="sx-top">${coin(s)}<div><div class="nm"><b>${s.n}</b><span class="sx-tx"><span>Total XP</span> <b>${num(s.x)}</b></span></div>${bar(s.f)}<small>${s.lv >= 99 ? `<span>${num(s.x)} XP</span><span>Highest level</span>` : `<span class="web">${num(s.into)} of ${num(s.need)} XP</span><span><em>${num(left)} XP</em> <span>to level ${s.lv + 1}</span></span>`}</small></div><b class="sx-lv">${s.lv}<small>/99</small></b></div>
  <h4 class="web">Rewards</h4><div class="sx-rw">${SKILL_STEPS.map(([n, kind, name]) => `<div class="${s.lv >= n ? 'got' : r && r[0] === n ? 'nx' : 'lk'}"><span>${pic(kind, s)}</span><b>lvl ${n}</b><small>${G.mobile ? { box: 'Box', card: 'Card' }[kind] || name : name}</small></div>`).join('')}</div>
  <div class="sx-2"><div><h4>How to earn XP</h4>${EARN[s.id].map(([a, b]) => row(a, `${b} XP`)).join('')}</div><div class="web"><h4>Your progress</h4>${row('Total XP', num(s.x))}${r ? row(`To level ${r[0]}`, num(TO[r[0]] - s.x) + ' XP') : ''}${r && r[0] < 99 ? row('To level 99', num(TO[99] - s.x) + ' XP') : ''}</div></div>
  <p>Up to 300 XP a skill in one duel. Online duels pay x1.5, Beginner duels half.</p></div>`; }
const lastH = L => { const g = lastDuel()?.got, T = g ? L.map(s => ({ s, g: g[s.i] })).filter(x => x.g > 0).sort((p, q) => q.g - p.g).slice(0, 5) : [];
  return `<div class="sx-l"><h4>Last duel</h4>${T.length ? `<div>${T.map(x => `<span>${coin(x.s)}<b>+${num(x.g)}</b><small>${x.s.n}</small></span>`).join('')}</div>` : '<p>Finish a duel to earn skill XP.</p>'}</div>`; };
export function renderSkills() { const h = document.querySelector('#s-skills .skh'); if (!h) return; const L = all(); if (!picked) on = (closest(L) || { s: L[0] }).s.i;
  const y = h.querySelector('.sx-pg')?.scrollTop || 0;
  h.innerHTML = `<div class="cxHome colx sx-pg">${self.lrBar({ title: 'Skills', back: 'data-tb="back"' })}<div class="sx-in"><div class="sx-a">${panelH(L, on)}${G.mobile ? '' : lastH(L)}</div>${detailH(L[on])}${G.mobile ? lastH(L) : ''}</div></div>`;
  if (y) h.querySelector('.sx-pg').scrollTop = y; self.lrBarSync(); }
export function openSkill(i) { picked = i != null; if (picked) on = +i; G.play('click'); G.show('skills'); }

/* ---------- Home ---------- */
const SIZE = 'lrplay:skhome', size = () => { let v = ''; try { v = localStorage.getItem(SIZE); } catch (e) {} return v === 'big' || v === 'pin' ? v : 'slim'; };
const setSize = v => { try { localStorage.setItem(SIZE, v); } catch (e) {} };
// right after a duel, once: what each skill gained shows in green where its bar is, and a skill that leveled up is lit
const fresh = L => { const d = lastDuel(); if (!d || d.seen) return L; return L.map(s => ({ ...s, g: d.got[s.i], up: d.got[s.i] > 0 && skillLevel(s.x - d.got[s.i]).level < s.lv })); };
const under = s => s.g > 0 ? `<em>+${num(s.g)}</em>` : bar(s.f), lit = s => s.up ? ' lit' : '';
const toLv = (x, n) => `${num(x)} XP to lvl ${n}`;   // on its own, so it can be translated
const key = (v, d, t) => `<button type="button" class="sx-k" data-size="${v}" title="${t}" aria-label="${t}">${ic(d, 20)}</button>`;
function homeWeb() { const v = size(), L = fresh(all()), T = sum(L);
  if (v === 'pin') { const s = [...L].sort((p, q) => q.lv - p.lv || q.x - p.x)[0]; return `<button type="button" class="sx-stone sx-pin" data-size="slim" title="Show Skills" aria-label="Skills, total skill level ${T}">${coin(s)}<b>Skills</b><b class="n">${T}</b></button>`; }
  if (v === 'big') { const c = closest(L), p = c && [0, ...SKILL_STEPS.map(r => r[0])].filter(n => n <= c.s.lv).pop();
    return `<div class="sx-big"><div class="sx-p"><div class="sx-ph"><button type="button" data-open>Skills ${ic(CHEV, 24)}</button><span><span>Total skill level</span> <b>${T}</b></span>${key('slim', LESS, 'Make it smaller')}</div>${L.map(s => `<button type="button" class="sx-c${lit(s)}" data-sk="${s.i}" style="--c:${s.i % 3};--r:${s.i / 3 | 0}" aria-label="${s.n}, level ${s.lv}"><b class="sx-t">${s.n}</b>${coin(s)}<span class="sx-n"><b>${s.lv}</b>${under(s)}</span></button>`).join('')}</div>
    ${c ? `<button type="button" class="sx-nx" data-sk="${c.s.i}"><span class="pc">${pic(c.r[1], c.s)}</span><span class="tx"><small>Next reward</small><b><span>${c.s.n}</span> <span>${c.r[2].toLowerCase()}</span></b>${bar((c.s.x - TO[Math.max(p, 1)]) / (TO[c.r[0]] - TO[Math.max(p, 1)]))}<small>${toLv(TO[c.r[0]] - c.s.x, c.r[0])}</small></span></button>` : ''}</div>`; }
  return `<div class="sx-stone sx-slim"><div class="ks">${key('big', MORE, 'Make it bigger')}${key('pin', LESS, 'Pin it to the side')}</div><button type="button" class="go" data-open aria-label="Open Skills, total skill level ${T}">Skills <span>${T}</span>${ic(CHEV, 16)}</button><div class="ls">${L.map(s => `<button type="button" class="cl${lit(s)}" data-sk="${s.i}" title="${s.n}" aria-label="${s.n}, level ${s.lv}">${coin(s)}<span><b>${s.lv}</b>${under(s)}</span></button>`).join('')}</div></div>`; }
const homePhone = () => { const L = fresh(all()); return `<button type="button" class="sx-ban" data-open aria-label="Open Skills, total skill level ${sum(L)}"><span class="hd"><b>Skills</b><span><span>Total skill level</span> <b>${sum(L)}</b>${ic(CHEV, 18)}</span></span><span class="ls">${L.map(s => `<span class="${lit(s)}">${coin(s)}<b>${s.lv}</b></span>`).join('')}</span></button>`; };
export function skillsHome() { const f = document.querySelector('#four'), hp = f?.querySelector('#hp'); if (!hp) return; let e = f.querySelector('#sxHome'); if (!e) { e = document.createElement('div'); e.id = 'sxHome'; f.append(e); }
  const h = G.mobile ? homePhone() : homeWeb(); if (e._h !== h) { e._h = h; e.innerHTML = h; } f.dataset.sx = G.mobile ? 'ban' : size(); }

/* ---------- the nine, as other players see them: the back of a player card, My rank on phones. lv: the nine levels ---------- */
export const skillGrid = lv => `<div class="sx-g"><div class="hd"><b>Skills</b><b class="n">${lv.reduce((a, l) => a + l, 0)}<small>/${MAX}</small></b></div>${SKILL_IDS.map((id, i) => `<div class="c"><span>${SKILL_NAMES[id]}</span><img src="${skillCoin(id, lv[i])}" alt="" draggable="false"><b>${lv[i]}<small>/99</small></b></div>`).join('')}</div>`;
// the three best, on the front of the card
export const skillBest = lv => `<div class="sx-3">${lv.map((l, i) => [l, i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, 3).map(([l, i]) => `<span title="${SKILL_NAMES[SKILL_IDS[i]]}"><img src="${skillCoin(SKILL_IDS[i], l)}" alt="${SKILL_NAMES[SKILL_IDS[i]]}" draggable="false"><b>${l}</b></span>`).join('')}</div>`;

/* ---------- after a duel (js/post-duel.js) ----------
   since: when the picture opened; a duel's XP lands around then, and an older duel's never shows again. Level ups first, then the most XP. */
export function duelSkills(since) { const d = lastDuel(); if (!d || !(d.at > since - 20000)) return []; return all().map(s => { const g = d.got[s.i], was = skillLevel(s.x - g).level; return { ...s, g, was, up: s.lv > was, got: skillGot(was, s.lv).filter(([, k]) => k === 'title' || skillArt(k).includes(s.id)) }; }).filter(s => s.g > 0).sort((p, q) => q.up - p.up || q.g - p.g); }
// one skill: its bar with what this duel added in light, as the player's own bar
const gainBar = s => { const a = s.up ? 0 : 100 * (s.into - s.g) / (s.need || 1), b = 100 * s.f; return `<i class="sx-bar two">${a > 0 ? `<i style="width:${a}%"></i>` : ''}<i class="new" style="left:${a}%;width:${Math.max(0, b - a)}%"></i></i>`; };
const UPC = '<em class="up" data-lg="skill">Level up</em>', BOOST = '<em class="on">Online x1.5</em>';
export function duelStrip(L, phone, online) { if (!L.length) return ''; const s = L[0], more = L.length - (phone ? 1 : 4);
  if (phone) return `<button type="button" class="sx-after" data-pd="@skills" aria-label="Skill XP from this duel">${coin(s)}<b>${s.n} <span>${s.lv}</span></b>${s.up ? UPC : `<em>+${num(s.g)} XP</em>`}<span class="end">${more > 0 ? `<span>+${more} ${more === 1 ? 'skill' : 'skills'}</span>` : ''}${ic(CHEV, 18)}</span></button>`;
  return `<button type="button" class="sx-after" data-pd="@skills" aria-label="Skill XP from this duel">${online ? BOOST : ''}${L.slice(0, 4).map(s => `<span class="one${s.up ? ' lit' : ''}">${coin(s)}<span><span class="nm"><b>${s.n} <span>${s.lv}</span></b>${s.up ? UPC : `<em>+${num(s.g)}</em>`}</span>${gainBar(s)}</span></span>`).join('')}<span class="end">${more > 0 ? `<span>+${more} ${more === 1 ? 'skill' : 'skills'}</span>` : ''}${ic(CHEV, 20)}</span></button>`; }
export const duelList = (L, online) => `<div class="sx-list"><div class="hd"><b>Skill XP</b>${online ? BOOST : ''}</div>${L.map(s => `<div class="rw${s.up ? ' lit' : ''}">${coin(s)}<div><span class="nm"><b>${s.n} <span>${s.lv}</span></b>${s.up ? UPC : ''}<em>+${num(s.g)} XP</em></span>${gainBar(s)}${s.got.length ? `<small>${s.got.map(([, k, n]) => `<span>${n}</span>`).join(', ')} <span>unlocked, in Collection</span></small>` : ''}</div></div>`).join('')}<button type="button" class="pd-k" data-pd="@skillsx"><span>Close</span></button></div>`;

export function initSkillsUI(g) { G = { ...G, ...g };
  document.addEventListener('click', e => { const h = e.target.closest?.('#sxHome'), p = !h && e.target.closest?.('#s-skills'); if (!h && !p) return; const z = e.target.closest('[data-size]'), k = e.target.closest('[data-sk]');
    if (z && h) { setSize(z.dataset.size); G.play('click'); return skillsHome(); }
    if (h) { if (k) openSkill(k.dataset.sk); else if (e.target.closest('[data-open]')) openSkill(); return; }
    if (k) { picked = true; on = +k.dataset.sk; G.play('select'); renderSkills(); if (G.mobile) document.querySelector('#s-skills .sx-d').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); else document.querySelector(`#s-skills [data-sk="${on}"]`)?.focus({ preventScroll: true }); } });
  let was = 'title'; addEventListener('lr:show', e => { if (was === 'title' && e.detail !== 'title') seenLast(); was = e.detail; if (e.detail === 'skills') { renderSkills(); document.querySelector('#mTabs [data-tab=title]')?.classList.add('on'); } if (e.detail === 'title') requestAnimationFrame(skillsHome); });
  addEventListener('lr:skills', () => { skillsHome(); if (document.querySelector('#s-skills.on')) renderSkills(); }); skillsHome(); }
self.lrSkillsUI = { open: openSkill, home: skillsHome };
