// A friend's binders, to look at and not change (a player's idea, I-2465, 2026-12-24). The same shelf and book as Cards, on the Cards screen.
import {library,reconcile} from './prints/shelf.js?v=1277&b=1798868486';
import {album} from './prints/album.js?v=1277&b=1798868486';
import {catalog,ranks} from './prints/pool.js?v=1277&b=1798868486';
import {artBase,choices} from './card-art.js';
import {marketFilter} from './card-controls.js?v=1277&b=1798868486';
import {hand} from './prints/finish.js?v=1277&b=1798868486';
import {cropSrc} from './card-opening.js?v=1277&b=1798868486';
let pool;
export function openFriendBinders(G,screen,{name,volumes,owned}){
  if(document.querySelector('#lrCards'))return;
  pool ||= catalog(window.FORMATS,[]);
  const {esc}=G,page=document.createElement('div'),pockets=new Map(),list={query:'',top:0};
  const whose=name+(/s$/i.test(name)?'’':'’s')+' ';
  page.id='lrCards';page.className='fbBinders';page.setAttribute('aria-label',whose+'binders');
  const info=k=>{
    const [scan,r]=k.split('.').map(Number),id=artBase(scan);
    return {id,r,scan,name:pool.get(id)?.name||'Card',tag:ranks[r]+(scan===id?'':' · Alt '+choices(id)?.indexOf(scan))};
  };
  const field=(hint,value,aria=hint)=>'<label class="lcSearch"><svg class="lcFind" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg><input type="search" enterkeyhint="search" autocomplete="off" placeholder="'+hint+'" aria-label="'+aria+'" value="'+esc(value)+'"></label>';
  const s={volumes,owned,volume:0};let reading=false;
  const shelf=library({state:s,info,esc,persist:()=>true,current:()=>true,go(){},open(){},compact:true,phone:G.MOBILE,field,filter:marketFilter,friend:name,
    art:(id,small)=>({src:esc(new URL(cropSrc(G,id,small),document.baseURI).href),whole:!cropSrc(G,id,small).includes('assets/art/')})});
  reconcile(s);
  const book=album({state:s,shelf,info,esc,phone:G.MOBILE,field,
    view:{side:name,attr:k=>'data-do="read:'+k+'" aria-label="'+esc(info(k).name)+', '+info(k).tag+'"',tag:k=>s.owned[k]>1?'<em>×'+s.owned[k]+'</em>':''},
    face:k=>'<span class="lc-scan" data-card="'+k+'"><img draggable="false" src="img/'+info(k).scan+'.webp" alt=""></span>',
    paint:root=>root.querySelectorAll('.lc-scan').forEach(el=>{const c=info(el.dataset.card);if(c.r)hand(el,c)})});
  function draw(){
    book.dispose();
    page.dataset.look=reading?'binder':'binders';
    page.innerHTML='<div class="lc-inner"><header>'+self.lrBar({raw:reading,plain:true,title:reading?shelf.active().name:G.MOBILE?'Binders':whose+'binders',back:'data-do="back"',home:'data-do="home"',key:'tickets'})+'</header>'+
      (reading?'':'<div class="lcBar">'+shelf.bar()+'</div>')+'<main>'+(reading?book.html(true):shelf.html())+'</main></div>';
    if(reading)book.mount();
    else{shelf.mount(list);page.querySelector('main').scrollTop=list.top}
  }
  function read(k){
    const c=info(k),box=document.createElement('dialog');
    box.className='packOdds fbCard';box.setAttribute('aria-label',c.name);
    box.innerHTML='<span class="lc-scan" data-card="'+k+'"><img src="img/'+c.scan+'.webp" alt=""></span><b>'+esc(c.name)+'</b><small>'+c.tag+(s.owned[k]>1?' ×'+s.owned[k]:'')+'</small><button type="button" class="lcCta">Close</button>';
    box.onclick=e=>{if(e.target===box||e.target.closest('button'))box.close()};
    box.onclose=()=>box.remove();
    page.append(box);box.showModal();
    if(c.r)hand(box.querySelector('.lc-scan'),c);
  }
  function back(){
    const box=page.querySelector('dialog[open]');if(box)return box.close();
    if(reading){reading=false;return draw()}
    self.lrBack('friends');
  }
  page.onclick=e=>{
    const b=e.target.closest('[data-do],[data-lib]');if(!b||!page.contains(b))return;
    if(b.dataset.lib==='open'){list.top=page.querySelector('main').scrollTop;s.volume=+b.dataset.i;book.locate(null);reading=true;return draw()}
    const [a,...k]=(b.dataset.do||'').split(':');
    if(a==='read')read(k.join(':'));
    else if(a==='back')back();
    else if(a==='home')G.show('title');
  };
  function escape(e){
    if(e.key!=='Escape'||e.defaultPrevented||document.querySelector('dialog[open],#layer .dlg'))return;
    e.preventDefault();e.stopPropagation();back();
  }
  function leave(e){
    if(e?.detail==='cards')return;
    removeEventListener('lr:show',leave);removeEventListener('lr:acct',account);removeEventListener('keydown',escape,true);
    delete window.lrCards.back;book.dispose();page.remove();
  }
  const account=()=>{if(!G.signedIn?.())G.show('friends')};
  window.lrCards.back=back;
  addEventListener('lr:show',leave);addEventListener('lr:acct',account);addEventListener('keydown',escape,true);
  screen.append(page);draw();G.show('cards');
}
