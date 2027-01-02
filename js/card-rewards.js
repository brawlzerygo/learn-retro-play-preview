import {dropSleeve,dropBoard} from './sleeve-set.js?v=1277&b=1798868486'
import {choices,awardArt,bonusOptions,artPool,artBase,rankCount,artScan,hasArt,grantArt,artTop} from './card-art.js';
import {retroIcons,goatIcons,pcIcons,edisonIcons,tenguIcons,reduIcons,hatIcons} from './prints/icon-sets.js?v=1277&b=1798868486';
// Preview economy. Pure operations also used by the seeded QA harness.
// A card identity and finish stay separate from every engine and deck id.
import {fmtOn} from './formats.js?v=1277&b=1798868486';
import {canonical,marketRank,offerRank,price} from './prints/pool.js?v=1277&b=1798868486';
export const launchGift=Object.freeze({tickets:500,packs:3});
export const initial=(existing=false)=>({tickets:0,packs:1,...(existing===true?launchGift:{}),owned:{},wear:{},recent:[],seen:[],day:''});
// Local Cards pilot. Keep the older design lab's price list separate.
export const cost=r=>r===4?2000:price[r];
export const tradeValue=r=>[5,10,25,60,150][r];   // Common to Mythic (Zack, 2026-12-24)
// The nth occurrence in Main / Extra / Side is one cosmetic slot. Legacy
// numeric preferences still fill as many slots as the player owns.
export function copyRanks(s,id,pref,total){
  const used=[0,0,0,0,0];
  return Array.from({length:total},(_,i)=>{
    const r=Array.isArray(pref)?pref[i]:pref;
    return r>0&&r<=4&&++used[r]<=rankCount(s,id,r)?r:0;
  });
}
export function bestRanks(s,id,total){
  const result=[];
  for(let r=4;r>0;r--){
    const n=Math.min(total-result.length,rankCount(s,id,r)||0);
    for(let i=0;i<n;i++)result.push(r);
  }
  while(result.length<total)result.push(0);
  return result;
}
export const inDeck=(d,id)=>[...d.main||[],...d.extra||[],...d.side||[]].filter(x=>canonical(x)===id).length;
export const wornRanks=(s,d,id,n)=>copyRanks(s,id,s.byDeck?.[d.id]?.[id]??s.wear[id],n);
/* Deck look: the best rarities a deck could wear. up: how many copies would rise. Cards already at their best keep the player's own order. */
export function deckBest(s,d,noAlt=false){
  const next={};let up=0;
  for(const id of new Set([...d.main||[],...d.extra||[],...d.side||[]].map(x=>canonical(x)))){
    const n=Math.min(3,inDeck(d,id));
    if(noAlt){const got=originalBest(s,d,id,n);if(got.up){up+=got.up;next[id]=got.ranks}continue}
    const now=wornRanks(s,d,id,n).sort((a,b)=>b-a),best=bestRanks(s,id,n);
    const more=best.filter((r,i)=>r>now[i]).length;
    if(more){up+=more;next[id]=best}
  }
  return {next,up};
}
/* Skip alternate art (a player's Discord ask, 2026-12-23): only copies of the original artwork count, and a copy showing alternate art keeps its place,
   its artwork and its rarity. */
function originalBest(s,d,id,n){
  const now=wornRanks(s,d,id,n),free=now.map((_,i)=>i).filter(i=>{const v=artScan(s,id,d,i,now[i],now);return artBase(v)===canonical(v)});
  const best=[];for(let r=4;r>0;r--)for(let k=s.owned[id+'.'+r]||0;k>0&&best.length<free.length;k--)best.push(r);
  while(best.length<free.length)best.push(0);
  const was=free.map(i=>now[i]).sort((a,b)=>b-a),up=best.filter((r,i)=>r>was[i]).length,ranks=now.slice();
  free.forEach((i,k)=>{ranks[i]=best[k]});
  return {up,ranks};
}
/* New cards go in as (a player's ask, 2026-12-25): the rarities of a card's copies after `count` new ones go in at `index`. Each new copy takes the rarity the
   player picked, or the next one down they own a spare of. 'best' starts at Mythic. The copies already there never change. */
