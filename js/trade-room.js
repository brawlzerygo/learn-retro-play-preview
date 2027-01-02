import {marketFilter} from './card-controls.js?v=1277&b=1798868486';
import {finishGrid,hand} from './prints/finish.js?v=1277&b=1798868486';
import {artBase,choices} from './card-art.js';
import {album} from './prints/album.js?v=1277&b=1798868486';
import {palette} from './prints/shelf.js?v=1277&b=1798868486';
import {tradeLimit,keptCopies} from './card-rewards.js?v=1277&b=1798868486';
import {catalog,ranks,canonical} from './prints/pool.js?v=1277&b=1798868486';
import {CUTS} from './cut-list.js?v=1277&b=1798868486';
import {GX_SLEEVE_R} from './sleeve-set.js?v=1277&b=1798868486';
import {equipped,sleeveUrl,GX_SLEEVES,SET_SLEEVES} from './owned.js?v=1277&b=1798868486';

const css=document.createElement('link');
css.rel='stylesheet';css.href='css/trade-room.css?v=1277&b=1798868486';document.head.append(css);
const pool=catalog(window.FORMATS,[]);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const btn=(a,t,active=false,disabled=false)=>'<button type="button" data-op="'+esc(a)+'" class="'+(active?'on':'')+'" '+(disabled?'disabled':'')+'>'+t+'</button>';
const ico=id=>'<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-'+id+'"/></svg>';
const total=side=>side.offer.reduce((n,x)=>n+x[1],0);
// A sleeve is one more line in an offer, "s:<id>" (1.98.1).
const sleeve=k=>String(k).startsWith('s:')?k.slice(2):'';
const RAR=['Common','Rare','Epic','Legendary','Mythic'];
const count=lines=>{
  const s=lines.filter(([k])=>sleeve(k)).length,c=lines.reduce((n,x)=>n+x[1],0)-s,say=(n,w)=>n+' '+w+(n===1?'':'s');
  return [c?say(c,'card'):'',s?say(s,'sleeve'):''].filter(Boolean).join(' and ');
};
const info=k=>{
  const sl=sleeve(k);
  if(sl){const r=Math.max(0,'crelm'.indexOf(SET_SLEEVES[sl]?.[2]||GX_SLEEVE_R[sl]));return {sl,r,name:(SET_SLEEVES[sl]||GX_SLEEVES[sl])?.[0]||'Sleeve',tag:RAR[r]+' sleeve'}}
  const [scan,r]=k.split('.').map(Number),id=artBase(scan);
  return {scan,r,name:pool.get(id)?.name||String(id),tag:ranks[r]+(scan===id?'':' · Alt '+choices(id)?.indexOf(scan))};
};
const scanFace=(scan,r,full=false)=>'<span class="lc-face" data-finish="'+r+'"><img decoding="async" src="img/'+(full?'':'t/')+scan+'.webp" alt=""></span>';
const faceOf=(k,full)=>{const c=info(k);return c.sl?'<span class="lc-face slv"><img decoding="async" src="'+sleeveUrl(c.sl)+'" alt=""></span>':scanFace(c.scan,c.r,full)};
function tile(k,n,action,w){
  const {r,name,tag}=info(k);
  return '<button data-op="'+action+':'+k+'" class="swapCard r'+r+'" title="'+esc(name)+' · '+tag+'">'+faceOf(k)+'<span><b>'+esc(name)+'</b><small>'+tag.replace(' sleeve','<u> sleeve</u>')+(n>1?' ×'+n:'')+'</small></span></button>';
}
// An offered card: the picture alone, laid down a little crooked.
function slot(k,n,action,i=0,style=''){
  const {r,name,tag}=info(k);
  return '<button data-op="'+action+':'+k+'" class="slot full r'+r+'" style="--i:'+i+';'+style+'" aria-label="'+esc(name)+' · '+tag+' ×'+n+'" title="'+esc(name)+' · '+tag+'">'+faceOf(k)+(n>1?'<i>×'+n+'</i>':'')+'</button>';
}
// Each player's offer lies on the board they use in duels: [edge color, picture]. The flat boards have a texture of their own; the scenes have a cut of theirs.
const flat={beast:'#b7d37a',caster:'#c9a2ff',dark:'#b3adf0',dragon:'#ff9a6a',earth:'#d3bb74',fiend:'#ff8a97',fire:'#ffa05c',light:'#ffe6a0',machine:'#a9c4dd',rewind:'#ffb27a',rune:'#8fd8e8',warrior:'#ff9b9b',water:'#7fe3f5',wind:'#a8ecd0',zombie:'#9fe08a'};
const scenes={paper:'#f0d49a',temple:'#ffc27a',storm:'#b9a2ff',rift:'#cdb2ff',hoard:'#ffcf5a',ritual:'#c89bff',sk_swordplay:'#ff9b8f',sk_demolition:'#ff9d55',sk_cunning:'#e79ab4',sk_sorcery:'#7fe0cf',sk_conjuring:'#c5a0ff',sk_reflexes:'#8fbcff',sk_necromancy:'#8fe0a4',sk_instinct:'#f0a478',sk_fortitude:'#9db8ee',locals:'#a9e58f',regionals:'#ffd8a0',nationals:'#a9c0ff',retrocity:'#a9e58f',retrocitynight:'#a9c0ff',pxvampirecourt:'#c9b6e6',pxvampirehall:'#ff9b8a',pxoceancourt:'#a5d8d2',pxoceanhall:'#7fdde4',pxskycourt:'#cfe0ff',pxskyhall:'#ffe0a0',pxnecrocourt:'#ffd08a',pxnecrohall:'#e9c27a',pxpandcourt:'#ffb27a',pxpandhall:'#ff9a6a',pxcitadelcourt:'#b9a8ff',pxcitadelhall:'#cf9cff',pxtooncourt:'#ffd08a',pxtoonhall:'#ff9a8a',pxharpiecourt:'#ffd27a',pxharpiehall:'#ffc070',pxravinecourt:'#ffc070',pxravinehall:'#8fc4ff',pxsogencourt:'#ffd890',pxsogenhall:'#ffc070'};
const matOf=b=>flat[b]?{e:flat[b],bg:'background-image:url(assets/boardtex/'+b+'.webp)'}:scenes[b]?{e:scenes[b],bg:'background-image:url(assets/mats/'+b+'.webp?v=2&b=1798868486);background-size:cover'}:matOf('rewind');
const medal='<i class="medal"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/></svg></i>';   // Lucide arrow-right-left, as in js/collection.js
const best=keys=>[...keys].sort((a,b)=>info(b).r-info(a).r);   // rarest first; ties keep their order
const still=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
export function createRoom({G,send,friends,signed,refresh,report,face=()=>'',fdr=()=>false,pic=()=>null,practiceMode=false}){
  const phone=()=>G.stage.classList.contains('m');
  const avatar=(id,big='')=>fdr(id)||room?.other?.uid===id&&room.other.fdr?'<i class="tradeFace '+big+'" '+lrFdr.ring(big?90:50)+'>'+lrFdr.pic(face(id))+'</i>':'<i class="tradeFace '+big+'" style="'+face(id)+'"></i>';
  const myPic=()=>{try{return G.userPfp?.()||JSON.parse(localStorage.getItem('lrplay:pfp'))}catch{return null}};
  const myFace=()=>lrFdr.on()?'<i class="tradeFace" '+lrFdr.ring(50)+'>'+lrFdr.pic(self.lrMe?.().pic||'')+'</i>':'<i class="tradeFace" style="'+(self.lrMe?.().pic||'')+'"></i>';
  // The profile monster standing on its mat. One without a cut-out shows its art, faded at the edges.
  const monster=id=>!id?'':CUTS.has(+id)?'<img class="mon" src="assets/cut/'+ +id+'.webp" alt="">':'<i class="mon soft" style="'+(G.pfp?.style(id)||'')+'"></i>';
  const mat=mine=>{
    const m=matOf(mine?G.myBoard?.():room.other.board);
    return {style:'--e:'+m.e+';'+m.bg,mon:monster(mine?myPic():pic(room.other.uid))};
  };
  const dlg=document.createElement('div'),route=document.createElement('section');
  dlg.id=practiceMode?'practiceTrade':'tradeRoom';
  dlg.className='lrTrade';
  route.id='s-trade';route.className='screen';
  route.setAttribute('aria-label','Trade cards');
  route.innerHTML='<div class="menubg"></div>';
  route.append(dlg);
  let from,priorFriends,dispose,invite;
  function dismissInvite(){
    clearTimeout(invite?.timer);invite?.remove();invite=null;
    removeEventListener('lr:show',checkInvite);
  }
  function checkInvite(){
    if(['duel','load','trade'].includes(G.cur()))dismissInvite();
  }
  // An incoming invite must not navigate away from a deck, pack or run.
  function offerInvite(m){
    dismissInvite();
    if(['duel','load','trade'].includes(G.cur()))return;
    const banner=invite=document.createElement('aside');
    banner.className='lrTradeInvite';banner.setAttribute('aria-label','Trade invitation');
    banner.innerHTML='<b>'+esc(m.other.name)+' wants to trade</b>'+btn('decline','Not now')+btn('accept','Join trade',true);
    banner.onclick=async e=>{
      const op=e.target.closest('button')?.dataset.op;
      if(!op||banner!==invite)return;
      dismissInvite();
      if(op==='decline')return send({t:'trade',op:'leave',id:m.id,revision:m.revision});
      await receive(m,true);
      if(room===m)start('accept');
    };
    banner.timer=setTimeout(dismissInvite,Math.max(0,m.until-Date.now()));
    addEventListener('lr:show',checkInvite);
    G.stage.append(banner);G.S?.play('nav');
  }
  const retained=new Map();
  function bindFaces(){
    const hero=dlg.querySelector('.tradeInspect .lc-face');
    if(hero){
      const {scan,r,sl}=info(detail.slice(detail.indexOf(':')+1));
      if(r&&!sl)hand(hero,{scan,r});
    }
    if(history){
      const cleanup=new Map();
      for(const receipt of dlg.querySelectorAll('details')){
        const toggle=()=>{
          if(receipt.open&&!cleanup.has(receipt))cleanup.set(receipt,finishGrid(receipt,retained));
          if(!receipt.open){cleanup.get(receipt)?.();cleanup.delete(receipt)}
        };
        receipt.ontoggle=toggle;toggle();
      }
      dispose=()=>{
        for(const receipt of dlg.querySelectorAll('details'))receipt.ontoggle=null;
        for(const stop of cleanup.values())stop();
      };
    }else dispose=finishGrid(dlg.querySelector('.lc-inner'),retained);
  }
  const trading=()=>!offline&&['edit','review','paused'].includes(room?.phase);
  function goBack(){
    if(detail||leaving)return back();
    if(swap)return endSwap();
    if(trading()){leaving=true;return draw()}
    if(history)return practiceMode?close():open();
    leave();
  }
  function escape(e){
    if(e.key==='Escape'&&G.cur()==='trade'&&!document.querySelector('dialog[open],.veil')){
      e.preventDefault();e.stopImmediatePropagation();if(!closeFilter?.())goBack();
    }
  }
  // Home, a bottom tab, Packs and Settings ask first during a trade, the same as Leave.
  function guard(e){
    if(passing||G.cur()!=='trade'||!trading())return;
    const b=e.target.closest?.('#mTabs [data-tab],.lrTrade .tbar :is([data-tb=packs],[data-tb=set])');
    if(!b)return;
    e.preventDefault();e.stopImmediatePropagation();
    going=b.dataset.tab?'#mTabs [data-tab="'+b.dataset.tab+'"]':'.lrTrade .tbar [data-tb="'+b.dataset.tb+'"]';
    detail='';leaving=true;draw();
  }
  function departed(e){
    if(e.detail==='trade')return;
    if(room?.phase&&room.phase!=='settling'&&!offline)send({t:'trade',op:'leave',id:room.id,revision:room.revision});
    closeFilter?.();closeFilter=null;
    dispose?.();dispose=null;retained.clear();reset();
    route.remove();dlg.replaceChildren();
    removeEventListener('lr:show',departed);
    removeEventListener('keydown',escape,true);
    removeEventListener('click',guard,true);
    delete G.friends.tradeBack;
  }
  function enter(){
    if(route.isConnected)return;
    from=G.cur();priorFriends=G.friends.backTo;
    G.stage.append(route);G.friends.tradeBack=goBack;
    addEventListener('lr:show',departed);
    addEventListener('keydown',escape,true);
    addEventListener('click',guard,true);
    G.show('trade');
  }
  let closeFilter,room,state,keys=[],amounts={},query='',book=null,theirs=false,detail='',notice='',timer,status='',reviewAt=0,history=null,loading=false;

  let offline=false, generation=0, origin='', leaving=false, shown='', change='', expanded=[], compact=true,eligible=null,reviewed=false;
  let going='',passing=false,finding=false,swap=0,kind='cards',rar=-1;   // swap: the timer while the cards cross over
  function back(){
    detail=going='';leaving=false;draw();
  }
  function inspect(action){
    expanded=Array.from(dlg.querySelectorAll('details[open]'),d=>d.dataset.receipt);
    detail=action;
  }
  function transmit(op,extra={}){
    if(!send({t:'trade',v:2,op,id:room?.id,revision:room?.revision,...extra})){
      offline=!!room?.phase;notice='Connection lost. Reconnecting…';draw();
    }
  }
  async function inventory(){
    const token=generation,{s,decks}=await refresh();
    if(token!==generation)return;
    state=s;amounts={};
    // Ignore decks without this card instead of rescanning every deck per rarity.
    const used=new Map();
    for(const d of decks){
      for(const id of new Set([...(d.main||[]),...(d.extra||[]),...(d.side||[])].map(canonical))){
        if(!used.has(id))used.set(id,[]);
        used.get(id).push(d);
      }
    }
    for(const k of Object.keys(s.owned)){
      const [scan,r]=k.split('.').map(Number);
      if(!r&&scan===artBase(scan))continue;
      const n=Math.min(tradeLimit(s,k,used.get(artBase(scan))||[]),(s.real||s.owned)[k]-(s.bound?.owned[k]||0));
      if(n>0)amounts[k]=n;
    }
    keys=Object.keys(amounts).map(k=>[k,info(k).name]).sort((a,b)=>a[1].localeCompare(b[1])).map(x=>x[0]);
    // Open on the first binder with something to trade.
    if(book===null)book=(s.volumes||[]).findIndex(v=>v.cards.some(k=>amounts[k]));
  }
  function reset(){
    generation++;loading=offline=leaving=finding=false;compact=true;clearTimeout(swap);swap=0;expanded=[];origin=shown=change=going='';kind='cards';rar=-1;eligible=null;clearTimeout(timer);room=null;detail=query=notice='';history=null;book=null;theirs=false;keys=[];amounts={};state=null;pockets.clear();pages.find('');   // last: it redraws the open binder, now empty
  }
  function close(){
    dismissInvite();
    if(!route.isConnected)return reset();
    const dest=from==='cards'?'coll':from;
    self.lrBack(dest||'title');
    if(from==='friends')G.friends.backTo=priorFriends;
  }
  function leave(){
    if(offline)return close();
    if(room?.phase==='settling')return;
    close();
  }
  function lobby(){
    if(history)return '<div class="past"><h2>Recent trades</h2><p>Your last 30 trades. Open one to check the cards or report a problem.</p>'+history.map(r=>'<details data-receipt="'+esc(r.id)+'" '+(expanded.includes(r.id)?'open':'')+'><summary>'+esc(r.name)+' · '+esc(r.date)+' UTC</summary><div class="gone">'+review('You gave',r.gave)+review('You got',r.got)+'</div><small>'+esc(r.id)+'</small>'+btn('report:'+r.id,'Report trade')+'</details>').join('')+(history.length?'':'<p>No trades yet.</p>')+btn('home','Back')+'</div>';
    const order={on:0,duel:1,off:2},people=friends().map(p=>({...p,s:p.s||'on'})).sort((a,b)=>order[a.s]-order[b.s]),on=people.filter(p=>p.s==='on').length;
    const state={on:'Online',duel:'In a duel',off:'Offline'};
    const left='<p class="hint">'+esc(status||'Checking today’s trades…')+'</p>',past=btn('history',ico('history')+'Trade history');
    // Phones: one panel on top holds the binder, the trades left and Trade history; the friends follow.
    return (phone()?hero(signed()?left+past:''):'')+'<div class="friendBox">'+(signed()?'<div class="friendTop"><b>Friends <em>'+on+' online</em></b>'+(phone()?'</div>':past+'</div>'+left)+
      people.map(p=>'<div class="row seat '+p.s+'" style="--e:'+(p.e||'#d9cbb4')+'">'+(p.pfp?'<i class="art" style="'+rowArt(p.pfp)+'"></i>':'')+'<span class="who">'+avatar(p.id)+'<b class="lvl">'+(p.level||1)+'</b></span><div><b>'+lrFdr.name(p,esc(p.name))+'</b><small class="stt">'+state[p.s]+'</small></div>'+
        (p.s==='on'?btn('invite:'+p.id,phone()?'Invite':'Invite to trade',true,loading||eligible===false):'')+'</div>').join('')+
      (!people.length?'<p>Add friends to trade with them.</p>':!on?'<p>No friends online right now.</p>':''):'<p class="alone">Sign in to trade with friends.</p>')+'</div>';
  }
  // A friend's picture across their whole row: the art itself, or the art box of the card scan.
  const rowArt=id=>G.pfp?.crop?.(id)?'background-image:url(assets/art/'+ +id+'.webp);background-size:cover;background-position:50% 32%':(G.pfp?.style(id)||'')+';background-size:131% auto;background-position:50% 35%';
  // The menus' monster background (js/skin.js draws it for the screens in index.html): show the same one here.
  function backdrop(){
    const mine=route.querySelector('.menubg'),from=document.querySelector('#s-friends .menubg .xbg')||document.querySelector('.menubg .xbg'),old=mine.querySelector('.xbg');
    if(from&&old?.dataset.ids!==from.dataset.ids){old?.remove();mine.append(from.cloneNode(true))}
  }
  function hero(more=''){
    // The front of a binder with your profile monster and your three rarest cards on it.
    let mine=[];try{mine=best(Object.keys(state?.owned||window.lrCards?.peek?.()?.owned||{}).filter(k=>pool.get(artBase(+k.split('.')[0])))).slice(0,3)}catch{}
    if(mine.length===3)mine=[mine[1],mine[0],mine[2]];
    return '<div class="hero"><div class="front"><div class="art">'+monster(myPic())+'</div><div class="fan">'+mine.map((k,i)=>'<span style="--k:'+(i-(mine.length-1)/2)+'">'+scanFace(info(k).scan,info(k).r)+'</span>').join('')+'</div><u></u><u></u></div><div class="say"><h2>Choose a friend</h2>'+(phone()?more:'<p>You choose which cards they can see.</p>')+'</div></div>';
  }
  function review(title,lines,check=false){
    const m=check?mat(check===true):null;
    return '<section'+(m?' class="mat '+(check===true?'mine':'theirs')+(lines.length>5?' lots':'')+'" style="'+m.style+'"':'')+'>'+(m?m.mon:'')+'<div class="nm">'+(m?check===true?myFace():avatar(room.other.uid):'')+'<h3>'+title+' <span class="n">'+lines.reduce((n,x)=>n+x[1],0)+'</span></h3>'+
      (check==='new'&&room.other.confirmed===room.revision?'<small class="ready">'+ico('check')+'Confirmed</small>':'')+(check===true?btn('layout',compact?'List view':'Card view'):'')+'</div>'+
      '<div class="lines">'+lines.map(([k,n])=>'<div class="line">'+tile(k,n,'inspect')+(check===true&&n===(state?.real||state?.owned)?.[k]?'<small class="last">Last copy</small>':check==='new'&&state&&(sleeve(k)||!(state.real||state.owned)[k])?'<small class="new">New</small>':'')+'</div>').join('')+'</div>'+(check===true&&lines.some(([k])=>sleeve(k))?'<p class="bye">'+(lines.filter(([k])=>sleeve(k)).length>1?'You won’t have these sleeves anymore.':'You won’t have this sleeve anymore.')+'</p>':'')+'</section>';
  }
  function offer(side,mine){
    const n=side.offer.length,m=mat(mine),name=mine?'You':lrFdr.name(room.other,esc(room.other.name));
    return '<section class="box mat '+(mine?'mine':'theirs')+(side.ready?' rdy':'')+' n'+n+'" style="'+m.style+';--count:'+n+'">'+m.mon+'<div class="nm">'+(mine?myFace():avatar(room.other.uid))+'<b>'+name+'</b><span class="n">'+total(side)+'/9</span>'+(side.ready?'<small class="ready">'+ico('check')+'<span>Ready</span></small>':'')+'</div><div class="rail">'+
      side.offer.map(([k,q],i)=>slot(k,q,mine?'mine':'inspect',i)).join('')+
      (mine&&!side.ready&&total(side)<9?'<button class="slot add" data-op="own" aria-label="Choose a card to offer">'+ico('plus')+'</button>':'')+(n?'':'<p>'+(mine?'Tap a card to offer it.':'No cards offered yet.')+'</p>')+'</div></section>';
  }
  // The same binder as in Cards: its color, its pockets, its page turn.
  const pockets=new Map(),flags=side=>new Set(side.offer.map(x=>x[0]));
  const slv=()=>kind==='sleeves';
  const has=(side,k)=>[side.sl,side.kept].some(l=>l?.includes(sleeve(k)));
  const sleeves=()=>(theirs?room.other.sl||[]:[...(room.me.sl||[]),...(room.me.kept||[])]).map(id=>'s:'+id).filter(k=>rar<0||info(k).r===rar)
    .sort((a,b)=>info(b).r-info(a).r||info(a).name.localeCompare(info(b).name));
  const cards=()=>slv()?sleeves():theirs?room.other.shared:book<0?keys:state?.volumes[book]?.cards||[];
  const pages=album({state:{},info,esc,view:{
      attr(k){
        const {name,tag,sl}=info(k),can=sl?room.other.v>=2&&!has(theirs?room.me:room.other,k)&&(theirs||room.me.sl.includes(sl)):theirs||amounts[k];
        return 'data-op="'+(theirs?'request':'mine')+':'+k+'" title="'+esc(name)+' · '+tag+'" aria-label="'+esc(name)+', '+tag+(theirs||sl?'':', '+(can||'none')+' to trade')+'"'+(can?'':' disabled');
      },
      tag(k){
        const n=amounts[k];
        if(flags(theirs?room.other:room.me).has(k))return '<em class="set">Offered</em>';
        if((theirs?room.me:room.other).requests.includes(k))return '<em class="set">Requested</em>';
        if(sleeve(k))return has(theirs?room.me:room.other,k)?'<em class="set own">'+(theirs?'Owned':'They own it')+'</em>':theirs?'':!room.me.sl.includes(sleeve(k))?'<em class="set own">Account only</em>':equipped('sleeve')===sleeve(k)?'<em class="set use">In use</em>':'';
        return theirs?'':!n?'<em>'+(keptCopies(state,k)>=(state.real||state.owned)[k]?'Protected':state.bound?.owned[k]?'Account only':'In use')+'</em>':n>1?'<em>×'+n+'</em>':'';
      }},
    shelf:{colors:palette,active:()=>({cards:cards(),color:(theirs?room.other.color:book<0?0:state?.volumes[book]?.color)||0})},
    face:k=>sleeve(k)?'<span class="lc-scan slv r'+info(k).r+'"><img draggable="false" src="'+sleeveUrl(sleeve(k))+'" alt=""></span>':'<span class="lc-scan" data-card="'+k+'"><img draggable="false" src="img/'+info(k).scan+'.webp" alt=""></span>',
    paint:root=>root.querySelectorAll('.lc-scan').forEach(el=>{
      const k=el.dataset.card;if(!k)return;
      const prior=pockets.get(k);
      if(prior?.querySelector('.studyPrint')){el.replaceWith(prior);pockets.delete(k);return}
      const c=info(k);if(c.r)hand(el,c);
    })});
  function says(){
    const {me,other}=room,name=other.name;
    if(notice)return notice;
    // Phones have little room: only news from the other side.
    if(phone()&&!practiceMode)return change.startsWith('You ')&&!change.includes('reset')?'':change;
    if(phone()&&total(me))return change.startsWith('You ')?'':change;
    if(me.ready)return change||'Waiting for '+name+' to press Ready.';
    if(other.ready)return name+' is ready. Check both offers, then press Ready.';
    if(change)return change+'.';
    if(!total(me))return practiceMode?'Tap a card to offer it. No real cards move.':'Tap a card to offer it. Only the cards you offer or share can be seen.';
    return total(other)?'Check both offers, then press Ready.':'Waiting for '+name+' to offer a card.';
  }
  function actions(){
    const {me,other}=room,both=total(me)&&total(other);
    return '<div class="tradeActions"><p>'+esc(says())+'</p>'+(practiceMode?btn('sample',total(me)===9?'Clear my offer':'Try nine for nine'):'')+
      (phone()&&dlgBook()?'<button data-op="page:-1" class="turn" aria-label="Previous page">'+ico('back')+'</button><button data-op="page:1" class="turn" aria-label="Next page">'+ico('next')+'</button>':'')+
      (me.ready?'<button data-op="edit" class="go">Ready · Undo</button>':btn('ready',both?'Ready':'Waiting for both offers',true,!both))+'</div>';
  }
  const dlgBook=()=>slv()?room.other.v>=2&&(rar>=0||cards().length):!theirs||room.other.shared.length;
  function table(){
    const {me,other}=room,k=other.requests[0],more=other.requests.length-1,name=esc(other.name);
    const ask=k?'<div class="ask"><button data-op="mine:'+k+'" aria-label="View '+esc(info(k).name)+'"><img src="'+(sleeve(k)?sleeveUrl(sleeve(k)):'img/t/'+k.split('.')[0]+'.webp')+'" alt=""></button><b>'+name+' wants '+esc(info(k).name)+(more>0?' <small>+'+more+' more</small>':'')+'</b>'+
        btn('give:'+k,'Offer',true,me.ready||total(me)>=9||(sleeve(k)?!me.sl?.includes(sleeve(k)):!amounts[k])||(me.offer.find(x=>x[0]===k)?.[1]||0)>=(sleeve(k)?1:amounts[k]))+'<button class="flat" data-op="dismiss:'+k+'" aria-label="Dismiss request">'+ico('x')+'</button></div>':'';
    const swit='<span class="kinds" role="group" aria-label="Cards or sleeves">'+btn('kind:cards','Cards',!slv())+btn('kind:sleeves','Sleeves',slv())+'</span>';
    const icon=(op,label,off)=>'<button type="button" data-op="'+op+'" class="shareKey" title="'+label+'" aria-label="'+label+'"'+(off?' disabled':'')+'>'+ico('book')+'</button>';
    const shut=!slv()?'<h3>No binder shared</h3><p>'+name+' can share a binder or offer cards.</p>':other.v>=2?'<h3>No sleeves yet</h3><p>'+(theirs?name+' has no sleeves to trade.':'Sleeves you buy or win show here.')+'</p>':'<h3>Not ready for sleeves</h3><p>'+name+' has to refresh the game to trade sleeves.</p>';
    return '<div class="table"><div class="desk">'+offer(other,false)+medal+offer(me,true)+ask+
      (phone()?'':actions())+'</div>'+
      '<div class="library"><nav>'+btn('own','My collection',!theirs)+btn('their','<span>'+name+'’s collection</span>',theirs)+'</nav>'+
      (!dlgBook()?'<div class="folio"><div class="row only">'+swit+'</div><div class="closed">'+shut+'</div></div>':
      '<div class="folio'+(finding||query?' finding':'')+'"><div class="row">'+swit+(theirs&&!slv()?'<b class="bookName">'+esc(other.book||'Shared cards')+'</b><small class="pill">Shared</small>':'<div class="finishFilter"></div>')+
      '<button class="findKey'+(finding||query?' on':'')+'" data-op="find" aria-label="Search '+kind+'">'+ico('search')+'</button>'+
      (theirs||slv()?'':me.book?icon('hide','Stop sharing this binder'):icon('share','Share this binder with '+name,book<0))+'</div>'+
      '<label class="find">'+ico('search')+'<input type="search" autocomplete="off" placeholder="'+(slv()?'Search sleeves':'Search name, rarity or art')+'" aria-label="Search '+kind+'" value="'+esc(query)+'"></label>'+pages.html()+'</div>')+'</div></div>';
  }
  // Both confirmed: the cards cross over in the light, then the reveal. A tap skips it.
  function swapping(){
    const {me,other}=room,fly=(side,way)=>side.offer.map(([k],i)=>'<span class="fly '+way+'" style="--i:'+i+';--at:'+(side.offer.length>1?i/(side.offer.length-1)-.5:0)+'">'+faceOf(k)+'</span>').join('');
    return '<div class="swap" data-op="skip" aria-label="Trading"><i class="beams"></i><div class="side give">'+monster(myPic())+'</div><div class="side get">'+monster(pic(other.uid))+'</div><i class="sun"></i>'+fly(me,'give')+fly(other,'get')+'</div>';
  }
  function endSwap(){
    if(!swap)return;
    clearTimeout(swap);swap=0;origin='swap';draw();
  }
  function reveal(){
    const {other}=room,n=new Map(other.offer),[top,...rest]=best(n.keys()),t=info(top),fresh=k=>!practiceMode&&state&&(sleeve(k)||state.owned[k]===n.get(k)),slvs=other.offer.some(([k])=>sleeve(k)),only=other.offer.every(([k])=>sleeve(k)),where=only?'in your Collection, under Sleeves':slvs?'in All cards and Sleeves':'in All cards',half=Math.ceil(rest.length/2);
    const stars=Array.from({length:phone()?26:46},(_,i)=>'<i style="left:'+(i*197%1000)/10+'%;top:'+(i*131%800)/10+'%;--z:'+(2+i%4)+'px;opacity:'+(.3+i%5*.14)+'"></i>').join('');
    return '<div class="reveal'+(rest.length>4?' lots':'')+'"><i class="beams"></i><i class="glow"></i><div class="stars">'+stars+'</div><h2>You got '+count(other.offer)+'</h2><div class="got">'+
      slot(top,n.get(top),'inspect',0).replace('slot full','slot full top').replace('img/t/','img/')+
      rest.map((k,i)=>slot(k,n.get(k),'inspect',i+1,'--s:'+(i%2?1:-1)+';--p:'+(i>>1)+';--half:'+half)).join('')+'</div>'+
      '<div class="topName r'+t.r+'"><b>'+esc(t.name)+'</b><small>'+t.tag+(fresh(top)?' <em>· New to your collection</em>':'')+'</small></div>'+
      '<p>'+(phone()?(practiceMode?'Practice only, your cards are unchanged. <button class="link" data-op="history">Trade history</button>':'It’s all '+where+' and <button class="link" data-op="history">Trade history</button>.')+'</p>':(practiceMode?'Practice only. Your collection is unchanged. See it in ':'Traded with '+esc(other.name)+'. They’re '+where+', and the receipt is in ')+'<button class="link" data-op="history">Trade history</button>.</p>')+
      '<div class="keys">'+btn('again','Trade again')+(practiceMode?'':btn(only?'mysleeves':'mycards',only?'See your sleeves':'View in my cards',true))+btn('close','Done',practiceMode)+'</div></div>';
  }
  function view(){
    const cut=detail.indexOf(':'),action=detail.slice(0,cut),k=detail.slice(cut+1),{sl,r,name,tag}=info(k),most=sl?+!!room?.me.sl?.includes(sl):amounts[k],mine=action==='mine',ask=action==='request'&&!!room;
    const n=room?.me.offer.find(x=>x[0]===k)?.[1]||0;
    const x='<button class="flat" data-op="return" aria-label="Close">'+ico('x')+'</button>';
    return '<div class="tradeInspect r'+r+'"><div class="row"><small class="whose">'+(ask?esc(room.other.name)+'’s ':mine?'Your ':'')+(sl?'sleeve':'card')+'</small>'+x+'</div>'+faceOf(k,true)+'<h2>'+esc(name)+'</h2><small>'+tag+'</small><p>'+(sl?(mine&&room?.phase==='edit'?'You only have one. Trade it and you won’t have it anymore.':ask?'It goes in your Collection.':''):state?'You own '+(state.owned[k]||0):'')+(!sl&&room?.phase==='edit'?' · '+(mine?n:room.other.offer.find(x=>x[0]===k)?.[1]||0)+' offered':'')+'</p>'+
      (room?.phase==='edit'&&!room.me.ready&&(mine||ask)?'<div class="row">'+(mine?(n?btn('minus:'+k,sl?'Remove from offer':'Remove one'):'')+(sl&&n?'':btn('plus:'+k,total(room.me)>=9?'Offer full':n>=most?'All offered':n?'Add another':'Add to offer',true,n>=most||total(room.me)>=9)):btn('ask:'+k,room.me.requests.includes(k)?'Withdraw request':sl?'Request sleeve':'Request card',true))+'</div>':'')+'</div>';
  }
  function draw(){
    closeFilter?.();closeFilter=null;
    dispose?.();dispose=null;
    for(const el of dlg.querySelectorAll('.library .album .lc-scan[data-card]'))pockets.set(el.dataset.card,el);
    pages.dispose();
    const old=dlg.querySelector('main')?.scrollTop||0;
    const focus=dlg.querySelector('input:focus')?.selectionStart;
    let body='',footer='';
    const title=room?esc(room.other.name):'',wait=(h,p='',keys='')=>'<div class="center">'+avatar(room.other.uid,'big')+'<h2>'+h+'</h2>'+(p?'<p>'+p+'</p>':'')+(keys?'<div class="keys">'+keys+'</div>':'')+'</div>';
    if(offline&&room?.phase){
      body=wait('Connection lost','Waiting to reconnect. Check both offers again when you return. If the trade finished, it’s in Trade history.');
    }else if(!room)body=lobby();
    else{
      const {phase,me,other,end,invited}=room;
      if(end==='complete')body=swap?swapping():reveal();
      else if(end)body=wait(esc(end),/^Trade (canceled|closed|expired)/.test(end)?'No cards moved.':'',btn('history','Trade history')+btn('close','Done',true));
      else if(phase==='invite')body=wait(invited?title+' wants to trade':'Waiting for '+title+'…',invited?'You choose which cards they can see. Nothing is traded until you both confirm.':'They have a minute to join.',
          btn('close',invited?'Decline':'Cancel invite')+(invited?btn('accept','Join trade',true,loading):''));
      else if(phase==='settling')body=wait('Trading…','Saving both collections.');
      else if(phase==='paused')body=wait('Reconnecting…','Waiting for both players. Your offers are kept.');
      else if(!state)body=wait('Loading your cards…');
      else if(phase==='review'){
        body='<div class="compare '+(compact?'compact':'')+'">'+review('You give',me.offer,true)+medal+review('You get from '+title,other.offer,'new')+'</div>';
        footer='<div class="tradeActions"><p>Nothing is traded until you both confirm.</p>'+btn('edit','Change offer')+'<button data-op="confirm" class="go" '+(me.confirmed===room.revision?'disabled':'')+'>'+(me.confirmed===room.revision?'Waiting for '+title+'…':'Confirm trade')+'</button></div>';
      }else{
        body=table();
        if(phone())footer=actions();
      }
    }
    const screen=offline?'offline':swap?'swap':room?.end==='complete'?'complete':room?.end?'ended':room?.phase||(history?'history':'lobby');
    const live=room?.phase&&room.phase!=='invite',sheet=detail?view():leaving&&trading()?'<div class="tradeInspect"><h2>Leave this trade?</h2><p>Both offers will be cleared. You keep your cards.</p><div class="row">'+btn('stay','Stay')+btn('exit','Leave trade',true)+'</div></div>':'';
    dlg.dataset.phase=screen;
    const leaveKey=live&&room.phase!=='settling'?'<button type="button" class="tbk lv" data-op="return">Leave</button>':'';
    const heading={history:'Trade history',edit:'Trade',paused:'Trade',offline:'Trade',ended:'Trade',review:'Review trade',settling:'Trading',swap:'Trading',complete:practiceMode?'Practice complete':'Trade complete'}[screen]||'Trade cards';
    const head='<header>'+self.lrBar({title:screen==='lobby'||screen==='history'?'Collection':heading,sub:screen==='lobby'||screen==='history'?heading:'',back:'data-op="return"',home:'data-op="title"',mid:leaveKey,key:leaveKey||'tickets'})+'</header>';
    const inTable=screen==='edit'&&state;
    self.lrCollSide?.(route,screen==='lobby'||screen==='history'?'trade':null);   // computers: Collection's menu beside the page
    backdrop();
    dlg.innerHTML=(sheet?'<div class="shade'+(shown===(detail||'leave')?'':' in')+'"><div class="sheet" role="dialog" aria-modal="true" aria-label="'+(detail?'Card':'Leave this trade?')+'"><i class="grab"></i>'+sheet+'</div></div>':'')+
      '<div class="lc-inner"'+(sheet?' inert':'')+'>'+(screen==='lobby'&&!phone()?hero():'')+head+'<main>'+body+'</main><footer aria-live="polite">'+(notice&&!inTable?'<span>'+esc(notice)+'</span>':'')+footer+'</footer></div>';
    shown=sheet?detail||'leave':'';
    enter();
    const panel=dlg.querySelector('.sheet');
    if(panel&&phone())G.sheetSwipe?.(panel,back);
    const filter=dlg.querySelector('.finishFilter');
    if(filter){
      if(slv())closeFilter=marketFilter(filter,'trade-rarity','Choose a rarity',[[-1,'All rarities'],...RAR.map((n,i)=>[i,n]).reverse()],rar,v=>{
        rar=v;pages.find(query);draw();
        dlg.querySelector('[role=combobox]')?.focus({preventScroll:true});
      });
      const options=[[-1,'All cards you can trade'],...(state.volumes||[]).map((b,i)=>[i,b.name])];
      if(!slv())closeFilter=marketFilter(filter,'trade-book','Select binder',options,book,v=>{
        book=v;pages.find(query='');draw();
        dlg.querySelector('[role=combobox]')?.focus({preventScroll:true});
      });
    }
    const open=dlg.querySelector('.album');
    if(open){
      pages.mount(open);
      // The phone's page keys sit beside Ready and follow the binder's own.
      const keys=dlg.querySelectorAll('.turn');
      if(keys.length){
        const same=()=>open.querySelectorAll('[data-turn]').forEach((b,i)=>keys[i].disabled=b.disabled);
        new MutationObserver(same).observe(open.querySelector('.pagebar'),{subtree:true,attributes:true,attributeFilter:['disabled']});same();
      }
    }
    pockets.clear();
    bindFaces();
    if(origin&&origin!==screen&&!still())
      dlg.querySelector('main').animate([{opacity:.6,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:180,easing:'ease-out'});
    const field=dlg.querySelector('input');
    if(field&&focus!=null){field.focus({preventScroll:true});field.setSelectionRange(focus,focus)}
    dlg.querySelector('main').scrollTop=screen===origin?old:0;
    origin=screen;
    const main=dlg.querySelector('main'),confirm=dlg.querySelector('[data-op=confirm]');
    if(confirm&&!confirm.disabled&&!reviewed){
      // Phones scroll the page; on the web each side scrolls its own list.
      const lists=[...main.querySelectorAll('.compare .lines')].map(el=>[phone()?main:el,el.lastElementChild]);
      const check=()=>{
        if(!main.isConnected)return;   // a late scroll on the view just replaced measures 0 and would skip the review
        if(lists.every(([box,el])=>el.getBoundingClientRect().bottom<=box.getBoundingClientRect().bottom+2)){
          reviewed=true;confirm.dataset.op='confirm';confirm.textContent='Confirm trade';
          for(const [box] of lists)box.onscroll=null;
        }else{confirm.dataset.op='see';confirm.textContent='See all cards'}
      };
      for(const [box] of lists)box.onscroll=check;
      check();
    }
  }
  // One plain line for the last thing that happened at the table.
  function whatChanged(was,now){
    for(const [side,who] of [['other',now.other.name],['me','You']]){
      const a=was[side],b=now[side],count=new Map(a.offer),undone=(was.me.ready&&!now.me.ready)||(was.other.ready&&!now.other.ready)?' · Ready reset':'';
      for(const [k,n] of b.offer){if(n>(count.get(k)||0))return who+' added '+info(k).name+undone;if(n<count.get(k))return who+' removed '+info(k).name+undone;count.delete(k)}
      if(count.size)return who+' removed '+info([...count.keys()][0]).name+undone;
      if((a.book||'')!==(b.book||''))return who+(b.book?' shared a binder':' closed a binder');
      const ask=b.requests.find(k=>!a.requests.includes(k));
      if(ask)return who+' requested '+info(ask).name;
      if(b.ready&&!a.ready&&side==='other')return who+' is ready';
    }
    return '';
  }
  async function receive(m,joined=false){
    if(m.end||m.empty)dismissInvite();
    if(!joined&&!route.isConnected&&m.phase==='invite'&&m.invited)return offerInvite(m);
    if(m.error){if(!route.isConnected&&!room)return;notice=m.error;loading=false;return draw()}
    if(m.empty){
      if(room?.phase){
        reset();notice='Room closed. Check your trade history.';draw();
        refresh().catch(()=>{});
        transmit('history');
      }else if(route.isConnected&&!room&&!history)transmit('status');
      return;
    }
    if(m.status){eligible=!m.status.error;status=m.status.error||(5-m.status.used)+' trade'+(m.status.used===4?'':'s')+' left today';if(route.isConnected&&!room)draw();return}
    if(m.history){if(route.isConnected&&!room){history=m.history;notice='';draw()}return}
    if(!m.id)return;
    offline=false;
    if(!route.isConnected&&(m.end||G.cur()==='duel')){
      if(m.end==='complete')refresh().catch(()=>{});
      return;
    }
    if(room?.id!==m.id)reset();
    const wasLive=route.isConnected&&['review','settling'].includes(room?.phase);
    if(m.phase==='review'&&(room?.phase!=='review'||room.revision!==m.revision)){reviewed=false;reviewAt=performance.now();compact=true}
    if(m.phase!==room?.phase||m.end){detail=going='';leaving=false}
    if(room?.phase==='edit'&&m.phase==='edit')change=whatChanged(room,m)||change;else change='';
    if(m.phase==='paused')state=null;
    if(m.phase==='review'&&detail&&m.revision!==room?.revision)detail='';
    room=m;loading=false;notice='';clearTimeout(timer);
    if(m.until)timer=setTimeout(()=>transmit('resume'),Math.max(3000,m.until-Date.now()+150));
    if(m.end==='complete'||m.end?.startsWith('Could not verify')||['edit','review'].includes(m.phase)&&!state){   // review too: a reload there never asked for the cards (2027-01-01)
      try{await inventory()}catch{notice='Could not sync. Reopen Cards to refresh.'}
    }
    if(room!==m)return;
    if(m.end==='complete'&&wasLive&&!still()&&!document.hidden){clearTimeout(swap);swap=setTimeout(endSwap,2150)}
    draw();
  }
  async function open(to){
    if(room?.phase)return draw();
    reset();status='';draw();
    if(!signed())return;
    if(to)return start('invite',to);
    transmit('status');
  }
  async function start(op,to){
    if(loading)return;
    const token=generation;loading=true;draw();
    try{await inventory();if(token===generation&&route.isConnected)transmit(op,{to})}
    catch{if(token===generation)notice='Open Cards to sync before trading.'}
    finally{if(token===generation){loading=false;if(route.isConnected)draw()}}
  }

  dlg.oninput=e=>{
    query=e.target.value;pages.find(query);
  };
  dlg.onclick=async e=>{
    if(e.target.classList.contains('shade'))return back();
    const b=e.target.closest('[data-op]');if(!b||b.disabled)return;
    const cut=b.dataset.op.indexOf(':'),op=cut<0?b.dataset.op:b.dataset.op.slice(0,cut),k=cut<0?undefined:b.dataset.op.slice(cut+1);notice='';
    if(op==='return')return goBack();
    if(op==='title'){if(trading()){going='title';leaving=true;return draw()}return G.show('title')}
    if(op==='skip')return endSwap();
    if(op==='find'){finding=!(finding||query);if(!finding)pages.find(query='');draw();if(finding)dlg.querySelector('.find input')?.focus({preventScroll:true});return}
    if(op==='page')return dlg.querySelector('.album [data-turn="'+k+'"]')?.click();
    if(op==='kind'){if(k!==kind){kind=k;pages.find(query='');finding=false;draw()}return}
    if(op==='mysleeves'){G.show('coll');setTimeout(()=>G.stage.querySelector('#s-coll [data-k=sleeves]')?.click(),150);return}
    if(op==='mycards'){G.show('coll');setTimeout(()=>window.lrCards?.open('owned'),150);return}
    if(op==='stay')return back();
    if(op==='exit'){
      const to=going;going='';leaving=false;
      if(!to)return leave();
      if(to==='title')return G.show('title');
      draw();passing=true;
      try{document.querySelector(to)?.click()}finally{passing=false}
      return;
    }
    if(op==='sample'&&practiceMode)return transmit('sample');
    if(op==='see'){
      const main=dlg.querySelector('main');
      for(const box of phone()?[main]:main.querySelectorAll('.lines'))box.scrollBy({top:box.clientHeight*.85,behavior:still()?'instant':'smooth'});
      return;
    }
    if(op==='layout'){compact=!compact;origin='';draw();return}
    if(op==='report'&&practiceMode){notice='Practice only. Real reports include the trade ID.';return draw()}
    if(op==='report')return report(k);
    if(op==='close')return leave();
    if(op==='home')return practiceMode?close():open();
    if(op==='invite'||op==='again')return start('invite',k||room.other.uid);
    if(op==='accept')return start('accept');
    if(op==='history'){reset();notice='Loading trade history…';draw();return transmit('history')}
    if(op==='confirm'&&performance.now()-reviewAt<450){notice='Check both offers, then confirm.';return draw()}
    if(['mine','inspect','request'].includes(op))inspect(b.dataset.op);
    else if(op==='own'||op==='their'){
      theirs=op==='their';pages.find(query='');draw();
      return;
    }
    else{
      detail='';
      if(['plus','minus','give'].includes(op))return transmit('offer',{k,delta:op==='minus'?-1:1});
      if(op==='share'||op==='hide')return transmit('share',{index:op==='hide'?-1:book});
      transmit(op==='ask'?'request':op,{k});return;
    }
    draw();
  };
  dlg.onkeydown=e=>{e.stopPropagation();if(e.repeat)e.preventDefault()};
  return {open,receive,close,people(){if(route.isConnected&&!room&&!history&&!loading)draw()},offline(){if(room?.phase){offline=true;state=null;detail=notice='';draw()}}};
}
