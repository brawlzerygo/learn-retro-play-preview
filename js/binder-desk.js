// Your own open binder (Zack, 2026-12-25): the book, with your cards beside it. On a computer they are a panel; on a phone, a strip under the page and a sheet.
// Click a card to fill the next empty pocket, or drag it in. Press a card in the book to move, replace, use as the cover or take it out.
// Moving shows every page small: pick a page, then a pocket. A full pocket swaps the two cards.
// js/prints/album.js turns the pages and holds the pockets; a friend's binders and trading use it without this file.
import {ranks} from './prints/pool.js?v=1277&b=1798868486';
import {finishGrid} from './prints/finish.js?v=1277&b=1798868486';
const ic={edit:'<path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/>',find:'<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',sort:'<path d="M7 4v16m0 0-3-3m3 3 3-3M17 20V4m0 0-3 3m3-3 3 3"/>',plus:'<path d="M12 5v14M5 12h14"/>',
 back:'<path d="m15 5-7 7 7 7"/>',next:'<path d="m9 5 7 7-7 7"/>',x:'<path d="M6 6l12 12M18 6 6 18"/>',move:'<path d="M4 12h16m0 0-5-5m5 5-5 5"/>',out:'<path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14"/>',image:'<rect x="4" y="4" width="16" height="16" rx="2"/><path d="m4 16 5-5 5 5 2-2 4 4"/>',swap:'<path d="M4 8h14m0 0-3-3m3 3-3 3M20 16H6m0 0 3-3m-3 3 3 3"/>'};