export function newRanks(s,id,ranks,index,count,want,noAlt=false){
  const next=ranks.slice();next.splice(index,0,...Array(count).fill(0));
  for(let i=index;i<index+count;i++)for(let r=want==='best'?4:+want||0;r>0;r--){
    const have=(noAlt&&want==='best'?s.owned[id+'.'+r]:rankCount(s,id,r))||0;
    if(next.filter(x=>x===r).length<have){next[i]=r;break}
  }
  return next;
}
// A card pulled from a pack goes on the lowest copy that wears less. Never lowers one.
export function wearPull(s,d,k){
  const [face,r]=k.split('.').map(Number),id=artBase(face),n=Math.min(3,inDeck(d,id));
  if(!n||!r)return null;
  const now=wornRanks(s,d,id,n),low=now.indexOf(Math.min(...now));
  if(now[low]>=r||now.filter(x=>x===r).length>=rankCount(s,id,r))return null;
  now[low]=r;return {id,ranks:now};
}
export function assignRank(s,id,ranks,index,r){
  if(!Number.isInteger(index)||index<0||index>=ranks.length||!Number.isInteger(r)||r<0||r>4)return null;
  const next=ranks.slice();
  if(r&&next[index]!==r){
    const owned=rankCount(s,id,r)||0;
    if(!owned)return null;
    if(next.filter(x=>x===r).length>=owned)next[next.lastIndexOf(r)]=next[index];
  }
  next[index]=r;
  return next;
}
export function validPreference(s,id,pref){
  const list=Array.isArray(pref)?pref:[pref];
  if(!list.length||list.length>3)return false;
  const used=[0,0,0,0,0];
  return list.every(r=>Number.isInteger(r)&&r>=0&&r<=4&&(!r||++used[r]<=rankCount(s,id,r)));
}
// Copies the account really has. The Founder's unlocked copies (js/founder.js) can't be traded or traded in.
const really=(s,k)=>(s.real||s.owned)[k];
export function tradeBlock(s,k,decks=[],n=really(s,k)){
  const [face,r]=k.split('.').map(Number),id=artBase(face);
  if(!Number.isSafeInteger(n)||n<1||!tradeValue(r)||r>artTop(face)||k!==canonical(face)+'.'+r)return 'Unavailable';
  if(n<=keptCopies(s,k))return 'Protected';
  if(!r&&face===id)return '';
  // The default rarity only matters where a deck has no picks of its own, and the loop below checks those. It blocked a spare
  // copy when every deck used another one (R-2653, 2026-12-26). With the card in no deck, it still guards the one you equipped.
  if(n===1&&s.wear[id]===r&&!decks.some(d=>inDeck(d,id))&&canonical(artScan(s,id,null,0,r))===face)return 'Unequip this rarity first';
  for(const d of decks){
    const pref=s.byDeck?.[d.id]?.[id]??s.wear[id];
    if(!Array.isArray(pref)&&pref!==r)continue;
    const copies=[...d.main||[],...d.extra||[],...d.side||[]].filter(x=>canonical(x)===id).length;
    const equipped=Array.isArray(pref)?pref.slice(0,copies).filter(x=>x===r).length:copies;
    if(equipped>=n&&(!choices(id)||copyRanks(s,id,pref,copies).filter((v,i,all)=>v===r&&canonical(artScan(s,id,d,i,r,all))===face).length>=n))return 'In use in '+d.name;
  }
  return '';
}
export function tradeLimit(s,k,decks){
  const n=really(s,k);
  if(tradeBlock(s,k,decks,n))return 0;
  // Find the protected quantity without scanning a large stack one copy at a time.
  let low=0,high=n;
  while(high-low>1){
    const mid=low+Math.floor((high-low)/2);
    if(tradeBlock(s,k,decks,mid))low=mid;else high=mid;
  }
  return n-low;
}
export function tradeBatch(s,items,decks){
  if(!(items instanceof Map)||!items.size)return false;
  let gain=0;
  for(const [k,n] of items){
    if(typeof k!=='string'||!Number.isInteger(n)||n<1||n>tradeLimit(s,k,decks))return false;
    gain+=tradeValue(Number(k.split('.')[1]))*n;
  }
  // Redeem bound copies first. Their ticket value remains on this account.
  if(s.bound)for(const [k,n] of items){
    const used=Math.min(n,s.bound.owned[k]||0);
    if(!used)continue;
    s.bound.tickets+=used*tradeValue(+k.split('.')[1]);
    if(!(s.bound.owned[k]-=used))delete s.bound.owned[k];
  }
  removeCopies(s,items);
  s.tickets+=gain;
  return true;
}
// Snapshot before the first post-update mutation, including incoming trades.
// Eligibility belongs to the account. Nothing acquired later adds a claim.
export function legacyCard(k){
  const [face,r]=k.split('.').map(Number);
  return (r===2||r===3)&&r>marketRank(artBase(face))&&k===face+'.'+r;
}
export function snapshotLegacy(s){
  if(s.legacy1981)return;
  s.legacy1981=Object.fromEntries(Object.entries(s.owned).filter(([k,n])=>n>0&&legacyCard(k)));
}
export function exchangeLegacy(s,from,scan,decks){
  if(typeof from!=='string'||!legacyCard(from)||!Number.isSafeInteger(scan)||
     !(s.legacy1981?.[from]>0)||!(tradeLimit(s,from,decks)>0))return false;
  const r=+from.split('.')[1],id=artBase(scan),to=scan+'.'+r;
  if(canonical(scan)!==scan||marketRank(id)<r||s.owned[to]>=3)return false;
  if(s.bound?.owned[from]>0){
    if(!--s.bound.owned[from])delete s.bound.owned[from];
    s.bound.owned[to]=(s.bound.owned[to]||0)+1;
  }
  removeCopies(s,new Map([[from,1]]));
  if(id!==scan)grantArt(s,scan,r);
  else{give(s,to);s.recent=[to,...(s.recent||[]).filter(k=>k!==to)].slice(0,30)}
  return true;
}
// Internal inventory operation. Call only after checking the entire outgoing offer.
export function removeCopies(s,items){
  const removed=new Set();
  for(const [k,n] of items){
    const [face,r]=k.split('.').map(Number),id=artBase(face);
    const left=s.owned[k]-=n;
    if(s.real&&!(s.real[k]-=n))delete s.real[k];
    if(s.legacy1981?.[k]&&(s.legacy1981[k]-=n)<=0)delete s.legacy1981[k];
    // Decks removed from cloud saves can still have stale preferences.
    for(const prefs of Object.values(s.byDeck||{})){
      if(Array.isArray(prefs[id]))prefs[id]=copyRanks(s,id,prefs[id],prefs[id].length);
      else if(!rankCount(s,id,r)&&r&&prefs[id]===r)delete prefs[id];
    }
    if(left)continue;
    delete s.owned[k];
    if(s.protect)delete s.protect[k];
    removed.add(k);
    if(face!==id&&!hasArt(s,face)){
      if(s.artDefault?.[id]===face)delete s.artDefault[id];
      for(const slots of Object.values(s.artSlots||{}))if(slots[id])slots[id]=slots[id].map(v=>v===face?null:v);
    }
  }
  if(removed.size){
    s.recent=(s.recent||[]).filter(x=>!removed.has(x));
    for(const book of s.volumes||[]){
      book.cards=book.cards.map(x=>removed.has(x)?null:x);
      if(artBase(book.art)!==book.art&&!hasArt(s,book.art))book.art=artBase(book.art);
    }
  }
}
export const tradeCopy=(s,k,decks)=>tradeBatch(s,new Map([[k,1]]),decks);
/* Protect this card (a player's idea, 2026-12-23): copies of one card in one rarity and art that can't be traded in or offered to a friend
   (tradeBlock). Only this changes the list, so a save from an older copy of the game leaves it alone. s.protect[k] is 1 when every copy is
   safe, also later ones (locks made before 2026-12-26, or by an older copy of the game), and 1+n when n copies are (a player's idea, I-2625). */
