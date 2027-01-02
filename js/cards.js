import {isChibi} from './art-catalog.js'
import {artScan,choices,changeArt,safeScan,bonusOptions,unlocked,artCost,artBase,artPool,artChance,artTop} from './card-art.js'
import {unlockAll} from './founder.js?v=1277&b=1798868486';
import {artDialog} from './art-dialog.js?v=1277&b=1798868486'
import {rewardsScreen,mergeRewards} from './duel-rewards.js?v=1277&b=1798868486';
import {cardSync,cardsReason} from './card-sync.js?v=1277&b=1798868486';
import {marketFilter,finishFilter,builderFinishes,finishes} from './card-controls.js?v=1277&b=1798868486';
import {openingView,mixStep,mixBar,bindOpening,oddsHTML,cropSrc,next,ticket} from './card-opening.js?v=1277&b=1798868486';
import {packTrade,lock,protectKey} from './pack-trade.js?v=1277&b=1798868486';
import {giveUp,own,ownedCopy,makeRoom,equip as wearSleeve} from './owned.js?v=1277&b=1798868486';
import {buySleeve,buyBoard} from './sleeve-set.js?v=1277&b=1798868486';
import {gauntletDrop,swapStyles,stylesLeft} from './gauntlet-drops.js?v=1277&b=1798868486';
import {myCards} from './my-cards.js?v=1277&b=1798868486';
import {library,reconcile,palette,paleDye} from './prints/shelf.js?v=1277&b=1798868486';
import {album} from './prints/album.js?v=1277&b=1798868486';
import {binderDesk} from './binder-desk.js?v=1277&b=1798868486';
import {catalog,canonical,maxRank,marketRank,offerRank,ranks} from './prints/pool.js?v=1277&b=1798868486';
import {tokens,tokenRep,tokenFace,tokenRank,isToken} from './prints/token-set.js?v=1277&b=1798868486';
import {hand,paint,finishGrid,track,list} from './prints/finish.js?v=1277&b=1798868486';
import {packsOpened,inDeck,wornRanks,newRanks,deckBest,wearPull,legacyCard,snapshotLegacy,exchangeLegacy,maxBulk,unlockCopy,copyRanks,award,initial,buy,equip,cost,tradeBatch,tradeLimit,tradeBlock,tradeCopy,tradePulls,protectCard,protectCards,keptCopies,tradeValue,drawBatch,openPack,countPacks,totalPacks,buyPack,claimMix,boosters,inTheme,syncPackXP,xmasGift,xmasOpen} from './card-rewards.js?v=1277&b=1798868486';

