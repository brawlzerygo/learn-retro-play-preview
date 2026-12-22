import {marketFilter} from './card-controls.js?v=878&b=1797930455';
import {finishGrid,hand} from './prints/finish.js?v=878&b=1797930455';
import {artBase,choices} from './card-art.js';
import {album} from './prints/album.js?v=878&b=1797930455';
import {palette} from './prints/shelf.js?v=878&b=1797930455';
import {tradeLimit} from './card-rewards.js?v=878&b=1797930455';
import {catalog,ranks,canonical} from './prints/pool.js?v=878&b=1797930455';

const css=document.createElement('link');
css.rel='stylesheet';css.href='css/trade-room.css?v=878&b=1797930455';document.head.append(css);
const pool=catalog(window.FORMATS,[]);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const btn=(a,t,active=false,disabled=false)=>'<button type="button" data-op="'+esc(a)+'" class="'+(active?'on':'')+'" '+(disabled?'disabled':'')+'>'+t+'</button>';
const ico=id=>'<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-'+id+'"/></svg>';
const total=side=>side.offer.reduce((n,x)=>n+x[1],0);
const info=k=>{
  const [scan,r]=k.split('.').map(Number),id=artBase(scan);
  return {scan,r,name:pool.get(id)?.name||String(id),tag:ranks[r]+(scan===id?'':' · Alt '+choices(id)?.indexOf(scan))};
};
const scanFace=(scan,r,full=false)=>'<span class="lc-face" data-finish="'+r+'"><img loading="'+(full?'eager':'lazy')+'" decoding="async" src="img/'+(full?'':'t/')+scan+'.webp" alt=""></span>';
function tile(k,n,action){
  const {scan,r,name,tag}=info(k);
  return '<button data-op="'+action+':'+k+'" class="swapCard r'+r+'" title="'+esc(name)+' · '+tag+'">'+scanFace(scan,r)+'<span><b>'+esc(name)+'</b><small>'+tag+(n>1?' ×'+n:'')+'</small></span></button>';
}
// A card on the table: the picture alone, in one of the offer's spots.
function slot(k,n,action){
  const {scan,r,name,tag}=info(k);
  return '<button data-op="'+action+':'+k+'" class="slot full r'+r+'" aria-label="'+esc(name)+' · '+tag+' ×'+n+'" title="'+esc(name)+' · '+tag+'">'+scanFace(scan,r)+(n>1?'<i>×'+n+'</i>':'')+'</button>';
}
export function createRoom({G,send,friends,signed,refresh,report,face=()=>'',practiceMode=false}){
  const phone=()=>G.stage.classList.contains('m');
  const avatar=(id,big='')=>'<i class="tradeFace '+big+'" style="'+face(id)+'"></i>';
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
      const [scan,r]=detail.split(':')[1].split('.').map(Number);
      if(r)hand(hero,{scan,r});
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
    }else dispose=finishGrid(dlg.querySelector('main'),retained);
  }
  const trading=()=>!offline&&['edit','review','paused'].includes(room?.phase);
  function goBack(){
    if(detail||leaving)return back();
    if(trading()){leaving=true;return draw()}
    if(history)return practiceMode?close():open();
    leave();
  }
  function escape(e){
    if(e.key==='Escape'&&G.cur()==='trade'&&!document.querySelector('dialog[open],.veil')){
      e.preventDefault();e.stopImmediatePropagation();if(!closeFilter?.())goBack();
    }
  }
  function departed(e){
    if(e.detail==='trade')return;
    if(room?.phase&&room.phase!=='settling'&&!offline)send({t:'trade',op:'leave',id:room.id,revision:room.revision});
    closeFilter?.();closeFilter=null;
    dispose?.();dispose=null;retained.clear();reset();
    route.remove();dlg.replaceChildren();
    removeEventListener('lr:show',departed);
    removeEventListener('keydown',escape,true);
    delete G.friends.tradeBack;
  }
  function enter(){
    if(route.isConnected)return;
    from=G.cur();priorFriends=G.friends.backTo;
    G.stage.append(route);G.friends.tradeBack=goBack;
    addEventListener('lr:show',departed);
    addEventListener('keydown',escape,true);
    G.show('trade');
  }
  let closeFilter,room,state,keys=[],amounts={},query='',book=null,theirs=false,detail='',notice='',timer,status='',reviewAt=0,history=null,loading=false;

  let offline=false, generation=0, origin='', leaving=false, shown='', change='', expanded=[], compact=false,eligible=null,reviewed=false,received=false;
  function back(){
    detail='';leaving=false;draw();
  }
  function inspect(action){
    expanded=Array.from(dlg.querySelectorAll('details[open]'),d=>d.dataset.receipt);
    detail=action;
  }
  function transmit(op,extra={}){
    if(!send({t:'trade',op,id:room?.id,revision:room?.revision,...extra})){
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
      const n=Math.min(tradeLimit(s,k,used.get(artBase(scan))||[]),s.owned[k]-(s.bound?.owned[k]||0));
      if(n>0)amounts[k]=n;
    }
    keys=Object.keys(amounts).map(k=>[k,info(k).name]).sort((a,b)=>a[1].localeCompare(b[1])).map(x=>x[0]);
    // Open on the first binder with something to trade.
    if(book===null)book=(s.volumes||[]).findIndex(v=>v.cards.some(k=>amounts[k]));
  }
  function reset(){
    generation++;loading=offline=compact=leaving=received=false;expanded=[];origin=shown=change='';eligible=null;clearTimeout(timer);room=null;detail=query=notice='';history=null;book=null;theirs=false;keys=[];amounts={};state=null;pockets.clear();pages.find('');   // last: it redraws the open binder, now empty
  }
  function close(){
    dismissInvite();
    if(!route.isConnected)return reset();
    const dest=from==='cards'?'coll':from;
    G.show(dest||'title');
    if(from==='friends')G.friends.backTo=priorFriends;
    if(from==='cards')window.lrCards.open();
  }
  function leave(){
    if(offline)return close();
    if(room?.phase==='settling')return;
    close();
  }
  const person=(id,name,state)=>'<div class="person">'+avatar(id)+'<div><b>'+esc(name)+'</b><small class="'+(state==='Reconnecting'?'away':'')+'">'+state+'</small></div></div>';
  function lobby(){
    if(history)return '<h2>Recent trades</h2><p>Last 30 trades. Open a receipt to check cards or report a problem.</p>'+history.map(r=>'<details data-receipt="'+esc(r.id)+'" '+(expanded.includes(r.id)?'open':'')+'><summary>'+esc(r.name)+' · '+esc(r.date)+' UTC</summary>'+review('You gave',r.gave)+review('You received',r.got)+'<small>'+esc(r.id)+'</small>'+btn('report:'+r.id,'Report trade')+'</details>').join('')+(history.length?'':'<p>No trades yet.</p>')+btn('home','Back');
    const people=friends();
    return '<div class="friendBox"><h2>Trade with a friend</h2><p>Invite a friend to a private trade. You choose which cards they see.</p>'+
      (signed()?'<p class="hint">'+esc(status||'Checking today’s trades…')+'</p>'+people.map(p=>'<div class="row">'+person(p.id,p.name,'Online')+btn('invite:'+p.id,'Invite to trade',true,loading||eligible===false)+'</div>').join('')+(!people.length?'<p>No friends online right now.</p>':'')+btn('history','Trade history'):'<p>Sign in to trade with friends.</p>')+'</div>';
  }
  function review(title,lines,check=false){
    return '<section><h3>'+title+'</h3>'+lines.map(([k,n])=>'<div class="line">'+tile(k,n,'inspect')+(check===true&&n===state?.owned[k]?'<small>Last copy</small>':check==='new'&&state&&!state.owned[k]?'<small>New to your collection</small>':'')+'</div>').join('')+'</section>';
  }
  function offer(side,mine){
    const n=side.offer.length,few=!phone()&&n<=3,spots=Math.max(0,(few?3:5)-n);
    return '<section class="box"><div class="row"><b>'+(mine?'Your offer':esc(room.other.name)+'’s offer')+' · '+total(side)+'/9</b>'+(side.ready?'<small class="ready">'+ico('check')+'Ready</small>':'')+'</div><div class="rail'+(few?' few':'')+'">'+
      side.offer.map(([k,n])=>slot(k,n,mine?'mine':'inspect')).join('')+
      (mine&&!side.ready?'<button class="slot" data-op="own" aria-label="Choose a card to offer">'+ico('plus')+'</button>':'<span class="slot"></span>').repeat(spots)+'</div></section>';
  }
  // The same binder as in Cards: its color, its pockets, its page turn.
  const pockets=new Map(),flags=side=>new Set(side.offer.map(x=>x[0]));
  const cards=()=>theirs?room.other.shared:book<0?keys:state?.volumes[book]?.cards||[];
  const pages=album({state:{},info,esc,view:{
      attr(k){
        const {name,tag}=info(k),can=theirs||amounts[k];
        return 'data-op="'+(theirs?'request':'mine')+':'+k+'" title="'+esc(name)+' · '+tag+'" aria-label="'+esc(name)+', '+tag+(theirs?'':', '+(can||'none')+' to trade')+'"'+(can?'':' disabled');
      },
      tag(k){
        const n=amounts[k];
        if(flags(theirs?room.other:room.me).has(k))return '<em class="set">Offered</em>';
        if((theirs?room.me:room.other).requests.includes(k))return '<em class="set">Requested</em>';
        return theirs?'':!n?'<em>'+(state.bound?.owned[k]?'Account only':'In use')+'</em>':n>1?'<em>×'+n+'</em>':'';
      }},
    shelf:{colors:palette,active:()=>({cards:cards(),color:(theirs?room.other.color:book<0?0:state?.volumes[book]?.color)||0})},
    face:k=>'<span class="lc-scan" data-card="'+k+'"><img draggable="false" src="img/'+info(k).scan+'.webp" alt=""></span>',
    paint:root=>root.querySelectorAll('.lc-scan').forEach(el=>{
      const k=el.dataset.card,prior=pockets.get(k);
      if(prior?.querySelector('.studyPrint')){el.replaceWith(prior);pockets.delete(k);return}
      const c=info(k);if(c.r)hand(el,c);
    })});
  function actions(){
    const {me,other}=room,both=total(me)&&total(other);
    return '<div class="tradeActions"><p>'+esc(notice||change||(practiceMode?'Tap a card to offer it. No real cards move.':'Only shared cards and offers are visible.'))+'</p>'+
      (me.ready?'<button data-op="edit" class="go">Ready · Undo</button>':btn('ready',both?'Ready':'Waiting for both offers',true,!both))+
      (practiceMode?btn('sample',total(me)===9?'Clear my offer':'Try nine for nine'):'')+'</div>';
  }
  function table(){
    const {me,other}=room,k=other.requests[0],more=other.requests.length-1,name=esc(other.name);
    return '<div class="table"><div class="desk">'+offer(other,false)+offer(me,true)+
      (k?'<div class="ask"><button data-op="mine:'+k+'" aria-label="View '+esc(info(k).name)+'"><img src="img/t/'+k.split('.')[0]+'.webp" alt=""></button><b>'+name+' wants '+esc(info(k).name)+(more>0?' <small>+'+more+' more</small>':'')+'</b>'+
        btn('give:'+k,'Offer',true,me.ready||total(me)>=9||!amounts[k]||(me.offer.find(x=>x[0]===k)?.[1]||0)>=amounts[k])+'<button class="flat" data-op="dismiss:'+k+'" aria-label="Dismiss request">'+ico('x')+'</button></div>':'')+
      (phone()?'':actions())+'</div>'+
      '<div class="library"><nav>'+btn('own','My cards',!theirs)+btn('their','<span>'+name+'’s binder</span>',theirs)+'</nav>'+
      (theirs&&!other.shared.length?'<div class="folio closed"><h3>Binder closed</h3><p>'+name+' can share a binder or offer cards directly.</p></div>':
      '<div class="folio"><div class="row">'+(theirs?'<b>'+esc(other.book||'Shared cards')+'</b><small class="pill">Shared</small>':'<div class="finishFilter"></div>'+
      (me.book?btn('hide','Stop sharing'):btn('share','Share binder',false,book<0)))+'</div>'+
      '<input type="search" placeholder="Search name, rarity or art" aria-label="Search cards" value="'+esc(query)+'">'+pages.html()+'</div>')+'</div></div>';
  }
  function view(){
    const [action,k]=detail.split(':'),{scan,r,name,tag}=info(k),mine=action==='mine',ask=action==='request'&&!!room;
    const n=room?.me.offer.find(x=>x[0]===k)?.[1]||0;
    const x='<button class="flat" data-op="return" aria-label="Close">'+ico('x')+'</button>';
    return '<div class="tradeInspect r'+r+'"><div class="row"><small class="whose">'+(ask?esc(room.other.name)+'’s card':mine?'Your card':'Card')+'</small>'+x+'</div>'+scanFace(scan,r,true)+'<h2>'+esc(name)+'</h2><small>'+tag+'</small><p>'+(state?'You own '+(state.owned[k]||0):'')+(room?.phase==='edit'?' · '+(mine?n:room.other.offer.find(x=>x[0]===k)?.[1]||0)+' offered':'')+'</p>'+
      (room?.phase==='edit'&&!room.me.ready&&(mine||ask)?'<div class="row">'+(mine?(n?btn('minus:'+k,'Remove one'):'')+btn('plus:'+k,total(room.me)>=9?'Offer full':n>=amounts[k]?'All offered':n?'Add another':'Add to offer',true,n>=amounts[k]||total(room.me)>=9):btn('ask:'+k,room.me.requests.includes(k)?'Withdraw request':'Request card',true))+'</div>':'')+'</div>';
  }
  function draw(){
    const rails=Array.from(dlg.querySelectorAll('.rail'),el=>el.scrollLeft);
    closeFilter?.();closeFilter=null;
    dispose?.();dispose=null;
    for(const el of dlg.querySelectorAll('.album .lc-scan[data-card]'))pockets.set(el.dataset.card,el);
    pages.dispose();
    const old=dlg.querySelector('main')?.scrollTop||0;
    const focus=dlg.querySelector('input:focus')?.selectionStart;
    let body='',footer='';
    const title=room?esc(room.other.name):'';
    if(offline&&room?.phase){
      body='<h2>Connection lost</h2><p>Waiting to reconnect. Check both offers again when you return. If the trade finished, check Trade history.</p>';
    }else if(!room)body=lobby();
    else{
      const {phase,me,other,end,invited}=room;
      if(end==='complete'){
        const got=total(other);
        body=received?'<div class="receipt">'+btn('received','Back to receipt')+review('You received · '+got,other.offer)+'</div>':
          '<div class="center"><b class="pill">'+ico('check')+'<span>'+(practiceMode?'Practice complete':'Trade complete')+'</span></b><h2>You received '+got+' card'+(got>1?'s':'')+'</h2><div class="received'+(other.offer.length>2?' many':'')+'">'+
          other.offer.map(([k,n],i)=>'<button data-op="inspect:'+k+'" class="slot full r'+info(k).r+'" style="--i:'+i+'" aria-label="'+esc(info(k).name)+' · '+info(k).tag+' ×'+n+'">'+scanFace(info(k).scan,info(k).r)+(n>1?'<i>×'+n+'</i>':'')+'</button>').join('')+'</div><p>'+(practiceMode?'Practice only. Your collection is unchanged.':'Added to All cards. Your receipt is in Trade history.')+'</p>'+
          btn('received','View received cards',true)+'<div class="row">'+btn('again','Trade again')+btn('history','Trade history')+btn('close','Done')+'</div></div>';
      }else if(end)body='<div class="center">'+avatar(other.uid,'big')+'<h2>'+esc(end)+'</h2>'+(/^Trade (canceled|closed|expired)/.test(end)?'<p>No cards moved.</p>':'')+'<div class="row">'+btn('history','Trade history')+btn('close','Done',true)+'</div></div>';
      else if(phase==='invite'){
        body='<div class="center">'+avatar(other.uid,'big')+'<small class="whose">Trade invite</small><h2>'+(invited?title+' wants to trade cards':'Waiting for '+title+'…')+'</h2><p>'+(invited?'You choose which cards to share. Both players confirm before any cards move.':'Your friend has a minute to join.')+'</p><div class="row">'+
          btn('close',invited?'Decline':'Cancel invite')+(invited?btn('accept','Join trade',true,loading):'')+'</div></div>';
      }else if(phase==='settling')body='<div class="center">'+avatar(other.uid,'big')+'<h2>Checking trade…</h2><p>Waiting for both collections to save.</p></div>';
      else if(phase==='paused'||!state)body='<div class="center">'+avatar(room.other.uid,'big')+(phase==='paused'?'<h2>Reconnecting…</h2><p>Waiting for both collections to reconnect. Offers are kept.</p>':'<h2>Loading your cards…</h2>')+'</div>';
      else if(phase==='review'){
        body='<div class="row reviewHead"><h2>Review trade</h2>'+btn('layout',compact?'List view':'Card grid')+'</div><p>Check the artwork, rarity and number of copies.</p><div class="compare '+(compact?'compact':'')+'">'+review('You give · '+total(me),me.offer,true)+review('You receive · '+total(other),other.offer,'new')+'</div>';
        footer='<div class="tradeActions"><button data-op="confirm" class="go" '+(me.confirmed===room.revision?'disabled':'')+'>'+(me.confirmed===room.revision?'Waiting for '+title+'…':'Confirm trade')+'</button>'+btn('edit','Change offer')+'</div>';
      }else{
        body=table();
        if(phone())footer=actions();
      }
    }
    dlg.classList.toggle('wide',!!room&&['edit','review'].includes(room.phase));
    const screen=offline?'offline':room?.end||room?.phase||(history?'history':'lobby');
    const live=room?.phase&&room.phase!=='invite',sheet=detail?view():leaving&&trading()?'<div class="tradeInspect"><h2>Leave this trade?</h2><p>Both offers will be cleared. You keep your cards.</p><div class="row">'+btn('stay','Stay')+btn('exit','Leave trade',true)+'</div></div>':'';
    dlg.dataset.phase=screen;
    const icon=(op,id,label)=>'<button class="lc-back" data-op="'+op+'" aria-label="'+label+'">'+ico(id)+'</button>';
    const head=!live&&!room?'<header>'+self.lrBar({title:history?'Trade history':'Trade cards',back:'data-op="return"',home:'data-op="title"',key:'tickets'})+'</header>':'<header>'+icon('return','back',live?'Leave trade':'Back')+(live||room?.end?'':icon('title','home','Home'))+
      '<h1>'+(history?'Trade history':room?ico('swap')+'<span>Trade room</span>':'Trade cards')+'</h1>'+
      (room&&screen!=='invite'?person(room.other.uid,room.other.name,room.phase==='paused'||offline?'Reconnecting':room.end?'Online':room.other.confirmed===room.revision&&room.phase==='review'?'Confirmed':room.other.ready?'Ready':'Online')+(live?btn('return','Leave'):''):'')+'</header>';
    const inTable=screen==='edit'&&state;
    dlg.innerHTML=(sheet?'<div class="shade'+(shown===(detail||'leave')?'':' in')+'"><div class="sheet" role="dialog" aria-modal="true" aria-label="'+(detail?'Card':'Leave this trade?')+'"><i class="grab"></i>'+sheet+'</div></div>':'')+
      '<div class="lc-inner"'+(sheet?' inert':'')+'>'+head+'<main>'+body+'</main><footer aria-live="polite">'+(notice&&!inTable?'<span>'+esc(notice)+'</span>':'')+footer+'</footer></div>';
    shown=sheet?detail||'leave':'';
    enter();
    const panel=dlg.querySelector('.sheet');
    if(panel&&phone())G.sheetSwipe?.(panel,back);
    const filter=dlg.querySelector('.finishFilter');
    if(filter){
      const options=[[-1,'All tradable cards'],...(state.volumes||[]).map((b,i)=>[i,b.name])];
      closeFilter=marketFilter(filter,'trade-book','Select binder',options,book,v=>{
        book=v;pages.find(query='');draw();
        dlg.querySelector('[role=combobox]')?.focus({preventScroll:true});
      });
    }
    const open=dlg.querySelector('.album');
    if(open)pages.mount(open);
    pockets.clear();
    bindFaces();
    if(screen===origin)dlg.querySelectorAll('.rail').forEach((el,i)=>el.scrollLeft=rails[i]||0);
    if(origin&&origin!==screen&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
      dlg.querySelector('main').animate([{opacity:.6,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:180,easing:'ease-out'});
    const field=dlg.querySelector('input');
    if(field&&focus!=null){field.focus({preventScroll:true});field.setSelectionRange(focus,focus)}
    dlg.querySelector('main').scrollTop=screen===origin?old:0;
    origin=screen;
    const main=dlg.querySelector('main'),confirm=dlg.querySelector('[data-op=confirm]');
    if(confirm&&!confirm.disabled&&!reviewed){
      const last=main.querySelector('.compare section:last-child .line:last-child');
      const check=()=>{
        if(last.getBoundingClientRect().bottom<=main.getBoundingClientRect().bottom+2){
          reviewed=true;confirm.dataset.op='confirm';confirm.textContent='Confirm trade';
          main.onscroll=null;
        }else{confirm.dataset.op='see';confirm.textContent='Review cards'}
      };
      main.onscroll=check;check();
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
    if(m.phase==='review'&&(room?.phase!=='review'||room.revision!==m.revision)){reviewed=false;reviewAt=performance.now();compact=Math.max(m.me.offer.length,m.other.offer.length)>3}
    if(m.phase!==room?.phase||m.end){detail='';leaving=received=false}
    if(room?.phase==='edit'&&m.phase==='edit')change=whatChanged(room,m)||change;else change='';
    if(m.phase==='paused')state=null;
    if(m.phase==='review'&&detail&&m.revision!==room?.revision)detail='';
    room=m;loading=false;notice='';clearTimeout(timer);
    if(m.until)timer=setTimeout(()=>transmit('resume'),Math.max(3000,m.until-Date.now()+150));
    if(m.end==='complete'||m.end?.startsWith('Could not verify')||m.phase==='edit'&&!state){
      try{await inventory()}catch{notice='Could not sync. Reopen Cards to refresh.'}
    }
    if(room===m)draw();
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
    const [op,k]=b.dataset.op.split(':');notice='';
    if(op==='return')return goBack();
    if(op==='title')return G.show('title');
    if(op==='stay')return back();
    if(op==='exit'){leaving=false;return leave()}
    if(op==='received'){received=!received;origin='';return draw()}
    if(op==='sample'&&practiceMode)return transmit('sample');
    if(op==='see'){
      const main=dlg.querySelector('main');
      main.scrollBy({top:main.clientHeight*.85,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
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
      // On a phone the offers fill the screen, so bring the open binder up.
      if(phone()){const main=dlg.querySelector('main'),open=dlg.querySelector('.leather')||dlg.querySelector('.library');main.scrollTop+=open.getBoundingClientRect().top-main.getBoundingClientRect().top-6}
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