export const keptCopies=(s,k)=>{const v=s.protect?.[k];return v===1?Infinity:v>1?v-1:0};
export function protectCard(s,k,on,n){
  if(typeof k!=='string'||!/^\d{1,10}\.[0-4]$/.test(k)||typeof on!=='boolean')return false;
  if(!on){if(s.protect){delete s.protect[k];if(!Object.keys(s.protect).length)delete s.protect}return true}
  if(!(really(s,k)>0)||n!==undefined&&(!Number.isSafeInteger(n)||n<1||n>really(s,k)))return false;
  (s.protect??={})[k]=n?1+n:1;
  return true;
}
/* Protect several cards at once (a player's idea, I-2842, 2026-12-28): all of them or none. On keeps the copies you have now, as the key on one
   card's page does; a card whose every copy, also later ones, is already safe stays that way. */
export const PROTECT_MAX=5000;
export function protectCards(s,keys,on){
  if(!Array.isArray(keys)||!keys.length||keys.length>PROTECT_MAX||typeof on!=='boolean'||new Set(keys).size!==keys.length)return false;
  if(!keys.every(k=>typeof k==='string'&&/^\d{1,10}\.[0-4]$/.test(k)&&(!on||really(s,k)>0)))return false;
  return keys.every(k=>on&&s.protect?.[k]===1||protectCard(s,k,on,on?really(s,k):undefined));
}
/* Trade in from the pack results (a player's idea, 2026-12-23). A pull is named by its place in the pack; the bonus artwork of a single
   pack comes last. Each one is marked once it is paid, and the mark is saved with the pack, so no pull pays twice. */
