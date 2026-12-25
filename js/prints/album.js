// Page numbers and pocket indices are independent of how many leaves fit onscreen.
// `desk` (js/binder-desk.js) is your own open binder: it draws the panel beside the book and decides what a press or a drop does.
// Trading passes `view` ({attr,tag}): the same pages and page turn, with nothing to move or sort.
export function album({state,shelf,face,info,used,paint,esc,persist,current,view,phone,field,desk,stash}){
 let focusKey,start=0,sort=0,term='',order,visible,size,root,book,drag,selected,observer,busy=false
 let choosing=false,undoPage=null
 const q=s=>root.querySelector(s)
 function html(compact=false){
  if(desk)return desk.html(sort,term)
  if(view&&!view.side)return `<div class="album"><div class="leather"><div class="spread"></div><div class="rings"><i></i><i></i><i></i></div></div><div class="pagebar"><button aria-label="Previous page" data-turn="-1">‹</button><b aria-live="polite"></b><button aria-label="Next page" data-turn="1">›</button></div></div>`
  if(field){
   const v=shelf.active(),a=shelf.art(v.art,false),n=shelf.count(v)
   const insert='<button type="button" class="lcKey insertPage" aria-expanded="false" aria-label="Insert a blank page">+ Page</button><span class="insertOptions"></span>'
   const custom=`<button class="lcKey" data-lib="edit" data-i="${shelf.index()}">Customize</button>`
   const tools=`<div class="tools">${field('Find a card',term)}<label class="lcSort"><select aria-label="Sort binder">${['My order','Rarity','A – Z','Copies'].map((v,i)=>'<option '+(sort===i?'selected':'')+'>'+v+'</option>').join('')}</select></label>${view?'':`<button id="arrange" class="lcKey">${phone?'Move':'Move cards'}</button>${phone?'':insert+custom}`}</div>`
   const hint='<div class="hint" role="status">'+(view?phone?'Swipe to turn':'Tap a card to read it':'')+'</div>'
   return `<div class="album"><aside class="bookSide" style="--art:url(${a.src})">${phone?'':`<i class="${a.whole?'whole':''}"></i><div class="bookId"><div class="lcLab">${view?esc(view.side)+(/s$/i.test(view.side)?'’':'’s')+' binder · ':''}${n} card${n===1?'':'s'}</div><h2>${esc(v.name)}</h2></div>`}${tools}${phone?'':hint}</aside>
   <div class="leather"><div class="spread"></div><div class="rings"><i></i><i></i><i></i></div></div>
   <div class="pagebar"><button class="lcKey" aria-label="Previous page" data-turn="-1"><svg viewBox="0 0 24 24"><path d="m15 5-7 7 7 7"/></svg></button><b aria-live="polite"></b><button class="lcKey" aria-label="Next page" data-turn="1"><svg viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg></button>${phone&&!view?insert:''}</div>${phone?(view?'':custom)+hint:''}</div>`
  }
  return `<div class="album">
   ${shelf.head()}
   <div class="tools"><input type="search" aria-label="Find a card" placeholder="Find a card" value="${esc(term)}"><select aria-label="Sort binder">${['My order','Rarity','A – Z','Copies'].map((v,i)=>'<option '+(sort===i?'selected':'')+'>'+v+'</option>').join('')}</select><button id="arrange">Move</button></div>
   <div class="leather"><div class="spread"></div><div class="rings"><i></i><i></i><i></i></div></div>
   <div class="pagebar"><button aria-label="Previous page" data-turn="-1">‹</button><b aria-live="polite"></b><button aria-label="Next page" data-turn="1">›</button><button type="button" class="insertPage" aria-expanded="false" aria-label="Insert a blank page">+ Page</button><span class="insertOptions"></span></div>
   <div class="hint" role="status"></div>
   ${compact?'':'<div class="row"><button data-do="earn">Earn tickets</button><button data-do="cup">CPU Cup</button></div>'}
  </div>`
 }
 function refresh(){
  order=shelf.active().cards
  if(focusKey!=null)start=Math.max(0,Math.floor((typeof focusKey==='number'?focusKey:order.indexOf(focusKey))/size)*size)
  visible=order
  if(term||sort){
   visible=order.filter(k=>k&&(info(k).name+(view?' '+info(k).tag:'')).toLowerCase().includes(term.toLowerCase()))
   if(sort)visible.sort((x,y)=>sort===1?info(y).r-info(x).r:sort===2?info(x).name.localeCompare(info(y).name):state.owned[y]-state.owned[x])
  }
  if(!term&&!sort&&!view){
   const capacity=(Math.floor(order.length/size)+1)*size
   if(start>=capacity)start=capacity-size
  }else if(start>=length())start=0
  show()
 }
 function length(){return !term&&!sort&&!view?visible.length+1:visible.length}
 function controls(){
  const pages=Math.max(1,Math.ceil(length()/9)),n=start/9+1
  q('.pagebar b').textContent=!visible.length?'No cards':desk&&phone?n+' / '+pages:(size===18&&n<pages?'Pages '+n+'–'+(n+1):'Page '+n)+(desk?' of ':' / ')+pages
  q('[data-turn="-1"]').disabled=!start
  q('[data-turn="1"]').disabled=start+size>=length()
  if(view)return
  if(desk)desk.marks()
  else q('.hint').textContent=!visible.length?'No matching cards':selected!=null?'Choose a pocket on this page or turn the page.':term||sort?'Clear search and choose My order to rearrange.':root.classList.contains('moving')?'Tap a card, then a pocket. Tap again to cancel.':size===9?'Swipe to turn · Hold to move':'Drag to swap · Move across pages with Move'
  if(!desk&&selected!=null)q('.hint').innerHTML='<button class="primary lcCta" data-lib="move" data-key="'+order[selected]+'">Move to another binder</button>'
  if(!desk&&!visible.length&&!term)q('.hint').textContent='Choose an empty pocket to add a card.'
  const insert=q('.insertPage'),optionsBox=q('.insertOptions')
  optionsBox.replaceChildren()
  q('.pagebar').classList.toggle('pageAction',!!(choosing||undoPage));root.classList.toggle('paging',!!(choosing||undoPage))
  insert.disabled=!!(sort||term||root.classList.contains('moving'))
  insert.setAttribute('aria-expanded',String(choosing))
  if(choosing){
   const options=[n]
   if(size===18&&n<pages)options.push(n+1)
   optionsBox.innerHTML=options.map(i=>'<button type="button" class="lcKey" data-after="'+i+'">After page '+i+'</button>').join('')+'<button type="button" class="lcKey" data-cancel>Cancel</button>'
  }else if(undoPage){
   optionsBox.innerHTML='Page '+(undoPage.at/9+1)+' added <button type="button" class="lcKey" data-undo-page>Undo</button><button type="button" class="lcKey" data-done-page>Done</button>'
  }
  if(desk)return
  q('#arrange').disabled=!!(term||sort)||!visible.length
  book.querySelectorAll('[data-slot]').forEach(el=>el.classList.toggle('chosen',+el.dataset.slot===selected))
 }
 function pocket(index){
  const k=visible[index]
  if(view)return k?`<button type="button" class="pocket" data-slot="${index}" ${view.attr(k)}>${face(k)}${view.tag(k)}</button>`:`<span class="pocket" data-slot="${index}"></span>`
  const n=state.owned[k]
  const desc=k?info(k).name+', '+info(k).tag+', '+n+' owned':'Empty pocket'
  return `<button class="pocket" data-slot="${index}" aria-label="${esc(desc)}" ${desk?'':k?'data-do="view:'+k+'"':!sort&&!term?'data-do="slot:'+index+'"':''}>${k?face(k)+(n>1||used(k)||state.bound?.owned[k]?'<em>'+(state.bound?.owned[k]?'Account only ×'+state.bound.owned[k]+' ':'')+(used(k)?'In use ':'')+(n>1?'×'+n:'')+'</em>':''):!sort&&!term?'<span class="addPocket">+</span>':''}</button>`
 }
 function show(dir=0,scrub=false){
  const old=[...book.children]
  if(desk&&!dir)stash(book)
  book.replaceChildren()
  for(let i=0;i<size;i+=9){
   const leaf=document.createElement('div')
   leaf.className='leaf'
   leaf.innerHTML=Array.from({length:9},(_,j)=>pocket(start+i+j)).join('')
   book.append(leaf)
  }
  paint(book);controls()
  if(focusKey!=null){
   book.querySelector('[data-card="'+focusKey+'"]')?.closest('button').classList.add('arrived')
   focusKey=null
  }
  if(!dir||matchMedia('(prefers-reduced-motion: reduce)').matches)return
  // Turn the outgoing sheet to edge-on, then show its reverse on the opposite side.
  const wide=size===18,from=dir>0&&wide?1:0,to=wide?1-from:0
  const outgoing=old[from],incoming=book.children[to]
  const frames=(angle)=>[{transform:'rotateY(0deg)',filter:'brightness(1)'},{transform:'rotateY('+angle+'deg)',filter:'brightness(.53)'}]
  const layer=(el,index)=>{
   el.classList.add('turning')
   el.style.left=index?'auto':'0';el.style.right=index?'0':'auto'
   book.append(el)
  }
  busy=true
  const bar=q('.pagebar')
  bar.inert=true
  const done=()=>{bar.inert=false;busy=false}
  if(wide)layer(old[to],to)
  layer(outgoing,from)
  const hinge=wide&&from===0?'right':'left'
  outgoing.style.transformOrigin=hinge
  incoming.style.transformOrigin=wide&&to===0?'right':'left'
  const half=wide?245:390
  if(!wide){
   const leaf=dir>0?outgoing:incoming
   if(dir<0){book.prepend(outgoing);incoming.style.zIndex=4}
   const motion=leaf.animate(frames(-91),{duration:half,direction:dir>0?'normal':'reverse',easing:'ease-in-out',fill:'both'})
   if(scrub)motion.pause()
   const finish=back=>{
    if(back){
     start-=dir*size
     incoming.remove();outgoing.classList.remove('turning');controls()
    }else{
     incoming.style.zIndex='';outgoing.remove()
    }
    motion.cancel();done()
   }
   motion.onfinish=()=>finish(motion.playbackRate<0)
   return {motion,finish}
  }
  const turn=outgoing.animate(frames(-90*dir),{duration:half,easing:'ease-in',fill:'forwards'})
  turn.onfinish=()=>{
   old.forEach(el=>el.remove())

   incoming.animate(frames(90*dir),{duration:half,direction:'reverse',easing:'ease-in'}).onfinish=done
  }
 }
 function turn(dir){
  if(busy||start+dir*size<0||start+dir*size>=length())return
  choosing=false;undoPage=null
  start+=dir*size;show(dir)
 }
 function swap(i,j){
  if(i===j||!order[i]||term||sort)return
  if(!current())return location.reload()
  undoPage=null;choosing=false
  ;[order[i],order[j]]=[order[j]||null,order[i]]
  shelf.active().cards=order;persist()
  const nodes=[...book.querySelectorAll('[data-slot]')]
  for(const el of nodes)if([i,j].includes(+el.dataset.slot)){
   const wrap=document.createElement('div')
   wrap.innerHTML=pocket(+el.dataset.slot);el.replaceWith(wrap.firstChild)
  }
  paintMissing()
  controls()
 }
 function paintMissing(){
  for(const el of book.querySelectorAll('.pocket:has(.card,.lc-scan):not(:has(canvas))'))paint(el)
 }
 function lift(){
  if(!drag||drag.swipe||drag.ghost)return
  const {slot}=drag,box=slot.getBoundingClientRect(),ghost=document.createElement('div')
  ghost.className='lifted';ghost.style.width=box.width+'px'
  ghost.innerHTML=face(order[+slot.dataset.slot])
  document.body.append(ghost);paint(ghost)
  book.setPointerCapture(drag.id);drag.ghost=ghost;slot.classList.add('lift');drag.k=order[+slot.dataset.slot]
  if(desk)desk.lifted(drag.k)
  position(drag.x,drag.y)
 }
 function position(x,y){
  const g=drag.ghost
  g.style.transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-55%) rotate(-5deg) scale(1.07)'
  aim(x,y)
  if(desk)desk.hover(x,y)
 }
 // A held card near the book's edge turns the page; over a pocket it lights that pocket.
 let edge=0,edgeTimer
 function aim(x,y){
  const box=book.getBoundingClientRect(),far=desk&&!phone?34:1e4   // past the edge of your own book is the panel, not the next page
  const d=y<box.top||y>box.bottom?0:x<box.left+12&&x>box.left-far?-1:x>box.right-12&&x<box.right+far?1:0
  if(d!==edge){
   clearTimeout(edgeTimer);edge=d
   if(d)edgeTimer=setTimeout(()=>{turn(d);edge=0},580)
  }
  book.querySelector('.target')?.classList.remove('target')
  document.elementFromPoint(x,y)?.closest('.spread [data-slot]')?.classList.add('target')
 }
 function unaim(){clearTimeout(edgeTimer);edge=0;book.querySelector('.target')?.classList.remove('target')}
 function cancel(){
  if(!drag)return
  if(drag.flip)drag.flip.finish(true)
  clearTimeout(drag.timer);unaim();drag.ghost?.remove();drag.slot?.classList.remove('lift');drag=null
 }
 function dispose(){desk?.dispose();if(root)q('.pagebar').inert=false;choosing=false;undoPage=null;cancel();observer?.disconnect();selected=null}
 function mount(el){
  root=el||document.querySelector('#lrCards .album')||document.querySelector('.album')
  root.style.setProperty('--dye',shelf.colors[shelf.active().color])
  book=q('.spread');busy=false
  if(desk)desk.mount(root)
  const resize=()=>{
   const next=root.clientWidth>=700?18:9
   if(size===next&&book.children.length)return
   cancel();size=next;start=Math.floor(start/size)*size;refresh()
  }
  observer=new ResizeObserver(resize);observer.observe(root);resize()
  for(const b of root.querySelectorAll('[data-turn]'))b.onclick=()=>turn(+b.dataset.turn)
  let suppress=false
  if(!view)tools()
  else if(view.side){
   q('input').oninput=e=>{term=e.target.value.trim();start=0;refresh()}
   q('select').onchange=e=>{sort=e.target.selectedIndex;start=0;refresh()}
  }
  function tools(){
  q('.insertPage').onclick=()=>{
   if(busy||drag)return
   choosing=!choosing
   controls()
   if(choosing)q('[data-after]').focus({preventScroll:true})
  }
  q('.insertOptions').onclick=e=>{
   const b=e.target.closest('[data-after],[data-cancel],[data-undo-page],[data-done-page]')
   if(!b||busy||drag||term||sort||root.classList.contains('moving'))return
   choosing=false
   if(b.hasAttribute('data-done-page'))undoPage=null
   if(b.matches('[data-cancel],[data-done-page]')){controls();q('.insertPage').focus();return}
   if(!current())return location.reload()
   const v=shelf.active(),before=v.cards
   let next,offset
   if(b.dataset.after){
    const at=Number(b.dataset.after)*9
    // The last page already has virtual empty pockets. Pad only to its boundary.
    next=before.slice()
    if(at>=next.length)while(next.length<at)next.push(null)
    else next.splice(at,0,...Array(9).fill(null))
    undoPage={at,before,start}
    offset=Math.floor(at/size)*size
   }else{
    if(!undoPage)return
    next=undoPage.before
    offset=Math.floor(undoPage.start/size)*size
    undoPage=null
   }
   v.cards=next
   if(b.dataset.after && JSON.stringify({action:'layout',volumes:state.volumes,volume:state.volume||0,byDeck:state.byDeck,artSlots:state.artSlots}).length>299900){
    v.cards=before;undoPage=null;controls()
    q('.hint').textContent='Binder storage is full. No changes saved.'
    return
   }
   if(persist()===false){v.cards=before;undoPage=null;controls();return}
   const dir=Math.sign(offset-start)
   start=offset;order=visible=next
   show(dir)
   if(!busy)(q('[data-undo-page]')||q('.insertPage')).focus({preventScroll:true})
  }
  if(desk){
   const box=q('.dkFind input'),pick=q('.dkS select'),find=on=>{root.classList.toggle('finding',on);if(on)box.focus()}
   find(!!term)
   q('.dkF').onclick=()=>find(true)
   q('[data-nofind]').onclick=()=>{box.value=term='';start=0;find(false);refresh()}
   box.oninput=()=>{term=box.value.trim();start=0;choosing=false;undoPage=null;refresh()}
   pick.onchange=()=>{sort=pick.selectedIndex;start=0;choosing=false;undoPage=null;named();refresh()}
   return
  }
  const arrange=q('#arrange')
  function moving(on){
   choosing=false;undoPage=null
   selected=null;root.classList.toggle('moving',on);arrange.classList.toggle('on',on)
   arrange.textContent=on?'Done':field&&!phone?'Move cards':'Move';controls()
  }
  arrange.onclick=()=>moving(!root.classList.contains('moving'))
  q('input').oninput=e=>{term=e.target.value.trim();start=0;moving(false);refresh()}
  q('select').onchange=e=>{sort=e.target.selectedIndex;start=0;moving(false);refresh()}
  }
  book.onclick=e=>{
   if(desk){
    e.stopPropagation()
    const slot=e.target.closest('[data-slot]')
    if(suppress&&e.detail||busy||!slot)return
    const k=visible[+slot.dataset.slot]
    if(k||!sort&&!term)desk.tap(k?order.indexOf(k):+slot.dataset.slot,k)
    return
   }
   if((suppress&&e.detail)||busy||root.classList.contains('moving')){
    e.stopPropagation()
    const slot=e.target.closest('[data-slot]')
    if((suppress&&e.detail)||busy||!slot)return
    const i=+slot.dataset.slot
    if(selected==null){if(order[i])selected=i}
    else{const src=selected;selected=null;swap(src,i)}
    controls()
   }
  }
  book.oncontextmenu=e=>e.preventDefault()
  book.ondragstart=e=>e.preventDefault()
  book.onpointerdown=e=>{
   if(!e.isPrimary||e.button||busy)return
   suppress=false
   const slot=e.target.closest('[data-slot]')
   drag={slot,x:e.clientX,y:e.clientY,id:e.pointerId,mouse:e.pointerType==='mouse',can:(desk?!!visible[+slot?.dataset.slot]:slot?.dataset.do?.startsWith('view:'))&&!sort&&!term}
   e.target.setPointerCapture(e.pointerId);drag.scroll=(root.closest('article')||root.closest('main')).scrollTop
   if(drag.can&&!drag.mouse)drag.timer=setTimeout(lift,290)
  }
  book.onpointermove=e=>{
   if(!drag||drag.id!==e.pointerId)return
   if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>7&&!drag.ghost){
    clearTimeout(drag.timer)
    if(drag.can&&drag.mouse)lift()
    else if(!drag.swipe){
     drag.swipe=true
     const dx=e.clientX-drag.x,dy=e.clientY-drag.y
     drag.vertical=Math.abs(dy)>Math.abs(dx)
     const dir=dx<0?1:-1
     if(!drag.vertical&&size===9&&start+dir*9>=0&&start+dir*9<visible.length&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      book.setPointerCapture(e.pointerId)
      choosing=false;undoPage=null;drag.dir=dir;start+=dir*9
      drag.flip=show(dir,true)
     }
    }
   }
   if(drag.vertical)(root.closest('article')||root.closest('main')).scrollTop=drag.scroll+drag.y-e.clientY
   if(drag.flip)drag.flip.motion.currentTime=Math.max(0,Math.min(380,(drag.x-e.clientX)*drag.dir/book.clientWidth*390))
   if(drag.ghost)position(e.clientX,e.clientY)
  }
  book.onpointerup=e=>{
   if(!drag||drag.id!==e.pointerId)return
   const {slot,x,y,ghost,swipe,flip,dir,vertical,k}=drag
   drag.flip=null
   cancel()
   suppress=!!(ghost||swipe)
   if(flip){
    if((x-e.clientX)*dir>36)flip.motion.play()
    else if(flip.motion.currentTime>0)flip.motion.reverse()
    else flip.finish(true)
   }else if(ghost){
    selected=null
    const to=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-slot]')
    if(desk)desk.dropped(k,e.clientX,e.clientY,busy?null:slotAt(e.clientX,e.clientY))
    else if(to&&!busy)swap(+slot.dataset.slot,+to.dataset.slot)
   }else if(swipe&&!vertical&&Math.abs(e.clientX-x)>Math.max(36,Math.abs(e.clientY-y)))turn(e.clientX<x?1:-1)
  }
  book.onpointercancel=()=>{const k=drag?.ghost&&drag.k;cancel();if(k)desk?.dropped(k,-1,-1,null)}
 }
 function slotAt(x,y){const el=document.elementFromPoint(x,y)?.closest('.spread [data-slot]');return el?+el.dataset.slot:null}
 function named(){const l=q('.dkS');if(l){l.classList.toggle('on',!!sort);l.querySelector('span').textContent=['Sort','Rarity','A – Z','Copies'][sort];l.querySelector('select').selectedIndex=sort}}
 // Search and Sort off, so every pocket is where it really is
 function plain(){if(!sort&&!term)return;const k=visible.slice(start,start+size).find(Boolean);sort=0;term='';named();q('.dkFind input').value='';root.classList.remove('finding');start=Math.max(0,Math.floor(order.indexOf(k)/size)*size);refresh()}
 // Your own binder: open the page with this pocket and light its card
 function go(i,k){order=shelf.active().cards;if(sort||term){sort=0;term='';named();q('.dkFind input').value='';root.classList.remove('finding')}if(busy)return setTimeout(()=>root?.isConnected&&go(i,k),120);focusKey=null;start=Math.floor(i/size)*size;refresh();const el=book.querySelector('[data-slot="'+i+'"]');if(k&&el)el.classList.add('arrived')}
 function turnTo(i){if(busy||drag?.flip)return;order=shelf.active().cards;if(sort||term)plain();const to=Math.floor(i/size)*size;if(to===start)return;visible=order;const d=to>start?1:-1;start=to;choosing=false;undoPage=null;show(d)}
 const shows=i=>!sort&&!term&&i>=start&&i<start+size,at=()=>sort||term?0:start
 function locate(k){focusKey=k;start=sort=0;term=''}
 // Trading keeps its own search box and picks which binder is open.
 function find(text){term=text.trim();start=0;if(root?.isConnected)refresh()}
 return {html,mount,dispose,locate,find,go,turnTo,plain,shows,at,aim,unaim,slotAt,paint}
}
