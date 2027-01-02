/* What winning a computer tournament pays (Zack, 2026-12-24; spec notes: computer tournaments). Shared by the game and the accounts Worker
   (server/cards.js), so a browser can't pick its own prize. The winner's drop is one random item; the headline on the setup screen is
   "Legendary or Mythic drop", so on Advanced and Tournament level nothing below that can come out (a board counts as Legendary here). */
import {dropSleeve,dropBoard,sleevesLeft,boardsLeft} from './sleeve-set.js?v=1277&b=1798868486';
import {dropCard,dropPack} from './card-rewards.js?v=1277&b=1798868486';
import {TR_TITLES} from './xp.js?v=1277&b=1798868486';
export const WIN={32:{tickets:150,xp:750},16:{tickets:100,xp:500},8:{tickets:50,xp:250},chips:{tickets:100,xp:500},points:{tickets:100,xp:500},points32:{tickets:150,xp:750},points8:{tickets:150,xp:750}};   // Star Chips and 16 players on points pay the same as a bracket of 16, 32 on points the same as one of 32 (points8: since 2026-12-30, with a top 8); a draft goes by its players
// Tournament level pays half as much again in tickets and XP: it plays better than Advanced and paid the same (a player's idea, I-2929; Zack's Start building, 2026-12-31). The drop has the same odds on both
export const winPay=(size,level)=>{const w=WIN[size],x=level==='tournament'?1.5:1;return {tickets:w.tickets*x,xp:w.xp*x}};
export const CHIP_SEMI=101,CHIP_FINAL=102;   // the round of a Star Chips or points duel: its number, then these two for the finals
const TOP4=size=>size==='chips'||size==='points'||size==='points32'||size==='points8',finalOf=size=>size==='points8'?CHIP_FINAL+1:CHIP_FINAL;   // a top 8: 101 the quarterfinal, 102 the semifinal, 103 the final
export const topLevel=level=>level==='advanced'||level==='tournament';
export const DROP_ODDS={mythic:.10,sleeve:.10,board:.05};   // the rest is a Legendary card
const LOW={beginner:.1,intermediate:.2};   // Legendary share below Advanced; the rest is Epic, never Rare (Zack, 2026-12-27)
const KEEP=100;   // answers kept on the account, so a retry gets the same one
// one item: {card:'<scan>.<rank>'}, {sleeve}, {board}, or {pack} once there is nothing left to give
export function winnerDrop(s,level,random){
  const card=(...ranks)=>{for(const r of ranks){const k=dropCard(s,r,random);if(k)return {card:k}}return {pack:dropPack(s,random)}};
  if(!topLevel(level))return random()<(LOW[level]||.1)?card(3,2):card(2,3);
  let x=random();
  if((x-=DROP_ODDS.mythic)<0)return card(4,3);
  if((x-=DROP_ODDS.sleeve)<0)return sleevesLeft(s,'l').length?{sleeve:dropSleeve(s,'l',random)}:card(3,4);
  if((x-=DROP_ODDS.board)<0)return boardsLeft(s).length?{board:dropBoard(s,random)}:card(3,4);
  return card(3,4);
}
/* one prize per tournament, kept in s.tr under its id. Every win pays a card pack and the winner's drop, with no daily limit (Zack, 2026-12-26).
   Tickets and XP go by how many matches it takes: 8 players half of 16's, 32 (five matches, a player's idea, 2026-12-27) half as much again.
   Returns {got, fresh}: fresh is false when this tournament was already paid. s: the Cards state, which it changes. */