export const packPulls=s=>[...s.pending||[],...(s.pending&&s.pendingArt?[{...s.pendingArt,k:s.pendingArt.scan+'.1'}]:[])];
export function tradePulls(s,picks,decks){
  if(!s.pending||!Array.isArray(picks)||!picks.length||picks.length>60||new Set(picks).size!==picks.length)return false;
  const pulls=packPulls(s),items=new Map();
  for(const i of picks){
    const p=Number.isInteger(i)&&pulls[i];
    if(!p||p.t||p.extra)return false;
    items.set(p.k,(items.get(p.k)||0)+1);
  }
  if(!tradeBatch(s,items,decks))return false;
  s.pending=s.pending.map((p,i)=>picks.includes(i)?{...p,t:1}:p);
  if(picks.includes(s.pending.length))s.pendingArt={...s.pendingArt,t:1};   // a copy: the list of artworks is shared
  s.revealStep=6;
  return true;
}
export const packXP=500;
// Start at the current milestone. Reopening or a stale XP response cannot pay it twice.
export function syncPackXP(s,total){
  if(!Number.isSafeInteger(total)||total<0)return 0;
  const milestone=Math.floor(total/packXP);
  const earned=Math.max(0,milestone-(s.packMilestone??milestone));
  s.packMilestone=Math.max(milestone,s.packMilestone??0);
  s.freeChoices=(s.freeChoices||0)+earned;
  delete s.points;
  return earned;
}
export const bonusRate=.15;
/* What a random drop can be instead of a pack, as its share of ALL rewarded duels outside Beginner (1.98; Rare and Epic sleeves and boards since
   1.98.1, Zack, 2026-12-22). One roll picks the kind, so no kind changes another's odds, and a kind the player has finished stays a pack. */
