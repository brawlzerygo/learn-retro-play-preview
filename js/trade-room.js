import {marketFilter} from './card-controls.js?v=858&b=1797892811';
import {finishGrid,hand} from './prints/finish.js?v=858&b=1797892811';
import {artBase,choices} from './card-art.js';
import {tradeLimit} from './card-rewards.js?v=858&b=1797892811';
import {catalog,ranks,canonical} from './prints/pool.js?v=858&b=1797892811';

const css=document.createElement('link');
css.rel='stylesheet';css.href='css/trade-room.css?v=858&b=1797892811';document.head.append(css);
const pool=catalog(window.FORMATS,[]);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const btn=(a,t,active=false,disabled=false)=>'<button type="button" data-op="'+esc(a)+'" class="'+(active?'on':'')+'" '+(disabled?'disabled':'')+'>'+t+'</button>';
const total=side=>side.offer.reduce((n,x)=>n+x[1],0);
const info=k=>{
  const [scan,r]=k.split('.').map(Number),id=artBase(scan);
  return {scan,r,name:pool.get(id)?.name||String(id),tag:ranks[r]+(scan===id?'':' · Alt '+choices(id)?.indexOf(scan))};
};
const scanFace=(scan,r,full=false)=>'<span class="lc-face" data-finish="'+r+'"><img loading="'+(full?'eager':'lazy')+'" decoding="async" src="img/'+(full?'':'t/')+scan+'.webp" alt=""></span>';
function tile(k,n,action){
  const {scan,r,name,tag}=info(k);
  return '<button data-op="'+action+':'+k+'" class="swapCard r'+r+'" title="'+esc(name)+' · '+tag+'">'+scanFace(scan,r)+'<span><b>'+esc(name)+'</b><small>'+tag+' ×'+n+'</small></span></button>';
}
export function createRoom({G,send,friends,signed,refresh,report,practiceMode=false}){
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
    }else if(history){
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
  function goBack(){
    if(detail)return back();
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
  let closeFilter,room,state,keys=[],amounts={},page=0,query='',book=-1,theirs=false,detail='',notice='',timer,status='',reviewAt=0,history=null,loading=false;

  let offline=false, generation=0, origin='', scroll=0, expanded=[], compact=false,eligible=null,reviewed=false;
  function back(){
    detail='';draw();
    dlg.querySelector('main').scrollTop=scroll;
  }
  function inspect(action){
    scroll=dlg.querySelector('main').scrollTop;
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
  }
  function reset(){
    generation++;loading=offline=compact=false;expanded=[];origin='';eligible=null;clearTimeout(timer);room=null;detail=query=notice='';history=null;book=-1;theirs=false;page=0;keys=[];amounts={};state=null;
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
  function lobby(){
    if(history)return '<h2>Recent trades</h2><p>Last 30 trades. Open a receipt to check cards or report a problem.</p>'+history.map(r=>'<details data-receipt="'+esc(r.id)+'" '+(expanded.includes(r.id)?'open':'')+'><summary>'+esc(r.name)+' · '+esc(r.date)+' UTC</summary>'+review('You gave',r.gave)+review('You received',r.got)+'<small>'+esc(r.id)+'</small>'+btn('report:'+r.id,'Report trade')+'</details>').join('')+(history.length?'':'<p>No trades yet.</p>')+btn('home','Back');
    const people=friends();
    return '<h2>Trade with a friend</h2><p>Offer up to nine cards each. Only offers and the binder you share are visible to your friend.</p>'+
      (signed()?'<p class="hint">'+esc(status||'Checking eligibility…')+'</p>'+people.map(p=>'<div class="row"><b>'+esc(p.name)+'</b>'+btn('invite:'+p.id,'Invite to trade',true,loading||eligible===false)+'</div>').join('')+(!people.length?'<p>No friends online right now.</p>':'')+btn('history','Trade history'):'<p>Sign in to trade with friends.</p>');
  }
  function review(title,lines,check=false){
    return '<section><h3>'+title+'</h3>'+lines.map(([k,n])=>'<div class="line">'+tile(k,n,'inspect')+(check&&n===state?.owned[k]?'<small>Last copy</small>':'')+'</div>').join('')+'</section>';
  }
  function offer(side,mine){
    return '<section><div class="row"><b>'+(mine?'Your offer':'Their offer')+' · '+total(side)+'/9</b><small>'+(side.ready?'Ready':'')+'</small></div><div class="rail">'+(side.offer.map(([k,n])=>tile(k,n,mine?'mine':'inspect')).join('')||'<p>Waiting for cards</p>')+'</div></section>';
  }
  function grid(){
    const {me,other}=room;
    const from=theirs?other.shared:book<0?keys:state.volumes?.[book]?.cards?.filter(k=>amounts[k])||[];
    const list=query?from.filter(k=>info(k).name.toLowerCase().includes(query.trim().toLowerCase())):from;
    const pages=Math.max(1,Math.ceil(list.length/9));page=Math.min(page,pages-1);
    return '<div class="grid">'+list.slice(page*9,page*9+9).map(k=>tile(k,theirs?1:amounts[k],theirs?'request':'mine')).join('')+'</div>'+
      (!list.length?'<p>'+(theirs?'No shared cards yet.':'No matching cards. Equipped and account-only copies stay with you.')+'</p>':'')+
      (pages>1?'<div class="row">'+btn('prev','Previous',false,!page)+'<small>'+(page+1)+' / '+pages+'</small>'+btn('next','Next',false,page+1>=pages)+'</div>':'');
  }
  function table(){
    const {me,other}=room;
    return '<div class="table"><div class="desk">'+offer(other,false)+offer(me,true)+
      other.requests.map(k=>'<div class="row"><span>Requested · '+esc(info(k).name)+' '+info(k).tag+'</span>'+btn('mine:'+k,'View')+btn('dismiss:'+k,'Dismiss')+'</div>').join('')+
      (practiceMode?'<p>Tap a card to offer it. Request cards from Sam’s binder to change what you receive. No real cards move.</p>'+btn('sample',total(me)===9?'Clear my offer':'Try nine for nine'):'<p>Only shared cards and offers are visible. Changes reset both players’ readiness.</p>')+'</div>'+
      '<div class="library"><nav>'+btn('own','My cards',!theirs)+btn('their','Their binder',theirs)+'</nav>'+
      (theirs?'<p>'+esc(other.book||'No binder shared')+'</p>':'<div class="row"><div class="finishFilter"></div>'+
      (me.book?btn('hide','Stop sharing'):btn('share','Share binder',false,book<0))+'</div>')+
      '<input type="search" placeholder="Search cards" aria-label="Search cards" value="'+esc(query)+'"><div class="results">'+grid()+'</div></div></div>';
  }
  function view(){
    const [action,k]=detail.split(':'),{scan,r,name,tag}=info(k),mine=action==='mine',ask=action==='request';
    const n=room?.me.offer.find(x=>x[0]===k)?.[1]||0;
    return '<div class="tradeInspect r'+r+'">'+scanFace(scan,r,true)+'<div><h3>'+esc(name)+'</h3><small>'+tag+(state?' · You own '+(state.owned[k]||0):'')+(mine&&n?' · Offering '+n:'')+'</small><div class="row">'+
      (room?.phase==='edit'&&!room.me.ready?(mine?(n?btn('minus:'+k,'Remove one'):'')+btn('plus:'+k,total(room.me)>=9?'Offer full':n>=amounts[k]?'All offered':n?'Add another':'Add to offer',true,n>=amounts[k]||total(room.me)>=9):ask?btn('ask:'+k,room.me.requests.includes(k)?'Withdraw request':'Request card',true):''):'')+'</div></div></div>';
  }
  function draw(){
    const rails=Array.from(dlg.querySelectorAll('.rail'),el=>el.scrollLeft);
    closeFilter?.();closeFilter=null;
    dispose?.();dispose=null;
    const old=dlg.querySelector('main')?.scrollTop||0;
    const focus=dlg.querySelector('input:focus')?.selectionStart;
    let body='',footer='';
    const title=room?esc(room.other.name):'';
    if(offline&&room?.phase){
      body='<h2>Connection lost</h2><p>Waiting to reconnect. Check both offers again when you return. If the trade finished, check Trade history.</p>';
    }else if(detail)body=view();
    else if(!room)body=lobby();
    else{
      const {phase,me,other,end,invited}=room;
      if(end==='complete'){
        body='<h2>'+(practiceMode?'Practice complete':'Trade complete')+'</h2>'+review('You received',other.offer)+(practiceMode?'<p>Practice only. Your collection is unchanged.</p>':'<p>Saved to All cards. Your receipt is in Trade history.</p>');
        footer=btn('again','Trade again')+btn('history','Trade history')+btn('close','Done',true);
      }else if(end)body='<h2>'+esc(end)+'</h2>'+btn('history','Trade history')+btn('close','Done',true);
      else if(phase==='invite'){
        body='<h2>'+title+(invited?' wants to trade cards':' · Invitation sent')+'</h2><p>'+(invited?'You choose which cards to share. Both players confirm before any cards move.':'Waiting for your friend to join…')+'</p>';
        footer=btn('close',invited?'Decline':'Cancel')+(invited?btn('accept','Join trade',true,loading):'');
      }else if(phase==='settling')body='<h2>Checking trade…</h2><p>Waiting for both collections to save.</p>';
      else if(phase==='paused'||!state)body='<p>Waiting for both collections to reconnect…</p>';
      else if(phase==='review'){
        body='<div class="row reviewHead"><h2>Review trade</h2>'+btn('layout',compact?'List view':'Card grid')+'</div><div class="compare '+(compact?'compact':'')+'">'+review('You give · '+total(me),me.offer,true)+review('You receive · '+total(other),other.offer)+'</div>';
        footer=btn('edit','Change offer')+btn('confirm',me.confirmed===room.revision?'Waiting for friend':'Confirm trade',true,me.confirmed===room.revision);
      }else{
        body=table();
        footer=me.ready?'<span>Waiting for friend</span>'+btn('edit','Change offer'):btn('ready','Ready',true,!total(me)||!total(other));
      }
    }
    dlg.classList.toggle('wide',!!room&&!detail&&['edit','review'].includes(room.phase));
    const screen=offline?'offline':detail||room?.end||room?.phase||(history?'history':'lobby');
    const icon=(op,id,label)=>'<button class="lc-back" data-op="'+op+'" aria-label="'+label+'"><svg viewBox="0 0 24 24"><use href="#i-'+id+'"/></svg></button>';
    const head='<header>'+icon('return','back','Back')+icon('title','home','Home')+
      '<h1>'+(detail?'Card':history?'Trade history':'Trade cards')+'</h1>'+
      (room?'<strong>'+(practiceMode?'Practice · ':'')+title+'</strong>':'')+'</header>';
    dlg.innerHTML='<div class="lc-inner">'+head+'<main>'+body+'</main><footer aria-live="polite">'+(notice?'<span>'+esc(notice)+'</span>':'')+footer+'</footer></div>';
    enter();
    const filter=dlg.querySelector('.finishFilter');
    if(filter){
      const options=[[-1,'All tradable cards'],...(state.volumes||[]).map((b,i)=>[i,b.name])];
      closeFilter=marketFilter(filter,'trade-book','Select binder',options,book,v=>{
        book=v;page=0;draw();
        dlg.querySelector('[role=combobox]')?.focus({preventScroll:true});
      });
    }
    bindFaces();
    if(screen===origin)dlg.querySelectorAll('.rail').forEach((el,i)=>el.scrollLeft=rails[i]||0);
    if(origin&&origin!==screen&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
      dlg.querySelector('main').animate([{opacity:.6,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:180,easing:'ease-out'});
    const field=dlg.querySelector('input');
    if(field&&focus!=null){field.focus({preventScroll:true});field.setSelectionRange(focus,focus)}
    dlg.querySelector('main').scrollTop=screen===origin?old:origin.includes(':')&&screen==='edit'?scroll:0;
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
    if(m.status){eligible=!m.status.error;status=m.status.error||'Trading unlocked · '+(5-m.status.used)+' trades left today';if(route.isConnected&&!room)draw();return}
    if(m.history){if(route.isConnected&&!room){history=m.history;notice='';draw()}return}
    if(!m.id)return;
    offline=false;
    if(!route.isConnected&&(m.end||G.cur()==='duel')){
      if(m.end==='complete')refresh().catch(()=>{});
      return;
    }
    if(room?.id!==m.id)reset();
    if(m.phase==='review'&&(room?.phase!=='review'||room.revision!==m.revision)){reviewed=false;reviewAt=performance.now();compact=Math.max(m.me.offer.length,m.other.offer.length)>3}
    if(m.phase!==room?.phase||m.end)detail='';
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
    query=e.target.value;page=0;dispose?.();dlg.querySelector('.results').innerHTML=grid();bindFaces();
  };
  dlg.onclick=async e=>{
    const b=e.target.closest('[data-op]');if(!b)return;
    const [op,k]=b.dataset.op.split(':');notice='';
    if(op==='return')return goBack();
    if(op==='title')return G.show('title');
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
    else if(op==='back')return back();
    else if(op==='own'||op==='their'){theirs=op==='their';query='';page=0}
    else if(op==='prev'||op==='next')page+=op==='next'?1:-1;
    else{
      detail='';
      if(op==='plus'||op==='minus')return transmit('offer',{k,delta:op==='plus'?1:-1});
      if(op==='share'||op==='hide')return transmit('share',{index:op==='hide'?-1:book});
      transmit(op==='ask'?'request':op,{k});return;
    }
    draw();
  };
  dlg.onkeydown=e=>{e.stopPropagation();if(e.repeat)e.preventDefault()};
  return {open,receive,close,offline(){if(room?.phase){offline=true;state=null;detail=notice='';draw()}}};
}