export function tourneyPrize(s,{run,size,level,fmt},random){
  if(s.tr&&Object.hasOwn(s.tr,run))return {got:s.tr[run],fresh:false};
  const w=winPay(size,level);
  const got={pack:dropPack(s,random),...winnerDrop(s,level,random),tickets:w.tickets,xp:w.xp};
  if(TR_TITLES[fmt]&&!(s.trF||[]).includes(fmt)){got.title=TR_TITLES[fmt];s.trF=[...(s.trF||[]),fmt]}   // the first win in a format
  s.tickets+=w.tickets;
  s.tr=Object.fromEntries([...Object.entries(s.tr||{}).filter(([k])=>k!==run).slice(1-KEEP),[run,got]]);
  return {got,fresh:true};
}
/* is it really a won tournament? wins: the player's own counted wins that decided a match, each {run,size,round,bo,level,fmt,at}, read from the
   saved duels. Every round needs one. One earlier round may be missing, because a duel that failed to save is not the player's fault; the final
   may not. */
/* 2026-12-27, 20:55 to 21:14 UTC: the report server had hit its daily limit and saved no duel against the computer. A tournament played through
   those minutes is missing rounds, or its final, through no fault of the player's. rows: every saved duel of the tournament, {size,round,bo,level,
   fmt,at,duel,result,dec}, oldest first. With the final saved, the rounds before it may be missing. Without it (final: the browser says it was won),
   the saved duels must reach the semifinal, stop at the gap and hold no lost match. For 7 days, then this can go. */
export const GAP=[Date.parse('2026-12-27T20:54:30Z'),Date.parse('2026-12-27T21:14:30Z')];
export const inGap=(run,now=Date.now())=>{const t=Number(run&&run.id);return t<GAP[1]&&t>GAP[0]-864e5&&now<GAP[1]+7*864e5};
export function gapWon(rows,final,now=Date.now()){
  const f=rows.at(-1);if(!f||now>GAP[1]+7*864e5||!Object.hasOwn(WIN,f.size))return null;
  const own=rows.filter(w=>w.size===f.size&&w.fmt===f.fmt&&w.level===f.level&&w.bo===f.bo),top=TOP4(f.size),end=top?finalOf(f.size):Math.log2(f.size),out=top?CHIP_SEMI:1,need=f.bo===3?2:1;
  const lost=r=>own.filter(w=>w.round===r&&w.result==='loss').length>=need,rounds=[...new Set(own.map(w=>w.round))];
  if(rounds.some(r=>r>=out&&lost(r)))return null;
  const won={size:f.size,fmt:f.fmt,level:f.level,bo:f.bo,duel:f.duel};
  if(own.some(w=>w.round===end&&w.dec&&w.result==='win'))return f.at>=GAP[0]&&own[0].at<GAP[1]+36e5?won:null;
  if(!final||f.at>GAP[1]||f.at<GAP[0]-3*36e5)return null;
  return (top?new Set(own.filter(w=>w.result==='win').map(w=>w.round)).size>=3:rounds.some(r=>r>=end-1))?won:null;
}
export function tourneyWon(wins,run,now=Date.now()){
  const L=wins.filter(w=>String(w.run)===run),f=L.find(w=>Object.hasOwn(WIN,w.size)&&w.round===(TOP4(w.size)?finalOf(w.size):Math.log2(w.size)));
  if(!f||now-f.at>7*864e5)return null;
  // Star Chips: ten chips take three wins at least, and so does the top 4 on points; then the semifinal and the final. One of them may have failed to save. 32 on points play five rounds, and the top 4 has won four of them; the top 8 three, and then a match more
  if(TOP4(f.size)){const own=L.filter(w=>w.size===f.size&&w.fmt===f.fmt&&w.level===f.level&&Number.isInteger(w.round)&&w.round>=1&&w.round<=finalOf(f.size));
    return new Set(own.map(w=>w.round)).size>=(f.size==='points32'||f.size==='points8'?5:4)?{size:f.size,fmt:f.fmt,level:f.level,bo:f.size==='chips'?1:3,duel:f.duel}:null}
  const n=Math.log2(f.size),same=L.filter(w=>w.size===f.size&&w.fmt===f.fmt&&w.level===f.level&&w.bo===f.bo),rounds=new Set(same.map(w=>w.round).filter(r=>r>=1&&r<=n));
  return rounds.size>=n-1?{size:f.size,fmt:f.fmt,level:f.level,bo:f.bo,duel:f.duel}:null;
}
