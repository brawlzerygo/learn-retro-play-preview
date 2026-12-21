// Page numbers and pocket indices are independent of how many leaves fit onscreen.
export function album({state,shelf,face,info,used,paint,esc,persist,current}){
 let focusKey,start=0,sort=0,term='',order,visible,size,root,book,drag,selected,observer,busy=false
 const q=s=>root.querySelector(s)
 function html(compact=false){
  return `<div class="album">
   ${shelf.head()}
   <div class="tools"><input type="search" aria-label="Find a card" placeholder="Find a card" value="${esc(term)}"><select aria-label="Sort binder">${['My order','Rarity','A – Z','Copies'].map((v,i)=>'<option '+(sort===i?'selected':'')+'>'+v+'</option>').join('')}</select><button id="arrange">Move</button></div>
   <div class="leather"><div class="spread"></div><div class="rings"><i></i><i></i><i></i></div></div>
   <div class="pagebar"><button aria-label="Previous page" data-turn="-1">‹</button><b aria-live="polite"></b><button aria-label="Next page" data-turn="1">›</button></div>
   <div class="hint" role="status"></div>
   ${compact?'':'<div class="row"><button data-do="earn">Earn tickets</button><button data-do="cup">CPU Cup</button></div>'}
  </div>`
 }
 function refresh(){
  order=shelf.active().cards
  if(focusKey!=null)start=Math.max(0,Math.floor((typeof focusKey==='number'?focusKey:order.indexOf(focusKey))/size)*size)
  visible=order
  if(term||sort){
   visible=order.filter(k=>k&&info(k).name.toLowerCase().includes(term.toLowerCase()))
   if(sort)visible.sort((x,y)=>sort===1?info(y).r-info(x).r:sort===2?info(x).name.localeCompare(info(y).name):state.owned[y]-state.owned[x])
  }
  if(!term&&!sort){
   const capacity=(Math.floor(order.length/size)+1)*size
   if(start>=capacity)start=capacity-size
  }else if(start>=length())start=0
  show()
 }
 function length(){return !term&&!sort?visible.length+1:visible.length}
 function controls(){
  const pages=Math.max(1,Math.ceil(length()/9)),n=start/9+1
  q('.pagebar b').textContent=!visible.length?'No cards':(size===18&&n<pages?'Pages '+n+'–'+(n+1):'Page '+n)+' / '+pages
  q('[data-turn="-1"]').disabled=!start
  q('[data-turn="1"]').disabled=start+size>=length()
  q('.hint').textContent=!visible.length?'No matching cards':selected!=null?'Choose a pocket on this page or turn the page.':term||sort?'Clear search and choose My order to rearrange.':root.classList.contains('moving')?'Tap a card, then a pocket. Tap again to cancel.':size===9?'Swipe to turn · Hold to move':'Drag to swap · Move across pages with Move'
  if(selected!=null)q('.hint').innerHTML='<button class="primary" data-lib="move" data-key="'+order[selected]+'">Move to another binder</button>'
  if(!visible.length&&!term)q('.hint').textContent='Choose an empty pocket to add a card.'
  q('#arrange').disabled=!!(term||sort)||!visible.length
  book.querySelectorAll('[data-slot]').forEach(el=>el.classList.toggle('chosen',+el.dataset.slot===selected))
 }
 function pocket(index){
  const k=visible[index],n=state.owned[k]
  const desc=k?info(k).name+', '+info(k).tag+', '+n+' owned':'Empty pocket'
  return `<button class="pocket" data-slot="${index}" aria-label="${esc(desc)}" ${k?'data-do="view:'+k+'"':!sort&&!term?'data-do="slot:'+index+'"':''}>${k?face(k)+(n>1||used(k)||state.bound?.owned[k]?'<em>'+(state.bound?.owned[k]?'Account only ×'+state.bound.owned[k]+' ':'')+(used(k)?'In use ':'')+(n>1?'×'+n:'')+'</em>':''):!sort&&!term?'<span class="addPocket">+</span>':''}</button>`
 }
 function show(dir=0,scrub=false){
  const old=[...book.children]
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
    motion.cancel();busy=false
   }
   motion.onfinish=()=>finish(motion.playbackRate<0)
   return {motion,finish}
  }
  const turn=outgoing.animate(frames(-90*dir),{duration:half,easing:'ease-in',fill:'forwards'})
  turn.onfinish=()=>{
   old.forEach(el=>el.remove())

   incoming.animate(frames(90*dir),{duration:half,direction:'reverse',easing:'ease-in'}).onfinish=()=>{busy=false}
  }
 }
 function turn(dir){
  if(busy||start+dir*size<0||start+dir*size>=length())return
  start+=dir*size;show(dir)
 }
 function swap(i,j){
  if(i===j||!order[i]||term||sort)return
  if(!current())return location.reload()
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
  book.setPointerCapture(drag.id);drag.ghost=ghost;slot.classList.add('lift')
  position(drag.x,drag.y)
 }
 function position(x,y){
  const g=drag.ghost
  g.style.transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-55%) rotate(-5deg) scale(1.07)'
  const box=book.getBoundingClientRect()
  const d=y<box.top||y>box.bottom?0:x<box.left+12?-1:x>box.right-12?1:0
  if(d!==drag.edge){
   clearTimeout(drag.timer);drag.edge=d
   if(d)drag.timer=setTimeout(()=>turn(d),580)
  }
  book.querySelector('.target')?.classList.remove('target')
  document.elementFromPoint(x,y)?.closest('[data-slot]')?.classList.add('target')
 }
 function cancel(){
  if(!drag)return
  if(drag.flip)drag.flip.finish(true)
  clearTimeout(drag.timer);drag.ghost?.remove();drag.slot?.classList.remove('lift')
  book.querySelector('.target')?.classList.remove('target');drag=null
 }
 function dispose(){cancel();observer?.disconnect();selected=null}
 function mount(){
  root=document.querySelector('#lrCards .album')||document.querySelector('.album')
  root.style.setProperty('--dye',shelf.colors[shelf.active().color])
  book=q('.spread');busy=false
  const resize=()=>{
   const next=root.clientWidth>=700?18:9
   if(size===next&&book.children.length)return
   cancel();size=next;start=Math.floor(start/size)*size;refresh()
  }
  observer=new ResizeObserver(resize);observer.observe(root);resize()
  const arrange=q('#arrange')
  function moving(on){
   selected=null;root.classList.toggle('moving',on);arrange.classList.toggle('on',on)
   arrange.textContent=on?'Done':'Move';controls()
  }
  arrange.onclick=()=>moving(!root.classList.contains('moving'))
  q('input').oninput=e=>{term=e.target.value.trim();start=0;moving(false);refresh()}
  q('select').onchange=e=>{sort=e.target.selectedIndex;start=0;moving(false);refresh()}
  for(const b of root.querySelectorAll('[data-turn]'))b.onclick=()=>turn(+b.dataset.turn)
  let suppress=false
  book.onclick=e=>{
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
   drag={slot,x:e.clientX,y:e.clientY,id:e.pointerId,mouse:e.pointerType==='mouse',can:slot?.dataset.do?.startsWith('view:')&&!sort&&!term}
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
      drag.dir=dir;start+=dir*9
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
   const {slot,x,y,ghost,swipe,flip,dir,vertical}=drag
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
    if(to&&!busy)swap(+slot.dataset.slot,+to.dataset.slot)
   }else if(swipe&&!vertical&&Math.abs(e.clientX-x)>Math.max(36,Math.abs(e.clientY-y)))turn(e.clientX<x?1:-1)
  }
  book.onpointercancel=cancel
 }
 function locate(k){focusKey=k;start=sort=0;term=''}
 return {html,mount,dispose,locate}
}