export const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+ic[k]+'</svg>';
const PER=40;
export function binderDesk({s,page,info,esc,phone,field,filter,thumb,sorts,kept,keep,shelf,persist,current,full,colors}){
 let book,root,side,sheet,mode='cards',tab='loose',key=null,target=null,term='',shown=PER,keys=[],release,shut,said='',held=null,suppress=false;
 const retained=new Map();
 const $=q=>root?.querySelector(q),panel=()=>sheet||side;
 const cards=()=>shelf.active().cards,pageOf=i=>Math.floor(i/9)+1,binderOf=k=>s.volumes.find(v=>v.cards.includes(k));
 const press=phone?'Tap':'Click',btn=(a,t,cls='lcKey',aria='')=>'<button type="button" class="'+cls+'" data-dk="'+a+'"'+(aria?' aria-label="'+esc(aria)+'"':'')+'>'+t+'</button>';
 const scan=k=>'<span class="lc-scan" data-card="'+k+'"><img draggable="false" src="img/'+info(k).scan+'.webp" alt=""></span>';
 const rank=k=>'<i style="color:'+colors[info(k).r]+'">'+ranks[info(k).r]+'</i>';
 const loose=()=>{const f=new Set(s.volumes.flatMap(v=>v.cards));return Object.keys(s.owned).filter(k=>s.owned[k]>0&&!f.has(k))};
 const all=()=>Object.keys(s.owned).filter(k=>s.owned[k]>0);
 function list(){
  const words=term.trim().toLowerCase(),r=kept.bookRank??-1,base=tab==='loose'?loose():all(),recent=new Map((s.recent||[]).map((k,i)=>[k,i]));
  keys=base.filter(k=>(r<0||info(k).r===r)&&info(k).name.toLowerCase().includes(words));
  keys.sort(sorts[kept.bookSort]||((a,b)=>(recent.get(a)??1e9)-(recent.get(b)??1e9)));
 }
 // ---- what the panel shows
 const tabs=()=>'<div class="dkTabs"><div data-lrtabs role="tablist">'+[['loose','Not in a binder',loose().length],['all','All my cards',all().length]].map(([k,t,n])=>'<button type="button" role="tab" data-dk="tab:'+k+'" aria-selected="'+(tab===k)+'">'+t+' <em>'+n.toLocaleString('en-US')+'</em></button>').join('')+'</div>'+(phone?btn('close',icon('x'),'dkX','Close'):'')+'</div>';
 const tile=k=>{const v=tab==='all'&&binderOf(k);return '<button type="button" class="dkCard" data-pick="'+k+'" aria-label="'+esc(info(k).name)+', '+ranks[info(k).r]+(v?', in '+esc(v.name):'')+'">'+thumb(info(k).id,info(k).r,info(k).scan)+'<b>'+esc(info(k).name)+'</b><small>'+rank(k)+(v?' · '+esc(v.name):'')+'</small></button>'};
 function hint(){
  if(said)return said;
  const old=target!=null&&cards()[target];
  if(old)return press+' a card to take '+esc(info(old).name)+'’s place.';
  if(target!=null)return press+' a card for page '+pageOf(target)+', pocket '+(target%9+1)+'.';
  return phone?'Tap a card to fill the next empty pocket.':'Drag a card into a pocket, or click it to fill the next empty one.';
 }
 function cardsHTML(){
  return tabs()+'<div class="dkTools">'+field(phone?'Search':'Search your cards',term,'Search your cards')+'<div class="finishFilter dkRank"></div><div class="finishFilter sortSelect dkSort"></div></div><div class="dkSay"><span role="status">'+hint()+'</span>'+
   btn('all','Add all','dkAll')+'</div><div class="dkGrid lc-gridless"></div>';
 }
 function fill(more){
  const grid=panel().querySelector('.dkGrid'),top=grid.scrollTop;
  if(!more)list();
  release?.();
  if(more)grid.insertAdjacentHTML('beforeend',keys.slice(shown-PER,shown).map(tile).join(''));
  else grid.innerHTML=keys.slice(0,shown).map(tile).join('')||'<p>'+(term||(kept.bookRank??-1)>=0?'No matching cards.':tab==='loose'?all().length?'Every card you own is in a binder.':'Open a pack to get cards.':'Open a pack to get cards.')+'</p>';
  grid.scrollTop=top;release=finishGrid(grid,retained);
  const add=panel().querySelector('.dkAll');
  if(add){add.hidden=tab!=='loose'||keys.length<2||!!(target!=null&&cards()[target]);add.textContent='Add all '+keys.length}
 }
 function cardHTML(){
  const c=info(key),i=cards().indexOf(key),n=s.owned[key];
  const acts='<div class="dkActs">'+btn('move',icon('move')+'Move','lcCta')+btn('replace',icon('swap')+'Replace')+btn('cover',icon('image')+'Use as cover')+btn('out',icon('out')+'Take out')+'</div>';
  const name='<b class="dkName">'+esc(c.name)+'</b><p>'+rank(key)+' · You own '+n+'</p>',big='<button type="button" class="dkBig" data-do="view:'+key+'" aria-label="Card details, '+esc(c.name)+'">'+scan(key)+'</button>',more='<button type="button" class="dkMore" data-do="view:'+key+'">Card details</button>';
  return '<div class="dkOne"><div class="dkHead"><span class="lcLab" role="status">'+(said||'Page '+pageOf(i)+', pocket '+(i%9+1))+'</span>'+btn('close',icon('x'),'lcKey dkX','Close')+'</div>'+(phone?'<div class="dkRow">'+big+'<div>'+name+more+'</div></div>':big+'<div class="dkId">'+name+more+'</div>')+acts+'</div>';
 }
 // Every page, small. The last one is always an empty page to move onto.
 const pages=()=>Math.floor(cards().length/9)+1;
 const mini=n=>'<button type="button" class="dkPage" data-page="'+n+'" aria-label="Page '+(n+1)+'"><span>'+Array.from({length:9},(_,j)=>{const k=cards()[n*9+j];return '<s'+(k?k===key?' class="dkHeld"':'':' class="dkNone"')+'>'+(k?'<img loading="lazy" draggable="false" src="img/t/'+info(k).scan+'.webp" alt="">':'')+'</s>'}).join('')+'</span><b>Page '+(n+1)+'</b></button>';
 function moveHTML(){
  const c=info(key),i=cards().indexOf(key),how=held?'Hold it over a page to open that page, then drop it in a pocket.':phone?'Pick a page, then tap a pocket. A full pocket swaps.':'Pick a page, then click a pocket. A full pocket swaps the two cards.';
  return '<div class="dkMove"><div class="dkTop">'+thumb(c.id,c.r,c.scan)+'<div><span class="lcLab">Moving from page '+pageOf(i)+'</span><b class="dkName">'+esc(c.name)+'</b><p role="status">'+how+'</p></div>'+btn('stay',icon('x'),'lcKey dkX','Cancel move')+'</div><div class="dkPages">'+Array.from({length:pages()},(_,n)=>mini(n)).join('')+'</div>'+'<button type="button" class="lcKey dkOther" data-lib="move" data-key="'+key+'">Move to another binder</button>'+'</div>';
 }
 function strip(){
  const l=loose();
  return '<div class="dkStripTop"><b>Not in a binder <em>'+l.length+'</em></b>'+btn('see','See all','dkAll')+'</div><div class="dkStrip">'+(l.slice(0,24).map(k=>'<button type="button" data-pick="'+k+'" aria-label="'+esc(info(k).name)+'">'+thumb(info(k).id,info(k).r,info(k).scan)+'</button>').join('')||'<p>'+(all().length?'Every card you own is in a binder.':'Open a pack to get cards.')+'</p>')+'</div>';
 }
 function drawSide(){
  release?.();release=null;shut?.();shut=null;
  root.classList.toggle('dkMoving',mode==='move');
  if(phone){
   tab==='loose'&&mode==='cards'&&list();
   side.innerHTML=strip();release=finishGrid(side,retained);
   if(mode==='cards'){sheet?.remove();sheet=null;marks();return}
   if(!sheet){
    sheet=document.createElement('section');sheet.className='dkSheet';
    const inner=page.querySelector('.lc-inner'),main=page.querySelector('main'),a=inner.getBoundingClientRect(),b=main.getBoundingClientRect(),z=a.width/inner.offsetWidth||1;
    sheet.style.bottom=Math.max(0,(a.bottom-b.bottom)/z)+'px';inner.append(sheet);events(sheet);
   }
   sheet.dataset.mode=mode;
  }
  const el=panel();
  el.innerHTML=mode==='card'?cardHTML():mode==='move'?moveHTML():cardsHTML();
  if(mode==='card')book.paint(el);
  else if(mode==='move'){release=finishGrid(el,retained);marks();el.querySelector('.dkPage.on')?.scrollIntoView({block:'nearest',inline:'nearest'});return}
  else{
   const re=()=>{shown=PER;keep();fill();panel().querySelector('.dkGrid').scrollTop=0};
   if(phone)for(const f of el.querySelectorAll('.finishFilter'))f.dataset.short='';
   const a=filter(el.querySelector('.dkRank'),'bookFinish','Filter by rarity',[[-1,'All rarities','Rarity'],...ranks.map((r,i)=>[i,r])],kept.bookRank??-1,v=>{kept.bookRank=v;re()});
   const b=filter(el.querySelector('.dkSort'),'bookSort','Sort cards',[['recent','Newest'],['rare','Rarest first','Rarest'],['common','Common first','Common'],['name','Name A–Z','Name'],['copies','Most copies','Copies']],kept.bookSort||'recent',v=>{kept.bookSort=v;re()});
   shut=()=>[a,b].some(f=>f());
   el.querySelector('.dkTools input').oninput=e=>{term=e.target.value;shown=PER;fill();panel().querySelector('.dkGrid').scrollTop=0};
   const grid=el.querySelector('.dkGrid');
   grid.onscroll=()=>{if(shown<keys.length&&grid.scrollHeight-grid.scrollTop-grid.clientHeight<400){shown+=PER;fill(true)}};
   fill();
  }
  marks();
 }
 // ---- the book's pockets
 function marks(){
  if(!root)return;
  for(const el of root.querySelectorAll('.spread [data-slot]')){
   const i=+el.dataset.slot,k=el.querySelector('[data-card]')?.dataset.card;
   el.classList.toggle('sel',!!k&&k===key&&mode==='card');el.classList.toggle('from',!!k&&k===key&&mode==='move');el.classList.toggle('next',mode!=='card'&&target===i&&mode!=='move');
  }
  for(const b of panel()?.querySelectorAll('.dkPage')||[])b.classList.toggle('on',book.shows(+b.dataset.page*9));
 }
 function save(change){
  if(!current()){location.reload();return false}
  const before=JSON.stringify(s.volumes);
  change();
  if(full()){restore(before);say('Binder storage is full. Nothing changed.');return false}
  if(persist()===false){restore(before);return false}
  return true;
 }
 function restore(before){JSON.parse(before).forEach((v,i)=>{s.volumes[i].cards=v.cards;s.volumes[i].art=v.art})}
 function say(t){said=t;const el=panel()?.querySelector('[role=status]');if(el&&mode==='cards'||el&&mode==='see')el.textContent=t}
 const pad=(c,i)=>{while(c.length<i)c.push(null)};
 function nextEmpty(){let i=book.at();while(cards()[i])i++;return i}
 // One card from the panel goes into a pocket. What was there goes back to your cards.
 function put(k,i){
  const from=binderOf(k),here=cards().indexOf(k);
  if(here>=0&&here===i)return;
  if(here>=0)return trade(here,i,true);
  const old=cards()[i];
  if(!save(()=>{if(from)from.cards[from.cards.indexOf(k)]=null;const c=cards();pad(c,i);c[i]=k}))return;
  target=null;
  said=esc(info(k).name)+' is on page '+pageOf(i)+(old?'. '+esc(info(old).name)+' is not in a binder now.':from?', moved from '+esc(from.name)+'.':'.');
  book.go(i,k);settle();
 }
 function settle(){
  const grid=panel()?.querySelector('.dkGrid'),top=grid?.scrollTop||0;
  drawSide();const now=panel()?.querySelector('.dkGrid');if(now)now.scrollTop=top;said='';
 }
 function pick(k){
  const here=cards().indexOf(k);
  if(here>=0&&target==null){book.go(here,k);key=k;mode='card';return drawSide()}   // already in this binder: show where
  put(k,target??nextEmpty());
 }
 function addAll(){
  const some=keys.slice(),first=target??nextEmpty();let i=first;
  if(!some.length||!save(()=>{const c=cards();pad(c,i);for(const k of some){while(c[i])i++;c[i]=k}}))return;
  target=null;said=some.length+(some.length===1?' card added.':' cards added.');book.go(first,some[0]);settle();
 }
 // Two pockets of this binder trade places; an empty one just takes the card.
 function trade(i,j,stay){
  const a=cards()[i],b=cards()[j];
  if(i===j||!a)return false;
  if(!save(()=>{const c=cards();pad(c,j);c[j]=a;c[i]=b||null}))return false;
  target=null;key=a;mode=stay&&!phone?'cards':'card';
  said=b?'Swapped with '+esc(info(b).name):'Now on page '+pageOf(j)+', pocket '+(j%9+1);
  book.go(j,a);settle();return true;
 }
 function tap(i,k){   // a pocket in the book
  said='';
  if(mode==='move'){const from=cards().indexOf(key);if(from===i){mode='card';return drawSide()}return trade(from,i)}
  if(k){key=k;target=null;mode='card'}
  else{target=i;key=null;mode=phone?'see':'cards'}
  drawSide();
 }
 function carry(){book.plain();mode='move';drawSide();const f=cards().indexOf(key);if(!book.shows(f))book.go(f)}
 // ---- dragging. The book lifts its own cards; the panel's cards are lifted here. Both can be held over a small page to open it.
 let over=null,timer;
 function hover(x,y){
  const p=document.elementFromPoint(x,y)?.closest('.dkPage'),n=p?+p.dataset.page:null;
  if(n===over)return;
  clearTimeout(timer);over=n;
  for(const b of panel()?.querySelectorAll('.dkPage')||[])b.classList.toggle('aim',b===p);
  if(n!=null)timer=setTimeout(()=>book.turnTo(n*9),420);
 }
 function lifted(k){held=k;key=k;mode='move';drawSide()}
 function dropped(k,x,y,slot){
  clearTimeout(timer);const n=over;over=null;held=null;
  const from=cards().indexOf(k);
  if(slot!=null&&slot!==from)return trade(from,slot);
  if(n!=null){   // let go on a small page: its first empty pocket, or open it to choose a card to swap with
   let i=n*9;while(i<n*9+9&&cards()[i])i++;
   if(i<n*9+9)return trade(from,i);
   mode='move';book.turnTo(n*9);return drawSide();
  }
  mode=phone?'cards':'card';drawSide();
 }
 function events(el){
  el.addEventListener('click',e=>{
   if(suppress&&e.detail){suppress=false;e.stopPropagation();return}
   const p=e.target.closest('[data-pick]'),g=e.target.closest('[data-page]'),b=e.target.closest('[data-dk]');
   if(p){said='';return pick(p.dataset.pick)}
   if(g)return book.turnTo(+g.dataset.page*9);
   if(!b)return;
   const [a,v]=b.dataset.dk.split(':');said='';
   if(a==='tab'){tab=v;shown=PER;drawSide()}
   else if(a==='close'){mode='cards';key=target=null;drawSide()}
   else if(a==='see'){mode='see';target=null;drawSide()}
   else if(a==='all')addAll();
   else if(a==='stay'){mode='card';drawSide()}
   else if(a==='move')carry();
   else if(a==='replace'){book.plain();target=cards().indexOf(key);if(!book.shows(target))book.go(target);mode=phone?'see':'cards';key=null;drawSide()}
   else if(a==='out'){const k=key,i=cards().indexOf(k);if(save(()=>{cards()[i]=null})){said=esc(info(k).name)+' is not in a binder now.';mode='cards';key=null;tab='loose';book.go(i);settle()}}
   else if(a==='cover'){const k=key;if(save(()=>{shelf.active().art=info(k).scan})){said='Cover updated';drawSide();said=''}}
  });
  let d=null;
  const end=()=>{if(!d)return;clearTimeout(d.t);d.ghost?.remove();book.unaim();d=null};
  const lift=()=>{
   if(!d||d.ghost)return;
   const g=document.createElement('div'),face=d.el.querySelector('.lc-face').getBoundingClientRect();
   g.className='lifted';g.style.width=Math.max(face.width,phone?84:120)+'px';g.innerHTML=scan(d.k);document.body.append(g);book.paint(g);
   d.ghost=g;d.el.classList.add('dkHeld');try{el.setPointerCapture(d.id)}catch{}
   place(d.x,d.y);
  };
  const place=(x,y)=>{d.ghost.style.transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-55%) rotate(6deg)';book.aim(x,y)};
  el.addEventListener('pointerdown',e=>{
   const p=e.target.closest('[data-pick]');suppress=false;
   if(!p||e.button||!e.isPrimary)return;
   d={el:p,k:p.dataset.pick,x:e.clientX,y:e.clientY,id:e.pointerId,mouse:e.pointerType==='mouse'};
   if(!d.mouse)d.t=setTimeout(()=>{book.plain();lift()},290);
  });
  el.addEventListener('pointermove',e=>{
   if(!d||e.pointerId!==d.id)return;
   if(!d.ghost&&Math.hypot(e.clientX-d.x,e.clientY-d.y)>7){if(d.mouse){book.plain();lift()}else return end()}
   if(d.ghost)place(e.clientX,e.clientY);
  });
  el.addEventListener('pointerup',e=>{
   if(!d||e.pointerId!==d.id)return;
   const {ghost,k,el:p}=d,i=ghost?book.slotAt(e.clientX,e.clientY):null;
   end();p.classList.remove('dkHeld');
   if(!ghost)return;
   suppress=true;setTimeout(()=>{suppress=false},60);said='';
   if(i!=null)put(k,i);
  });
  el.addEventListener('pointercancel',()=>{d?.el.classList.remove('dkHeld');end()});
  el.addEventListener('touchmove',e=>{if(d?.ghost)e.preventDefault()},{passive:false});
  el.addEventListener('dragstart',e=>e.preventDefault());
  el.addEventListener('contextmenu',e=>{if(e.target.closest('[data-pick]'))e.preventDefault()});
 }
 // ---- the book asks for these
 function html(sortBy,words){
  const label=['Sort','Rarity','A – Z','Copies'][sortBy];
  return '<div class="album desk"><div class="leather"><div class="spread"></div><div class="rings"><i></i><i></i><i></i></div></div>'+
   '<div class="pagebar"><button class="lcKey dkE" data-lib="edit" data-i="'+shelf.index()+'" aria-label="Edit binder">'+icon('edit')+'<span>Edit binder</span></button><button type="button" class="lcKey dkF" aria-label="Find a card">'+icon('find')+'<span>Find a card</span></button>'+
   '<div class="dkFind">'+field('Find a card in this binder',words,'Find a card')+'<button type="button" class="lcKey dkX" data-nofind aria-label="Close search">'+icon('x')+'</button></div>'+
   '<button class="lcKey dkT" aria-label="Previous page" data-turn="-1">'+icon('back')+'</button><b aria-live="polite"></b><button class="lcKey dkT" aria-label="Next page" data-turn="1">'+icon('next')+'</button>'+
   '<label class="lcKey dkS'+(sortBy?' on':'')+'">'+icon('sort')+'<span>'+label+'</span><select aria-label="Sort binder">'+['My order','Rarity','A – Z','Copies'].map((v,i)=>'<option'+(sortBy===i?' selected':'')+'>'+v+'</option>').join('')+'</select></label>'+
   '<button type="button" class="lcKey insertPage" aria-expanded="false" aria-label="Insert a blank page">'+icon('plus')+'<span>Page</span></button><span class="insertOptions"></span></div><aside class="dkSide" aria-label="Your cards"></aside></div>';
 }
 function mount(el){
  root=el;side=$('.dkSide');sheet=null;events(side);
  if(key&&!cards().includes(key)){key=null;mode='cards'}
  if(target!=null&&mode!=='see'&&phone)target=null;
  drawSide();
 }
 function dispose(){release?.();release=null;shut?.();shut=null;clearTimeout(timer);over=held=null;sheet?.remove();sheet=null;root=null}
 function reset(open){mode=open&&phone?'see':'cards';tab='loose';key=target=null;term='';shown=PER;said=''}
 function back(){   // Back and Esc put the panel away first
  if(shut?.())return true;
  if(mode==='move'){mode='card';drawSide();return true}
  if(mode==='cards'&&target==null||!phone&&mode==='card')return false;
  mode='cards';key=target=null;drawSide();return true;
 }
 return {html,mount,dispose,marks,tap,lifted,hover,dropped,reset,back,loose,set book(b){book=b}};
}