export const dropOdds={m:1/1000,l:1/100,e:1/75,r:1/50,board:1/150,card3:1/150,card2:1/40};
/* Boss monsters and alternate arts, Epic or Legendary (Zack, 2026-12-22: "mix some boss monsters and alt arts (epic and legendary) into the random
   drop pool"). A copy you don't have comes first, and nobody gets a fourth. */
export const dropBosses=[89631139,46986414,38033121,74677422,77585513,72989439,63519819,70095154,65192027,27346636,57774843,69031175,9748752,
  44508094,73580471,50321796,78193831,23995346,40737112,82301904,9596126,5405694,64631466,81480461,1546123,83104731,79856792,70902743,7391448,
  88643579,44330098,98777036,47297616,26205777,51945556,73125233,18036057,70780151];
export function dropCard(s,r,random){
  const kinds=[artPool.map(a=>a.scan),dropBosses];
  if(random()<.5)kinds.reverse();
  for(const most of [1,3])for(const list of kinds){
    const pool=list.filter(id=>offerRank(artBase(id))>=r&&artTop(id)>=r&&(s.owned[id+'.'+r]||0)<most);
    if(!pool.length)continue;
    const id=pool[Math.floor(random()*pool.length)],k=id+'.'+r;
    if(artBase(id)!==id)grantArt(s,id,r);
    else{give(s,k);s.recent=[k,...(s.recent||[]).filter(x=>x!==k)].slice(0,30)}
    return k;
  }
  return null;
}
// {sleeve}, {board}, {card}, or null for a pack
export function specialDrop(s,random,level){
  if(String(level||'').toLowerCase()==='beginner')return null;
  let x=random()*bonusRate;
  for(const [kind,share] of Object.entries(dropOdds)){
    if((x-=share)>=0)continue;
    const [key,id]=kind==='board'?['board',dropBoard(s,random)]:kind.startsWith('card')?['card',dropCard(s,+kind[4],random)]:['sleeve',dropSleeve(s,kind,random)];
    return id?{[key]:id}:null;
  }
  return null;
}
// Tickets per duel scale with the computer level; online duels pay like Tournament (Zack, 2026-12-20: "scale ticket earning based on difficulty").
export const winTickets={beginner:5,intermediate:10,advanced:15,tournament:20,online:20};
export const lossTickets={beginner:2,intermediate:3,advanced:5,tournament:7,online:7};
export const duelTickets=(win,level)=>{const k=String(level||'').toLowerCase(),t=win?winTickets:lossTickets;return t[k]??t.intermediate};
export function award(s,{key,win,turns,day,boss,level},random=Math.random,rate=bonusRate,sleeves=false){   // sleeves: 1.98 is on, so a drop can be a sleeve, a board or a card
  if(!key||s.seen.includes(key)||(!win&&!(turns>=5)))return;
  s.seen=[key,...s.seen.slice(0,199)];
  const first=win&&s.day!==day;
  if(first)s.day=day;
  const tickets=duelTickets(win,level)+(first?15:0);
  s.tickets+=tickets;
  const guaranteed=Number(first)+Number(!!boss&&win);
  s.packs+=guaranteed;
  const why={win:!!win,level:String(level||'').toLowerCase(),first,boss:!!boss&&win};   // what the rewards screen spells out
  if(random()>=rate)return {tickets,packs:guaranteed,why:[why]};
  const got=sleeves&&specialDrop(s,random,level);
  if(got)return {tickets,packs:guaranteed,...got,why:[why]};
  const bonus=dropPack(s,random);
  return {tickets,packs:guaranteed+1,bonus,why:[why]};
}
/* The Christmas 2026 gift (Zack, 2026-12-24: "a Christmas gift / drop for everybody. Maybe get them like 500 tickets and a random drop", and
   "a Christmas themed sleeve as well"): 1,000 tickets ("lets actually do 1000 tickets for christmas"), the snowman sleeve and one Legendary card ("let's make the card a guaranteed legendary"), once per player, Christmas Day
   through New Year's Day in Chicago. All of it stays on the account, like the starting tickets, so spare accounts can't feed the Market. */
