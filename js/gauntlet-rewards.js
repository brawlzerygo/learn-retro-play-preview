/* Gauntlet rewards (v1.96; blueprint: notes/sessions/game-design/specs/gauntlet-gameplay.md, "Final screen blueprint", Unlock rules).
   What a boss win and a run clear give, rolled once and saved on the run (RUN.rollOnce), so a reload never rerolls, then granted with
   js/owned.js. Fixed unlocks: a stage's board and sleeve the first time its boss is beaten (any format, any setting; losing the run later
   keeps them), Retro City's board and sleeve on a clear, their night and gold versions on a Hardcore clear. On top: one random drop per
   boss win and per clear (js/xp.js gxDrop: titles, badge styles; boards never drop), the format's champion badge and the clear titles. */
import * as RUN from './gauntlet-run.js?v=889&b=1797960104';
import { GX_POOL, gxCtx, gxCan, gxDrop, gxChamp, gxLegend } from './xp.js?v=889&b=1797960104';
import { own, has, list, GX_BOARDS } from './owned.js?v=889&b=1797960104';

const BOSS = { 3: { board: 'gx_b_shop', sleeve: 'gx_sl_tetsu', who: 'Old Man Tetsu', stage: 'Locals' },
  9: { board: 'gx_b_hall', sleeve: 'gx_sl_mirai', who: 'Mirai Kurogane', stage: 'Regionals' },
  13: { board: 'gx_b_arena', sleeve: 'gx_sl_yoru', who: 'Dr. Yoru Shinsei', stage: 'Nationals' } };
// The reward reveal uses the same landscape capture as the table gallery.
export const BOARD_ART = GX_BOARDS;
export const boardArt = id => Object.hasOwn(BOARD_ART, id) ? `assets/gallery/${BOARD_ART[id]}-web.jpg?v=3&b=1797960104` : '';
const FMTN = { goat: 'Goat', pc: 'Perfect Circle', edison: 'Edison' };
const CHAMP_KEY = () => RUN.profileKey('lrplay:gauntlet:champ');
const KIND = { title: 'Title', board: 'Board', sleeve: 'Sleeve', style: 'Badge style', badge: 'Badge' };
const ACT = { title: 'Wear title', board: 'Use this board', sleeve: 'Equip', style: 'Nice', badge: 'Nice' };

const item = (id, src, line) => { const it = GX_POOL[id]; return { id, kind: it[0], name: it[1], rar: it[2], src, line }; };
const ownedGx = () => list().map(x => x.id).filter(id => /^gx_/.test(id));
const ownKind = k => k === 'style' ? 'badge' : k;   // badge styles are kept with badges in owned.js
function drop(run, ev, stop) {
  const d = gxDrop(gxCtx(run, ev, stop), ownedGx(), RUN.rnd(), RUN.rnd());
  return d ? item(d.id, 'drop', ev === 'boss' ? 'A random drop from the boss.' : 'A random drop for clearing the run.') : null;
}
/* Your own deck (Zack, 2026-12-18: "common and rare only rewards"): each boss win rolls one Common or Rare drop, and only the Rare fixed
   unlocks are given. Boards, Epic and better, and the champion badge stay with runs that build their deck in the Gauntlet. */
const OWN_OK = id => 'cr'.includes(GX_POOL[id][2]);
function ownDrop(run, ev) {
  const ctx = gxCtx(run, ev), had = ownedGx(), left = r => Object.keys(GX_POOL).filter(id => GX_POOL[id][2] === r && gxCan(id, ctx) && !had.includes(id));
  const C = left('c'), R = left('r'), L = !R.length || (C.length && RUN.rnd() < 0.65) ? C : R;
  return L.length ? item(L[Math.floor(RUN.rnd() * L.length)], 'drop', 'A random drop from the boss.') : null;
}
function grant(items) { for (const x of items) if (!x.badge) own(ownKind(x.kind), x.id, 'gauntlet'); return items; }

/* after a boss's prize pick: the boss drop, plus the stage's board and sleeve the first time that boss falls */
export function bossRewards(run, stop) {
  const b = BOSS[stop]; if (!b) return [];
  return RUN.rollOnce(run, 'rw:' + stop, () => {
    const mine = run.start === 'own', out = [], d = mine ? ownDrop(run, 'boss') : drop(run, 'boss', stop); if (d) out.push(d);
    if (!(mine && !OWN_OK(b.board)) && !has('board', b.board)) out.push(item(b.board, 'first', `You beat the ${b.stage} boss. Use it in any duel, online too.`));
    if (!(mine && !OWN_OK(b.sleeve)) && !has('sleeve', b.sleeve)) out.push(item(b.sleeve, 'first', `${b.who}'s sleeve, for your first win over them.`));
    return grant(out);
  });
}

/* at the run's end, before the summary: the clear drop, the champion badge, the clear titles, Retro City's board and sleeve */
export function clearRewards(run) {
  if (run.start === 'own') return RUN.rollOnce(run, 'rw:clear', () => grant([['title', `gx_${run.fmt}_champ`], ['sleeve', 'gx_sl_city']]
    .filter(([k, id]) => GX_POOL[id] && OWN_OK(id) && !has(k, id)).map(([, id]) => item(id, 'fixed', 'For clearing a run with your own deck.'))));
  return RUN.rollOnce(run, 'rw:clear', () => {
    const hc = run.mode === 'hardcore', out = [], f = run.fmt, d = drop(run, 'clear'); if (d) out.push(d);
    let champ = {}; try { champ = JSON.parse(localStorage.getItem(CHAMP_KEY()) || '{}'); } catch (e) {}
    champ = gxChamp(champ, f, hc, Date.now()); try { localStorage.setItem(CHAMP_KEY(), JSON.stringify(champ)); } catch (e) {}
    own('badge', 'gx_champ_' + f, 'gauntlet');
    out.push({ id: 'gx_champ_' + f, kind: 'badge', name: `${FMTN[f]} champion${hc ? ' (gold)' : ''}`, rar: hc ? 'l' : 'r', src: 'fixed', badge: 1, line: 'Your champion badge is on your profile.' });
    const t = id => { if (!has('title', id) && GX_POOL[id]) out.push(item(id, 'fixed', 'A title for clearing the run.')); };
    t(`gx_${f}_champ`);
    if (hc) t('gx_last');
    if (hc && run.bo === 3 && (run.level === 'advanced' || run.level === 'tournament')) t('gx_final');
    if (gxLegend(champ)) t('gx_legend');
    const fx = (id, line) => { if (!has(ownKind(GX_POOL[id][0]), id)) out.push(item(id, 'fixed', line)); };
    fx('gx_b_day', 'For clearing a run. Use it in any duel, online too.'); fx('gx_sl_city', 'For clearing a run.');
    if (hc) { fx('gx_b_night', 'For clearing a run on Hardcore.'); fx('gx_sl_gold', 'For clearing a run on Hardcore.'); }
    return grant(out.filter(x => !(x.src === 'drop' && out.some(y => y !== x && y.id === x.id))));
  });
}

/* every reward this run gave, in order, for the run end's list */
export const runRewards = run => [3, 9, 13].flatMap(s => run.pend['rw:' + s] || []).concat(run.pend['rw:clear'] || []);
export const KIND_NAME = KIND, ACT_NAME = ACT;
