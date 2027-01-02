/* A player's nine skills in the game (Zack, 2026-12-31): the XP as the account last sent it, or a guest's own, and what the levels unlock.
   Counting is in js/xp.js (skillGain), the reward list in js/skill-rewards.js. */
import { skillLevel, skillTotal, SKILLS } from './xp.js?v=1277&b=1798868486';
import { SKILL_IDS, SKILL_TITLES, skillArt, skillHas } from './skill-rewards.js?v=1277&b=1798868486';
import { own, earned } from './owned.js?v=1277&b=1798868486';
const KEY = 'lrplay:skills', NONE = SKILLS.map(() => 0);
let G = { uid: () => '', guest: () => null };
const rec = () => { try { const o = JSON.parse(localStorage.getItem(KEY)); return o && o.uid === (G.uid() || 'guest') ? o : null; } catch (e) { return null; } };
const kept = () => { const o = rec(); return o && Array.isArray(o.x) ? o.x : null; };
export const skillXp = () => { const x = (G.uid() ? kept() : G.guest()) || NONE; return NONE.map((_, i) => +x[i] || 0); };
export const skillLevels = () => skillXp().map(x => skillLevel(x).level);
export const skillsTotal = () => skillTotal(skillXp());
/* the account's numbers: from Ranks, a counted duel or an online result */
export function skillsFrom(x) { const u = G.uid(); if (!u || !Array.isArray(x) || x.length !== NONE.length) return;
  try { localStorage.setItem(KEY, JSON.stringify({ uid: u, x, last: rec()?.last })); } catch (e) {} changed(); }
export const skillsClaimed = c => { if (c && c.sk) { setLast(c.sk.got); skillsFrom(c.sk.was.map((v, i) => v + c.sk.got[i])); } };
// what the last duel gave each skill (Skills page, and once on Home): the account's beside its XP, a guest's under its own name
export const lastDuel = () => { const l = rec()?.last; return l && Array.isArray(l.got) && l.got.length === NONE.length ? l : null; };
export function setLast(got) { put({ got, at: Date.now() }); }
export const seenLast = () => { const l = lastDuel(); if (l && !l.seen) put({ ...l, seen: 1 }); };
function put(last) { const u = G.uid() || 'guest'; try { localStorage.setItem(KEY, JSON.stringify({ uid: u, x: rec()?.x, last })); } catch (e) {} }
/* sleeves and boards are given here; coins and deck boxes by js/coin-box.js, which reads the levels; titles and player cards are read from the level */
export function changed() { const lv = skillLevels();
  for (const kind of ['sleeve', 'board']) for (const k of skillArt(kind)) { const id = 'sk_' + k; if (skillHas(lv, kind, id) && !earned(kind, id)) own(kind, id, 'skill'); }
  dispatchEvent(new CustomEvent('lr:skills')); }
export const skillTitles = () => { const lv = skillLevels(); return Object.keys(SKILL_TITLES).filter(id => skillHas(lv, 'title', id)); };
export const skillCards = () => { const lv = skillLevels(); return skillArt('card').map(k => 'sk_' + k).filter(id => skillHas(lv, 'card', id)); };
export function initSkills(g) { G = { ...G, ...g }; changed(); }
self.lrSkills = { xp: skillXp, levels: skillLevels, total: skillsTotal, ids: SKILL_IDS };
