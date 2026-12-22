import {plaza,lightPlaza} from './plaza.js'
// Each finish has one home. Books store pocket positions, never inventory counts.
export function reconcile(state){
 const unfiled=new Set(Object.keys(state.owned).filter(k=>state.owned[k]>0))
 for(const v of state.volumes){
  v.cards=v.cards.map(k=>unfiled.delete(k)?k:null)
  // A full nine-pocket boundary represents an intentionally blank last page.
  while(v.cards.length%9&&!v.cards.at(-1))v.cards.pop()
 }

}
export const palette=['#97441f','#53336f','#1e525c','#8a2636','#293146','#316044']
const colors=['Copper','Amethyst','Ocean','Crimson','Midnight','Forest']
const artwork=[89631139,46986414,73580471,44508094,38033121,70095154]
const volume=i=>'Vol. '+String(i+1).padStart(2,'0')
export function library({state,info,esc,modal,persist,current,go,open,compact=false,phone,field,art}){
 const books=state.volumes??=[
  {name:'My collection',color:0,art:artwork[0],cards:state.order||[]},
  {name:'Hall of fame',color:1,art:artwork[1],cards:[]},
  {name:'Trade binder',color:2,art:artwork[3],cards:[]}
 ]
 delete state.order
 const index=()=>books[state.volume]?state.volume:0
 const active=()=>books[index()]
 const count=v=>v.cards.reduce((n,k)=>n+(state.owned[k]||0),0)
 const total=v=>count(v)+' card'+(count(v)===1?'':'s')
 function save(){
  if(!current()){location.reload();return false}
  return persist()!==false
 }
 function enter(i,k){
  state.volume=i
  if(save())open(k)
 }
 function cover(v,i){
  if(compact){
   const a=art(v.art,true)
   return `<span class="bookCover" style="--dye:${palette[v.color]};--art:url(${a.src})"><i class="${a.whole?'whole':''}"></i><b>${esc(v.name)}</b></span>`
  }
  return `<span class="cover" style="--dye:${palette[v.color]}"><img class="scan" loading="lazy" decoding="async" alt="" src="../../img/${v.art}.webp"><small>LR · ${volume(i)}</small><b>${esc(v.name)}</b></span>`
 }
 // Cards: the binders themselves. The search box and New binder sit above the list and stay put.
 function bar(){
  const full=books.length>=100
  return `<div class="shelfBar">${field(phone?'Search binders':'Search by binder name','','Search by binder name')}<button class="lcCta" data-lib="new" ${full?'disabled':''}>${full?(phone?'Limit reached':'Binder limit reached'):'+ New binder'}</button></div><div class="lcCount"><span class="lcLab">${books.length} binder${books.length===1?'':'s'}</span></div>`
 }
 function tiles(){
  reconcile(state)
  return `<div class="bookList">${books.map((v,i)=>{
   const a=art(v.art,false)
   return `<div class="bookTile" style="--dye:${palette[v.color]};--art:url(${a.src})"><i class="${a.whole?'whole':''}"></i><button data-lib="open" data-i="${i}">${cover(v,i)}<b>${esc(v.name)}</b><small>${total(v)}</small><span class="peek">${v.cards.filter(Boolean).slice(0,3).map(k=>`<img loading="lazy" alt="" src="img/t/${info(k).scan}.webp">`).join('')}</span></button><button class="lcKey" data-lib="edit" data-i="${i}" aria-label="Customize ${esc(v.name)}">Customize</button></div>`}).join('')}</div>
   <p class="bookEmpty" hidden>No matching binders.</p>${books.length?'':'<p>Create a binder to organize cards from All cards.</p>'}`
 }
 function html(all=false){
  if(compact)return tiles()
  reconcile(state)
  return `<div class="shop">${compact?'':plaza(state,info,esc)}
   <div class="shelf"><div class="balance"><div><small>${books.length} binder${books.length===1?'':'s'}</small>${all?'':'<h2>My binders</h2>'}</div><button class="primary" data-lib="new" ${compact&&books.length>=100?'disabled':''}>${compact&&books.length>=100?'Binder limit reached':'+ New binder'}</button></div>
   <input type="search" placeholder="${all?'Search by binder name':'Find a card across all binders'}" aria-label="${all?'Search by binder name':'Search all binders'}" >
   <div class="volumes">${(compact&&!all?books.slice(0,3):books).map((v,i)=>`<div><button data-lib="open" data-i="${i}">${cover(v,i)}<span>${total(v)}</span></button><button data-lib="edit" data-i="${i}" aria-label="Customize ${esc(v.name)}">Customize</button></div>`).join('')}</div>
   <p class="bookEmpty" hidden>No matching binders.</p><div class="wood"></div>
   ${compact&&!all&&books.length>3?'<button class="viewBooks" data-lib="expand">View all</button>':''}
   ${books.length?'':'<p>Create a binder to organize cards from All cards.</p>'}</div>
  </div>`
 }
 function mount(list){
  if(compact){
   const scope=document.querySelector('#lrCards'),input=scope.querySelector('.shelfBar input'),grid=scope.querySelector('.bookList')
   input.value=list.query
   input.oninput=()=>{
    list.query=input.value
    const term=list.query.trim().toLowerCase()
    let shown=0
    books.forEach((v,i)=>{
     // A card's name finds the binder that holds it, too.
     const match=v.name.toLowerCase().includes(term)||term.length>2&&v.cards.some(k=>k&&info(k).name.toLowerCase().includes(term))
     grid.children[i].hidden=!match
     if(match)shown++
    })
    scope.querySelector('.bookEmpty').hidden=!!shown||!books.length
   }
   input.oninput()
   return
  }
  if(!compact)lightPlaza()
  const scope=compact?document.querySelector('#lrCards'):document,input=scope.querySelector('.shelf input'),grid=scope.querySelector('.volumes'),original=grid.innerHTML
  if(list){
   input.value=list.query
   input.oninput=()=>{
    list.query=input.value
    const term=list.query.trim().toLowerCase()
    let shown=0
    books.forEach((v,i)=>{
     const match=v.name.toLowerCase().includes(term)
     grid.children[i].hidden=!match
     if(match)shown++
    })
    scope.querySelector('.bookEmpty').hidden=!!shown||!books.length
   }
   input.oninput()
   return
  }
  input.oninput=()=>{
   const term=input.value.trim().toLowerCase()
   grid.classList.toggle('found',!!term)
   if(!term){grid.innerHTML=original;return}
   const hits=[]
   books.forEach((v,i)=>v.cards.forEach(k=>{
    if(!k||hits.length>=30)return
    const c=info(k)
    if(c.name.toLowerCase().includes(term))hits.push(`<button data-lib="open" data-i="${i}" data-key="${k}"><img src="../../img/t/${c.id}.webp" alt=""><span>${esc(c.name)}<small>${esc(v.name)} · ${c.tag}</small></span></button>`)
   }))
   grid.innerHTML=hits.join('')||'<p>No cards found.</p>'
   if(hits.length===30)grid.innerHTML+='<p>Showing 30 matches. Type more to narrow the search.</p>'
  }
 }
 function head(){
  reconcile(state)
  return `<div class="albumHead"><button data-lib="shelf">‹ My binders</button><h2>${esc(active().name)}</h2><button data-lib="edit" data-i="${index()}">Customize</button></div>`
 }
 function close(){modal.close();modal.oninput=modal.onsubmit=modal.onclick=null}
 function dialog(body){
  modal.innerHTML=body
  if(!modal.open)modal.showModal()
  modal.oncancel=close
 }
 function move(k){
  reconcile(state)
  const source=books.find(v=>v.cards.includes(k))
  dialog(`<small>Move to binder</small><h2>${esc(info(k).name)}</h2>
   <p>${info(k).tag} · ${state.owned[k]} ${state.owned[k]===1?'copy':'copies together'} ${source?'from '+esc(source.name):'in All cards'}</p>
   ${books.map((v,i)=>v===source?'':`<button class="dest" data-dest="${i}">${cover(v,i)}<span>${esc(v.name)}<small>${total(v)}</small></span></button>`).join('')}
   ${compact&&books.length>=100?'':'<button data-create>+ New binder</button>'}<button data-dismiss>Cancel</button>`)
  modal.onclick=e=>{
   const b=e.target.closest('button')
   if(!b)return
   close()
   if(b.hasAttribute('data-create'))return edit(books.length,k)
   if(b.dataset.dest)transfer(k,+b.dataset.dest)
  }
 }
 function transfer(k,i){
  const source=books.find(v=>v.cards.includes(k))
  if(source===books[i])return
  if(source)source.cards[source.cards.indexOf(k)]=null
  const dest=books[i].cards,empty=dest.indexOf(null)
  dest[empty<0?dest.length:empty]=k
  enter(i,k)
 }
 function edit(i,k){
  const fresh=i===books.length
  const v=fresh?{name:'',art:artwork[i%6],color:i%6,cards:[]}:{...books[i]}
  const arts=[...new Set([v.art,...artwork])]
  dialog(`<form class="coverForm"><small>${fresh?'New binder':'Customize binder'}</small><div class="sample"></div>
   <label>Binder name<input required maxlength="32" name="title" autocomplete="off" placeholder="Name your binder" value="${esc(v.name)}"></label>
   <div class="swatches">${palette.map((c,j)=>`<button type="button" aria-label="${colors[j]}" data-color="${j}" style="background:${c}"></button>`).join('')}</div>
   <small>Cover art</small><div class="swatches">${arts.map(id=>`<button type="button" aria-label="${esc(artwork.includes(id)?info(id+'.1.0').name:'Current cover')}" data-art="${id}" style="background:url(${compact?'':'../../'}img/${id}.webp) 50% 38%/140% auto"></button>`).join('')}</div>
   <p>Open a card in this binder to use its art on the cover.</p>
   <div class="row"><button type="button" data-dismiss>Cancel</button><button class="primary">${fresh?k?'Create & move':'Create binder':'Save cover'}</button></div>
   ${!fresh&&compact?'<button type="button" class="deleteBook" data-remove>Delete binder</button>':''}</form>` )
  const form=modal.querySelector('form'),input=form.elements.title
  function preview(){
   v.name=input.value.trim()
   input.setCustomValidity(!v.name?'Enter a name':books.some((b,j)=>j!==i&&b.name.toLowerCase()===v.name.toLowerCase())?'Choose a different name':'')
   form.querySelector('.sample').innerHTML=cover({...v,name:v.name||'Your binder'},i)
   for(const b of form.querySelectorAll('.swatches button'))b.setAttribute('aria-pressed',b.dataset.color!=null?+b.dataset.color===v.color:+b.dataset.art===v.art)
  }
  preview()
  modal.oninput=preview
  modal.onclick=e=>{
   const b=e.target.closest('button')
   if(!b)return
   if(b.hasAttribute('data-dismiss'))return close()
   if(b.hasAttribute('data-remove')){
    close()
    dialog(`<h2>Delete ${esc(books[i].name)}?</h2><p>All cards will stay in your collection. This binder’s layout and cover will be lost.</p><div class="row"><button data-dismiss>Cancel</button><button class="deleteBook" data-confirm>Delete binder</button></div>`)
    modal.onclick=e=>{
      if(e.target.closest('[data-dismiss]')){close();return edit(i)}
      if(!e.target.closest('[data-confirm]'))return
      const previous=active()
      books.splice(i,1)
      state.volume=Math.max(0,books.indexOf(previous))
      close()
      if(save())go('shelf')
    }
    return
   }
   if(b.dataset.color)v.color=+b.dataset.color
   if(b.dataset.art)v.art=+b.dataset.art
   preview()
  }
  modal.onsubmit=e=>{
   e.preventDefault();books[i]=v;close()
   if(k)return transfer(k,i)
   if(fresh)return enter(i)
   if(save())go(document.querySelector(compact?'#lrCards .bookList':'.shelf')?'shelf':'binder')
  }
 }
 function handle(b,k){
  if(!current())return location.reload()
  const i=+b.dataset.i
  switch(b.dataset.lib){
   case 'shelf':go('shelf');break
   case 'expand':go('directory');break
   case 'new':edit(books.length);break
   case 'edit':edit(i);break
   case 'open':enter(i,b.dataset.key);break
   case 'move':move(b.dataset.key||k);break
   case 'art':{
    reconcile(state)
    const v=books.find(x=>x.cards.includes(k))
    if(!v)return
    v.art=info(k).scan
    if(save())go('shelf','Cover updated · '+v.name)
   }
  }
 }
 return {html,bar,head,mount,handle,active,index,count,art,colors:palette}
}