const colors=['#ecd9bc','#71e3da','#c89afa','#ffca63','#c8efff'];
let sync;
const uid=()=>JSON.parse(localStorage.getItem('lrplay:acct')||'null')?.uid;
const online=()=>!!sync&&!!uid();
const ownerKey=()=> 'lr:cards:2:'+ (JSON.parse(localStorage.getItem('lrplay:acct')||'null')?.uid||'guest');
// The Founder's unlocked cards are worked out on every read and never saved (js/founder.js)
const opened=s=>{if(s?.fdr&&!s.real)try{unlockAll(s,(pool ||= catalog(window.FORMATS,[])).keys())}catch{}return s};
let kept=null;   // the account's cards when this browser has no room to save them: used until the page closes
const read=()=>opened(JSON.parse((kept?.key===ownerKey()?kept.v:localStorage.getItem(ownerKey()))||'null'))||initial(true);   // everyone starts with 500 tickets and 3 packs, guests and new accounts too (Zack, 2026-12-20)
// The server never hears how far a pack's reveal got, so its copy always says "just opened". Keep this device's place in the same pack
// (a player's report, 2026-12-22: the same pack opened again and again).
function keepPlace(s){
  if(!s.pending)return;
  if(JSON.stringify(s.pending)===putAway){s.revealStep=6;return}   // already put away here: never a sealed pack again
  const had=read();
  if((had.revealStep??-1)>(s.revealStep??-1)&&JSON.stringify(had.pending)===JSON.stringify(s.pending))s.revealStep=had.revealStep;
}
const pulledOf=o=>(o.pending||[]).filter(x=>!x.t).map(x=>x.k).concat(o.pendingArt?.scan&&!o.pendingArt.t?[o.pendingArt.scan+'.1']:[]).filter(Boolean);
const BUSY='That was a lot of changes in a short time. Wait a few minutes, then try again.';   // the accounts server's limit (R-2725)
let heard=null;   // the account whose cards the server has sent since the page opened
const GIFT='lrplay:xmas26',giftOpened=()=>{try{localStorage.setItem(GIFT,'1')}catch{}};
let putAway='';   // the pulls of the last pack put away on this device
const endPack=o=>{for(const k of ['pendingQuantity','pendingArt','pendingPack','pending','revealStep'])delete o[k]};
const cache=s=>{
  keepPlace(s);
  const key=ownerKey(),v=JSON.stringify(s.real?{...s,owned:s.real,real:undefined}:s);
  // no room: the server has the account's cards, so a full browser never stops a transfer, a pack or a trade (a player's Discord report, 2026-12-28)
  try{localStorage.setItem(key,v);kept=null}catch(e){try{if(!makeRoom())throw e;localStorage.setItem(key,v);kept=null}catch(x){if(!uid())throw x;kept={key,v}}}
  updateTickets(s.tickets);
  for(const [id,at] of Object.entries(s.gone||{}))giveUp(id,at);   // traded away, here or on another device
  for(const id of s.sleeves||[])own('sleeve',id,'tickets');   // bought on any device
  for(const id of s.boards||[])own('board',id,'tickets');
  for(const x of Object.values(s.gxs||{}))if(x.title)own('title',x.title,'gauntlet');   // given for a badge style (js/gauntlet-drops.js swapStyles)
  if(document.querySelector('#s-coll.on .cxHome'))dispatchEvent(new Event('lr:collectionChanged'));
};
function store(s){
  cache(s);
  if(online())sync({action:'layout',...structuredClone({volumes:s.volumes,volume:s.volume||0,byDeck:s.byDeck,artSlots:s.artSlots})})
    .catch(e=>window.lrCards?.failed(e));
}
// several quick changes (cards going into a deck one after another) are sent as one
let late=0,lateFor='';
const flushLate=()=>{if(!late)return;clearTimeout(late);late=0;if(lateFor===ownerKey())try{store(read())}catch{}};
function storeSoon(s){cache(s);clearTimeout(late);lateFor=ownerKey();late=setTimeout(flushLate,1500)}
addEventListener('pagehide',flushLate);
const layoutSize=s=>JSON.stringify({action:'layout',volumes:s.volumes,volume:s.volume,byDeck:s.byDeck,artSlots:s.artSlots}).length;
/* Deck look > Use better pulls right away (off by default): what a pack gave goes into every saved deck that runs the card and wears less */
function wearPulls(s,keys){
  let on=false,decks=[];
  try{on=JSON.parse(localStorage.getItem('lrplay:set')||'{}').bestPulls===true;if(on)decks=JSON.parse(localStorage.getItem('lrplay:decks')||'[]')}catch{}
  if(!on)return 0;
  let n=0;
  for(const d of decks)for(const k of keys){
    const got=d?.id&&wearPull(s,d,k);if(!got)continue;
    s.byDeck??={};(s.byDeck[d.id]??={})[got.id]=got.ranks;n++;
  }
  return n;
}
// Ranks stores guest XP and the last confirmed account XP separately.
function playerXP(){
  const uid=JSON.parse(localStorage.getItem('lrplay:acct')||'null')?.uid;
  const data=JSON.parse(localStorage.getItem('lrplay:xp')||'{}');
  return uid?(data.srvUid===uid?data.srv:null):data.total??0;
}
function syncedInventory(){
  const s=read(),before=s.packMilestone;
  if(online())return s;
  syncPackXP(s,playerXP());
  if(before!==s.packMilestone)store(s);
  return s;
}
let pool,alphabetical;
const marketName=text=>text.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g,'');
const marketNames=new Map();
function cardIndex(){
  if(!alphabetical){
    const names=new Intl.Collator('en',{numeric:true,sensitivity:'base',ignorePunctuation:true});
    alphabetical=[...pool.values()].sort((a,b)=>names.compare(a.name,b.name)||a.id-b.id);
  }
  return alphabetical;
}
const ticketIcon='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2"><path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M14 5v2m0 4v2m0 4v2"/></svg>';
const ticketNumber=n=>n==null?'…':n<100000?n.toLocaleString('en-US'):Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:1}).format(n);
function ticketChip(n,home=false,bare=false){
  return '<button type="button" class="cardWallet'+(home?' tnchip':'')+'" data-wallet aria-haspopup="dialog" aria-label="'+(n==null?'Cards tickets':n+' Cards tickets')+'. How to earn tickets">'+ticketIcon+'<strong>'+ticketNumber(n)+(home||bare?'':' tickets')+'</strong></button>';
}
function updateTickets(n){
  const el=document.querySelector('#four .tnrow [data-wallet]');
  if(el&&el.querySelector('strong').textContent!==ticketNumber(n))el.outerHTML=ticketChip(n,true);
}
// First visit per account on this device. Display current inventory, never
// grant currency from a tour or assume the player qualifies for a launch gift.
function welcomeCards(s,key,page){
  if(new URLSearchParams(location.search).has('notour')||s.pending)return;
  const seen=key+':intro';
  try{if(localStorage.getItem(seen))return}catch{return}
  const guide=document.createElement('dialog');
  guide.className='cardsWelcome';
  guide.setAttribute('aria-labelledby','welcomeStep');
  const count=totalPacks(s);
  const steps=[
    ['Welcome to Cards',count+' unopened pack'+(count===1?'':'s')+' · '+s.tickets.toLocaleString('en-US')+' tickets','Open your packs to collect rarities. You can still play every legal card without collecting it.'],
    ['Earn your next pack','Play duels · Earn XP','Earn tickets from qualifying wins and losses. Every 500 XP lets you choose a pack. Tap your ticket balance for the details.'],
    ['Make your deck shine','Your Deck → Choose a card','Select a copy to equip a rarity or unlock one with tickets. Each copy needs its own rarity. Keep your extras or trade them in from My cards.']
  ];
  let step=0;
  function drawStep(){
    const [title,total,body]=steps[step];
    guide.innerHTML='<small>CARDS &nbsp; '+(step+1)+' / 3</small><h2 id="welcomeStep">'+title+'</h2><strong>'+total+'</strong><p>'+body+'</p><footer><button data-skip>'+ (step?'Back':'Skip')+'</button><button data-next>'+(step===2?'Explore Cards':'Next')+'</button></footer>';
    guide.querySelector('[data-next]').focus({preventScroll:true});
  }
  function done(){
    try{localStorage.setItem(seen,'1')}catch{}
    guide.close();guide.remove();
  }
  guide.onclick=e=>{
    if(e.target.closest('[data-next]')){if(++step===steps.length)return done()}
    else if(e.target.closest('[data-skip]')){if(!step)return done();step--}
    else return;
    drawStep();
  };
  guide.oncancel=e=>{e.preventDefault();done()};
  page.append(guide);drawStep();guide.showModal();
}
function ticketHelp(){
  if(document.querySelector('#ticketGuide'))return;
  const dialog=document.createElement('dialog');
  dialog.id='ticketGuide';
  dialog.setAttribute('aria-labelledby','ticketTitle');
  const balance=read().tickets;
  dialog.innerHTML='<div class="walletTotal">'+ticketIcon+balance.toLocaleString('en-US')+' tickets</div>'+
    (read().bound?.tickets?'<p>'+read().bound.tickets+' account-only tickets. Starter-funded purchases and refunds stay on this account.</p><label><input type="checkbox" id="starterFirst" '+(read().bound.first?'checked':'')+'> Spend starter tickets first</label>':'')+
    '<h2 id="ticketTitle">How to earn tickets</h2>'+
    '<dl><dt>Win on Beginner</dt><dd>+5</dd><dt>Win on Intermediate</dt><dd>+10</dd><dt>Win on Advanced</dt><dd>+15</dd><dt>Win on Tournament or online</dt><dd>+20</dd><dt>First win of the day</dt><dd>+15 extra</dd><dt>Lose after 5 of your turns</dt><dd>+2 to +7</dd></dl>'+
    '<p>For signed-in players, only duels that earn XP count. Practice and giving up don’t earn tickets.</p>'+
    '<h3>Trade in cards</h3><p>You keep every copy you pull. To exchange cards for tickets, go to My cards → Trade in cards.</p>'+
    '<dl>'+ranks.map((rank,i)=>'<dt>'+rank+'</dt><dd>+'+tradeValue(i)+'</dd>').join('')+'</dl>'+
    '<p>Use these tickets in Packs'+(self.LR_198?', Market or Sleeves':' or Market')+'. Gauntlet runs use Credits, which end with the run.</p><button type="button">Got it</button>';
  document.body.append(dialog);
  dialog.onchange=async e=>{
    if(e.target.id!=='starterFirst')return;
    e.target.disabled=true;
    try{
      const s=await sync({action:'priority',first:e.target.checked});
      dispatchEvent(new CustomEvent('lr:tradeInventory',{detail:s}));
    }catch{e.target.checked=!e.target.checked;window.lrCards.failed()}
    finally{e.target.disabled=false}
  };
  dialog.onclose=()=>dialog.remove();
  dialog.onclick=e=>{
    if(e.target.closest('button'))dialog.close();
    else if(e.target===dialog){
      const r=dialog.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
    }
  };
  dialog.addEventListener('keydown',e=>e.stopPropagation());
  dialog.showModal();dialog.scrollTop=0;
}
const played=new WeakSet();
export function install(G){
  for(const f of ['print-faces','cards','card-books','card-opening','cards-look','duel-rewards']){
    const link=document.createElement('link');
    link.rel='stylesheet';link.href='css/'+f+'.css?v=1277&b=1798868486';document.head.append(link);
  }
  // Inventory settles immediately. The rewards screen waits for the XP card, the end of a match, and any other pop-up,
  // then stays until the player closes it (Zack, 2026-12-21).
  let pendingXP,waiting=null,retry;
  const rewards=rewardsScreen({G:{...G,closed:()=>{G.reelDone?.();pump()},wear:id=>wearSleeve('sleeve',id),cardName:id=>{try{pool ||= catalog(window.FORMATS,[]);return pool.get(id)?.name}catch{}}},ticketIcon,number:ticketNumber});
  function notify(reward,state){
    const owner=uid();
    waiting={owner,state,reward:waiting&&waiting.owner===owner?mergeRewards(waiting.reward,reward):reward};
    pump();
  }
  function pump(){
    clearTimeout(retry);
    if(!waiting||pendingXP||rewards.open())return;
    if(waiting.owner!==uid()){waiting=null;return}
    if(G.rewardsWait())return retry=setTimeout(pump,700);
    const {reward,state}=waiting;waiting=null;
    if(G.earned?.(rewards.prizes(reward,state),()=>rewards.show(reward,state)))return;   // the post-duel screen shows them
    rewards.show(reward,state);
  }
  window.addEventListener('lr:show',e=>{
    if(['duel','load'].includes(e.detail))rewards.close();
    setTimeout(pump,350);
  });
  if(G.request)sync=cardSync(G.request,uid,s=>{cache(s);heard=uid();if(s.xmas)giftOpened()},notify,opened);
  let opening=false,lastXP,lastOwner;
  const baseline=()=>{
    try{
      if(!online()){updateTickets(syncedInventory().tickets);lastOwner=null;return}
      if(lastOwner===uid())return;
      lastOwner=uid();
      sync({action:'sync'}).catch(()=>{lastOwner=null});
    }catch{}
  };
  baseline();
  window.addEventListener('lr:acct',baseline);
  // Cosmetics follow the card instance. Only one copy per earned finish.
  let last,seats,tokDuel,tokCards;
  // Whose look a card wears: your own deck's, and the computer's when it plays one of your decks (a player's idea, 2026-12-26).
  // A mystery deck stays plain: rarities would tell you it is one of yours.
  const deckOf=(d,owner)=>owner===0?d.youDeck:owner===1&&!d.online&&!d.gx&&!d.mystery&&d.cpuDeck?.key?.startsWith?.('my:')?d.cpuDeck:null;
  function copy(u,id,owner){
    const d=window.__lr?.D;
    if(!d||!id||u==null)return;
    if(typeof id==='string'){
      // A token is in no deck: it wears the rarity its player uses for that name. Online the room says which.
      const rep=tokenRep(id);if(!rep)return;
      // Common Sheep Tokens come in the card's four colors too, on both sides (players' ideas I-1773 and I-2469, 2026-12-30). Every other token has one picture.
      const scan=tokenFace(id,u),plain=tokens.get(rep)?.codes.length>1?{scan,r:0}:undefined;
      if(d.online||d.replayFoils){const v=(d.online?d.liveFoils:d.replayFoils)?.[u],r=v?.r??v;return Number.isInteger(r)&&r>0&&r<=maxRank(rep)?{scan,r}:plain}
      if(!deckOf(d,owner))return plain;
      if(d!==tokDuel){tokDuel=d;try{tokCards=read()}catch{tokCards=null}}
      const r=tokenRank(tokCards,rep);if(!r)return plain;
      (d.recordFoils??={})[u]=r;
      return {scan,r};
    }
    if(d.online || d.replayFoils){
      const value=(d.online ? d.liveFoils : d.replayFoils)?.[u];
      const r=value?.r??value,scan=safeScan(id,value?.scan,r);
      return Number.isInteger(r)&&r>0&&r<=maxRank(id) ? {scan,r} : scan!==id?{scan,r:0}:undefined;
    }
    const deck=deckOf(d,owner);
    if(!deck)return;
    if(d!==last){last=d;seats=[]}
    if(!seats[owner]){
      const slots=new Map();
      seats[owner]={slots,used:new Map()};
      try{
        const s=read(),prefs=finishes(s,deck),counts=new Map();
        for(const scan of [...deck.main,...deck.extra||[]]){
          const id=canonical(scan);
          if(prefs[id]||choices(id)){
            if(!counts.has(id))counts.set(id,[]);
            counts.get(id).push(scan);
          }
        }
        for(const [id,ids] of counts)slots.set(id,copyRanks(s,id,prefs[id],ids.length).map((r,i,all)=>({r,art:artScan(s,+ids[i],deck,i,r,all)})));
        // you choose which copy leaves the Extra Deck, so the rarest one goes first, then an alternate artwork (a player's report, 2026-12-24)
        for(const id of new Set((deck.extra||[]).map(canonical)))slots.get(id)?.sort((a,b)=>b.r-a.r||(+b.art!==+id)-(+a.art!==+id));
      }catch{}
    }
    const {slots,used}=seats[owner];
    const key=canonical(id),slot=slots.get(key);
    if(!slot)return;
    // Reserve even a Common slot so redrawing that instance cannot take another foil.
    if(!used.has(u)&&slot.length)used.set(u,{key,...slot.shift()});
    const assigned=used.get(u);
    if(assigned?.key===key){
      const scan=choices(id)?assigned.art:id;
      if(+scan!==+id)(d.recordFoils??={})[u]={scan,r:assigned.r};
      if(!assigned.r)return scan!==id?{scan,r:0}:undefined;
      if(+scan===+id)(d.recordFoils??={})[u]=assigned.r;
      return {scan,r:assigned.r};
    }
  }
  // a copy with its own artwork: tried again like every card picture, its name under it until it arrives (js/game.js artWatch)
  const scanBg=p=>{const u='img/'+p.scan+'.webp',a=window.lrArt;return 'url('+(a?a.watch(u):u)+'),url('+(a?a.under(p.id,u):'img/back.webp')+')'};
  window.lrPrints={
    paint,track,
    hand(el,c){
      const p=copy(c.u,c.id,0);
      if(p&&p.scan!==c.id)el.style.backgroundImage=scanBg(p);
      hand(el,p?.r?p:null)
    },
    face(u,id,owner){
      const item=copy(u,id,owner);
      return item?.r?'foil/'+item.scan+'/'+item.r:item?.scan??id;
    },
    // the opened Graveyard and banished list; cards: [element, card, whose pile]
    list(root,cards){
      const items=[];
      for(const [el,c,owner] of cards){
        const p=copy(c.u,c.id,owner);
        if(p&&p.scan!==c.id)el.style.backgroundImage=scanBg(p);
        if(p?.r)items.push([el,p]);
      }
      list(root,items);
    },
    // the card view in a duel (a player's ask, 2026-12-24): this copy's rarity, or null when it has none to show (the computer's own decks, tokens)
    rarity(u,id,owner){
      const d=window.__lr?.D,p=copy(u,id,owner);
      if(p)return {...p,id,name:typeof id==='string'&&!p.r?'':ranks[p.r],color:colors[p.r]};   // a Common token shows its color and names no rarity
      if(!d||(d.online?!d.liveFoils:d.replayFoils||!deckOf(d,owner)))return null;   // a replay names only the finishes it saved
      if(typeof id==='string')return null;   // a Common token has nothing to name
      return {id,scan:id,r:0,name:ranks[0],color:colors[0]};
    },
    view(el,p){
      if(el&&p&&+p.scan!==+p.id)el.style.backgroundImage=scanBg(p);
      if(el&&p?.r)hand(el,p);
    },
    pile(c,owner){
      const item=c&&copy(c.u,c.id,owner);
      if(item&&!item.r)return item.scan;
      if(item)return 'foil/'+item.scan+'/'+item.r;
    },

    result(d,facts){
      if(online()||!d||d.replayFoils||played.has(d)||d.practice||facts.practice||facts.gaveUp||(!d.gx&&!d.online&&d.rewound)||!['win','loss'].includes(facts.result))return;
      played.add(d);
      try{
        const s=read(),day=new Date().toLocaleDateString('en-US',{timeZone:'America/Chicago'});
        const key=d.online?facts.rid:d.fmt+'/'+d.seed;
        const win=facts.result==='win';
        if(d.gx&&!d.gx.tour&&!win)return;
        const boss=d.gx?.mus?.startsWith('gboss')&&(!d.gx.score||d.gx.score.you===1);
        const got=award(s,{key,day,win,turns:facts.yourTurns,boss,level:d.online?'online':(facts.level||d.level)},Math.random,undefined,!!self.LR_198);
        if(!got)return;
        got.choices=syncPackXP(s,playerXP());
        store(s);
        notify(got,s);
      }catch{ /* A storage error must never interrupt the result screen. */ }
    }
  };
  const screen=document.createElement('section');
  screen.id='s-cards';
  screen.className='screen';
  screen.setAttribute('aria-label','Cards');
  screen.innerHTML='<div class="menubg"></div>';
  document.querySelector('#s-coll').after(screen);
  document.addEventListener('click',e=>{
    if(!e.target.closest?.('[data-wallet]'))return;
    e.stopPropagation();ticketHelp();
  },true);
  window.addEventListener('storage',e=>{if(e.key===ownerKey())updateTickets(read().tickets)});
  window.lrCards={
    friend:o=>import('./friend-binders.js?v=1277&b=1798868486').then(m=>{screen.querySelector('.menubg').innerHTML=document.querySelector('#s-coll>.menubg').innerHTML;m.openFriendBinders(G,screen,o)}),   // a friend's binders, read only
    async tradeInventory(){
      const s=await sync({action:'sync'});
      dispatchEvent(new CustomEvent('lr:tradeInventory',{detail:s}));
      return {s,decks:G.marketDecks()};
    },
    // every alternate artwork, for profile pictures: [{ id, scan, i }], i is its number in My cards ("Alt 2")
    baseArt:v=>artBase(+v),
    allArts:()=>artPool.map(a=>({...a,i:choices(a.id).indexOf(a.scan)})),
    resetTour(){try{localStorage.removeItem(ownerKey()+':intro')}catch{}},
    waitForXP(){
      const gate=pendingXP={owner:uid()};
      function finish(){
        removeEventListener('lr:show',leave);
        if(pendingXP!==gate)return;
        pendingXP=null;
        pump();
      }
      function leave(e){
        if(!['duel','results'].includes(e.detail))finish();
      }
      addEventListener('lr:show',leave);
      return finish;
    },
    title(row){
      const friends=row?.querySelector('[data-frk]');
      if(!friends||row.querySelector('[data-wallet]'))return;
      let n=null;
      try{n=read().tickets}catch{}
      friends.insertAdjacentHTML('beforebegin',ticketChip(n,true));
    },
    ...builderFinishes({read,store,toast:G.toast,ownerKey,
      async saveArt(body,expected){
        const state=read();
        if(JSON.stringify(state)!==expected)throw Error('Collection changed');
        if(online())return sync({action:'art',...body});
        if(!changeArt(state,body))throw Error('Unavailable');
        cache(state);return state;
      },
      name(id){pool ||= catalog(window.FORMATS,[]);return pool.get(id)?.name},
      async redeem(body,expected){
        if(JSON.stringify(read())!==expected)throw Error('Collection changed');
        if(online())return sync({action:'unlockCopy',...body});
        const s=read();
        if(!unlockCopy(s,body.id,body.r,body))throw Error('Unavailable');
        store(s);return s;
      }
    }),
    // Deck look: how many copies could go up, and putting them on. undo() puts back only what this changed.
    deckUps(decks,noAlt){try{const s=read();return decks.reduce((n,d)=>n+deckBest(s,d,noAlt).up,0)}catch{return 0}},
    /* the rarity new cards go in with. card: the one just added, n copies, to the Side Deck or not; left out: every card in the deck is new (an import) */
    dressNew(d,want,noAlt,card,n=1,side=false){
      if(!d?.id||want==null||want==='')return;
      try{
        const s=read(),prefs=(s.byDeck??={})[d.id]??={},arts=s.artSlots?.['d'+d.id];
        for(const id of card!=null?[canonical(+card)]:new Set([...d.main||[],...d.extra||[],...d.side||[]].map(x=>canonical(+x)))){
          const total=inDeck(d,id);if(!total||total>3)continue;
          if(card==null){prefs[id]=newRanks(s,id,[],0,total,want,noAlt);continue}
          const at=(side?total:inDeck({main:d.main,extra:d.extra},id))-n;if(at<0)continue;
          prefs[id]=newRanks(s,id,wornRanks(s,d,id,total-n),at,n,want,noAlt);
          if(Array.isArray(arts?.[id])&&at<arts[id].length){arts[id].splice(at,0,...Array(n).fill(null));arts[id].length=Math.min(3,arts[id].length)}
        }
        if(layoutSize(s)<=299900)storeSoon(s);
      }catch{}
    },
    deckBest(decks,noAlt){
      try{
        const s=read(),owner=ownerKey(),was=[];let n=0,count=0;
        for(const d of decks){
          const {next,up}=deckBest(s,d,noAlt);if(!up)continue;
          n+=up;count++;s.byDeck??={};const prefs=s.byDeck[d.id]??={};
          for(const [id,ranks] of Object.entries(next)){was.push([d.id,id,structuredClone(prefs[id])]);prefs[id]=ranks}
        }
        if(!n||layoutSize(s)>299900)return null;
        store(s);
        return {n,decks:count,undo(){
          if(owner!==ownerKey())return false;
          try{
            const s=read();
            for(const [deck,id,old] of was){
              const prefs=(s.byDeck??={})[deck]??={};
              if(old===undefined)delete prefs[id];
              else prefs[id]=Array.isArray(old)?copyRanks(s,+id,old,old.length):copyRanks(s,+id,[old],1)[0];
            }
            store(s);return true;
          }catch{return false}
        }};
      }catch{return null}
    },
    // Buy a sleeve with tickets (1.98). Signed in, the server checks the price and takes the tickets.
    async buySleeve(id){
      if(online()){await sync({action:'sleeve',id});return true}
      const s=read();
      if(!buySleeve(s,id))return false;
      store(s);return true;
    },
    // a player card design. Only with an account: your card is on your profile
    async buyCard(id){if(!online())return false;await sync({action:'pcard',id});return true},
    pcards(){try{return syncedInventory().pcards||[]}catch{return []}},
    async buyBoard(id){
      if(online()){await sync({action:'board',id});return true}
      const s=read();
      if(!buyBoard(s,id))return false;
      store(s);return true;
    },
    /* a Gauntlet boss's sleeve, board or pack (js/gauntlet-drops.js). Signed in, the server rolls it from the saved duel; ask: {duel, stop, ev, key, ctx, left} */
    async gauntlet({duel,ev,key,ctx,left}){
      if(!online()){
        const s=read(),got=gauntletDrop(s,key,ctx,left,Math.random);
        store(s);return got;
      }
      if(!duel)return null;
      await sync({action:'sync'});
      return (await sync({action:'gauntlet',duel,ev})).gx?.[key]||null;
    },
    /* the prize for a won tournament (js/tournament-prize.js): only the server gives it, so it needs an account. ask: {run, duels: the saved duels that won it} */
    async tourney({run,duels,final}){
      if(!online())return null;
      await sync({action:'sync'});
      return (await sync({action:'tourney',run,duels,...(final?{final:true}:{})})).tr?.[run]||null;
    },
    /* badge styles won before they stopped dropping, swapped for titles and packs. Returns the new ones, {style: {title} or {pack}}, or null */
    async swapStyles(){
      const {items}=ownedCopy(),left=stylesLeft(read(),items);if(!left.length)return null;
      const have=Object.values(items).filter(x=>x.kind==='title').map(x=>x.id);
      let s;
      if(online()){s=await sync({action:'sync'});if(stylesLeft(s,items).length)s=await sync({action:'styles',have});else return null}   // done on another device
      else{s=read();swapStyles(s,items,Math.random,have);store(s)}
      const got=Object.fromEntries(left.filter(id=>s.gxs?.[id]).map(id=>[id,s.gxs[id]]));
      return Object.keys(got).length?got:null;
    },
    /* the Christmas gift (js/card-rewards.js XMAS). ready: still to open; open: {card} or null when another device got there first */
    // null: not known yet. An account is asked first, so an opened gift never comes back on a new device, a slow connection or a full browser; signed out,
    // a browser where it was already opened doesn't offer it again (Zack, 2026-12-30). Guard: tools/test_xmas_once.mjs
    xmasReady(early){try{if(!xmasOpen(Date.now(),early)||read().xmas)return false;if(online())return heard===uid()?true:null;return !localStorage.getItem(GIFT)}catch{return false}},
    async xmas(early){
      let s;
      if(online()){
        if((await sync({action:'sync'})).xmas)return null;
        s=await sync({action:'xmas'});
      }else{s=read();if(!xmasGift(s,Math.random,Date.now(),early))return null;store(s);giftOpened()}
      const card=s.xmas.card,[scan,r]=(card||'0.0').split('.').map(Number);
      pool ||= catalog(window.FORMATS,[]);
      return {card,scan,r,name:card?pool.get(artBase(scan))?.name||'':''};
    },
    gild(el,c){pool ||= catalog(window.FORMATS,[]);if(c.r)hand(el,c)},   // the rarity's shine on a card picture
    signedIn:online,
    // What this browser earned signed out, and moving it to the account (once per account; the server marks it account-only).
    guest(){
      try{
        const s=JSON.parse(localStorage.getItem('lr:cards:2:guest')||'null'),gift=initial(true);if(!s)return null;
        const n=Object.values(s.owned||{}).reduce((a,b)=>a+b,0),packs=totalPacks(s)+(s.freeChoices||0),more=(s.sleeves||[]).length+(s.boards||[]).length;
        return n||more||s.tickets!==gift.tickets||packs!==gift.packs?{cards:n,packs,tickets:s.tickets||0,more}:null;   // an untouched gift is nothing to move
      }catch{return null}
    },
    async moveGuest(){
      const g=JSON.parse(localStorage.getItem('lr:cards:2:guest')||'null');if(!g||!online())return false;
      if((await sync({action:'sync'})).guestIn)return false;
      const {owned,tickets,packs,boosters,freeChoices,sleeves,boards,legacy1981,protect,volumes,xmas}=g;
      const send=v=>sync({action:'guest',state:{owned,tickets,packs,boosters,freeChoices,sleeves,boards,legacy1981,protect,xmas,volumes:v}});
      await send(JSON.stringify(volumes||[]).length<200000?volumes:[]);
      return true;
    },
    peek:read,   // the last saved collection, no request (the trade screen's three cards)
    wallet(){try{const s=syncedInventory();return {tickets:s.tickets||0,packs:totalPacks(s)}}catch{return null}},
    opened(){try{return packsOpened(syncedInventory())}catch{return 0}},
    summary(){try{const s=syncedInventory();return [Object.keys(s.owned).length,totalPacks(s)]}catch{return [0,0]}},
    failed(e){if(e?.limited)return G.toast(BUSY);if(screen.classList.contains('on'))G.show('coll');G.toast('Could not save changes. Reopen Cards to sync.')},
    refresh(total){
      if(!online()||opening||screen.classList.contains('on')||lastXP===total)return;
      lastXP=total;
      sync({action:'sync'}).catch(()=>{lastXP=null});
    },
    showcase(){
      let s;
      try{s=read()}catch{s=initial(true)}
      // Decorative samples fill missing tiers without touching the player's inventory.
      const tiers={2:[],3:[],4:[]};
      let count=0;
      for(const [k,n] of Object.entries(s.owned)){
        if(n<=0)continue;
        count+=n;
        const [scan,r]=k.split('.').map(Number);
        if(scan>0&&tiers[r]?.length<3&&!tiers[r].some(id=>artBase(id)===artBase(scan)))tiers[r].push(scan);
      }
      const used=new Set();
      const cards=[4,3,2].map((r,i)=>{
        const scan=[...tiers[r],[72989439,74677422,46986414][i],44508094,38033121,77585513]
          .find(id=>!used.has(artBase(id)));
        used.add(artBase(scan));
        return {scan,r};
      });
      const wrappers=boosters.slice(0,2).map(b=>'<span class="cardsFoil" style="--edge:'+b.col+';background-image:url('+G.esc(new URL(G.artSrc(b.art,true),document.baseURI).href)+')"></span>').join('');
      const v=s.volumes?.[s.volume]||s.volumes?.[0];
      const cover='<span class="cxBook'+(paleDye(Number(v?.color))?' pale':'')+'" style="--cover:'+(palette[Number(v?.color)]||palette[0])+'"><img src="img/t/'+(Number(v?.art)||89631139)+'.webp" alt=""><b>'+G.esc(v?.name||'My collection')+'</b></span>';
      pool ||= catalog(window.FORMATS,[]);
      const kinds=new Set(Object.keys(s.owned).filter(k=>s.owned[k]>0).map(k=>artBase(k.split('.')[0]))).size;
      return {cards,count,kinds,total:pool.size,cover,wrappers,wallet:ticketChip(s.tickets),packs:totalPacks(s),
        decorate(root){root.querySelectorAll('.cxFan>span').forEach((el,i)=>hand(el,cards[i]))}
      };
    },
    async open(entry){
      screen.querySelector('.menubg').innerHTML=document.querySelector('#s-coll>.menubg').innerHTML;   // today's monsters, as on every menu
      if(entry==='binders')entry='directory';
      if(!/^(directory|owned|shop|packs(:\d)?)$/.test(entry))return;   // packs:3 opens on that unopened pack; with no part named, the Collection screen is the way in
      if(opening)return;
      if(!online())return open(G,screen,entry);
      opening=true;
      const coll=document.querySelector('#s-coll'),user=uid(),from=['cards','trade'].find(k=>document.querySelector('#s-'+k)?.classList.contains('on'))||'coll',here=()=>document.querySelector('#s-'+from)?.classList.contains('on');
      coll.setAttribute('aria-busy','true');
      try{
        if(G.ready&&!await G.ready())throw Object.assign(Error('sign-in not loaded'),{signin:true});   // a slow sign-in is waited for
        await sync({action:'sync'});
        if(user===uid()&&here())open(G,screen,entry);
      }catch(e){
        if(e?.limited)return G.toast(BUSY);
        console.error(e);
        const r=cardsReason(e);
        G.crashNote?.({what:'cards did not open',msg:entry+': '+r.note},e);
        if(user!==uid()||!here())return;   // they moved on
        if(!(r.refresh&&self.lrStuck&&document.querySelector('.askd')===null))return G.toast(r.say,8000);
        self.lrStuck(r.say,{now:true});
      }
      finally{opening=false;coll.removeAttribute('aria-busy')}
    }
  };
  window.lrCards.title(document.querySelector('#four .tnrow'));
}
function open(G,screen,entry){
  if(document.querySelector('#lrCards')){if(!screen.classList.contains('on'))return;G.show('coll')}   // from the menu beside another of these pages: that one is put away first
  pool ||= catalog(window.FORMATS,[]);
  const {esc}=G,page=document.createElement('div');
  page.id='lrCards';page.setAttribute('aria-label','Cards');
  let s,key;
  try{s=read();key=ownerKey()}catch{return G.toast('Allow browser storage to open Cards.')}
  let xp;
  try{xp=playerXP();if(!online()){snapshotLegacy(s);syncPackXP(s,xp);store(s)}}catch{return G.toast('Could not load pack progress.')}
  const setSizes=boosters.map((b,i)=>b.ids?.size??[...pool.values()].filter(c=>inTheme(i,c)).length);
  let contents=false,group='all',query='',offset=0;
  let quantity=0,buyN=1,choosing=false,mix=new Map(),pack=null,redeeming=false,checkout=false,packScroll=0;
  const directory={query:'',top:0};
  const picked=/^packs:(\d)$/.exec(entry);
  if(picked){entry='packs';if(!s.pending&&countPacks(s,+picked[1]))pack=+picked[1]}
  let tab=entry, snapshot=JSON.stringify(s);
  const PAGE=G.MOBILE?30:63;   // whole rows: 3 across on phones; 9 on computers, 7 in Trade in
  let lead=null,search='',rank=-1,detail=null,limit=PAGE,scroll=0,confirm=false;
  const active=()=>screen.classList.contains('on')&&key===ownerKey();
  let saving=false;
  async function transact(command,fn){
    if(!online())return commit(fn);
    if(saving||!active())return false;
    saving=true;
    page.inert=true;
    page.querySelector('output').textContent='Saving…';
    try{
      if(JSON.stringify(read())!==snapshot)throw Error();
      const fresh=await sync(command);
      if(!active())return false;
      s=fresh;snapshot=JSON.stringify(s);
      setupBooks();return true;
    }catch(e){
      if(e?.limited){if(active())setTimeout(()=>{if(active()){draw();G.toast(BUSY)}})}   // the server turned it away and changed nothing: stay here, say why
      else await recover();
      return false;
    }finally{page.inert=false;saving=false}
  }
  // One dropped request used to throw the player out to Collection (a player's report, 2026-12-24). Load the saved collection again and stay
  // here. The server counts every change once, so what did go through shows, and what didn't can be pressed again.
  async function recover(){
    if(!active())return;
    try{
      let fresh=await sync({action:'sync'});
      if(fresh.pending&&JSON.stringify(fresh.pending)===putAway)fresh=await sync({action:'collect'});
      if(!active())return;
      s=fresh;snapshot=JSON.stringify(s);setupBooks();
      review=confirm=checkout=false;batch=null;PT.reset();
      setTimeout(()=>{if(active()){draw();G.toast('Connection problem. Your collection was reloaded.')}});
    }catch(e){if(active())window.lrCards.failed(e)}
  }
  // Putting an opened pack away changes nothing but what is on screen, so it never waits for the server.
  function collect(done){
    const was=putAway=JSON.stringify(s.pending);
    if(!commit(o=>{endPack(o);o.volumes=s.volumes},true))return false;
    const mark=snapshot;
    const keep=state=>{
      if(key!==ownerKey()||JSON.stringify(read())!==mark)return;   // changed since: the next answer brings it up to date
      cache(state);
      // The server's copy is a new one: the binders are set up again on it. Until 2026-12-25 they stayed on the old copy, so a player who
      // never saved a binder had none here, and My cards and Trade in stopped with no cards on screen (R-2510)
      if(active()&&snapshot===mark){book.dispose();s=state;snapshot=JSON.stringify(s);setupBooks();if(tab==='binder'||tab==='directory')draw()}
    };
    (async()=>{
      for(let i=0;i<6;i++){
        try{
          if(i){
            await new Promise(done=>setTimeout(done,500*i));
            if(key!==ownerKey())return;
            const now=await sync({action:'sync'},()=>{});
            if(JSON.stringify(now.pending)!==was){if(putAway===was)putAway='';return done()}   // it had landed, only the answer was lost
          }
          await sync({action:'collect'},keep);
          if(putAway===was)putAway='';   // confirmed: the next pack may hold the same five
          return done();
        }catch{}
      }
    })();
    return true;
  }
  function commit(fn,local=false){
    try{
      if(!active())return G.show('coll');
      const fresh=read();
      if(JSON.stringify(fresh)!==snapshot){G.show('coll');G.toast('Collection updated. Reopen Cards.');return false}
      if(fn(fresh)===false)return false;
      if(local)cache(fresh);else store(fresh);snapshot=JSON.stringify(fresh);
      for(const k in s)if(!(k in fresh))delete s[k];
      Object.assign(s,fresh);
      setupBooks();
      return true;
    }catch{page.querySelector('output').textContent='Could not save. Free some browser space and retry.';return false}
  }
  let artwork='all',selectedArt=null;
  // My cards and Market draw their own screens (js/my-cards.js); picking for a binder, trading in and Legacy exchange keep the lists below
  const mcLook=()=>review||batch||exchange||contents?'':tab==='owned'?'owned':tab==='shop'?'market':'';
  const mcWeb=()=>!G.MOBILE&&!!mcLook();
  const MC=myCards({G,page,esc,info,look:mcLook,cards:cardIndex,known:id=>pool.has(id),formats:id=>pool.get(id)?.formats||{},
    thumb:(...a)=>thumb(...a),filed:k=>filed(k),wears:k=>{const {id,r,scan}=info(k);return s.wear[id]===r&&canonical(scanFor(id,r))===scan},
    get s(){return s},get detail(){return detail},set detail(v){detail=v},get confirm(){return confirm},set confirm(v){confirm=v},set scroll(v){scroll=v},
    get sort(){return sort},saveSort(v){sort=v;keepList()}});
  const PT=packTrade({G,page,info,btn:(...a)=>btn(...a),get s(){return s}});
  const detailFace=(id,r)=>selectedArt??id;
  const scanFor=(id,r)=>artScan(s,id,null,null,r);
  const thumb=(id,r,face=scanFor(id,r))=>'<span class="lc-face" data-finish="'+r+'" style="--tone:'+colors[r]+'"><img loading="lazy" src="img/t/'+face+'.webp" alt=""></span>';
  const meta=(r,text,right='')=>'<span class="lcMeta"><small style="color:'+colors[r]+'">'+text+'</small>'+(right?'<span>'+right+'</span>':'')+'</span>';
  const price=n=>'<i class="lcPrice">'+ticket+n.toLocaleString('en-US')+'</i>';
  const duo=(web,phone)=>'<span class="onWeb">'+web+'</span><span class="onPhone">'+phone+'</span>';
  const magnify='<svg class="lcFind" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>';
  const field=(hint,value,aria=hint)=>'<label class="lcSearch">'+magnify+'<input type="search" enterkeyhint="search" autocomplete="off" placeholder="'+hint+'" aria-label="'+aria+'" value="'+esc(value)+'"></label>';
  const btn=(a,t,cls='',disabled=false,aria='')=>'<button type="button" '+(aria?'aria-label="'+esc(aria)+'" ':'')+'data-do="'+a+'" class="'+cls+'" '+(disabled?'disabled':'')+'>'+t+'</button>';
  const label=(id,r)=>esc(pool.get(id).name)+' · '+ranks[r];
  function packArt(){
    if(boosters[pack]?.archives)return artPool;
    const candidates=pack===0?[]:cardIndex().filter(c=>choices(c.id)&&inTheme(pack,c)).map(c=>c.id);
    return bonusOptions(s,candidates,pack);
  }
  // How much of a pack's set you own (a player's idea, 2026-12-22): cards you have at any rarity, then at each rarity.
  // Alternate Archives counts its originals (Common, Rare) and its alternate arts (Rare, Epic, Legendary), as its packs give them.
  const setCards=new Map();
  function setProgress(i=pack){
    if(!setCards.has(i))setCards.set(i,cardIndex().filter(c=>inTheme(i,c)).map(c=>c.id));
    const whole=!!boosters[i].archives,cards=setCards.get(i),ids=new Set(cards);
    const arts=new Set(whole?artPool.map(a=>a.scan):[]),have=new Set(),at=[0,1,2,3,4].map(()=>new Set());
    const of=[cards.length,cards.length+(whole?arts.size:0),...[2,3,4].map(r=>whole
      ?r===4?0:artPool.filter(a=>offerRank(a.id)>=r).length
      :cards.filter(id=>offerRank(id)>=r).length)];
    for(const k in s.owned){
      if(!(s.owned[k]>0))continue;
      const {id,r,scan}=info(k),alt=arts.has(scan);
      if(!alt&&!(ids.has(id)&&(!whole||scan===id)))continue;
      const key=alt?'a'+scan:id;have.add(key);
      if(r<=offerRank(id)&&(!whole||(alt?r>0&&r<4:r<2)))at[r].add(key);
    }
    return {have:have.size,total:cards.length+arts.size,ranks:of.map((n,r)=>[r,at[r].size,n]).filter(x=>x[2])};
  }
  const num=n=>n.toLocaleString('en-US');
  function setHave(){const {have,total}=setProgress();const what=boosters[pack].tokens?' tokens':' cards';return have>=total?'You have all '+num(total)+what:'You have '+num(have)+' of '+num(total)+what}
  function setRanks(){return '<ul class="setRanks">'+setProgress().ranks.map(([r,n,of])=>'<li style="--tone:'+colors[r]+'"'+(n>=of?' class="all"':'')+'><span>'+ranks[r]+'</span><b>'+num(n)+'</b><small>of '+num(of)+'</small></li>').join('')+'</ul>'}
  function contentsView(){
    const b=boosters[pack],src=esc(new URL(cropSrc(G,b.art,false),document.baseURI).href);
    const filter=(id,title)=>btn('group:'+id,title,group===id?'lcCta':'lcKey');
    return '<section class="packIndex'+(b.archives?' whole':'')+'"><div class="setTop" style="--ink:'+b.col+';--art:url('+src+')"><span class="pkFoil"><span class="cardsFoil" aria-hidden="true" style="--edge:'+b.col+';background-image:url('+src+')"></span></span><div><h2 class="setCount">'+setHave()+'</h2><p>'+
      (b.archives?'Four originals (3 Common, 1 Rare) and one alternate (Rare, Epic or Legendary).':b.tokens?'<span class="onWeb">All five pulls come from this set.</span> Tokens go up to Legendary.':'<span class="onWeb">All five pulls come from this set.</span> Only marked cards can be Mythic.')+'</p></div>'+setRanks()+'</div><div class="setTools"><div class="lc-filter">'+field(b.tokens?'Search tokens':'Search cards',query,'Search pack contents')+'</div>'+(b.archives||b.tokens?'':'<div class="setTabs">'+filter('all','All cards')+filter('mythic','Mythic')+filter('art','Bonus art')+'</div>')+'<div class="packPages"></div></div>'+
      (group==='art'?'<p class="artInfo">'+(packArt().length?Math.round(artChance*100)+'% chance of one extra Rare alternate '+(pack===0?'from across all formats':'from this set')+'. Only unowned artwork is shown.':'You own all bonus artwork for this pack.')+'</p>':'')+'<div class="lc-grid"></div><div class="packPages bottom"></div></section>';
  }
  function contentsGrid(){
    releaseGrid?.();
    const finish=group==='mythic'?4:0;
    const term=query.trim().toLowerCase(),size=PAGE;
    const archives=boosters[pack].archives;
    const normalized=marketName(term);
    const rows=group==='art'?[]:cardIndex().filter(c=>inTheme(pack,c)&&
      (archives?marketName(c.name).includes(normalized):c.name.toLowerCase().includes(term))&&
      (group!=='mythic'||maxRank(c.id)===4));
    if(archives||group==='art'){
      for(const {id,scan} of packArt()){
        const name=pool.get(id).name;
        if(marketName(name).includes(normalized))rows.push({id,scan,name});
      }
      // Stable sort keeps the original and numbered alternates together.
      rows.sort((a,b)=>alpha.compare(a.name,b.name));
    }
    const pages=Math.max(1,Math.ceil(rows.length/size));
    offset=Math.max(0,Math.min(offset,pages-1));
    const pager=btn('prevCards','Previous','lcKey',!offset)+'<b aria-live="polite">Page '+(offset+1)+' / '+pages+'</b>'+btn('nextCards','Next','lcKey',offset+1===pages);
    const [top,bottom]=page.querySelectorAll('.packPages');
    top.innerHTML=pager;
    bottom.innerHTML=pages>1?pager.replace(' aria-live="polite"',''):'';
    page.querySelector('.lc-grid').innerHTML=rows.slice(offset*size,(offset+1)*size).map(c=>
      c.scan?btn('bonusPreview:'+c.id+'.'+c.scan,thumb(c.id,1,c.scan)+'<b>'+esc(c.name)+'</b>'+meta(1,'Alt '+choices(c.id).indexOf(c.scan)),'lc-tile'):
      btn('card:'+c.id+'.'+finish,thumb(c.id,finish,c.id)+'<b>'+esc(c.name)+'</b>'+meta(archives?0:4,archives?'Original':maxRank(c.id)===4?'Mythic':'&nbsp;'),'lc-tile')
    ).join('')||'<p>No matching cards.</p>';
    releaseGrid=finishGrid(page.querySelector('.lc-grid'),retained);
  }
  const formats={goat:'GOAT',pc:'Perfect Circle',edison:'Edison',tengu:'Tengu',redu:'REDU',hat:'HAT'};
  let decks=[],format='all',deck=-1,fromTile=false;
  function deckCards(){
    if(deck===-1)return null;
    const ids=new Set();
    for(const d of deck===-2?decks:[decks[deck]]){
      for(const zone of [d.main,d.extra,d.side])for(const id of zone||[])ids.add(canonical(id));
    }
    return ids;
  }
  let exchange=null;
  function returnCollection(){
    ({rank,search,scroll,limit}=exchange);
    exchange=null;tab='owned';detail=null;confirm=false;draw();
  }
  function pageStart(el,count){
    const pages=Math.max(1,Math.ceil(count/PAGE));
    limit=Math.min(limit,pages*PAGE);
    const current=limit/PAGE;
    for(const old of el.parentElement.querySelectorAll('.listPages'))old.remove();
    if(pages>1){
      const controls=btn('prevList','Previous','lcKey',current<=1)+'<b aria-live="polite">Page '+current+' / '+pages+'</b>'+btn('nextList','Next','lcKey',current===pages);
      el.insertAdjacentHTML('beforebegin','<div class="packPages listPages">'+controls+'</div>');
      el.insertAdjacentHTML('afterend','<div class="packPages listPages bottom">'+controls+'</div>');
    }
    return limit-PAGE;
  }
  function refreshMarket(){
    limit=PAGE;scroll=0;grid();page.querySelector('main').scrollTop=0;
  }
  let sort='recent',subset='all';
  // The list keeps its sort from last time; the binder's own cards (js/binder-desk.js) keep theirs here too.
  let kept={};
  try{kept=JSON.parse(localStorage.getItem('lrplay:cardlist'))||{}}catch{}
  if(['recent','rare','common','name','copies'].includes(kept.sort))sort=kept.sort;
  function keepList(){
    kept.sort=sort;
    try{localStorage.setItem('lrplay:cardlist',JSON.stringify(kept))}catch{}
  }
  const alpha=new Intl.Collator('en',{numeric:true,sensitivity:'base',ignorePunctuation:true});
  const byName=(a,b)=>alpha.compare(info(a).name,info(b).name)||info(b).r-info(a).r;
  const sorts={name:byName,rare:(a,b)=>info(b).r-info(a).r||byName(a,b),
    common:(a,b)=>info(a).r-info(b).r||byName(a,b),copies:(a,b)=>s.owned[b]-s.owned[a]||byName(a,b)};
  const filed=k=>s.volumes.find(v=>v.cards.includes(k));
  let reviewLimit=30,batch=null,review=false,matches=[],limits=new Map();
  // Trade in can leave out every card in the player's saved decks (a player's idea, I-2401, 2026-12-24)
  let inDecks=new Set();
  const deckCard=k=>kept.noDeckCards&&inDecks.has(info(k).id);
  function summary(){
    let count=0,gain=0;
    for(const [k,n] of batch){count+=n;gain+=n*tradeValue(info(k).r)}
    return {count,gain};
  }
  function batchBar(){
    const {count,gain}=summary();
    const text='<span>'+count+(G.MOBILE?'':count===1?' card':' cards')+' · +'+gain+' tickets</span>';
    return btn('back',review?'Edit':'Cancel','lcKey')+btn(review?'submitTrade':'reviewTrade','<span>'+(review?'Trade in ':'Review ')+text.slice(6),'lcCta',!count);
  }
  // Commons to trade in at once: last copies too, any deck can play a Common without owning it. Alternate artwork and Tokens keep one, their look
  // comes with the copy (a player's idea, Discord #suggestions, 2026-12-29)
  const commonsOf=k=>{const c=info(k);return c.r?0:Math.min(limits.get(k)||0,(s.real||s.owned)[k]-(c.scan!==c.id||isToken(c.id)?1:0))};
  const allSafe=k=>keptCopies(s,k)>=(s.real||s.owned)[k];   // every copy is protected
  function tradeRow(k){
    const {id,r,name,scan:face}=info(k),n=batch.get(k)||0,max=limits.get(k),have=(s.real||s.owned)[k],last=n===have;
    const warn=review&&last?'Last copy'+(filed(k)?' · Removes from '+esc(filed(k).name):''):'';
    return '<div class="tradeRow'+(n&&!review?' picked':'')+'"><img loading="lazy" alt="" src="img/t/'+face+'.webp" style="--tone:'+colors[r]+'"><div><b>'+esc(name)+'</b><small><i style="color:'+colors[r]+'">'+ranks[r]+'</i> · '+(review?n+' selected':have+' owned'+(max<have&&!allSafe(k)?' · '+(have-max)+(keptCopies(s,k)===have-max?' protected':' in use'):''))+'</small><small class="lcPrice">'+ticket+tradeValue(r)+' each</small>'+
      (warn?'<strong>'+warn+'</strong>':'')+'</div>'+
      (!review&&allSafe(k)?'<span class="ptRow">'+lock()+'Protected</span>':review?'<b class="gain">+'+tradeValue(r)*n+'</b>':btn('less:'+k,'−','lcKey',!n,'Remove one '+name+' '+ranks[r])+'<b class="n">'+n+'</b>'+btn('plus:'+k,'+','lcKey',n>=max,'Select one '+name+' '+ranks[r]))+'</div>';
  }
  // Trade in on a computer has My cards' two panels: the cards on the left, what you picked on the right (Zack, 2026-12-24)
  const pay=n=>'<span class="mc-tk">'+ticket+num(n)+'</span>',lastOf=k=>batch.get(k)===(s.real||s.owned)[k];
  function tradeTile(k){
    const {id,r,name,scan:face}=info(k),n=batch.get(k)||0,max=limits.get(k),safe=allSafe(k);
    const warn=lastOf(k)?'Last copy'+(filed(k)?', leaves '+esc(filed(k).name):''):'';
    return '<div class="tradeRow tiT'+(n&&!review?' picked':'')+'" data-k="'+k+'">'+(review?'<div class="mc-ct">'+thumb(id,r,face):btn('pickTrade:'+k,thumb(id,r,face),'mc-ct',!max,(n>=max?'Take off ':'Add one ')+name+' '+ranks[r]))+
      (safe?'<span class="ptB">'+lock()+'</span>':'')+(review?'</div>':'')+
      '<b class="tiN">'+esc(name)+'</b><span class="mc-m"><span style="--tone:'+colors[r]+'">'+ranks[r]+'</span><i>'+(review?'×'+n:pay(tradeValue(r)))+'</i></span>'+
      (review?'<span class="tiW">'+warn+'</span>':safe||!max?'<span class="tiO">'+(safe?'Protected':'In use')+'</span>':
        '<span class="tiQ">'+btn('less:'+k,'−','',!n,'Remove one '+name+' '+ranks[r])+'<span><b class="n">'+n+'</b> of '+max+'</span>'+btn('plus:'+k,'+','',n>=max,'Select one '+name+' '+ranks[r])+'</span>')+'</div>';
  }
  function basket(){
    const {count,gain}=summary(),keys=[...batch.keys()].reverse(),last=keys.filter(lastOf).length,cards=num(count)+(count===1?' card':' cards');
    const sum='<div class="mc-fx tiSum"><div><small>Cards</small><b>'+num(count)+'</b></div><div><small>You get</small><b>'+pay(gain)+'</b></div><div><small>Balance after</small><b>'+pay(s.tickets+gain)+'</b></div></div>';
    if(review)return '<h2>Trade in '+cards+'?</h2><p class="tiP">These cards will leave your collection permanently.</p>'+(last?'<p class="tiP tiLast">Last copy of '+num(last)+' card '+(last===1?'version':'versions')+' selected.</p>':'')+
      '<div class="mc-fx">'+ranks.map((t,i)=>{const n=keys.reduce((n,k)=>n+(info(k).r===i?batch.get(k):0),0);return n?'<div><small style="color:'+colors[i]+'">'+t+' ×'+num(n)+'</small><b>'+pay(n*tradeValue(i))+'</b></div>':''}).join('')+'</div><span class="tiGap"></span>'+
      sum+'<div class="tradeBar tiBar">'+btn('submitTrade','Trade in '+cards,'mc-b mc-o lcCta')+btn('back','Edit','mc-b')+'</div>';
    return '<h2>Trading in</h2>'+(count?'<div class="tiL">'+keys.slice(0,60).map(k=>{const {r,name,scan:face}=info(k),n=batch.get(k);
      return '<div class="tiR"><img loading="lazy" alt="" src="img/t/'+face+'.webp" style="--tone:'+colors[r]+'"><div><b>'+esc(name)+'</b><small><i style="color:'+colors[r]+'">'+ranks[r]+'</i> · ×'+n+(lastOf(k)?' · Last copy':'')+'</small></div>'+pay(n*tradeValue(r))+btn('drop:'+k,'×','tiX',false,'Take off '+name+' '+ranks[r])+'</div>'}).join('')+(keys.length>60?'<p class="tiP">And '+num(keys.length-60)+' more.</p>':'')+'</div>':
      '<p class="tiP">Click a card to add a copy. Each copy pays:</p><div class="mc-fx">'+ranks.map((t,i)=>'<div><small style="color:'+colors[i]+'">'+t+'</small><b>'+pay(tradeValue(i))+'</b></div>').join('')+'</div><p class="tiP">Protected cards and copies your decks wear stay safe.</p><span class="tiGap"></span>')+
      sum+'<div class="tradeBar tiBar">'+btn('reviewTrade',count?'Review '+cards:'Review','mc-b mc-o lcCta',!count)+btn('back','Cancel','mc-b')+'</div>';
  }
  const tradeCard=k=>G.MOBILE?tradeRow(k):tradeTile(k);
  function tradeFoot(){
    if(G.MOBILE)return void(page.querySelector('.tradeBar').innerHTML=batchBar());
    const el=page.querySelector('.mc-pn2'),top=el.querySelector('.tiL')?.scrollTop||0;
    el.innerHTML=basket();const list=el.querySelector('.tiL');if(list)list.scrollTop=top;
  }
  function reviewView(){
    const selected=[...batch.keys()];
    if(!G.MOBILE)return '<div class="lc-grid tradeList mc-gd">'+selected.slice(0,reviewLimit).map(tradeTile).join('')+'</div>'+(selected.length>reviewLimit?btn('moreReview','Show more','mc-b tiMore'):'');
    const last=selected.filter(k=>batch.get(k)===(s.real||s.owned)[k]).length;
    return '<h2>Review trade-in</h2>'+(last?'<p class="lastCopies">Last copy of '+last+' card '+(last===1?'version':'versions')+' selected.</p>':'')+'<p>These cards will leave your collection permanently. Your balance will be '+(s.tickets+summary().gain)+' tickets.</p><div class="lc-grid tradeList">'+selected.slice(0,reviewLimit).map(tradeRow).join('')+'</div>'+(selected.length>reviewLimit?btn('moreReview','Show more','lcKey lc-wide'):'');
  }
  function inventory(){
    releaseGrid?.();
    const term=search.trim().toLowerCase();
    const stored=new Map();
    for(const v of s.volumes)for(const k of v.cards)if(k)stored.set(k,v.name);
    function include(k){
      if(subset==='legacy')return legacyCard(k);
      if(subset==='all')return true;
      if(subset==='alt'||subset==='original')return (info(k).scan!==info(k).id)===(subset==='alt');
      if(subset==='tokens')return isToken(info(k).id);
      if(subset==='duplicates')return s.owned[k]>1;
      if(subset==='loose')return !stored.has(k);
      if(subset==='filed')return stored.has(k);
      return !!pool.get(info(k).id)?.formats[subset];
    }
    // a card this version doesn't know came from a newer version: look for the update now (a player's report, 2026-12-20)
    if(Object.keys(s.owned).some(k=>!pool.get(info(k).id)))window.lrCheckUpdate?.();
    const keys=[...new Set([...(s.recent||[]),...Object.keys(s.owned)])].filter(k=>(batch&&s.real||s.owned)[k]>0&&include(k)&&!(batch&&deckCard(k))&&
      (rank<0||info(k).r===rank)&&info(k).name.toLowerCase().includes(term));
    if(sorts[sort])keys.sort(sorts[sort]);
    const el=page.querySelector('.lc-grid');
    if(batch){
      matches=keys;
      const cm=page.querySelector('[data-do=commons]');if(cm)cm.disabled=!keys.some(k=>commonsOf(k)>0);
      el.classList.add('tradeList');
      if(!G.MOBILE)el.classList.add('mc-gd');
      el.innerHTML=keys.slice(pageStart(el,keys.length),limit).map(tradeCard).join('')||'<p>No matching cards.</p>';
      tradeFoot();
      return;
    }
    const copies=keys.reduce((n,k)=>n+s.owned[k],0);
    page.querySelector('.pickCount')?.replaceChildren(copies+(copies===1?' card':' cards'));
    // The first matching version sets the group's position in the selected
    // sort. Expand only the visible copies, even for very large inventories.
    const groups=new Map();
    for(const k of keys){
      const id=artBase(k.split('.')[0]);
      if(!groups.has(id))groups.set(id,[]);
      groups.get(id).push(k);
    }
    el.classList.add('ownedGrid');
    const tiles=[];
    const start=pageStart(el,keys.length);
    let count=0;
    const arrange=versions=>{if(sort==='recent'||sort==='name')versions.sort((a,b)=>info(b).r-info(a).r||info(a).scan-info(b).scan)};
    for(const versions of groups.values()){
      if(count>limit)break
      arrange(versions);
      for(const k of versions){
        if(++count>limit)break;
        if(count<=start)continue;
        const {id,r,name,scan}=info(k),n=s.owned[k];
        const title=name+', '+ranks[r]+', '+n+(n===1?' copy':' copies')+', '+(stored.get(k)||'Unfiled');
        tiles.push(btn('card:'+k,thumb(id,r,scan)+'<b>'+esc(name)+'</b>'+meta(r,legacyCard(k)?'Legacy · '+ranks[r]:ranks[r],'×'+n),'lc-tile',false,title));
      }
    }
    el.innerHTML=tiles.join('')||'<p>'+(term||rank>=0||subset!=='all'?'No matching cards.':'Open a pack or visit Market to collect cards.')+'</p>';

    releaseGrid=finishGrid(el,retained);
  }
  function browseOwned(){
    MC.show();
    subset='all';tab='owned';detail=null;rank=-1;search='';limit=PAGE;scroll=0;
  }
  const retained=new Map(),pockets=new Map();
  let releaseGrid;
  function grid(){
    releaseGrid?.();
    const terms=search.split(/\s+/).map(marketName).filter(Boolean);
    const ids=deckCards(),r=rank<0?1:rank;
    const rows=[];
    for(const c of cardIndex()){
      const id=c.id;
      if(ids&&!ids.has(id)||format!=='all'&&!c.formats[format]||r>marketRank(id)||artwork!=='all'&&!choices(id))continue;
      if(terms.length){
        if(!marketNames.has(id))marketNames.set(id,marketName(c.name));
        const name=marketNames.get(id);
        if(!terms.every(word=>name.includes(word)))continue;
      }
      if(artwork==='all'&&r&&(!exchange||!(s.owned[id+'.'+r]>=3)))rows.push(id);
      const group=choices(id);
      if(!group)continue;
      for(let i=1;i<group.length;i++){
        const scan=group[i],owned=unlocked(s,id,scan,r);
        if(canonical(scan)===id||r>artTop(scan)||exchange&&s.owned[scan+'.'+r]>=3)continue;
        if(artwork==='chibi'&&!isChibi(scan))continue;
        if(artwork==='owned'&&!owned||artwork==='locked'&&owned)continue;
        rows.push({id,scan,i,owned});
      }
    }
    page.querySelector('.marketCount').textContent=rows.length.toLocaleString('en-US')+(rows.length===1?' card':' cards')+(exchange?' available':artwork==='owned'?' owned':' for sale');
    if(!exchange)page.querySelector('[data-do="resetMarket"]').hidden=!(artwork!=='all'||rank>=0||format!=='all'||deck!==-1||search);
    const el=page.querySelector('.lc-grid');
    el.innerHTML=rows.slice(pageStart(el,rows.length),limit).map(row=>{
      if(exchange){
        const scan=row.scan??row,id=row.id??row;
        return btn('card:'+scan+'.'+r,thumb(id,r,scan)+'<b>'+esc(pool.get(id).name)+'</b>'+meta(r,row.scan?'Alt '+row.i:'Original'),'lc-tile');
      }
      if(typeof row==='number'){
        const id=row;
        return btn('card:'+id+'.'+r,thumb(id,r,id)+'<b>'+esc(pool.get(id).name)+'</b>'+meta(r,ranks[r],price(cost(r))),'lc-tile',false,pool.get(id).name+', '+ranks[r]+', '+cost(r)+' tickets');
      }
      const {id,scan,i,owned}=row;
      const state=owned?'×'+s.owned[scan+'.'+r]:price(artCost(r));
      const preview=r;
      return btn('artCard:'+id+'.'+preview+'.'+scan,thumb(id,preview,scan)+'<b>'+esc(pool.get(id).name)+'</b>'+meta(preview,'<span class="rk">'+ranks[preview]+' · </span>Alt '+i,state),'lc-tile altTile',false,pool.get(id).name+', '+ranks[preview]+' alternate art '+i+', '+(owned?s.owned[scan+'.'+r]+' owned':artCost(r)+' tickets'));
    }).join('')||'<p class="lc-wide">No matching cards. Try fewer filters or a shorter name.</p>';

    releaseGrid=finishGrid(el,retained);
  }
  const inspectingOwned=()=>!contents&&(tab==='owned'||tab==='binder');
  function cardView(){
    if(mcLook())return MC.page();
    const {id,r,scan:face}=info(detail),n=s.owned[detail]||0,alt=face!==id,equipped=s.wear[id]===r&&canonical(scanFor(id,r))===face;
    if(contents&&selectedArt)return '<div class="lc-focus"><div class="lc-hero" data-foil="'+detail+'"><img src="img/'+selectedArt+'.webp" alt=""></div><div><small>Alternate art · '+choices(id).indexOf(selectedArt)+'</small><h2>'+esc(pool.get(id).name)+'</h2><div class="lc-formats">'+ranks.slice(0,Math.min(4,offerRank(id)+1)).map((name,i)=>btn('rank:'+i,name,r===i?'sel':'')).join('')+'</div><p>'+ranks[r]+' · '+artCost(r)+' tickets in Market</p><p>'+(boosters[pack].archives?'Archives guarantees Rare, Epic or Legendary.':'This set awards Rare alternate art as a bonus.')+'</p></div></div>';
    if(contents)return '<div class="lc-focus"><div class="lc-hero" data-foil="'+detail+'" style="--tone:'+colors[r]+'"><img src="img/'+id+'.webp" alt=""></div><div><h2>'+esc(pool.get(id).name)+'</h2><p>Possible rarities in '+boosters[pack].name+'</p><div class="lc-formats">'+ranks.map((name,i)=>(alt?i<4&&i<=offerRank(id):boosters[pack]?.archives&&contents?i<=1:i<=offerRank(id))?btn('rank:'+i,name,r===i?'sel':''):'').join('')+'</div></div></div>';
    if(exchange){
      const old=info(exchange.from);
      const label=(c)=>esc(c.name)+(c.scan===c.id?'':' · Alt '+choices(c.id).indexOf(c.scan));
      return '<div class="lc-focus"><div class="lc-hero"><img src="img/'+face+'.webp" alt=""></div><div><h2>'+label(info(detail))+'</h2><p>'+ranks[r]+' · '+n+' owned</p><p>Give up one Legacy '+label(old)+' for this card? This is permanent. No tickets needed.</p>'+
        (s.bound?.owned[exchange.from]?'<p>The new copy stays on this account.</p>':'')+
        btn('confirmLegacy','Confirm exchange','on')+btn('back','Choose another','flat')+'</div></div>';
    }
    const source=filed(detail);
    const trading=tab==='owned'&&n>0;
    const block=trading?tradeBlock(s,detail,G.marketDecks()):'';
    const payout=tradeValue(r);
    if(confirm==='trade'&&trading){
      const warning=n===1?(source?'The pocket in '+esc(source.name)+' will be empty. ':'')+'This is your last copy.':'Your other copies stay in place.';
      return '<div class="lc-focus"><div class="lc-hero" data-foil="'+detail+'" style="--tone:'+colors[r]+'"><img src="img/'+face+'.webp" alt=""></div><div><h2>Trade in one copy?</h2><p>'+label(id,r)+'</p><p>'+n+' owned → '+(n-1)+' remaining</p><p>'+warning+' This cannot be undone. Your playable cards stay available.</p><b>'+s.tickets+' → '+(s.tickets+payout)+' tickets</b>'+btn('confirmTrade','Trade in for '+payout+' tickets','on')+btn('cancel','Cancel')+'</div></div>';
    }
    const unit=alt?artCost(r):cost(r),short=unit-s.tickets;
    return '<div class="lc-focus"><div class="lc-hero" data-foil="'+detail+'" style="--tone:'+colors[r]+'"><img src="img/'+face+'.webp" alt=""></div><div><h2>'+esc(pool.get(id).name)+'</h2>'+(alt?'<small>Alternate art '+choices(id).indexOf(face)+'</small>':'')+(inspectingOwned()?'':'<div class="lc-formats">'+ranks.map((name,i)=>i<=marketRank(id)&&i<=artTop(face)?btn('rank:'+i,name,r===i?'sel':''):'').join('')+'</div>')+'<p style="color:'+colors[r]+'">'+(inspectingOwned()?ranks[r]+' · '+n+' owned · '+esc(source?.name||'Unfiled'):r||alt?ranks[r]+' · '+n+' / 3 owned':n?'Common · '+n+' / 3 owned':'Standard card · Free to play')+'</p>'+
      (!inspectingOwned()&&!alt&&!confirm&&r!==4&&tab!=='shop'&&choices(id)?btn('chooseArt','Artwork · '+choices(id).length+' options','artKey'):'')+
      (s.bound?.owned[detail]?'<small>Account only ×'+s.bound.owned[detail]+'</small>':'')+
      (confirm?'<p>Use '+unit+' tickets for one '+ranks[r]+' copy?'+((s.tickets-unit<s.bound?.tickets||s.bound?.first&&s.bound.tickets)?' Account only. This copy uses starter tickets.':'')+'</p>'+btn('buy','Confirm unlock','on')+btn('cancel','Cancel','flat'):
      ((r||alt)&&n?btn('wear',equipped?'Unequip':'Equip '+ranks[r],'on'):'')+
      (trading&&s.legacy1981?.[detail]>0&&legacyCard(detail)?btn('exchange','Exchange for another '+ranks[r],'',!!block):'')+
      (trading?btn('tradeCopy',block?esc(block):'Trade in one · +'+payout+' tickets','tradeCopy',!!block):'')+
      (!trading&&r<=marketRank(id)&&(r||alt)&&n<3?btn('ask',short>0?unit+' tickets · '+short+' to go':'Unlock '+(n?'another':'')+' · '+unit+' tickets',n||short>0?'':'on',short>0):'')+
      (n&&tab!=='binder'?'<div class="lc-manage"><button data-lib="move">'+(source?'Move to binder':'Add to binder')+'</button>'+(source?'<button data-lib="art">Use as cover</button>':'')+'</div>':'')+
      (tab==='packs'&&(s.real||s.owned)[detail]>0?protectKey(s,detail):'')+   // right after opening a pack (a player's idea, I-2596, 2026-12-26)
      ((trading&&legacyCard(detail))?'<p>Legacy · Keep your card. Only copies you held before the update can be exchanged.</p>':'<p>Each copy applies to one card in your deck.</p>'))+'</div></div>';
  }
  let book,shelf,desk;
  const editor=document.createElement('div');
  editor.className='lc-editor';
  editor.showModal=()=>{
    const main=page.querySelector('main');
    if(inspector){inspector.hidden=true;page.querySelector('.lc-inner').inert=false}
    main.hidden=true;editor.open=true;main.after(editor);
    if(mcWeb())page.querySelector('.mc-pn2').inert=true;
    editor.tabIndex=-1;editor.focus({preventScroll:true});
  };
  // Edit binder is a page of its own: it takes the whole screen under the top bar
  editor.page=title=>{
    if(!editor.open)editor.showModal();
    const inner=page.querySelector('.lc-inner'),header=inner.querySelector('header');
    editor.bar=header.innerHTML;editor.classList.add('bdPage');inner.classList.add('editing');inner.append(editor);
    header.innerHTML=self.lrBar({title:'Collection',sub:title,back:'data-do="back"',home:'data-do="home"',key:'tickets'});self.lrBarSync?.();
    editor.focus({preventScroll:true});
  };
  editor.close=()=>{
    editor.open=false;editor.remove();
    if(editor.classList.contains('bdPage')){
      editor.classList.remove('bdPage');page.querySelector('.lc-inner').classList.remove('editing');
      page.querySelector('.lc-inner>header').innerHTML=editor.bar;self.lrBarSync?.();
    }
    if(inspector){inspector.hidden=false;page.querySelector('.lc-inner').inert=true;inspector.querySelector('.lc-close').focus({preventScroll:true})}
    page.querySelector('main').hidden=false;
    if(mcWeb()){page.querySelector('.mc-pn2').inert=false;MC.side()}
  };
  function info(k){
    const [scan,r]=k.split('.').map(Number),id=artBase(scan);
    return {id,r,scan,name:pool.get(id)?.name||'Card',tag:ranks[r]};
  }
  function setupBooks(){
    const current=()=>active()&&JSON.stringify(read())===snapshot;
    const persist=()=>{
      try{
        if(!current())throw Error();
        store(s);snapshot=JSON.stringify(s);return true;
      }catch{G.show('coll');G.toast('Could not save. Reopen Cards.');return false}
    };
    function go(t){
      if(tab==='directory')directory.top=page.querySelector('main').scrollTop;
      tab=t==='shelf'?'directory':t;
      detail=null;confirm=false;draw()
    }
    shelf=library({state:s,info,esc,modal:editor,persist,current,go,compact:true,phone:G.MOBILE,field,filter:marketFilter,thumb:(...a)=>thumb(...a),
      arts:{all:()=>[...pool.keys()],alt:()=>artPool.map(a=>a.scan)},
      art:(id,small)=>({src:esc(new URL(cropSrc(G,id,small),document.baseURI).href),whole:!cropSrc(G,id,small).includes('assets/art/')}),
      open:(k,fill)=>{desk.reset(fill);book.locate(k);go('binder')}});
    reconcile(s);
    desk=binderDesk({s,page,info,esc,phone:G.MOBILE,field,filter:marketFilter,thumb:(...a)=>thumb(...a),sorts,kept,keep:keepList,shelf,persist,current,full:()=>layoutSize(s)>299900,colors});
    book=album({state:s,shelf,info,esc,current,persist,phone:G.MOBILE,field,desk,
      stash:root=>{if(!root.children.length)return;pockets.clear();for(const el of root.querySelectorAll('.leaf:not(.turning) .lc-scan[data-card]'))if(el.querySelector('.studyPrint'))pockets.set(el.dataset.card,el)},
      used:k=>{const {id,r}=info(k);return s.wear[id]===r&&canonical(scanFor(id,r))===info(k).scan},
      face:k=>'<span class="lc-scan" data-card="'+k+'"><img draggable="false" src="img/'+info(k).scan+'.webp" alt=""></span>',
      paint:root=>root.querySelectorAll('.lc-scan').forEach(el=>{
        const k=el.dataset.card,prior=pockets.get(k);
        if(prior&&prior.querySelector('.studyPrint')){el.replaceWith(prior);pockets.delete(k);return}
        const c=info(k);if(c.r)hand(el,c)
      })});
    desk.book=book;
  }
  setupBooks();
  function showOdds(){
    const box=document.createElement('dialog');
    box.className='packOdds';
    const others=boosters.filter(b=>b.archives||b.tokens);
    box.innerHTML=oddsHTML(boosters[0])+others.map(b=>'<b class="oddsFor">'+b.name+'</b>'+oddsHTML(b)).join('')+'<button type="button" class="lcCta">Got it</button>';
    box.onclick=e=>{if(e.target===box||e.target.closest('button'))box.close()};
    box.onclose=()=>box.remove();
    page.append(box);box.showModal();
  }

  let closeFilter;
  let lastRoute;
  let inspector,origin,openedState,closing=false;
  function inspect(){
    if(!inspector){
      closeFilter?.();
      openedState=snapshot;
      inspector=document.createElement('div');
      inspector.className='lc-inspector';
      inspector.setAttribute('role','dialog');
      inspector.setAttribute('aria-modal','true');
      inspector.setAttribute('aria-label','Card details');
      page.querySelector('.lc-inner').inert=true;
      inspector.innerHTML='<section class="lc-panel"><header>'+
        btn('back','<svg viewBox="0 0 24 24"><use href="#i-x"/></svg>','lc-back lc-close',false,'Close card')+
        (G.MOBILE?'<span class="grab" aria-hidden="true"></span>':'')+
        (tab==='packs'&&s.pending?btn('again','Done','on'):'')+
        '</header><div class="lc-body"></div><output role="status"></output></section>';
      page.prepend(inspector);
      if(G.MOBILE)G.sheetSwipe(inspector.firstElementChild,dismiss,{pullFromTop:true});
    }
    const prev=inspector.querySelector(':focus')?.dataset.do;
    const body=inspector.querySelector('.lc-body'),mc=!!mcLook();
    inspector.classList.toggle('mcI',mc);body.classList.toggle('mc',mc);
    const top=body.scrollTop;
    inspector.querySelector('output').textContent='';
    body.innerHTML=cardView();
    const el=inspector.querySelector('.lc-hero');
    const [scan,r]=detail.split('.').map(Number);
    if(r)hand(el,{scan:detailFace(scan,r),r});
    body.scrollTop=top;
    const keep=[...inspector.querySelectorAll('button[data-do]')].find(b=>b.dataset.do===prev&&!b.disabled);
    (keep||inspector.querySelector('.lc-close')).focus({preventScroll:true});
  }
  function dismiss(){
    if(closing||saving||!inspector)return;
    const current=inspector;
    const finish=()=>{
      closing=false;
      if(!current.isConnected||current!==inspector)return;
      confirm=false;back();
    };
    if(matchMedia('(prefers-reduced-motion:reduce)').matches||!current.animate)return finish();
    closing=true;
    if(G.MOBILE){
      const panel=current.firstElementChild;
      const timing={duration:200,easing:'cubic-bezier(.4,0,1,1)',fill:'forwards'};
      current.animate([{backgroundColor:'transparent',offset:1}],timing);
      panel.animate([{transform:getComputedStyle(panel).transform},{transform:'translateY(100%)'}],timing).finished.then(finish,finish);
    }else current.animate([{opacity:1},{opacity:0}],{duration:145,fill:'forwards'}).finished.then(finish,finish);
  }
  function draw(){
    page.dataset.at=tab==='binder'?'directory':tab;   // where a refresh opens Cards again (game.js keepScreen)
    if(detail&&!mcWeb())return inspect();
    if(inspector){
      inspector.remove();inspector=null;
      page.querySelector('.lc-inner').inert=false;
      const same=openedState===snapshot&&origin?.button.isConnected&&tab===origin.tab;
      const trigger=origin?.button;
      origin=null;
      if(same){trigger.focus({preventScroll:true});return}
    }
    const resting=tab==='packs'&&!s.pending;
    const look=review?'review':tab==='owned'?(batch?'trade':'owned'):tab==='directory'?'binders':tab==='binder'?'binder':tab==='shop'?'market':
      contents?'contents':resting?(pack===null?(choosing?'choices':'packs'):redeeming?'redeem':'sealed'):s.pendingQuantity?'multi':(s.revealStep??-1)>=5?'last':'opening';
    const fade=lastRoute&&look!==lastRoute&&!['opening','last'].includes(look);
    lastRoute=look;
    releaseGrid?.();releaseGrid=null;
    closeFilter?.();closeFilter=null;
    MC.stop();MC.shut();
    book.dispose();
    if(tab!=='binder')pockets.clear();
    else for(const scan of pockets.values())scan.remove();
    const reading=tab==='binder',browsing=tab==='directory';
    page.dataset.look=look;
    const filters=cls=>cls.map(c=>'<div class="finishFilter '+c+'"></div>').join('');
    let bar='',view='',foot='';
    const mc=mcLook();
    if(mc);
    else if(review)view=reviewView();
    else if(browsing){bar=shelf.bar();view=shelf.html()}
    else if(reading)view=book.html(true);
    else if(tab==='owned'){
      const saving='Select all includes last copies matching your filters. Spares keeps one of each. Commons takes every Common: they are free to play. Protected and equipped stay safe.';
      bar='<div class="lc-filter">'+field('Search collection',search)+'<div class="lcPick">'+filters(['','sortSelect','subsetSelect',...batch?['deckSelect']:[]])+'</div></div>'+
        (batch?'<div class="lcTools">'+btn('allTrade','Select all','lcKey')+btn('spares',G.MOBILE?'Spares':'Select spares','lcKey')+btn('commons',G.MOBILE?'Commons':'Select Commons','lcKey')+btn('clearTrade','Clear','lcKey')+'<p class="onWeb">Spares keeps one of each. Commons are free to play in any deck, so Select Commons takes them all.</p></div>':
        '<div class="lcCount"><span class="lcLab pickCount" role="status"></span>'+(Object.keys(s.owned).length?btn('bulk','Trade in cards','tradeStart'):'')+'</div>');
      view=(batch?'<p class="onPhone tradeNote">'+saving+'</p>':'')+'<div class="lc-grid"></div>';
    }else if(exchange){
      bar='<div class="legacyBar"><b>Choose a '+ranks[rank]+' to replace '+esc(info(exchange.from).name)+'</b>'+field('Search by card name',search)+'<div class="lcCount"><span class="marketCount" role="status"></span>'+btn('back','Cancel','lcKey')+'</div></div>';
      view='<div class="lc-grid"></div>';
    }else if(contents)view=contentsView();
    else if(tab==='packs'){
      view=openingView({G,s,info,btn,pack,lead,redeeming,checkout,xp,setSizes,setProgress,choosing,mix,quantity,buyN,eligible:pack!==null&&!s.pending?packArt().length:0,keys:left=>PT.bar(left)});
      if(look==='choices'&&G.MOBILE)foot='<div class="fpBar">'+mixBar(btn,s,mix)+'</div>';
      if(look==='multi')foot='<div class="lcDone" data-left="0">'+PT.bar(0)+'</div>';
    }else{
      bar='<div class="lc-filter">'+field('Search by card name',search,'Search cards')+'<div class="lcPick">'+filters(['','formatSelect','artSelect','deckSelect'])+'</div></div><div class="lcCount"><span class="lcLab marketCount" role="status"></span>'+btn('resetMarket','Clear filters')+'</div>';
      view='<div class="lc-grid"></div>';
    }
    if(batch&&G.MOBILE)foot='<div class="tradeBar" aria-live="polite">'+batchBar()+'</div>';
    const title=exchange?'Legacy exchange':review||batch?'Trade in':contents?boosters[pack].name:reading?esc(shelf.active().name):
      {owned:'My cards',directory:'Binders',packs:'Packs',shop:'Market'}[tab];
    // every tab says Collection (Zack, 2027-01-01). An opened binder or set list keeps its own name: on computers in the title, as no menu is beside it, on phones under it
    const inside=review||batch?'':contents?boosters[pack].name:reading?shelf.active().name:'';
    page.classList.toggle('packsPage',tab==='packs'&&(look==='packs'||look==='choices'||look==='contents'));   // its list shows a scroll bar on computers
    page.innerHTML='<div class="lc-inner"><header>'+self.lrBar({...inside&&!G.MOBILE?{raw:true,title:inside}:{title:'Collection',sub:review||batch?'Trade in':inside||title},back:'data-do="back"',home:'data-do="home"',key:'tickets'})+'</header>'+
      (mc?MC.html():batch&&!G.MOBILE?'<div class="mc mcS tiS"><div class="mc-pn1">'+(bar?'<div class="lcBar">'+bar+'</div>':'')+'<main>'+view+'</main></div><aside class="mc-pn2" aria-label="Cards you are trading in">'+basket()+'</aside></div>':(bar?'<div class="lcBar">'+bar+'</div>':'')+'<main>'+view+'</main>'+foot)+'<output role="status"></output></div>';
    // Review and submit share a position. A second tap must not spend the selection.
    if(review){
      const submit=page.querySelector('[data-do=submitTrade]');
      submit.disabled=true;
      setTimeout(()=>{if(submit.isConnected)submit.disabled=false},450);
    }
    self.lrCollSide?.(screen,review||batch||exchange||reading||editor.open||tab==='packs'&&!['packs','choices','contents'].includes(look)?null:tab);   // computers: Collection's menu beside the page
    if(mc)MC.mount(scroll);
    else if(tab==='owned'&&!review){
      if(G.MOBILE&&batch)for(const el of page.querySelectorAll('.finishFilter'))el.dataset.short='';
      const reset=()=>{limit=PAGE;scroll=0;inventory();page.querySelector('main').scrollTop=0};
      const close=[
        marketFilter(page.querySelector('.finishFilter'),'finish','Filter by rarity',[[-1,'All rarities','Rarity'],...ranks.map((r,i)=>[i,r])],rank,v=>{rank=v;keepList();reset()}),
        marketFilter(page.querySelector('.sortSelect'),'sort','Sort cards',[['recent','Recent'],['rare','Rarest first','Rarest'],['common','Common first','Common'],['name','Name A–Z','Name'],['copies','Most copies','Copies']],sort,v=>{sort=v;keepList();reset()}),
        marketFilter(page.querySelector('.subsetSelect'),'subset','Filter collection',[['all','All cards','Cards'],['alt','Alternate art','Alt art'],['original','Original art','Original'],['tokens','Tokens'],['duplicates','Duplicates'],['loose','Unfiled'],['filed','In binders'],...Object.entries(formats)],subset,v=>{subset=v;keepList();reset()}),
        ...batch?[marketFilter(page.querySelector('.deckSelect'),'inDecks','Cards in your decks',[[0,'Include deck cards','With deck cards'],[1,'Leave out deck cards','No deck cards']],kept.noDeckCards?1:0,v=>{kept.noDeckCards=v;for(const k of [...batch.keys()])if(deckCard(k))batch.delete(k);keepList();reset()})]:[]
      ];
      closeFilter=()=>close.some(fn=>fn());
      inventory();page.querySelector('main').scrollTop=scroll;
    }else if(exchange){grid();page.querySelector('main').scrollTop=scroll}
    else if(contents)contentsGrid();else if(tab==='packs')bindOpening(page,(s.pending?.[4]||s.pending?.at(-1))?.k);else if(browsing)shelf.mount(directory);else if(reading)book.mount();else if(tab==='shop'){
      if(G.MOBILE)page.querySelector('.deckSelect').dataset.short='';
      const closes=[
        finishFilter(page.querySelector('.finishFilter'),rank,v=>{rank=v;refreshMarket()}),
        marketFilter(page.querySelector('.formatSelect'),'format','Filter by format',[['all','All formats'],...Object.entries(formats)],format,v=>{format=v;refreshMarket()}),
        marketFilter(page.querySelector('.artSelect'),'art','Filter by artwork',[['all','All artwork'],['alt','Alternate art'],['chibi','Chibi art'],['owned','Owned alt art'],['locked','Art to unlock']],artwork,v=>{artwork=v;refreshMarket()}),
        marketFilter(page.querySelector('.deckSelect'),'deck','Filter by saved deck',[[-1,'Filter by deck','Deck'],[-2,'All my decks'],...decks.map((d,i)=>[i,d.name+' · '+(formats[d.fmt]||d.fmt)])],deck,v=>{deck=v;refreshMarket()})
      ];
      closeFilter=()=>closes.some(close=>close());
      grid();page.querySelector('main').scrollTop=scroll}
    if(look==='multi'||look==='last')PT.mark();
    const main=page.querySelector('main');
    if(browsing)main.scrollTop=directory.top;
    if(tab==='packs')main.scrollTop=(look==='packs'||look==='choices')?packScroll:look==='contents'?scroll:0;
    if(fade&&!matchMedia('(prefers-reduced-motion:reduce)').matches)main.classList.add('skfade');
  }
  // Keep playback transient. The persisted cursor is also used for manual opens.
  let playback;
  function stopPlayback(){
    if(!playback)return;
    clearTimeout(playback.timer);
    playback=null;
    const button=page.querySelector('[data-do="pauseReveal"]');
    if(button){button.dataset.do='all';button.textContent='Reveal all'}
    for(const el of page.querySelectorAll('[data-auto-disabled]')){el.disabled=false;delete el.dataset.autoDisabled}
  }
  function advance(){
    if(!commit(o=>{
      if(!o.pending||(o.revealStep??-1)>=5)return false;
      o.revealStep=(o.revealStep??-1)+1;
    },true)){stopPlayback();return}
    if(s.revealStep>=5)stopPlayback();
    draw();
    if(playback)queueNext();
  }
  async function queueNext(){
    const run=playback;
    const button=page.querySelector('[data-do="all"]');
    if(button){button.dataset.do='pauseReveal';button.textContent='Pause reveal'}
    for(const el of page.querySelectorAll('[data-do="next"]')){
      el.disabled=true;el.dataset.autoDisabled='';
    }
    const step=s.revealStep??-1;
    const target=page.querySelector('.rotor,.flip.turned,.spent');
    // Only wait for the flip itself. The shine inside the card runs forever.
    if(target)await Promise.allSettled(target.getAnimations().map(a=>a.finished));
    if(playback!==run||!active())return;
    const hold=step>0?560:step===0?180:0;
    run.timer=setTimeout(()=>{
      if(playback!==run||!active())return;
      if(document.hidden){stopPlayback();return}
      advance();
    },hold);
  }
  function onHidden(){if(document.hidden)stopPlayback()}
  document.addEventListener('visibilitychange',onHidden);
  function back(){
    if(saving||document.querySelector('#ticketGuide[open]'))return;
    stopPlayback();
    if(MC.shut()||closeFilter?.()||mcLook()&&MC.leave())return;
    if(editor.open)return editor.oncancel();
    if(tab==='binder'&&!detail&&desk.back())return;
    if(review)review=false;
    else if(batch){batch=null;limits.clear();matches=[]}
    else if(PT.on)return PT.stop();
    else if(confirm)confirm=false;
    else if(detail&&!mcWeb()){
      if(tab==='packs'&&s.pending&&s.revealStep!==6){
        if(!commit(o=>{o.revealStep=6;return true},true))return;
      }
      detail=null;selectedArt=null
    }
    else if(exchange)return returnCollection();
    else if(contents){contents=false;if(fromTile)pack=null;fromTile=false}
    else if(quantity)quantity=0;
    else if(checkout)checkout=false;
    else if(tab==='packs'&&pack!==null&&!s.pending)pack=null;
    else if(choosing){choosing=false;packScroll=0}
    else if(tab==='binder'&&entry!=='binder')tab='directory';
    else if(tab===entry)return self.lrBack('coll');
    else{tab=entry;scroll=0;limit=PAGE;search='';rank=-1;subset='all';detail=null}
    draw()
  }
  page.oninput=e=>{if(mcLook()&&e.target.matches('.mc input'))return MC.find(e.target.value);if(contents){query=e.target.value;offset=0;contentsGrid();return}if(e.target.matches('.lc-filter input,.legacyBar input')){search=e.target.value;if(tab==='owned'){limit=PAGE;scroll=0;inventory();page.querySelector('main').scrollTop=0}else refreshMarket()}};

  page.onclick=async e=>{
    if(saving||closing)return;
    if(e.target===inspector)return dismiss();
    if(MC.sheet&&e.target===MC.sheet)return MC.shut();
    const lib=e.target.closest('[data-lib]');
    if(lib&&active()){shelf.handle(lib,detail);return}
    const b=e.target.closest('[data-do],[data-tb=packs]');if(!b||!active())return;   // the bar's Packs key opens this screen's own Packs
    let [a,v]=(b.dataset.do||'packs').split(':');
    if(!b.dataset.do&&tab==='packs'&&s.pending&&(s.pendingQuantity||(s.revealStep??-1)>=5))a='again';   // on the results it puts the pack away, like Back to packs
    if(PT.fresh&&b.closest('.lcActs,.lcDone'))return;
    G.S.play('click');
    if(a==='pickPulls'&&s.pending)return PT.start();
    if(PT.on){
      if(a==='pullsOff')return PT.stop();
      if(a==='pullSpares')return PT.spares();
      if(a==='pull')return PT.tap(+v);
      if(a==='card')return;   // the large card of a single pack: its small one is the one to pick
    }
    if(a==='tradePulls'){
      const picks=PT.picks(),gain=PT.gain(),saved=G.marketDecks(),top=page.querySelector('main').scrollTop;
      if(!PT.on||!picks.length||!await transact({action:'tradePulls',picks},o=>tradePulls(o,picks,saved)))return;
      PT.reset(picks.length+(picks.length===1?' card':' cards')+' traded in · +'+gain+' tickets');
      draw();page.querySelector('main').scrollTop=top;return;
    }
    if(a==='protectPicked'){   // several cards at once, from My cards
      const {keys,on}=MC.picked();if(!keys.length||!await transact({action:'protectMany',keys,on},o=>protectCards(o,keys,on)))return;
      page.querySelector('output').textContent='';MC.leave(keys.length+(keys.length===1?' card':' cards')+(on?' protected':' unprotected'));MC.side();return;
    }
    if(a==='protect'||a==='keep'){
      const k=detail,have=(s.real||s.owned)[k]||0,on=a==='keep'||!s.protect?.[k];
      const n=!on?undefined:a==='keep'?Math.min(keptCopies(s,k),have)+(v==='less'?-1:1):have;   // the copies you have now
      if(tab!=='owned'&&tab!=='packs'||!k||!await transact({action:'protect',k,on,n},o=>protectCard(o,k,on,n)))return;
      page.querySelector('output').textContent='';
      MC.locked(k);if(tab==='packs')PT.mark();
      if(mcWeb())MC.side();else inspect();
      (a==='keep'&&page.querySelector('[data-do="keep:'+v+'"]:enabled')||page.querySelector('.ptLock'))?.focus({preventScroll:true});return;
    }
    if(a==='all'){
      if(!playback&&s.pending){playback={};queueNext()}
      return;
    }
    if(a==='pauseReveal'){stopPlayback();return}
    if(a==='next'&&playback)return;
    stopPlayback();
    if(mcLook()&&!detail||mcWeb())scroll=page.querySelector('main')?.scrollTop||0;
    if(a==='mc'){const to=MC.act(v);if(to==='market'){tab='shop';scroll=0}if(to)draw();return}
    if(a==='home')return G.show('title');
    if(a==='back')return b.classList.contains('lc-close')?dismiss():back();
    if(['card','view','artCard','bonusPreview'].includes(a))origin={button:b,tab};
    if(['packs','shop','binder'].includes(a)){tab=a;detail=null;limit=PAGE;rank=-1;search='';scroll=0}
    if(a==='shop'||a==='resetMarket'){
      artwork='all';
      if(a==='shop')decks=G.marketDecks().sort((a,b)=>Number(b.favorite)-Number(a.favorite)||a.name.localeCompare(b.name));
      deck=rank=-1;format='all';search='';scroll=0;limit=PAGE;
    }

    if(a==='odds')return showOdds();
    if(a==='lead'){lead=+v;draw();page.querySelector('.pkMine [aria-pressed=true]')?.focus({preventScroll:true});return}
    if(a==='prevList'||a==='nextList'){
      limit=Math.max(PAGE,limit+(a==='nextList'?PAGE:-PAGE));
      scroll=0;tab==='owned'?inventory():grid();page.querySelector('main').scrollTop=0;
      return;
    }
    if(a==='exchange'&&detail&&tab==='owned'){
      exchange={from:detail,rank,search,limit,scroll:page.querySelector('main').scrollTop};
      rank=info(detail).r;detail=null;tab='shop';artwork=format='all';deck=-1;search='';scroll=0;limit=PAGE;
      draw();return;
    }
    if(a==='confirmLegacy'&&exchange&&detail){
      const {from}=exchange,{scan,name}=info(detail);
      if(!await transact({action:'legacy',from,scan},o=>exchangeLegacy(o,from,scan,G.marketDecks())))return;
      returnCollection();G.toast('Received '+name);return;
    }
    if(a==='owned')browseOwned();
    if(a==='bulk'){
      const saved=G.marketDecks();
      subset=MC.subset();rank=MC.rank();search=MC.query();detail=null;limit=PAGE;
      batch=new Map();inDecks=new Set(saved.flatMap(d=>[...d.main||[],...d.extra||[],...d.side||[]].map(canonical)));
      limits=new Map(Object.keys(s.owned).map(k=>[k,tradeLimit(s,k,saved)]));
      scroll=0;
    }
    if(batch&&['plus','less','pickTrade','drop','allTrade','spares','commons','clearTrade'].includes(a)){
      if(a==='clearTrade')batch.clear();
      else if(a==='commons'){for(const k of matches){const n=commonsOf(k);if(n>0)batch.set(k,n)}}
      else if(a==='spares'||a==='allTrade'){
        for(const k of matches){
          const n=a==='allTrade'?limits.get(k):Math.min(limits.get(k),(s.real||s.owned)[k]-1);
          if(n>0)batch.set(k,n);else batch.delete(k);
        }
      }else{
        const had=batch.get(v)||0,n=a==='drop'||a==='pickTrade'&&had>=limits.get(v)?0:had+(a==='less'?-1:1);
        if(n<0||n>limits.get(v))return;
        if(n)batch.set(v,n);else batch.delete(v);
        const row=b.closest('.tradeRow')||page.querySelector('.tradeRow[data-k="'+v+'"]'),at=b.closest('.tradeRow')&&b.dataset.do;
        if(row)row.outerHTML=tradeCard(v);
        tradeFoot();
        if(at)page.querySelector('[data-do="'+at+'"]')?.focus({preventScroll:true});
        return;
      }
      inventory();return;
    }
    if(a==='moreReview'&&review){reviewLimit+=30;const main=page.querySelector('main'),top=main.scrollTop;main.innerHTML=reviewView();main.scrollTop=top;return}
    if(a==='reviewTrade'&&batch?.size){reviewLimit=30;scroll=page.querySelector('main').scrollTop;review=true}
    if(a==='submitTrade'&&review&&batch?.size){
      const {gain}=summary();
      const saved=G.marketDecks();
      if([...batch].some(([k,n])=>n>tradeLimit(s,k,saved))||!await transact({action:'trade',items:[...batch]},o=>tradeBatch(o,batch,saved))){
        const out=page.querySelector('output');
        if(out&&!out.textContent)out.textContent='Selection unavailable. Cancel and reselect cards.';
        return;
      }
      review=false;batch=null;matches=[];limits.clear();scroll=0;draw();
      page.querySelector('output').textContent='Trade complete · +'+gain+' tickets';return;
    }
    if(a==='view'&&tab==='binder'){
      pockets.clear();
      for(const scan of page.querySelectorAll('.spread .lc-scan[data-card]'))pockets.set(scan.dataset.card,scan);
    }
    if(a==='bonusPreview'&&contents){
      const [id,scan]=v.split('.').map(Number);
      selectedArt=scan;detail=id+'.1';
    }
    if(a==='artCard'&&tab==='shop'){
      const [id,r,scan]=v.split('.').map(Number);
      if(r>artTop(scan)||!choices(id)?.includes(scan)||scan===id)return;
      scroll=page.querySelector('main').scrollTop;
      selectedArt=null;detail=scan+'.'+r;
    }
    if(a==='card'||a==='view'){selectedArt=null;scroll=page.querySelector('main').scrollTop;detail=mcLook()?MC.pick(v):v;if(mcLook())confirm=false}
    if(a==='rank'){if(inspectingOwned()||+v>(contents?offerRank:marketRank)(info(detail).id)||+v>artTop(selectedArt||info(detail).scan))return;detail=detail.split('.')[0]+'.'+v;confirm=false}
    if(a==='tradeCopy'&&tab==='owned'&&detail&&!tradeBlock(s,detail,G.marketDecks()))confirm='trade';
    if(a==='confirmTrade'&&confirm==='trade'&&detail&&tab==='owned'){
      const gain=tradeValue(info(detail).r);
      if(tradeBlock(s,detail,G.marketDecks())||!await transact({action:'trade',items:[[detail,1]]},o=>tradeCopy(o,detail,G.marketDecks())))return;
      detail=null;confirm=false;draw();
      page.querySelector('output').textContent='One copy traded in · +'+gain+' tickets';return;
    }
    if(a==='chooseArt'&&detail&&!inspectingOwned()){
      const [id,r]=detail.split('.').map(Number);
      artDialog({s,id,r,scan:id,title:pool.get(id).name,async save(body){
        if(!active()||!await transact({action:'art',...body},o=>changeArt(o,body)))throw Error();
        pockets.clear();draw();
      }});
      return;
    }
    if(a==='ask')confirm=true;
    if(a==='cancel')confirm=false;
    if(a==='buy'||a==='wear'){
      const {id,r,scan}=info(detail);
      if(a==='buy'&&confirm!==true)return;
      if(scan!==id&&(a==='buy'||s.wear[id]!==r||scanFor(id,r)!==scan)){
        const body={id,r,scan,purchase:a==='buy'};
        if(!await transact({action:'art',...body},o=>changeArt(o,body)))return;
      }else if(!await transact({action:a,id,r},o=>a==='buy'?buy(o,id,r):equip(o,id,r)))return;
      if(tab==='binder')book.locate(detail);
      confirm=false;
      // The save takes a moment and the list can be scrolled meanwhile: it was put back where it stood when the key was pressed, and every
      // card on it was drawn again (a player's report, 2026-12-27). Putting a card in your decks changes only its own page.
      if(a==='wear'&&mcLook()){page.querySelector('output').textContent='';if(mcWeb())return MC.side();openedState=snapshot;return inspect()}
      if(mcWeb())scroll=page.querySelector('main').scrollTop;
    }
    if(a==='contents'||a==='setList'){
      fromTile=a==='setList';
      if(fromTile){packScroll=page.querySelector('main').scrollTop;pack=Number(v)}
      contents=true;group='all';query='';offset=scroll=0}
    if(a==='group'){group=v;offset=scroll=0}
    if(a==='prevCards'||a==='nextCards'){offset+=a==='nextCards'?1:-1;scroll=0}
    if(a==='packs')packScroll=0;
    if(a==='freePacks'&&s.freeChoices>0){choosing=true;mix=new Map();packScroll=0}
    if(a==='mixMore'||a==='mixLess'||a==='mixClear'){
      if(!choosing||pack!==null)return;
      const i=+v,used=[...mix.values()].reduce((x,y)=>x+y,0),n=mix.get(i)||0;
      if(a==='mixClear')mix.clear();
      else if(!boosters[i]||(a==='mixMore'?used>=s.freeChoices:!n))return;
      else if(a==='mixMore'||n>1)mix.set(i,n+(a==='mixMore'?1:-1));
      else mix.delete(i);
      // only the counts and the bar change, so the pictures stay put
      const had=document.activeElement?.dataset?.do;
      for(const tile of page.querySelectorAll('.pkTile[data-set]')){tile.classList.toggle('has',mix.has(+tile.dataset.set));tile.querySelector('.fpStep').innerHTML=mixStep(btn,s,mix,+tile.dataset.set)}
      page.querySelector('.fpBar').innerHTML=mixBar(btn,s,mix);
      if(had)[...page.querySelectorAll('[data-do]')].find(x=>x.dataset.do===had&&!x.disabled)?.focus({preventScroll:true});
      return;
    }
    if(a==='claimMix'){
      const picks=[...mix],n=picks.reduce((x,p)=>x+p[1],0);
      if(!choosing||!n||!await transact({action:'claim',picks},o=>claimMix(o,picks)))return;
      lead=picks[0][0];mix=new Map();
      choosing=s.freeChoices>0;
      packScroll=0;
      draw();page.querySelector('output').textContent=n+(n>1?' packs':' pack')+' added.'+(choosing?' '+s.freeChoices+' free left.':'');return;
    }
    if(a==='feature'&&redeeming&&!checkout&&boosters[+v]){
      if(pack===+v)return;
      pack=+v;buyN=1;draw();
      page.querySelector('.boosterRail [aria-pressed=true]')?.focus({preventScroll:true});
      return;
    }
    if(a==='choosePack'||a==='redeemPack'){
      packScroll=page.querySelector('main').scrollTop;
      pack=Number(v);redeeming=a==='redeemPack';checkout=false;buyN=1;
    }
    if(a==='buyN'&&redeeming&&!checkout){
      const up=+v>buyN,max=e.target?.closest?.('.buyMax');
      buyN=Math.max(1,Math.min(+v,Math.floor(s.tickets/boosters[pack].price)));draw();
      const keys=[...page.querySelectorAll('.buyCount button')];(max?null:[keys[up?1:0]].find(k=>k&&!k.disabled)||keys[up?0:1])?.focus({preventScroll:true});
      return;
    }
    if(a==='checkout'&&redeeming)checkout=true;
    if(a==='cancelPack')checkout=false;
    if(a==='purchasePack'){
      const n=buyN;
      if(choosing||!redeeming||!checkout||!await transact({action:'pack',index:pack,...(n>1?{quantity:n}:{})},o=>buyPack(o,pack,n)))return;
      lead=pack;   // the pack just added is the one shown first
      checkout=redeeming=false;pack=null;packScroll=0;
      draw();page.querySelector('output').textContent=(n>1?n+' packs added':'Added')+' to your unopened packs.';buyN=1;return;
    }
    if(a==='quantity'&&!redeeming&&pack!==null&&!s.pending){
      quantity=Number(v);
    }
    if(a==='openAll'&&!s.pending){pack=+v;redeeming=checkout=false;quantity=Math.min(countPacks(s,pack),maxBulk)}
    if(a==='openBatch'||a==='openAll'){
      if(quantity<2||redeeming||pack===null||s.pending)return;
      if(!await transact({action:'openBatch',index:pack,quantity},o=>
        drawBatch(o,cardIndex().filter(c=>inTheme(pack,c)).map(c=>c.id),Math.random,pack,quantity))){if(a==='openAll'){quantity=0;pack=null}return}
      lead=pack;
      quantity=0;
    }
    if(a==='open'){
      if(redeeming||pack===null)return;
      if(!await transact({action:'open',index:pack},o=>{
        if(!openPack(o,[...pool.keys()],Math.random,pack,pool))return false;
        o.revealStep=-1;
      }))return;
      G.S.play('pack');
    }
    if(a==='next')return advance();
    if(a==='finish'){if(s.pending)commit(o=>{o.revealStep=6;return true},true)}
    if(a==='collect'||a==='again'||a==='another'){
      const opened=s.pendingPack??0,pulled=pulledOf(s);
      const wear=()=>{
        if(key!==ownerKey())return;
        const o=read(),same=JSON.stringify(o)===snapshot,n=wearPulls(o,pulled);
        if(!n)return;
        if(active()&&same&&!saving)commit(o=>{wearPulls(o,pulled)});else store(o);
        G.toast(n+(n===1?' better pull':' better pulls')+' put in your decks.');
      };
      if(online()){if(!collect(wear))return}
      else{if(!commit(o=>{endPack(o);o.volumes=s.volumes}))return;wear()}
      detail=selectedArt=null;confirm=false;pack=null;packScroll=0;
      lead=opened;redeeming=checkout=false;PT.reset();
      if(a==='collect')browseOwned();
      if(a==='another'&&countPacks(s,opened)){packScroll=0;pack=opened}
    }
    // computers: the card's page is beside the list, so only it changes
    if(mcWeb()&&['card','rank','ask','cancel','tradeCopy'].includes(a))return MC.side();
    draw();
  };
  function escape(e){
    if(document.querySelector('.rankShield'))return;   // an open drop-down takes Esc first
    if(inspector&&!editor.open&&!document.querySelector('dialog[open],#layer .dlg')){
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();dismiss();return}
      if(e.key==='Tab'){
        const buttons=[...inspector.querySelectorAll('button:enabled')];
        const first=buttons[0],last=buttons[buttons.length-1];
        if(e.shiftKey?document.activeElement===first:document.activeElement===last){
          e.preventDefault();(e.shiftKey?last:first).focus();
        }
      }
    }
    if(e.key==='Escape'&&!document.querySelector('.cardsWelcome[open]')&&!document.querySelector('#ticketGuide[open]')&&!e.defaultPrevented&&!document.querySelector('dialog[open],#layer .dlg')){
      e.preventDefault();e.stopPropagation();back();
    }
  }
  function traded(e){
    if(!active()||snapshot===JSON.stringify(e.detail))return;
    s=e.detail;snapshot=JSON.stringify(s);setupBooks();tab=entry;detail=null;draw();
  }
  addEventListener('lr:tradeInventory',traded);
  function account(){if(screen.classList.contains('on')&&!active())G.show('coll')}   // only while it shows: Settings repaints the account as it opens, which pulled Collection back in front
  // Leaving with every card already shown puts the pack away, the same as Back to packs. If this can't be saved, keepPlace still
  // brings the player back to the last card instead of a sealed pack.
  function donePack(){
    if(saving||key!==ownerKey())return;
    try{
      const o=read();
      if(!o.pending||!o.pendingQuantity&&(o.revealStep??-1)<5)return;
      const pulled=pulledOf(o),wear=()=>{const o=read();if(key===ownerKey()&&wearPulls(o,pulled))store(o)};
      if(online())return void sync({action:'collect'}).then(wear).catch(()=>{});
      endPack(o);cache(o);wear();
    }catch{}
  }
  function leave(e){
    if(e.detail==='cards')return;
    removeEventListener('lr:tradeInventory',traded);
    removeEventListener('lr:acct',account);
    removeEventListener('lr:show',leave);
    removeEventListener('keydown',escape,true);
    stopPlayback();
    donePack();
    document.removeEventListener('visibilitychange',onHidden);
    delete window.lrCards.back;delete window.lrCards.at;
    releaseGrid?.();MC.stop();MC.clear();retained.clear();closeFilter?.();book.dispose();page.remove();
  }
  window.lrCards.back=back;window.lrCards.at=()=>['owned','directory','packs','shop'].includes(tab)?tab:entry==='binder'?'directory':entry;
  addEventListener('lr:acct',account);
  addEventListener('lr:show',leave);
  addEventListener('keydown',escape,true);
  if(entry==='shop')decks=G.marketDecks().sort((a,b)=>Number(b.favorite)-Number(a.favorite)||a.name.localeCompare(b.name));
  screen.append(page);
  draw();
  G.show('cards');
  welcomeCards(s,key,page);
}