export const XMAS=Object.freeze({from:Date.UTC(2026,11,25,5),to:Date.UTC(2027,0,2,6),tickets:1000,sleeve:'gift-snowman'});
export const xmasOpen=(now,early=false)=>now<XMAS.to&&(early||now>=XMAS.from);
export function xmasGift(s,random,now,early=false){
  if(s.xmas||!xmasOpen(now,early))return false;
  const card=dropCard(s,3,random);
  s.tickets+=XMAS.tickets;
  s.sleeves=[...new Set([...(s.sleeves||[]),XMAS.sleeve])];
  // an account from before account-only marks has none yet: what it already holds stays free to trade
  s.bound??={tickets:0,packs:{},owned:{},sleeves:[]};
  s.bound.owned??={};s.bound.sleeves??=[];
  s.bound.tickets=(s.bound.tickets||0)+XMAS.tickets;
  s.bound.sleeves=[...new Set([...s.bound.sleeves,XMAS.sleeve])];
  if(card)s.bound.owned[card]=(s.bound.owned[card]||0)+1;
  s.xmas={card:card||null};
  return true;
}
function give(s,k){
  s.owned[k]=(s.owned[k]||0)+1;
}
export const boosters=[
  {name:'Retro Icons',art:46986414,col:'#bc5420',price:100,desc:'Classics across eras',ids:retroIcons},
  {name:'Dragon’s Den',art:89631139,col:'#20548d',price:125,desc:'Dragon monsters',match:c=>c.r==='Dragon'},
  {name:'Synchro Surge',art:44508094,col:'#624391',price:125,desc:'Synchro monsters',match:c=>c.k==='synchro'},
  {name:'GOAT Icons',art:72989439,col:'#207750',price:125,desc:'GOAT favorites',ids:goatIcons},
  {name:'PC Icons',art:40044918,col:'#ad343a',price:125,desc:'Perfect Circle favorites',ids:pcIcons},
  {name:'Edison Icons',art:65192027,col:'#80518f',price:125,desc:'Edison favorites',ids:edisonIcons},
  {name:'Alternate Archives',art:46986415,col:'#654590',price:200,desc:'One guaranteed alternate art',ids:new Set(artPool.map(a=>a.id)),archives:true},
  // Saved packs are counted by their place in this list: add new ones at the end, never reorder. `fmts`: the pack exists only while one of
  // these formats is on (js/formats.js). Every pack needs a Mythic, or a Mythic pull has nothing to give.
  {name:'Tengu Icons',art:52687916,col:'#5d4bb0',price:125,desc:'Tengu favorites',ids:tenguIcons,fmts:['tengu']},
  {name:'REDU Icons',art:56840427,col:'#a32c52',price:125,desc:'REDU favorites',ids:reduIcons,fmts:['redu']},
  {name:'HAT Icons',art:48739166,col:'#0e6f7f',price:125,desc:'HAT favorites',ids:hatIcons,fmts:['hat']},
  {name:'Xyz Rising',art:84013237,col:'#8a6416',price:125,desc:'Xyz monsters',match:c=>c.k==='xyz',fmts:['tengu','redu','hat']},
  // Tokens stop at Legendary, so its last card rolls Legendary where the others roll Mythic
  {name:'Token Pack',art:73915051,col:'#4b7fb8',price:125,desc:'Tokens to use in your duels',tokens:true}
];
export const packOn=i=>!!boosters[i]&&(!boosters[i].fmts||boosters[i].fmts.some(fmtOn));
export const packsOn=()=>[...boosters.keys()].filter(packOn);
export const countPacks=(s,i)=>i===0?s.packs:s.boosters?.[i]||0;
export const totalPacks=s=>packsOn().reduce((n,i)=>n+countPacks(s,i),0);
export function dropPack(s,random){
  const on=packsOn(),i=on[Math.floor(random()*on.length)];   // never a pack of a format that is still off
  setCount(s,i,countPacks(s,i)+1);
  return i;
}
function setCount(s,i,n){
  if(i===0)s.packs=n;
  else (s.boosters??={})[i]=n;
}
export const archiveOdds={rare:65,epic:30,legendary:5};
export const foilOdds={rare:72,epic:23,legendary:4.5,mythic:.5};
// A pack's odds for its last card, Rare first
export const packOdds=b=>b?.archives?archiveOdds:b?.tokens?{rare:foilOdds.rare,epic:foilOdds.epic,legendary:foilOdds.legendary+foilOdds.mythic}:foilOdds;
export function wildcard(roll){
  const pct=roll*100;
  return pct<foilOdds.mythic?4:pct<foilOdds.mythic+foilOdds.legendary?3:pct<100-foilOdds.rare?2:1;
}
export function claimPack(s,i){
  if(!Number.isInteger(i)||!packOn(i)||!Number.isSafeInteger(s.freeChoices)||s.freeChoices<1)return false;
  s.freeChoices--;
  setCount(s,i,countPacks(s,i)+1);
  return true;
}
// Several free packs in one claim: picks is [[set, how many], ...]. All of them or none (I-1985, 2026-12-22).
export function claimMix(s,picks){
  if(!Array.isArray(picks)||!picks.length||picks.length>boosters.length||!Number.isSafeInteger(s.freeChoices))return false;
  if(!picks.every(p=>Array.isArray(p)&&p.length===2&&Number.isInteger(p[0])&&packOn(p[0])&&Number.isSafeInteger(p[1])&&p[1]>0))return false;
  if(new Set(picks.map(p=>p[0])).size!==picks.length||picks.reduce((n,p)=>n+p[1],0)>s.freeChoices)return false;
  for(const [i,n] of picks){s.freeChoices-=n;setCount(s,i,countPacks(s,i)+n)}
  return true;
}
// n packs of one set in one purchase: all of them or none (I-2361, 2026-12-23)
export function buyPack(s,i,n=1){
  if(!Number.isInteger(i)||!packOn(i)||!Number.isSafeInteger(n)||n<1||!(s.tickets>=boosters[i].price*n))return false;
  s.tickets-=boosters[i].price*n;
  setCount(s,i,countPacks(s,i)+n);
  return true;
}
// How many of n packs are account only, and the account-only tickets left: the same answer as buying them one at a time.
export function boundPacks(bound,tickets,price,n=1){
  let left=bound?.tickets||0,packs=0;
  for(let k=1;k<=n&&left;k++){
    const after=tickets-price*k;
    if(!bound.first&&after>=left)continue;
    left=bound.first?Math.max(0,left-price):after;packs++;
  }
  return {packs,left};
}
export function inTheme(i,card){
  const {ids,match,tokens}=boosters[i];
  if(tokens||card?.token)return !!tokens&&!!card?.token;
  return ids?ids.has(card?.id):Object.values(card?.formats||{}).some(match);
}
export function openPack(s,ids,random=Math.random,i=0,catalog){
  if(!boosters[i]||!countPacks(s,i)||s.pending)return false;
  const set=boosters[i].ids;
  const pool=[...new Set(ids.map(canonical))].filter(id=>set?set.has(id):inTheme(i,catalog?.get(id)));
  return drawPack(s,pool,random,i);
}
/* packs opened, for coins and deck boxes. Kept from 2026-12-31; before that, what your cards add up to at five a pack */
export const packsOpened=s=>s.opened??Math.floor(Object.values(s.owned||{}).reduce((n,x)=>n+x,0)/5);
export function drawPack(s,pool,random,i){
  if(!packOn(i)||!countPacks(s,i)||s.pending||pool.length<5)return false;
  const archives=boosters[i].archives;
  const eligible=archives?[]:bonusOptions(s,pool,i);
  const roll=random();
  const rare=archives?(roll<archiveOdds.rare/100?1:roll<1-archiveOdds.legendary/100?2:3):Math.min(boosters[i].tokens?3:4,wildcard(roll));
  let alt,newArt;
  const pulls=[];
  for(const r of [rare,1,0,0,0]){
    if(archives&&!pulls.length){
      const options=artPool.filter(a=>offerRank(a.id)>=rare&&pool.includes(a.id));
      if(!options.length)return false;
      alt=options[Math.floor(random()*options.length)];
      newArt=!s.seenArt?.[alt.scan]&&!hasArt(s,alt.scan);
      pulls.unshift(alt.scan+'.'+rare);
      pool.splice(pool.indexOf(alt.id),1);
      continue;
    }
    const allowed=pool.filter(id=>offerRank(id)>=r);
    if(!allowed.length)return false;
    const id=allowed[Math.floor(random()*allowed.length)];
    pulls.unshift(id+'.'+r);
    pool.splice(pool.indexOf(id),1);
  }
  const bound=countPacks(s,i)<=(s.bound?.packs[i]||0);
  s.opened=packsOpened(s)+1;
  setCount(s,i,countPacks(s,i)-1);
  s.pendingPack=i;
  awardArt(s,eligible,random);
  if(alt)grantArt(s,alt.scan,rare);
  for(const k of pulls.slice(0,alt?4:5))give(s,k);
  if(bound){
    s.bound.packs[i]--;
    for(const key of s.pendingArt?[...pulls,s.pendingArt.scan+'.1']:pulls)
      s.bound.owned[key]=(s.bound.owned[key]||0)+1;
  }
  s.pending=pulls.map((k,j)=>j===4&&newArt?{k,newArt:true}:{k});
  s.recent=[...pulls.slice().reverse(),...(s.recent||[]).filter(k=>!pulls.includes(k))].slice(0,30);
  return true;
}
export function buy(s,id,r){
  if(!Number.isInteger(r)||r<1||r>marketRank(id)||s.tickets<cost(r))return false;
  const key=canonical(id)+'.'+r;
  if((s.owned[key]||0)>=3)return false;
  s.tickets-=cost(r);give(s,key);
  s.recent=[key,...(s.recent||[]).filter(k=>k!==key)].slice(0,30);
  return true;
}
// A single revision commits both ticket redemption and the requested deck slot.
export function unlockCopy(s,id,r,{deck,index,total}={}){
  if(typeof deck!=='string'||!deck||deck.length>128||Object.hasOwn(Object.prototype,deck)||
    !Number.isInteger(total)||total<1||total>3||!Number.isInteger(index)||index<0||index>=total)return false;
  id=canonical(id);
  const next=copyRanks(s,id,s.byDeck?.[deck]?.[id]??s.wear[id],total);
  if(!buy(s,id,r))return false;
  next[index]=r;
  s.byDeck??={};s.byDeck[deck]??={};
  s.byDeck[deck][id]=next;
  return true;
}
export function equip(s,id,r){
  const key=canonical(id);
  if(!r||s.wear[key]===r){delete s.wear[key];if(s.artDefault)delete s.artDefault[key]}
  else if(s.owned[key+'.'+r]){s.wear[key]=r;if(s.artDefault)delete s.artDefault[key]}
}

// The caller commits one inventory revision for the whole pull. Each pack
// rolls independently against the same set, with prior bonus wins excluded.
export const maxBulk=10;
export function drawBatch(s,pool,random,index,quantity){
  if(!Number.isInteger(index)||!boosters[index]||s.pending||!Number.isInteger(quantity)||
     quantity<2||quantity>maxBulk||quantity>countPacks(s,index)||pool.length<5)return false;
  const results=[];
  for(let i=0;i<quantity;i++){
    if(!drawPack(s,pool.slice(),random,index))return false;
    results.push(...s.pending);
    if(s.pendingArt)results.push({k:s.pendingArt.scan+'.1',bonus:true,newArt:true});
    delete s.pendingArt;delete s.pending;
  }
  s.pending=results;
  s.pendingQuantity=quantity;
  s.revealStep=6;
  return true;
}
