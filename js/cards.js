import {catalog,canonical,maxRank,ranks} from './prints/pool.js?v=847&b=1797788736';
import {hand,paint} from './prints/finish.js?v=847&b=1797788736';
import {award,initial,buy,equip,cost,openPack} from './card-rewards.js?v=847&b=1797788736';

const packs={goat:['Goat',46986414,'#ec731c'],pc:['Perfect Circle',57116033,'#984fc7'],edison:['Edison',44508094,'#1689bb']};
const colors=['#eadfcf','#72e2d8','#ce9aff','#ffbf57','#bbecff'];
const ownerKey=()=> 'lr:cards:preview:1:'+ (JSON.parse(localStorage.getItem('lrplay:acct')||'null')?.uid||'guest');
const read=()=>JSON.parse(localStorage.getItem(ownerKey())||'null')||initial();
const store=s=>localStorage.setItem(ownerKey(),JSON.stringify(s));
let pool;
const played=new WeakSet();
export function install(G){
  for(const f of ['print-faces','cards']){
    const link=document.createElement('link');
    link.rel='stylesheet';link.href='css/'+f+'.css?v=847&b=1797788736';document.head.append(link);
  }
  // Cosmetics follow the card instance. Only one copy per earned finish.
  let last,slots,used;
  function copy(u,id,owner){
    const d=window.__lr?.D;
    if(!d||d.online||d.rpWatch||owner!==0||!id||u==null)return;
    if(d!==last){
      last=d;slots=new Map();used=new Map();
      try{const s=read();for(const [i,r] of Object.entries(s.wear))slots.set(+i,{r,n:s.owned[i+'.'+r]||0})}catch{}
    }
    const key=canonical(id),slot=slots.get(key);
    if(!slot)return;
    if(!used.has(u)&&slot.n>0){used.set(u,key);slot.n--}
    if(used.get(u)===key)return {scan:id,r:slot.r};
  }
  window.lrPrints={
    paint,
    hand(el,c){hand(el,copy(c.u,c.id,0))},
    material(table,c,u,o){
      const item=copy(u,o.id,o.owner??(c.side===1?0:1));
      if(item)c.m.material[2]=table.faceMat('foil/'+item.scan+'/'+item.r);
    },
    result(d,facts){
      if(!d||played.has(d)||d.practice||facts.practice||facts.gaveUp||(!d.gx&&!d.online&&d.rewound)||!['win','loss'].includes(facts.result))return;
      played.add(d);
      try{
        const s=read(),day=new Date().toLocaleDateString('en-US',{timeZone:'America/Chicago'});
        const key=d.online?facts.rid:d.fmt+'/'+d.seed;
        const win=facts.result==='win';
        const boss=d.gx?.mus?.startsWith('gboss')&&(!d.gx.score||d.gx.score.you===1);
        const got=award(s,{key,day,win,turns:facts.yourTurns,boss});
        if(!got)return;
        store(s);
        G.toast('Cards · +'+got.tickets+' tickets'+(got.packs?' · +'+got.packs+' pack'+(got.packs===1?'':'s'):''));
      }catch{ /* A storage error must never interrupt the result screen. */ }
    }
  };
  window.lrCards={
    summary(){try{const s=read();return [Object.keys(s.owned).length,s.packs]}catch{return [0,0]}},
    open:done=>open(G,done)
  };
}
function open(G,done){
  if(document.querySelector('#lrCards'))return;
  pool ||= catalog(window.FORMATS,[]);
  const {esc}=G,dlg=document.createElement('dialog');
  dlg.id='lrCards';dlg.setAttribute('aria-label','Cards');
  let s,key;
  try{s=read();key=ownerKey()}catch{return G.toast('Allow browser storage to open Cards.')}
  let tab=s.pending?'packs':Object.keys(s.owned).length?'binder':'packs';
  let format='goat',search='',rank=-1,detail=null,revealed=0,limit=30,scroll=0,confirm=false;
  const active=()=>dlg.open&&key===ownerKey();
  function commit(fn){
    try{
      if(!active())return dlg.close();
      const fresh=read();
      if(JSON.stringify(fresh)!==JSON.stringify(s)){s=fresh;detail=null;draw();return false}
      if(fn(fresh)===false)return false;
      store(fresh);s=fresh;return true;
    }catch{dlg.querySelector('output').textContent='Could not save. Free some browser space and retry.';return false}
  }
  const thumb=(id,r)=>'<span class="lc-face" style="--tone:'+colors[r]+'"><img loading="lazy" src="img/t/'+id+'.webp" alt=""></span>';
  const btn=(a,t,cls='',disabled=false)=>'<button type="button" data-do="'+a+'" class="'+cls+'" '+(disabled?'disabled':'')+'>'+t+'</button>';
  const tabBtn=(k,t)=>btn(k,t,tab===k?'on':'');
  const label=(id,r)=>esc(pool.get(id).name)+' · '+ranks[r];
  function grid(){
    const own=tab==='binder',q=search.trim().toLowerCase();
    const keys=own?[...new Set([...s.recent,...Object.keys(s.owned)])]:[...pool.keys()].map(id=>id+'.'+(rank<0?1:rank));
    const rows=keys.filter(k=>{
      const [id,r]=k.split('.').map(Number),c=pool.get(id);
      return c&&(!own||s.owned[k])&&(rank<0||rank===r)&&r<=maxRank(id)&&c.name.toLowerCase().includes(q);
    });
    const el=dlg.querySelector('.lc-grid');
    el.innerHTML=rows.slice(0,limit).map(k=>{
      const [id,r]=k.split('.').map(Number);
      return btn('card:'+k,thumb(id,r)+'<b>'+esc(pool.get(id).name)+'</b><small style="color:'+colors[r]+'">'+ranks[r]+(own?' ×'+s.owned[k]+(s.wear[id]===r?' · In use':''):' · '+cost(r)+' tickets')+'</small>','lc-tile');
    }).join('')||(own&&!keys.length?'<p>Your binder is empty. Open your first pack to add cards.</p>'+btn('packs','Browse packs','on'):'<p>No matching cards.</p>');
    if(rows.length>limit)el.insertAdjacentHTML('beforeend',btn('more','Show more','lc-wide'));
  }
  function packView(){
    if(s.pending){
      const i=Math.min(revealed,4),{k,extra}=s.pending[i],[id,r]=k.split('.').map(Number);
      return '<div class="lc-focus"><div class="lc-hero" data-foil="'+k+'" data-do="next" style="--tone:'+colors[r]+'"><img src="img/'+id+'.webp" alt="'+esc(pool.get(id).name)+'"></div><div><small>Card '+(i+1)+' / 5</small><h2 style="color:'+colors[r]+'">'+label(id,r)+'</h2><p>'+(extra?'Playset complete · +5 tickets':'Added to your binder')+'</p>'+btn('next',i===4?'View cards':'Next card','on')+(i<4?btn('all','Reveal all','flat'):'')+'</div></div>';
    }
    const [name,art,col]=packs[format];
    return '<div class="lc-focus"><button data-do="open" aria-label="Open '+name+' pack" class="lc-pack" '+(!s.packs?'disabled':'')+'>'+G.packFace({name},{k:'core',art,col},5)+'</button><div><small>'+s.packs+' pack'+(s.packs===1?'':'s')+' available</small><h2>Choose a pack</h2><div class="lc-formats">'+Object.keys(packs).map(f=>btn('fmt:'+f,packs[f][0],format===f?'sel':'')).join('')+'</div><p>Three Commons, one Rare and one foil.</p>'+btn('open','Open '+name+' pack','on',!s.packs)+'<p>Next pack · '+s.points+' / 6 points</p><progress max="6" value="'+s.points+'"></progress><details><summary>Rewards &amp; odds</summary><p>Win a duel for 2 points and 15 tickets. A loss after 5 of your turns earns 1 point and 5 tickets. Each qualifying duel has a 10% pack chance. The first win each day adds a pack and 15 tickets. Beat a Gauntlet boss for another pack.</p><p>Foil odds · 84% Epic, 15% Legendary, 1% Mythic. Extra copies beyond three of a finish convert to 5 tickets.</p></details></div></div>';
  }
  function cardView(){
    const [id,r]=detail.split('.').map(Number),n=s.owned[detail]||0;
    const short=cost(r)-s.tickets;
    return '<div class="lc-focus"><div class="lc-hero" data-foil="'+detail+'" style="--tone:'+colors[r]+'"><img src="img/'+id+'.webp" alt=""></div><div><h2>'+esc(pool.get(id).name)+'</h2><div class="lc-formats">'+ranks.map((name,i)=>i<=maxRank(id)?btn('rank:'+i,name,r===i?'sel':''):'').join('')+'</div><p style="color:'+colors[r]+'">'+(r?ranks[r]+' · '+n+' / 3 owned':'Standard card · Free to play')+'</p>'+
      (confirm?'<p>Use '+cost(r)+' tickets for one '+ranks[r]+' copy?</p>'+btn('buy','Confirm unlock','on')+btn('cancel','Cancel','flat'):
      (r&&n?btn('wear',s.wear[id]===r?'Unequip':'Equip '+ranks[r],'on'):'')+
      (r&&n<3?btn('ask',short>0?cost(r)+' tickets · '+short+' to go':'Unlock '+(n?'another':'')+' · '+cost(r)+' tickets',n||short>0?'':'on',short>0):'')+
      '<p>Each copy you collect applies to one card in computer and Gauntlet duels.</p>')+'</div></div>';
  }
  function draw(){
    const view=detail?cardView():tab==='packs'?packView():
      '<div class="lc-filter"><input type="search" placeholder="Search cards" aria-label="Search cards" value="'+esc(search)+'"><select aria-label="Filter finishes"><option value="-1">All finishes</option>'+ranks.map((t,i)=>!i&&tab==='shop'?'':'<option value="'+i+'" '+(i===rank?'selected':'')+'>'+t+'</option>').join('')+'</select></div><div class="lc-grid"></div>';
    dlg.innerHTML='<div class="lc-inner"><header>'+btn('back',G.back,'lc-back')+'<h1>Cards</h1><strong>'+s.tickets+' tickets</strong></header>'+
      (detail?'':'<nav>'+tabBtn('binder','My cards')+tabBtn('packs','Packs'+(s.packs?' · '+s.packs:''))+tabBtn('shop','Exchange')+'</nav>')+
      '<main>'+view+'</main><output role="status"></output><footer>Preview · Saved on this device<span>Trading · Soon</span></footer></div>';
    const el=dlg.querySelector('[data-foil]');
    if(el){
      const [scan,r]=el.dataset.foil.split('.').map(Number);
      if(r)hand(el,{scan,r});
    }else if(tab!=='packs'){grid();dlg.querySelector('main').scrollTop=scroll}
    dlg.querySelector('.lc-back').setAttribute('aria-label','Back');
    if(detail||tab==='packs')dlg.querySelector('main').scrollTop=0;
  }
  function back(){if(confirm)confirm=false;else if(detail)detail=null;else return dlg.close();draw()}
  dlg.oninput=e=>{if(e.target.matches('input')){search=e.target.value;limit=30;grid()}};
  dlg.onchange=e=>{if(e.target.matches('select')){rank=+e.target.value;limit=30;grid()}};
  dlg.onclick=e=>{
    const b=e.target.closest('[data-do]');if(!b||!active())return;
    const [a,v]=b.dataset.do.split(':');
    G.S.play('click');
    if(a==='back')return back();
    if(['packs','shop','binder'].includes(a)){tab=a;limit=30;rank=-1;search='';scroll=0}
    if(a==='fmt')format=v;
    if(a==='more'){limit+=30;grid();return}
    if(a==='card'){scroll=dlg.querySelector('main').scrollTop;detail=v}
    if(a==='rank'){detail=detail.split('.')[0]+'.'+v;confirm=false}
    if(a==='ask')confirm=true;
    if(a==='cancel')confirm=false;
    if(a==='buy'||a==='wear'){
      const [id,r]=detail.split('.').map(Number);
      if(a==='buy'&&!confirm)return;
      if(!commit(o=>a==='buy'?buy(o,id,r):equip(o,id,r)))return;
      confirm=false;
    }
    if(a==='open'){
      const ids=[...pool.values()].filter(c=>c.formats[format]).map(c=>c.id);
      if(!commit(o=>openPack(o,ids)))return;
      revealed=0;
    }
    if(a==='all'||a==='next'){
      if(a==='all'||revealed>=4){
        if(!commit(o=>{delete o.pending}))return;
        tab='binder';search='';rank=-1;scroll=0;
      }else revealed++;
    }
    draw();
  };
  dlg.oncancel=e=>{e.preventDefault();back()};
  const leave=()=>dlg.close(),account=()=>{if(!active())leave()};
  dlg.onclose=()=>{removeEventListener('lr:acct',account);removeEventListener('lr:show',leave);dlg.remove();done()};
  addEventListener('lr:acct',account);addEventListener('lr:show',leave);
  document.body.append(dlg);draw();dlg.showModal();
}
