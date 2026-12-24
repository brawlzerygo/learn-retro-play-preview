/* Sleeves and boards from Gauntlet bosses (1.98.1; Zack, 2026-12-22: "Yes, add them"; spec notes/sessions/game-design/specs/random-drops-1981.md).
   Only about a dozen Gauntlet items can drop, so a player who has them all used to get nothing. Now that drop is a 1.98 sleeve or board they
   don't own, and the final boss has a 1 in 4 chance of a Legendary sleeve in place of its drop, from the first run. Beginner runs get neither.
   The accounts Worker rolls it for a signed-in player (server/cards.js), because these sleeves can't be claimed by a browser; guests roll here. */
import {GX_POOL,GX_BOSS,gxCan,gxFloor,gxWeights} from './xp.js?v=1018&b=1798102534';
import {dropSleeve,dropBoard,sleevesLeft,boardsLeft} from './sleeve-set.js?v=1018&b=1798102534';
import {dropPack} from './card-rewards.js?v=1018&b=1798102534';
export const FINAL_LEGEND=1/4;
const KEEP=200;   // answers kept on the account, so a retry gets the same one
/* what a drop depends on, from the boss duel itself. The boss plays one level above the run (gauntlet-run.js levelOf), so a Beginner run's bosses
   are Intermediate duels */
export function dropCtx({stop,ev,fmt,level,hc,bo3,own}){
  return {ev,finalBoss:ev==='boss'&&stop===GX_BOSS.at(-1),fmt,hc:hc?1:0,adv:level==='tournament'?1:0,bo3:bo3?1:0,own:!!own,beginner:level==='beginner'||level==='intermediate'};
}
/* how many Gauntlet items can still drop there. Own-deck runs drop Common and Rare ones only */
export function gauntletLeft(ctx,owned){
  const rar=ctx.own?'cr':'crelm'.slice('crelm'.indexOf(gxFloor(ctx)));
  return Object.keys(GX_POOL).filter(id=>rar.includes(GX_POOL[id][2])&&gxCan(id,ctx)&&!owned.includes(id)).length;
}
/* one answer per boss (or clear) per run, kept in s.gx: {sleeve}, {board}, {pack}, or {} when the drop is a normal Gauntlet item.
   s: the Cards state, which it changes; left: Gauntlet items the player can still get there */
export function gauntletDrop(s,key,ctx,left,random){
  if(s.gx&&Object.hasOwn(s.gx,key))return s.gx[key];
  let got={};
  if(!ctx.beginner){
    const id=ctx.finalBoss&&!ctx.own&&random()<FINAL_LEGEND?dropSleeve(s,'l',random):null;
    if(id)got={sleeve:id};
    else if(!left&&!(ctx.own&&ctx.ev==='clear'))got=spare(s,ctx,random);   // clearing a run with your own deck never had a drop
  }
  const kept=Object.entries(s.gx||{}).slice(1-KEEP);
  s.gx=Object.fromEntries([...kept,[key,got]]);
  return got;
}
/* Badge styles could be won but never seen or used, so each one a player has becomes something they can use (Zack, 2026-12-23): a Gauntlet title of
   the same rarity they don't have, else a card pack. Titles won for a certain run aren't handed out. items: the player's owned items (js/owned.js);
   have: titles this browser knows of that may not have reached the account. The answer is kept in s.gxs, so a style is only ever swapped once */
export function swapStyles(s,items,random,have=[]){
  const own=new Set([...Object.values(items||{}).filter(x=>x?.kind==='title').map(x=>String(x.id)),...have]);
  for(const id of stylesLeft(s,items)){
    const L=Object.keys(GX_POOL).filter(t=>GX_POOL[t][0]==='title'&&GX_POOL[t][2]===GX_POOL[id][2]&&!GX_POOL[t][3]&&!GX_POOL[t][4]&&!own.has(t));
    (s.gxs??={})[id]=L.length?{title:L[Math.floor(random()*L.length)]}:{pack:dropPack(s,random)};
  }
}
export const stylesLeft=(s,items)=>Object.keys(GX_POOL).filter(id=>GX_POOL[id][0]==='style'&&items?.['badge:'+id]?.src==='gauntlet'&&!s.gxs?.[id]);
function spare(s,ctx,random){
  let r='r';
  if(!ctx.own){
    const w=gxWeights(ctx);   // Epic only from the final boss and a clear, where Rare weighs nothing
    if(random()*(w.r+w.e)>=w.r)r='e';
  }
  const sleeves=sleevesLeft(s,r).length,boards=r==='e'?boardsLeft(s).length:0;   // a board counts as Epic
  if(!sleeves&&!boards)return {pack:dropPack(s,random)};
  return Math.floor(random()*(sleeves+boards))<sleeves?{sleeve:dropSleeve(s,r,random)}:{board:dropBoard(s,random)};
}
