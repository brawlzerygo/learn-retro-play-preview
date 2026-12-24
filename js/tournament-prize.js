/* What winning a computer tournament pays (Zack, 2026-12-24; spec notes: computer tournaments). Shared by the game and the accounts Worker
   (server/cards.js), so a browser can't pick its own prize. The winner's drop is one random item; the headline on the setup screen is
   "Legendary or Mythic drop", so on Advanced and Tournament level nothing below that can come out (a board counts as Legendary here). */
import {dropSleeve,dropBoard,sleevesLeft,boardsLeft} from './sleeve-set.js?v=1019&b=1798102948';
import {dropCard,dropPack} from './card-rewards.js?v=1019&b=1798102948';
import {TR_TITLES} from './xp.js?v=1019&b=1798102948';
export const WIN={16:{tickets:100,xp:500,drop:true},8:{tickets:50,xp:250,drop:false}};
export const topLevel=level=>level==='advanced'||level==='tournament';
export const DROP_ODDS={mythic:.10,sleeve:.10,board:.05};   // the rest is a Legendary card
const LOW={beginner:.4,intermediate:.5};   // Epic share below Advanced; the rest is Rare
const KEEP=100;   // answers kept on the account, so a retry gets the same one
// one item: {card:'<scan>.<rank>'}, {sleeve}, {board}, or {pack} once there is nothing left to give
export function winnerDrop(s,level,random){
  const card=(...ranks)=>{for(const r of ranks){const k=dropCard(s,r,random);if(k)return {card:k}}return {pack:dropPack(s,random)}};
  if(!topLevel(level))return random()<(LOW[level]||.4)?card(2,1):card(1,2);
  let x=random();
  if((x-=DROP_ODDS.mythic)<0)return card(4,3);
  if((x-=DROP_ODDS.sleeve)<0)return sleevesLeft(s,'l').length?{sleeve:dropSleeve(s,'l',random)}:card(3,4);
  if((x-=DROP_ODDS.board)<0)return boardsLeft(s).length?{board:dropBoard(s,random)}:card(3,4);
  return card(3,4);
}
/* one prize per tournament, kept in s.tr under its id. One winner's drop a day; other wins that day pay a card pack instead (late: 1).
   Returns {got, fresh}: fresh is false when this tournament was already paid. s: the Cards state, which it changes. */
export function tourneyPrize(s,{run,size,level,day,fmt},random){
  if(s.tr&&Object.hasOwn(s.tr,run))return {got:s.tr[run],fresh:false};
  const w=WIN[size],late=w.drop&&s.trDay===day;
  const got={...(w.drop&&!late?winnerDrop(s,level,random):{pack:dropPack(s,random)}),...(late?{late:1}:{}),tickets:w.tickets,xp:w.xp};
  if(TR_TITLES[fmt]&&!(s.trF||[]).includes(fmt)){got.title=TR_TITLES[fmt];s.trF=[...(s.trF||[]),fmt]}   // the first win in a format
  if(w.drop&&!late)s.trDay=day;
  s.tickets+=w.tickets;
  s.tr=Object.fromEntries([...Object.entries(s.tr||{}).filter(([k])=>k!==run).slice(1-KEEP),[run,got]]);
  return {got,fresh:true};
}
/* is it really a won tournament? wins: the player's own counted wins that decided a match, each {run,size,round,bo,level,fmt,at}, read from the
   saved duels. Every round needs one. One earlier round may be missing, because a duel that failed to save is not the player's fault; the final
   may not. */
export function tourneyWon(wins,run,now=Date.now()){
  const L=wins.filter(w=>String(w.run)===run),f=L.find(w=>Object.hasOwn(WIN,w.size)&&w.round===Math.log2(w.size));
  if(!f||now-f.at>7*864e5)return null;
  const n=Math.log2(f.size),same=L.filter(w=>w.size===f.size&&w.fmt===f.fmt&&w.level===f.level&&w.bo===f.bo),rounds=new Set(same.map(w=>w.round).filter(r=>r>=1&&r<=n));
  return rounds.size>=n-1?{size:f.size,fmt:f.fmt,level:f.level,bo:f.bo,duel:f.duel}:null;
}
