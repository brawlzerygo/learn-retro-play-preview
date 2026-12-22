import {artScan,choices,changeArt,safeScan,bonusOptions,unlocked,artCost,artBase,artPool,artChance} from './card-art.js'
import {artDialog} from './art-dialog.js?v=865&b=1797901106'
import {cardSync} from './card-sync.js?v=865&b=1797901106';
import {marketFilter,finishFilter,builderFinishes,finishes} from './card-controls.js?v=865&b=1797901106';
import {openingView,bindOpening} from './card-opening.js?v=865&b=1797901106';
import {library,reconcile,palette} from './prints/shelf.js?v=865&b=1797901106';
import {album} from './prints/album.js?v=865&b=1797901106';
import {catalog,canonical,maxRank,ranks} from './prints/pool.js?v=865&b=1797901106';
import {hand,paint,finishGrid,track,list} from './prints/finish.js?v=865&b=1797901106';
import {unlockCopy,copyRanks,award,initial,buy,equip,cost,tradeBatch,tradeLimit,tradeBlock,tradeCopy,tradeValue,drawBatch,openPack,totalPacks,buyPack,claimPack,boosters,inTheme,syncPackXP} from './card-rewards.js?v=865&b=1797901106';

const colors=['#eadfcf','#72e2d8','#ce9aff','#ffbf57','#bbecff'];
let sync;
const uid=()=>JSON.parse(localStorage.getItem('lrplay:acct')||'null')?.uid;
const online=()=>!!sync&&!!uid();
const ownerKey=()=> 'lr:cards:2:'+ (JSON.parse(localStorage.getItem('lrplay:acct')||'null')?.uid||'guest');
const read=()=>JSON.parse(localStorage.getItem(ownerKey())||'null')||initial(true);   // everyone starts with 500 tickets and 3 packs, guests and new accounts too (Zack, 2026-12-20)
const cache=s=>{
  localStorage.setItem(ownerKey(),JSON.stringify(s));
  updateTickets(s.tickets);
  if(document.querySelector('#s-coll.on .cxHome'))dispatchEvent(new Event('lr:collectionChanged'));
};
function store(s){
  cache(s);
  if(online())sync({action:'layout',...structuredClone({volumes:s.volumes,volume:s.volume||0,byDeck:s.byDeck,artSlots:s.artSlots})})
    .catch(()=>window.lrCards?.failed());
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
function ticketChip(n,home=false){
  return '<button type="button" class="cardWallet'+(home?' tnchip':'')+'" data-wallet aria-haspopup="dialog" aria-label="'+(n==null?'Cards tickets':n+' Cards tickets')+'. How to earn tickets">'+ticketIcon+'<strong>'+ticketNumber(n)+(home?'':' tickets')+'</strong></button>';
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
    ['Make your deck shine','Your Deck → Choose a card','Select a copy to equip a rarity or unlock one with tickets. Each copy needs its own rarity. Keep your extras or trade them in from All cards.']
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
    '<h3>Trade in cards</h3><p>You keep every copy you pull. To exchange cards for tickets, go to All cards → Trade in cards.</p>'+
    '<dl>'+ranks.map((rank,i)=>'<dt>'+rank+'</dt><dd>+'+tradeValue(i)+'</dd>').join('')+'</dl>'+
    '<p>Use these tickets in Packs or Market. Gauntlet tickets stay in your run.</p><button type="button">Got it</button>';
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
function receipt({tickets,packs,choices,bonus,drops},state){
  const items=drops|| (boosters[bonus]?[bonus]:[]);
  const regular=packs-items.length;
  const lines=[];
  if(regular)lines.push(['Guaranteed',regular+' × Retro Icons']);
  if(items.length)lines.push(['Random drop',items.length===1?boosters[items[0]].name:items.length+' bonus packs']);
  if(choices)lines.push(['XP reward',choices===1?'Choose a free pack':choices+' free pack choices']);
  const el=document.createElement('aside');
  el.id='cardsReceipt';
  el.setAttribute('role','status');
  el.innerHTML='<div>'+ticketIcon+'<strong>+'+tickets+' tickets</strong><span>'+ticketNumber(state.tickets)+' total</span></div>'+
    lines.map(([label,name])=>'<div><span>'+label+'</span><strong>'+name+'</strong></div>').join('')+
    (lines.length?'<small>Collection → Cards → Packs</small>':'');
  document.querySelector('#cardsReceipt')?.remove();
  document.body.append(el);
  setTimeout(()=>el.remove(),lines.length?5500:3000);
}
const played=new WeakSet();
export function install(G){
  for(const f of ['print-faces','cards','card-books','card-opening']){
    const link=document.createElement('link');
    link.rel='stylesheet';link.href='css/'+f+'.css?v=865&b=1797901106';document.head.append(link);
  }
  // Inventory settles immediately. Only the notification waits for the XP card.
  let pendingXP;
  function notify(reward,state){
    if(pendingXP)pendingXP.show=()=>receipt(reward,state);
    else receipt(reward,state);
  }
  if(G.request)sync=cardSync(G.request,uid,cache,notify);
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
  let last,slots,used;
  function copy(u,id,owner){
    const d=window.__lr?.D;
    if(!d||!id||u==null)return;
    if(d.online || d.replayFoils){
      const value=(d.online ? d.liveFoils : d.replayFoils)?.[u];
      const r=value?.r??value,scan=safeScan(id,value?.scan,r);
      return Number.isInteger(r)&&r>0&&r<=maxRank(id) ? {scan,r} : scan!==id?{scan,r:0}:undefined;
    }
    if(owner!==0)return;
    if(d!==last){
      last=d;slots=new Map();used=new Map();
      try{
        const s=read(),prefs=finishes(s,d.youDeck),counts=new Map();
        for(const scan of [...d.youDeck.main,...d.youDeck.extra||[]]){
          const id=canonical(scan);
          if(prefs[id]||choices(id)){
            if(!counts.has(id))counts.set(id,[]);
            counts.get(id).push(scan);
          }
        }
        for(const [id,ids] of counts)slots.set(id,copyRanks(s,id,prefs[id],ids.length).map((r,i,all)=>({r,art:artScan(s,+ids[i],d.youDeck,i,r,all)})));
      }catch{}
    }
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
  window.lrPrints={
    paint,track,
    hand(el,c){
      const p=copy(c.u,c.id,0);
      if(p&&p.scan!==c.id)el.style.backgroundImage='url(img/'+p.scan+'.webp),url(img/back.webp)';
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
        if(p&&p.scan!==c.id)el.style.backgroundImage='url(img/'+p.scan+'.webp),url(img/back.webp)';
        if(p?.r)items.push([el,p]);
      }
      list(root,items);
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
        if(d.gx&&!win)return;
        const boss=d.gx?.mus?.startsWith('gboss')&&(!d.gx.score||d.gx.score.you===1);
        const got=award(s,{key,day,win,turns:facts.yourTurns,boss,level:d.online?'online':(facts.level||d.level)});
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
    async tradeInventory(){
      const s=await sync({action:'sync'});
      dispatchEvent(new CustomEvent('lr:tradeInventory',{detail:s}));
      return {s,decks:G.marketDecks()};
    },
    resetTour(){try{localStorage.removeItem(ownerKey()+':intro')}catch{}},
    waitForXP(){
      const gate=pendingXP={owner:uid()};
      function finish(){
        removeEventListener('lr:show',leave);
        if(pendingXP!==gate)return;
        pendingXP=null;
        if(gate.owner===uid())gate.show?.();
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
    wallet(){try{const s=syncedInventory();return {tickets:s.tickets||0,packs:totalPacks(s)}}catch{return null}},
    summary(){try{const s=syncedInventory();return [Object.keys(s.owned).length,totalPacks(s)]}catch{return [0,0]}},
    failed(){if(screen.classList.contains('on'))G.show('coll');G.toast('Could not save changes. Reopen Cards to sync.')},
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
      const cover='<span class="cxBook" style="--cover:'+(palette[Number(v?.color)]||palette[0])+'"><img src="img/t/'+(Number(v?.art)||89631139)+'.webp" alt=""><b>'+G.esc(v?.name||'My collection')+'</b></span>';
      return {cards,count,cover,wrappers,wallet:ticketChip(s.tickets),packs:totalPacks(s),
        decorate(root){root.querySelectorAll('.cxFan>span').forEach((el,i)=>hand(el,cards[i]))}
      };
    },
    async open(entry){
      if(!['directory','owned','packs','shop'].includes(entry))entry='shelf';
      if(opening)return;
      if(!online())return open(G,screen,entry);
      opening=true;
      const coll=document.querySelector('#s-coll'),user=uid();
      coll.setAttribute('aria-busy','true');
      try{
        await sync({action:'sync'});
        if(user===uid()&&coll.classList.contains('on'))open(G,screen,entry);
      }catch{G.toast('Could not load Cards. Check your connection and try again.')}
      finally{opening=false;coll.removeAttribute('aria-busy')}
    }
  };
  window.lrCards.title(document.querySelector('#four .tnrow'));
}
function open(G,screen,entry){
  if(document.querySelector('#lrCards'))return;
  pool ||= catalog(window.FORMATS,[]);
  const {esc}=G,page=document.createElement('div');
  page.id='lrCards';page.setAttribute('aria-label','Cards');
  let s,key;
  try{s=read();key=ownerKey()}catch{return G.toast('Allow browser storage to open Cards.')}
  let xp;
  try{xp=playerXP();if(!online()){syncPackXP(s,xp);store(s)}}catch{return G.toast('Could not load pack progress.')}
  const setSizes=boosters.map((b,i)=>b.ids?.size??[...pool.values()].filter(c=>inTheme(i,c)).length);
  let contents=false,group='all',query='',offset=0;
  let quantity=0,choosing=false,pack=null,redeeming=false,checkout=false,packScroll=0;
  let directory=entry==='directory'?{query:'',top:0}:null;
  let tab=entry, snapshot=JSON.stringify(s);
  let test=null,search='',rank=-1,detail=null,limit=30,scroll=0,confirm=false;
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
    }catch{
      if(active())window.lrCards.failed();
      return false;
    }finally{page.inert=false;saving=false}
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
  const detailFace=(id,r)=>selectedArt??id;
  const scanFor=(id,r)=>artScan(s,id,null,null,r);
  const thumb=(id,r,face=scanFor(id,r))=>'<span class="lc-face" data-finish="'+r+'" style="--tone:'+colors[r]+'"><img loading="lazy" src="img/t/'+face+'.webp" alt=""></span>';
  const btn=(a,t,cls='',disabled=false,aria='')=>'<button type="button" '+(aria?'aria-label="'+esc(aria)+'" ':'')+'data-do="'+a+'" class="'+cls+'" '+(disabled?'disabled':'')+'>'+t+'</button>';
  const label=(id,r)=>esc(pool.get(id).name)+' · '+ranks[r];
  function packArt(){
    if(boosters[pack]?.archives)return artPool;
    const candidates=pack===0?[]:cardIndex().filter(c=>choices(c.id)&&inTheme(pack,c)).map(c=>c.id);
    return bonusOptions(s,candidates,pack);
  }
  function contentsView(){
    const b=boosters[pack];
    const filter=(id,title)=>btn('group:'+id,title,group===id?'sel':'');
    return '<section class="packIndex"><h2>'+b.name+'</h2><p>'+
      (b.archives?'Four originals (3 Common, 1 Rare) and one alternate (Rare, Epic or Legendary).':'All five pulls come from this set. Only marked cards can be Mythic.')+' </p><div class="lc-filter"><input type="search" aria-label="Search pack contents" placeholder="Search cards" value="'+esc(query)+'"></div>'+(b.archives?'':'<div class="lc-formats">'+filter('all','All cards')+filter('mythic','Mythic')+filter('art','Bonus art')+'</div>')+
      (group==='art'?'<p class="artInfo">'+(packArt().length?Math.round(artChance*100)+'% chance of one extra Rare alternate '+(pack===0?'from across all formats':'from this set')+'. Only unowned artwork is shown.':'You own all bonus artwork for this pack.')+'</p>':'')+'<div class="packPages"></div><div class="lc-grid"></div><div class="packPages bottom"></div></section>';
  }
  function contentsGrid(){
    releaseGrid?.();
    const finish=group==='mythic'?4:0;
    const term=query.trim().toLowerCase(),size=30;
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
    const pager=btn('prevCards','Previous','',!offset)+'<span aria-live="polite">'+rows.length+(rows.length===1?' card · ':' cards · ')+(offset+1)+' / '+pages+'</span>'+btn('nextCards','Next','',offset+1===pages);
    const [top,bottom]=page.querySelectorAll('.packPages');
    top.innerHTML=pager;
    bottom.innerHTML=pages>1?pager.replace(' aria-live="polite"',''):'';
    page.querySelector('.lc-grid').innerHTML=rows.slice(offset*size,(offset+1)*size).map(c=>
      c.scan?btn('bonusPreview:'+c.id+'.'+c.scan,thumb(c.id,1,c.scan)+'<b>'+esc(c.name)+'</b><small>Alt '+choices(c.id).indexOf(c.scan)+'</small>','lc-tile'):
      btn('card:'+c.id+'.'+finish,thumb(c.id,finish,c.id)+'<b>'+esc(c.name)+'</b><small>'+(archives?'Original':maxRank(c.id)===4?'Mythic':'')+'</small>','lc-tile')
    ).join('')||'<p>No matching cards.</p>';
    releaseGrid=finishGrid(page.querySelector('.lc-grid'),retained);
  }
  const formats={goat:'GOAT',pc:'Perfect Circle',edison:'Edison'};
  let decks=[],format='all',deck=-1,fromTile=false;
  function deckCards(){
    if(deck===-1)return null;
    const ids=new Set();
    for(const d of deck===-2?decks:[decks[deck]]){
      for(const zone of [d.main,d.extra,d.side])for(const id of zone||[])ids.add(canonical(id));
    }
    return ids;
  }
  function refreshMarket(){
    limit=30;scroll=0;grid();page.querySelector('main').scrollTop=0;
  }
  let target=null,sort='recent',subset='all';
  const alpha=new Intl.Collator('en',{numeric:true,sensitivity:'base',ignorePunctuation:true});
  const byName=(a,b)=>alpha.compare(info(a).name,info(b).name)||info(b).r-info(a).r;
  const sorts={name:byName,rare:(a,b)=>info(b).r-info(a).r||byName(a,b),
    common:(a,b)=>info(a).r-info(b).r||byName(a,b),copies:(a,b)=>s.owned[b]-s.owned[a]||byName(a,b)};
  const filed=k=>s.volumes.find(v=>v.cards.includes(k));
  let reviewLimit=30,batch=null,review=false,matches=[],limits=new Map();
  function summary(){
    let count=0,gain=0;
    for(const [k,n] of batch){count+=n;gain+=n*tradeValue(info(k).r)}
    return {count,gain};
  }
  function batchBar(){
    const {count,gain}=summary();
    const text=count+' '+(count===1?'card':'cards')+' · +'+gain+' tickets';
    return btn('back',review?'Edit':'Cancel')+btn(review?'submitTrade':'reviewTrade',(review?'Trade in ':'Review ')+text,'on',!count);
  }
  function tradeRow(k){
    const {id,r,name,scan:face}=info(k),n=batch.get(k)||0,max=limits.get(k),last=n===s.owned[k];
    const warn=review&&last?'Last copy'+(filed(k)?' · Removes from '+esc(filed(k).name):''):'';
    return '<div class="tradeRow"><img loading="lazy" alt="" src="img/t/'+face+'.webp"><div><b>'+esc(name)+'</b><small style="color:'+colors[r]+'">'+ranks[r]+' · '+(review?n+' selected':s.owned[k]+' owned')+'</small><small>'+tradeValue(r)+' tickets each</small>'+
      (warn?'<strong>'+warn+'</strong>':'')+(!review&&max<s.owned[k]?'<small>'+ (s.owned[k]-max)+' in use</small>':'')+'</div>'+
      (review?'<b>+'+tradeValue(r)*n+'</b>':btn('less:'+k,'−','',!n,'Remove one '+name+' '+ranks[r])+'<b>'+n+'</b>'+btn('plus:'+k,'+','',n>=max,'Select one '+name+' '+ranks[r]))+'</div>';
  }
  function reviewView(){
    const selected=[...batch.keys()];
    const last=selected.filter(k=>batch.get(k)===s.owned[k]).length;
    return '<h2>Review trade-in</h2>'+(last?'<p class="lastCopies">Last copy of '+last+' card '+(last===1?'version':'versions')+' selected.</p>':'')+'<p>These cards will leave your collection permanently. Your balance will be '+(s.tickets+summary().gain)+' tickets.</p>'+selected.slice(0,reviewLimit).map(tradeRow).join('')+(selected.length>reviewLimit?btn('moreReview','Show more'):'');
  }
  function inventory(){
    releaseGrid?.();
    const term=search.trim().toLowerCase();
    const stored=new Map();
    for(const v of s.volumes)for(const k of v.cards)if(k)stored.set(k,v.name);
    function include(k){
      if(subset==='all')return true;
      if(subset==='alt'||subset==='original')return (info(k).scan!==info(k).id)===(subset==='alt');
      if(subset==='duplicates')return s.owned[k]>1;
      if(subset==='loose')return !stored.has(k);
      if(subset==='filed')return stored.has(k);
      return !!pool.get(info(k).id)?.formats[subset];
    }
    // a card this version doesn't know came from a newer version: look for the update now (a player's report, 2026-12-20)
    if(Object.keys(s.owned).some(k=>!pool.get(info(k).id)))window.lrCheckUpdate?.();
    const keys=[...new Set([...(s.recent||[]),...Object.keys(s.owned)])].filter(k=>s.owned[k]>0&&include(k)&&
      (rank<0||info(k).r===rank)&&info(k).name.toLowerCase().includes(term));
    if(sorts[sort])keys.sort(sorts[sort]);
    const el=page.querySelector('.lc-grid');
    if(batch){
      matches=keys;
      el.classList.add('tradeList');
      el.innerHTML=keys.slice(0,limit).map(tradeRow).join('')||'<p>No matching cards.</p>';
      if(keys.length>limit)el.insertAdjacentHTML('beforeend',btn('more','Show more'));
      page.querySelector('.tradeBar').innerHTML=batchBar();
      return;
    }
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
    let count=0;
    for(const versions of groups.values()){
      if(count>limit)break
      if(sort==='recent'||sort==='name')versions.sort((a,b)=>info(b).r-info(a).r||info(a).scan-info(b).scan);
      for(const k of versions){
        const {id,r,name,scan}=info(k),binder=stored.get(k);
        const copies=s.owned[k];
        for(let n=1;n<=copies&&count+n<=limit;n++){
          const title=esc(name)+' · '+ranks[r]+(copies>1?' · Copy '+n+' of '+copies:'');
          tiles.push(btn('card:'+k,thumb(id,r,scan)+'<b>'+esc(name)+'</b><small style="color:'+colors[r]+'">'+ranks[r]+'</small><b class="filed">'+esc(binder||'Unfiled')+'</b>','lc-tile',false,title));
        }
        count+=copies;
        if(count>limit)break;
      }
    }
    el.innerHTML=tiles.join('')||'<p>'+(term||rank>=0||subset!=='all'?'No matching cards.':'Open a pack or visit Market to collect cards.')+'</p>';
    if(count>limit)el.insertAdjacentHTML('beforeend',btn('more','Show more','lc-wide'));
    releaseGrid=finishGrid(el,retained);
  }
  function browseOwned(i=null){
    target=i;subset='all';tab='owned';detail=null;rank=-1;search='';limit=30;scroll=0;
  }
  function place(k){
    const i=target??shelf.active().cards.indexOf(detail);
    if(i<0||!commit(o=>{
      if(k&&!o.owned[k])return false;
      o.volumes=s.volumes;o.volume=s.volume||0;
      const source=k&&o.volumes.find(v=>v.cards.includes(k));
      if(source)source.cards[source.cards.indexOf(k)]=null;
      o.volumes[o.volume].cards[i]=k;
    }))return;
    detail=null;target=null;tab='binder';book.locate(i);draw();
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
      if(ids&&!ids.has(id)||format!=='all'&&!c.formats[format]||r>maxRank(id)||artwork!=='all'&&!choices(id))continue;
      if(terms.length){
        if(!marketNames.has(id))marketNames.set(id,marketName(c.name));
        const name=marketNames.get(id);
        if(!terms.every(word=>name.includes(word)))continue;
      }
      if(artwork==='all'&&r)rows.push(id);
      const group=choices(id);
      if(!group||r===4)continue;
      for(let i=1;i<group.length;i++){
        const scan=group[i],owned=unlocked(s,id,scan,r);
        if(canonical(scan)===id)continue;
        if(artwork==='owned'&&!owned||artwork==='locked'&&owned)continue;
        rows.push({id,scan,i,owned});
      }
    }
    page.querySelector('.marketCount').textContent=rows.length.toLocaleString('en-US')+(rows.length===1?' result':' results');
    page.querySelector('[data-do="resetMarket"]').hidden=!(artwork!=='all'||rank>=0||format!=='all'||deck!==-1||search);
    const el=page.querySelector('.lc-grid');
    el.innerHTML=rows.slice(0,limit).map(row=>{
      if(typeof row==='number'){
        const id=row;
        return btn('card:'+id+'.'+r,thumb(id,r,id)+'<b>'+esc(pool.get(id).name)+'</b><small style="color:'+colors[r]+'">'+ranks[r]+'</small><small>'+cost(r).toLocaleString('en-US')+' tickets</small>','lc-tile');
      }
      const {id,scan,i,owned}=row;
      const state=owned?'Owned · '+s.owned[scan+'.'+r]:artCost(r)+' tickets';
      const preview=r;
      return btn('artCard:'+id+'.'+preview+'.'+scan,thumb(id,preview,scan)+'<b>'+esc(pool.get(id).name)+'</b><small style="color:'+colors[preview]+'">'+(ranks[preview]+' · Alt '+i)+'</small><small>'+state+'</small>','lc-tile altTile');
    }).join('')||(rank===4&&artwork!=='all'?'<p class="lc-wide">Mythic is exclusive to original artwork. Choose All artwork to see Mythics.</p>':'<p class="lc-wide">No matching cards. Try fewer filters or a shorter name.</p>');
    if(rows.length>limit)el.insertAdjacentHTML('beforeend',btn('more','Show more','lc-wide'));
    releaseGrid=finishGrid(el,retained);
  }
  const inspectingOwned=()=>!contents&&(tab==='owned'||tab==='binder');
  function cardView(){
    const {id,r,scan:face}=info(detail),n=s.owned[detail]||0,alt=face!==id,equipped=s.wear[id]===r&&canonical(scanFor(id,r))===face;
    if(contents&&selectedArt)return '<div class="lc-focus"><div class="lc-hero" data-foil="'+detail+'"><img src="img/'+selectedArt+'.webp" alt=""></div><div><small>Alternate art · '+choices(id).indexOf(selectedArt)+'</small><h2>'+esc(pool.get(id).name)+'</h2><div class="lc-formats">'+ranks.slice(0,4).map((name,i)=>btn('rank:'+i,name,r===i?'sel':'')).join('')+'</div><p>'+ranks[r]+' · '+artCost(r)+' tickets in Market</p><p>'+(boosters[pack].archives?'Archives guarantees Rare, Epic or Legendary.':'This set awards Rare alternate art as a bonus.')+'</p></div></div>';
    if(contents)return '<div class="lc-focus"><div class="lc-hero" data-foil="'+detail+'" style="--tone:'+colors[r]+'"><img src="img/'+id+'.webp" alt=""></div><div><h2>'+esc(pool.get(id).name)+'</h2><p>Possible rarities in '+boosters[pack].name+'</p><div class="lc-formats">'+ranks.map((name,i)=>(alt?i<4:boosters[pack]?.archives&&contents?i<=1:i<=maxRank(id))?btn('rank:'+i,name,r===i?'sel':''):'').join('')+'</div></div></div>';
    const source=filed(detail);
    if(target!==null){
      const old=shelf.active().cards[target];
      return '<div class="lc-focus"><div class="lc-hero" data-foil="'+detail+'" style="--tone:'+colors[r]+'"><img src="img/'+face+'.webp" alt=""></div><div><h2>'+esc(info(detail).name)+'</h2><p>'+ranks[r]+' ×'+n+' · '+esc(source?.name||'Unfiled')+'</p><p>'+destination()+'</p>'+
        (old&&old!==detail?'<p>'+esc(info(old).name)+' will stay in All cards.</p>':'')+
        btn('place',old===detail?'Already here':source?'Move here':'Place here','on',old===detail)+btn('back','Choose another card')+'</div></div>';
    }
    const trading=tab==='owned'&&n>0;
    const block=trading?tradeBlock(s,detail,G.marketDecks()):'';
    const payout=tradeValue(r);
    if(confirm==='trade'&&trading){
      const warning=n===1?(source?'The pocket in '+esc(source.name)+' will be empty. ':'')+'This is your last copy.':'Your other copies stay in place.';
      return '<div class="lc-focus"><div class="lc-hero" data-foil="'+detail+'" style="--tone:'+colors[r]+'"><img src="img/'+face+'.webp" alt=""></div><div><h2>Trade in one copy?</h2><p>'+label(id,r)+'</p><p>'+n+' owned → '+(n-1)+' remaining</p><p>'+warning+' This cannot be undone. Your playable cards stay available.</p><b>'+s.tickets+' → '+(s.tickets+payout)+' tickets</b>'+btn('confirmTrade','Trade in for '+payout+' tickets','on')+btn('cancel','Cancel')+'</div></div>';
    }
    const unit=alt?artCost(r):cost(r),short=unit-s.tickets;
    return '<div class="lc-focus"><div class="lc-hero" data-foil="'+detail+'" style="--tone:'+colors[r]+'"><img src="img/'+face+'.webp" alt=""></div><div><h2>'+esc(pool.get(id).name)+'</h2>'+(alt?'<small>Alternate art '+choices(id).indexOf(face)+'</small>':'')+(inspectingOwned()?'':'<div class="lc-formats">'+ranks.map((name,i)=>i<=(alt?3:maxRank(id))?btn('rank:'+i,name,r===i?'sel':''):'').join('')+'</div>')+'<p style="color:'+colors[r]+'">'+(inspectingOwned()?ranks[r]+' · '+n+' owned · '+esc(source?.name||'Unfiled'):r||alt?ranks[r]+' · '+n+' / 3 owned':n?'Common · '+n+' / 3 owned':'Standard card · Free to play')+'</p>'+
      (!inspectingOwned()&&!alt&&!confirm&&r!==4&&tab!=='shop'&&choices(id)?btn('chooseArt','Artwork · '+choices(id).length+' options','artKey'):'')+
      (s.bound?.owned[detail]?'<small>Account only ×'+s.bound.owned[detail]+'</small>':'')+
      (confirm?'<p>Use '+unit+' tickets for one '+ranks[r]+' copy?'+((s.tickets-unit<s.bound?.tickets||s.bound?.first&&s.bound.tickets)?' Account only. This copy uses starter tickets.':'')+'</p>'+btn('buy','Confirm unlock','on')+btn('cancel','Cancel','flat'):
      ((r||alt)&&n?btn('wear',equipped?'Unequip':'Equip '+ranks[r],'on'):'')+
      (trading?btn('tradeCopy',block?esc(block):'Trade in one · +'+payout+' tickets','tradeCopy',!!block):'')+
      (!trading&&(r||alt)&&n<3?btn('ask',short>0?unit+' tickets · '+short+' to go':'Unlock '+(n?'another':'')+' · '+unit+' tickets',n||short>0?'':'on',short>0):'')+
      (n?'<div class="lc-manage"><button data-lib="move">'+(source?'Move to binder':'Add to binder')+'</button>'+(source?'<button data-lib="art">Use as cover</button>':'')+'</div>':'')+
      (tab==='binder'&&source===shelf.active()?'<div class="lc-manage">'+btn('replace','Replace card')+btn('unfile','Remove from binder')+'</div>':'')+
      '<p>Each copy applies to one card in your deck.</p>')+'</div></div>';
  }
  let book,shelf;
  const editor=document.createElement('div');
  editor.className='lc-editor';
  editor.showModal=()=>{
    const main=page.querySelector('main');
    if(inspector){inspector.hidden=true;main.parentElement.inert=false}
    main.hidden=true;editor.open=true;main.after(editor);
    editor.tabIndex=-1;editor.focus({preventScroll:true});
  };
  editor.close=()=>{
    editor.open=false;editor.remove();
    if(inspector){inspector.hidden=false;page.querySelector('.lc-inner').inert=true;inspector.querySelector('.lc-close').focus({preventScroll:true})}
    page.querySelector('main').hidden=false;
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
      if(t==='directory')directory={query:'',top:0};
      if(tab==='directory'&&directory)directory.top=page.querySelector('main').scrollTop;
      tab=t==='shelf'&&directory?'directory':t;
      detail=null;confirm=false;draw()
    }
    shelf=library({state:s,info,esc,modal:editor,persist,current,go,compact:true,
      open:k=>{book.locate(k);go('binder')}});
    reconcile(s);
    book=album({state:s,shelf,info,esc,current,persist,
      used:k=>{const {id,r}=info(k);return s.wear[id]===r&&canonical(scanFor(id,r))===info(k).scan},
      face:k=>'<span class="lc-scan" data-card="'+k+'"><img draggable="false" src="img/'+info(k).scan+'.webp" alt=""></span>',
      paint:root=>root.querySelectorAll('.lc-scan').forEach(el=>{
        const k=el.dataset.card,prior=pockets.get(k);
        if(prior&&prior.querySelector('.studyPrint')){el.replaceWith(prior);pockets.delete(k);return}
        const c=info(k);if(c.r)hand(el,c)
      })});
  }
  setupBooks();
  function destination(){
    return esc(shelf.active().name)+' · Page '+(1+Math.floor(target/9))+' · Pocket '+(1+target%9);
  }
  function home(){
    const icon=k=>'<svg><use href="#i-'+k+'"/></svg>';
    const row=(a,title,sub,art)=>'<button class="counter '+a+'" '+(a==='trade'?'disabled':'data-do="'+a+'"')+'>'+art+'<span><b>'+title+'</b>'+sub+'</span>'+(a==='trade'?'':icon('next'))+'</button>';
    return '<div class="lc-hub">'+shelf.html()+'<section>'+
      row('owned','All cards',Object.values(s.owned).reduce((sum,n)=>sum+n,0)+' collected',icon('layers'))+
      row('packs','Packs',s.pending?'Resume opening':s.freeChoices?'Choose a free pack':totalPacks(s)?totalPacks(s)+' ready to open':'Browse packs','<span class="foilpack">LearnRetro<b>ICONS</b></span>')+
      row('shop','Market','Pick a card and rarity','<span class="lc-fan">'+[46986414,44508094,89631139].map(id=>'<img src="img/t/'+scanFor(id)+'.webp" alt="">').join('')+'</span>')+
      (window.lrFriends?.tradeOpen?row('friendsTrade','Trade cards','Friends and trade history',icon('swap')):row('trade','Trade block','Coming soon',icon('swap')))+'</section></div>';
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
    const body=inspector.querySelector('.lc-body');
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
    if(detail)return inspect();
    if(inspector){
      inspector.remove();inspector=null;
      page.querySelector('.lc-inner').inert=false;
      const same=openedState===snapshot&&origin?.button.isConnected&&tab===origin.tab;
      const trigger=origin?.button;
      origin=null;
      if(same){trigger.focus({preventScroll:true});return}
    }
    const route=tab==='packs'&&!s.pending&&test===null?(contents?'contents':pack===null?(choosing?'choices':'packs'):redeeming?'redeem':'owned'):tab==='shelf'?'home':tab==='owned'||tab==='binder'||tab==='directory'?tab:null;
    const fade=route&&lastRoute&&route!==lastRoute;
    lastRoute=route;
    releaseGrid?.();releaseGrid=null;
    closeFilter?.();closeFilter=null;
    book.dispose();
    if(tab!=='binder')pockets.clear();
    else for(const scan of pockets.values())scan.remove();
    const reading=tab==='binder';
    const landing=tab==='shelf';
    const browsing=tab==='directory';
    page.className=browsing?'landing directory':landing?'landing':reading?'reading':'';

    const view=review?reviewView():browsing?'<div class="lc-hub">'+shelf.html(true)+'</div>':landing?home():reading?book.html(true):tab==='owned'?
      (target!==null?'<p class="destination">'+destination()+'</p>':batch?
        '<div class="tradeTools">'+btn('allTrade','Select all')+btn('spares','Select spares')+btn('clearTrade','Clear')+'</div><small>Select all includes last copies matching your filters. Spares keeps one of each. Equipped copies stay safe.</small>':
        (Object.keys(s.owned).length?btn('bulk','Trade in cards','tradeStart'):''))+'<div class="lc-filter marketBar"><input type="search" placeholder="Search collection" aria-label="Search collection" value="'+esc(search)+'"><div class="finishFilter"></div><div class="finishFilter sortSelect"></div><div class="finishFilter subsetSelect"></div></div><div class="lc-grid"></div>':contents?contentsView():tab==='packs'?openingView({G,s,info,btn,test,pack,redeeming,checkout,xp,setSizes,choosing,quantity,
        eligible:pack!==null&&!s.pending?packArt().length:0}):
      '<div class="lc-filter marketBar shopFilters"><input type="search" enterkeyhint="search" autocomplete="off" placeholder="Search by card name" aria-label="Search cards" value="'+esc(search)+'"><div class="finishFilter"></div><div class="finishFilter formatSelect"></div><div class="finishFilter artSelect"></div><div class="finishFilter deckSelect"></div></div><div class="marketStatus"><span class="marketCount" role="status"></span>'+btn('resetMarket','Clear filters')+'</div><div class="lc-grid"></div>';
    page.innerHTML='<div class="lc-inner"><header>'+btn('back',G.back,'lc-back')+btn('home','<svg viewBox="0 0 24 24"><use href="#i-home"/></svg>','lc-back lc-home')+'<h1>'+(({owned:batch?'Trade in':target===null?'All cards':'Add card',directory:'All binders',binder:'Binders',packs:'Packs',shop:'Market',shelf:'Cards'})[tab])+'</h1>'+ticketChip(s.tickets)+'</header>'+
      '<main>'+view+'</main>'+(batch?'<div class="tradeBar" aria-live="polite">'+batchBar()+'</div>':'')+'<output role="status"></output></div>';
    // Review and submit share a position. A second tap must not spend the selection.
    if(review){
      const submit=page.querySelector('[data-do=submitTrade]');
      submit.disabled=true;
      setTimeout(()=>{if(submit.isConnected)submit.disabled=false},450);
    }
    if(tab==='owned'&&!review){
      const reset=()=>{limit=30;scroll=0;inventory();page.querySelector('main').scrollTop=0};
      const close=[
        marketFilter(page.querySelector('.finishFilter'),'finish','Filter by rarity',[[-1,'All rarities'],...ranks.map((r,i)=>[i,r])],rank,v=>{rank=v;reset()}),
        marketFilter(page.querySelector('.sortSelect'),'sort','Sort cards',[['recent','Recent'],['rare','Rarest first'],['common','Common first'],['name','Name A–Z'],['copies','Most copies']],sort,v=>{sort=v;reset()}),
        marketFilter(page.querySelector('.subsetSelect'),'subset','Filter collection',[['all','All cards'],['alt','Alternate art'],['original','Original art'],['duplicates','Duplicates'],['loose','Unfiled'],['filed','In binders'],...Object.entries(formats)],subset,v=>{subset=v;reset()})
      ];
      closeFilter=()=>close.some(fn=>fn());
      inventory();page.querySelector('main').scrollTop=scroll;
    }else if(contents)contentsGrid();else if(tab==='packs')bindOpening(page,test,s.pending?.[4]?.k);else if(browsing)shelf.mount(directory);else if(landing)shelf.mount();else if(reading)book.mount();else if(tab==='shop'){
      const closes=[
        finishFilter(page.querySelector('.finishFilter'),rank,v=>{rank=v;refreshMarket()}),
        marketFilter(page.querySelector('.formatSelect'),'format','Filter by format',[['all','All formats'],...Object.entries(formats)],format,v=>{format=v;refreshMarket()}),
        marketFilter(page.querySelector('.artSelect'),'art','Filter by artwork',[['all','All artwork'],['alt','Alternate art'],['owned','Owned alt art'],['locked','Art to unlock']],artwork,v=>{artwork=v;refreshMarket()}),
        marketFilter(page.querySelector('.deckSelect'),'deck','Filter by saved deck',[[-1,'Filter by deck'],[-2,'All my decks'],...decks.map((d,i)=>[i,d.name+' · '+(formats[d.fmt]||d.fmt)])],deck,v=>{deck=v;refreshMarket()})
      ];
      closeFilter=()=>closes.some(close=>close());
      grid();page.querySelector('main').scrollTop=scroll}
    page.querySelector('.lc-back').setAttribute('aria-label','Back');
    page.querySelector('.lc-home').setAttribute('aria-label','Home');
    const main=page.querySelector('main');
    if(browsing)main.scrollTop=directory.top;
    if(tab==='packs')main.scrollTop=(route==='packs'||route==='choices')?packScroll:route==='contents'?scroll:0;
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
      if(!o.pending||(o.revealStep??-1)>=6)return false;
      o.revealStep=(o.revealStep??-1)+1;
    },true)){stopPlayback();return}
    if(s.revealStep===6)stopPlayback();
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
    const hold=step===5?1400:step>0?560:step===0?180:0;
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
    if(closeFilter?.())return;
    if(editor.open)return editor.oncancel();
    if(review)review=false;
    else if(batch){batch=null;limits.clear();matches=[]}
    else if(confirm)confirm=false;
    else if(detail){
      if(tab==='packs'&&s.pending&&s.revealStep!==6){
        if(!commit(o=>{o.revealStep=6;return true},true))return;
      }
      detail=null;selectedArt=null
    }
    else if(target!==null){book.locate(target);target=null;tab='binder'}
    else if(test!==null)test=null;
    else if(contents){contents=false;if(fromTile)pack=null;fromTile=false}
    else if(quantity)quantity=0;
    else if(checkout)checkout=false;
    else if(tab==='packs'&&pack!==null&&!s.pending)pack=null;
    else if(choosing){choosing=false;packScroll=0}
    else if(tab==='binder'&&directory)tab='directory';
    else if(tab===entry)return G.show('coll');
    else if(tab!=='shelf'){directory=null;tab='shelf'}
    else return G.show('coll');
    draw()
  }
  page.oninput=e=>{if(contents){query=e.target.value;offset=0;contentsGrid();return}if(e.target.matches('.lc-filter input')){search=e.target.value;if(tab==='owned'){limit=30;scroll=0;inventory();page.querySelector('main').scrollTop=0}else refreshMarket()}};

  page.onclick=async e=>{
    if(saving||closing)return;
    if(e.target===inspector)return dismiss();
    const lib=e.target.closest('[data-lib]');
    if(lib&&active()){shelf.handle(lib,detail);return}
    const b=e.target.closest('[data-do]');if(!b||!active())return;
    const [a,v]=b.dataset.do.split(':');
    G.S.play('click');
    if(a==='all'){
      if(!playback&&s.pending){playback={};queueNext()}
      return;
    }
    if(a==='pauseReveal'){stopPlayback();return}
    if(a==='next'&&playback)return;
    stopPlayback();
    if(a==='home')return G.show('title');
    if(a==='back')return b.classList.contains('lc-close')?dismiss():back();
    if(['card','view','artCard','bonusPreview'].includes(a))origin={button:b,tab};
    if(['packs','shop','binder'].includes(a)){tab=a;limit=30;rank=-1;search='';scroll=0}
    if(a==='shop'||a==='resetMarket'){
      artwork='all';
      if(a==='shop')decks=G.marketDecks().sort((a,b)=>Number(b.favorite)-Number(a.favorite)||a.name.localeCompare(b.name));
      deck=rank=-1;format='all';search='';scroll=0;limit=30;
    }

    if(a==='exitTest')test=null;
    if(a==='more'){limit+=30;tab==='owned'?inventory():grid();return}
    if(a==='owned')browseOwned();
    if(a==='friendsTrade')return window.lrFriends.tradeOpen();
    if(a==='bulk'){
      const saved=G.marketDecks();
      batch=new Map();
      limits=new Map(Object.keys(s.owned).map(k=>[k,tradeLimit(s,k,saved)]));
      scroll=0;
    }
    if(batch&&['plus','less','allTrade','spares','clearTrade'].includes(a)){
      if(a==='clearTrade')batch.clear();
      else if(a==='spares'||a==='allTrade'){
        for(const k of matches){
          const n=a==='allTrade'?limits.get(k):Math.min(limits.get(k),s.owned[k]-1);
          if(n>0)batch.set(k,n);else batch.delete(k);
        }
      }else{
        const n=(batch.get(v)||0)+(a==='plus'?1:-1);
        if(n<0||n>limits.get(v))return;
        if(n)batch.set(v,n);else batch.delete(v);
        b.closest('.tradeRow').outerHTML=tradeRow(v);
        page.querySelector('.tradeBar').innerHTML=batchBar();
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
    if(a==='slot')browseOwned(+v);
    if(a==='replace')browseOwned(shelf.active().cards.indexOf(detail));
    if(a==='place')return place(detail);
    if(a==='unfile')return place(null);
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
      if(r===4||!choices(id)?.includes(scan)||scan===id)return;
      scroll=page.querySelector('main').scrollTop;
      selectedArt=null;detail=scan+'.'+r;
    }
    if(a==='card'||a==='view'){selectedArt=null;scroll=page.querySelector('main').scrollTop;detail=v}
    if(a==='rank'){if(inspectingOwned()||(selectedArt&&+v===4))return;detail=detail.split('.')[0]+'.'+v;confirm=false}
    if(a==='tradeCopy'&&tab==='owned'&&target===null&&detail&&!tradeBlock(s,detail,G.marketDecks()))confirm='trade';
    if(a==='confirmTrade'&&confirm==='trade'&&detail&&tab==='owned'&&target===null){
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
    }
    if(a==='contents'||a==='setList'){
      fromTile=a==='setList';
      if(fromTile){packScroll=page.querySelector('main').scrollTop;pack=Number(v)}
      contents=true;group='all';query='';offset=scroll=0}
    if(a==='group'){group=v;offset=scroll=0}
    if(a==='prevCards'||a==='nextCards'){offset+=a==='nextCards'?1:-1;scroll=0}
    if(a==='packs')packScroll=0;
    if(a==='freePacks'&&s.freeChoices>0){choosing=true;packScroll=0}
    if(a==='claimPack'){
      if(!choosing||!redeeming||!await transact({action:'claim',index:pack},o=>claimPack(o,pack)))return;
      const name=boosters[pack].name;
      choosing=s.freeChoices>0;
      redeeming=checkout=false;pack=null;
      if(!choosing)packScroll=0;
      draw();page.querySelector('output').textContent=name+' added.'+(choosing?' '+s.freeChoices+' free remaining.':'');return;
    }
    if(a==='feature'&&redeeming&&!checkout&&boosters[+v]){
      if(pack===+v)return;
      pack=+v;draw();
      page.querySelector('.boosterRail [aria-pressed=true]')?.focus({preventScroll:true});
      return;
    }
    if(a==='choosePack'||a==='redeemPack'){
      packScroll=page.querySelector('main').scrollTop;
      pack=Number(v);redeeming=a==='redeemPack';checkout=false;
    }
    if(a==='checkout'&&redeeming)checkout=true;
    if(a==='cancelPack')checkout=false;
    if(a==='purchasePack'){
      if(choosing||!redeeming||!checkout||!await transact({action:'pack',index:pack},o=>buyPack(o,pack)))return;
      checkout=redeeming=false;pack=null;packScroll=0;
      draw();page.querySelector('output').textContent='Added to your unopened packs.';return;
    }
    if(a==='quantity'&&!redeeming&&pack!==null&&!s.pending){
      quantity=Number(v);
    }
    if(a==='openBatch'){
      if(!quantity||redeeming||pack===null||s.pending)return;
      if(!await transact({action:'openBatch',index:pack,quantity},o=>
        drawBatch(o,cardIndex().filter(c=>inTheme(pack,c)).map(c=>c.id),Math.random,pack,quantity)))return;
      quantity=0;
    }
    if(a==='open'){
      if(redeeming||pack===null)return;
      if(!await transact({action:'open',index:pack},o=>{
        if(!openPack(o,[...pool.keys()],Math.random,pack,pool))return false;
        o.revealStep=-1;
      }))return;
    }
    if(a==='next')return advance();
    if(a==='collect'||a==='again'){

      if(!await transact({action:'collect'},o=>{
        delete o.pendingQuantity;delete o.pendingArt;delete o.pendingPack;delete o.pending;delete o.revealStep;
        o.volumes=s.volumes;

      }))return;
      detail=selectedArt=null;confirm=false;pack=null;packScroll=0;
      if(a==='collect')browseOwned();
    }
    draw();
  };
  function escape(e){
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
    s=e.detail;snapshot=JSON.stringify(s);setupBooks();tab='shelf';detail=null;draw();
  }
  addEventListener('lr:tradeInventory',traded);
  function account(){if(!active())G.show('coll')}
  function leave(e){
    if(e.detail==='cards')return;
    removeEventListener('lr:tradeInventory',traded);
    removeEventListener('lr:acct',account);
    removeEventListener('lr:show',leave);
    removeEventListener('keydown',escape,true);
    stopPlayback();
    document.removeEventListener('visibilitychange',onHidden);
    delete window.lrCards.back;
    releaseGrid?.();retained.clear();closeFilter?.();book.dispose();page.remove();
  }
  window.lrCards.back=back;
  addEventListener('lr:acct',account);
  addEventListener('lr:show',leave);
  addEventListener('keydown',escape,true);
  if(entry==='shop')decks=G.marketDecks().sort((a,b)=>Number(b.favorite)-Number(a.favorite)||a.name.localeCompare(b.name));
  screen.append(page);
  draw();
  G.show('cards');
  welcomeCards(s,key,page);
}
