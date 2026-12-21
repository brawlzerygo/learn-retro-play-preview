import {artBase,choices} from './card-art.js';
import {tradeLimit} from './card-rewards.js?v=856&b=1797840982';
import {catalog,ranks} from './prints/pool.js?v=856&b=1797840982';

const css=document.createElement('link');
css.rel='stylesheet';css.href='css/trade-room.css?v=856&b=1797840982';document.head.append(css);
const pool=catalog(window.FORMATS,[]);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const btn=(a,t,active=false,disabled=false)=>'<button type="button" data-op="'+esc(a)+'" class="'+(active?'primary':'')+'" '+(disabled?'disabled':'')+'>'+t+'</button>';
const total=side=>side.offer.reduce((n,x)=>n+x[1],0);
const info=k=>{
  const [scan,r]=k.split('.').map(Number),id=artBase(scan);
  return {scan,r,name:pool.get(id)?.name||String(id),tag:ranks[r]+(scan===id?'':' · Alt '+choices(id)?.indexOf(scan))};
};
function tile(k,n,action){
  const {scan,r,name,tag}=info(k);
  return '<button data-op="'+action+':'+k+'" class="swapCard r'+r+'" title="'+esc(name)+' · '+tag+'"><img src="img/t/'+scan+'.webp" alt=""><span><b>'+esc(name)+'</b><small>'+tag+' ×'+n+'</small></span></button>';
}
export function createRoom({send,friends,signed,refresh,report}){
  const dlg=document.createElement('dialog');
  dlg.id='tradeRoom';dlg.setAttribute('aria-label','Trade cards');document.body.append(dlg);
  let room,state,keys=[],amounts={},page=0,query='',book=-1,theirs=false,detail='',notice='',timer,status='',reviewAt=0,history=null,loading=false;
  const practice=location.hostname==='preview-play.learnretro.com'?'<a href="trade-demo.html">Practice with demo cards ↗</a>':'';
  function transmit(op,extra={}){
    if(!send({t:'trade',op,id:room?.id,revision:room?.revision,...extra})){
      notice='Connection lost. Reconnecting…';draw();
    }
  }
  async function inventory(){
    const {s,decks}=await refresh();
    state=s;amounts={};
    for(const k of Object.keys(s.owned)){
      const {scan,r}=info(k);
      if(!r&&scan===artBase(scan))continue;
      const n=Math.min(tradeLimit(s,k,decks),s.owned[k]-(s.bound?.owned[k]||0));
      if(n>0)amounts[k]=n;
    }
    keys=Object.keys(amounts).map(k=>[k,info(k).name]).sort((a,b)=>a[1].localeCompare(b[1])).map(x=>x[0]);
  }
  function reset(){
    clearTimeout(timer);room=null;detail=query=notice='';history=null;book=-1;theirs=false;page=0;keys=[];amounts={};state=null;
  }
  function close(){reset();dlg.close();dlg.innerHTML=''}
  function leave(){
    if(room?.phase==='settling')return;
    if(room?.phase){transmit('leave');return}
    close();
  }
  function lobby(){
    if(history)return '<h2>Recent trades</h2>'+history.map(r=>'<details><summary>'+esc(r.name)+' · '+esc(r.date)+' UTC</summary>'+review('You gave',r.gave)+review('You received',r.got)+'<small>'+esc(r.id)+'</small>'+btn('report:'+r.id,'Report trade')+'</details>').join('')+(history.length?'':'<p>No trades yet.</p>')+btn('home','Back');
    const people=friends();
    return '<h2>Trade with a friend</h2><p>Offer up to nine cards each. Only offers and the binder you share are visible to your friend.</p>'+
      (signed()?'<p class="hint">'+esc(status||'Checking eligibility…')+'</p>'+people.map(p=>'<div class="row"><b>'+esc(p.name)+'</b>'+btn('invite:'+p.id,'Invite to trade',true,loading)+'</div>').join('')+(!people.length?'<p>No friends online right now.</p>':'')+btn('history','Trade history'):'<p>Sign in to trade with friends.</p>')+practice;
  }
  function review(title,lines,check=false){
    return '<section><h3>'+title+'</h3>'+lines.map(([k,n])=>'<div class="line">'+tile(k,n,'inspect')+(check&&n===state?.owned[k]?'<small>Last copy</small>':'')+'</div>').join('')+'</section>';
  }
  function offer(side,mine){
    return '<section><div class="row"><b>'+(mine?'Your offer':esc(side.name)+'’s offer')+' · '+total(side)+'/9</b><small>'+(side.ready?'Ready':'')+'</small></div><div class="rail">'+(side.offer.map(([k,n])=>tile(k,n,mine?'mine':'inspect')).join('')||'<p>Waiting for cards</p>')+'</div></section>';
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
    const books=state.volumes||[];
    return '<div class="table"><div class="desk">'+offer(other,false)+offer(me,true)+
      other.requests.map(k=>'<div class="row"><span>Requested · '+esc(info(k).name)+' '+info(k).tag+'</span>'+btn('mine:'+k,'View')+btn('dismiss:'+k,'Dismiss')+'</div>').join('')+
      '<p>Only shared cards and offers are visible. Changes reset both players’ readiness.</p></div>'+
      '<div class="library"><div class="row">'+btn('own','My cards',!theirs)+btn('their','Their binder',theirs)+'</div>'+
      (theirs?'<p>'+esc(other.book||'No binder shared')+'</p>':'<div class="row"><select aria-label="Select binder"><option value="-1">All tradable cards</option>'+books.map((b,i)=>'<option value="'+i+'" '+(book===i?'selected':'')+'>'+esc(b.name)+'</option>').join('')+'</select>'+
      (me.book?btn('hide','Stop sharing'):btn('share','Share binder',false,book<0))+'</div>')+
      '<input type="search" placeholder="Search cards" aria-label="Search cards" value="'+esc(query)+'"><div class="results">'+grid()+'</div></div></div>';
  }
  function view(){
    const [action,k]=detail.split(':'),{scan,r,name,tag}=info(k),mine=action==='mine',ask=action==='request';
    const n=room.me.offer.find(x=>x[0]===k)?.[1]||0;
    return '<div class="inspect r'+r+'"><img src="img/'+scan+'.webp" alt="'+esc(name)+'"><h3>'+esc(name)+'</h3><small>'+tag+' · You own '+(state?.owned[k]||0)+'</small><div class="row">'+
      (room.phase==='edit'&&!room.me.ready?(mine?btn('minus:'+k,'Remove',false,!n)+'<b>'+n+'</b>'+btn('plus:'+k,'Add to offer',true,n>=amounts[k]||total(room.me)>=9):ask?btn('ask:'+k,room.me.requests.includes(k)?'Withdraw request':'Request card',true):''):'')+btn('back','Back')+'</div></div>';
  }
  function draw(){
    const old=dlg.querySelector('main')?.scrollTop||0;
    const focus=dlg.querySelector('input:focus')?.selectionStart;
    let body='',footer='',title='Trade cards';
    if(detail)body=view();
    else if(!room)body=lobby();
    else{
      const {phase,me,other,end,invited}=room;
      title=esc(other.name);
      if(end==='complete'){
        body='<h2>Trade complete</h2>'+review('You received',other.offer)+'<p>Saved to All cards. Your receipt is in Trade history.</p>';
        footer=btn('again','Trade again')+btn('history','Trade history')+btn('close','Done',true);
      }else if(end)body='<h2>'+esc(end)+'</h2>'+btn('history','Trade history')+btn('close','Done',true);
      else if(phase==='invite'){
        body='<h2>'+title+(invited?' wants to trade cards':' · Invitation sent')+'</h2><p>'+(invited?'You choose which cards to share. Both players confirm before any cards move.':'Waiting for your friend to join…')+'</p>';
        footer=btn('close',invited?'Decline':'Cancel')+(invited?btn('accept','Join trade',true,loading):'');
      }else if(phase==='settling')body='<h2>Checking trade…</h2><p>Waiting for both collections to save.</p>';
      else if(phase==='paused'||!state)body='<p>Waiting for both collections to reconnect…</p>';
      else if(phase==='review'){
        body='<h2>Review trade</h2><div class="compare">'+review('You give · '+total(me),me.offer,true)+review('You receive · '+total(other),other.offer)+'</div>';
        footer=btn('edit','Change offer')+btn('confirm',me.confirmed===room.revision?'Waiting for friend':'Confirm trade',true,me.confirmed===room.revision);
      }else{
        body=table();
        footer=me.ready?'<span>Waiting for friend</span>'+btn('edit','Change offer'):btn('ready','Ready',true,!total(me)||!total(other));
      }
    }
    dlg.classList.toggle('wide',!!room&&!detail&&['edit','review'].includes(room.phase));
    dlg.innerHTML='<div class="wrap"><header><strong>'+title+'</strong>'+btn('close',room?.phase?'Leave':'Close',false,room?.phase==='settling')+'</header><main>'+body+'</main><footer aria-live="polite">'+(notice?'<span>'+esc(notice)+'</span>':'')+footer+'</footer></div>';
    if(!dlg.open)dlg.showModal();
    const field=dlg.querySelector('input');
    if(field&&focus!=null){field.focus({preventScroll:true});field.setSelectionRange(focus,focus)}
    dlg.querySelector('main').scrollTop=old;
  }
  async function receive(m){
    if(m.error){notice=m.error;loading=false;return draw()}
    if(m.empty){if(room?.phase){reset();notice='Room closed. Check your trade history.';draw()}return}
    if(m.status){status=m.status.error||'Trading unlocked · '+(5-m.status.used)+' trades left today';if(dlg.open&&!room)draw();return}
    if(m.history){if(dlg.open&&!room){history=m.history;draw()}return}
    if(!m.id)return;
    if(room?.id!==m.id)reset();
    if(m.phase==='review'&&room?.phase!=='review')reviewAt=performance.now();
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
    loading=true;draw();
    try{await inventory();if(dlg.open)transmit(op,{to})}
    catch{notice='Open Cards to sync before trading.'}
    finally{loading=false;if(dlg.open)draw()}
  }
  dlg.oncancel=e=>{e.preventDefault();if(detail){detail='';draw()}else leave()};
  dlg.oninput=e=>{
    if(e.target.tagName==='SELECT'){book=Number(e.target.value);page=0;draw();return}
    query=e.target.value;page=0;dlg.querySelector('.results').innerHTML=grid();
  };
  dlg.onclick=e=>{
    const b=e.target.closest('[data-op]');if(!b)return;
    const [op,k]=b.dataset.op.split(':');notice='';
    if(op==='report'){close();return report(k)}
    if(op==='close')return leave();
    if(op==='home')return open();
    if(op==='invite'||op==='again')return start('invite',k||room.other.uid);
    if(op==='accept')return start('accept');
    if(op==='history'){reset();return transmit('history')}
    if(op==='confirm'&&performance.now()-reviewAt<450){notice='Check both offers, then confirm.';return draw()}
    if(['mine','inspect','request'].includes(op))detail=b.dataset.op;
    else if(op==='back')detail='';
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
  return {open,receive,close,offline(){if(room?.phase){notice='Offline · waiting to reconnect';draw()}}};
}
