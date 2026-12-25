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
// A binder saves its color as a place in this list, so new colors only ever go at the end. The server allows the same count (server/cards.js).
const dyes=[['Copper','#97441f'],['Amethyst','#53336f'],['Ocean','#1e525c'],['Crimson','#8a2636'],['Midnight','#293146'],['Forest','#316044'],
 ['Orange','#cf5320'],['Scarlet','#ad2a22'],['Rose','#ad4a68'],['Pink','#c0789a'],['Plum','#662552'],['Violet','#6b55a8'],['Royal','#254f9a'],['Sky','#4a86ad'],['Teal','#1a7a75'],
 ['Emerald','#1d7549'],['Olive','#646a2e'],['Gold','#a87f28'],['Bronze','#74502a'],['Chestnut','#54291a'],['Ivory','#c9b896'],['Silver','#83888f'],['Charcoal','#44403e'],['Black','#1b1816']]
export const palette=dyes.map(d=>d[1])
const colors=dyes.map(d=>d[0])
const shown=['Copper','Orange','Scarlet','Crimson','Rose','Pink','Plum','Amethyst','Violet','Midnight','Royal','Sky','Ocean','Teal','Emerald','Forest','Olive','Gold','Bronze','Chestnut','Ivory','Silver','Charcoal','Black'].map(n=>colors.indexOf(n))   // on screen, by hue
export const paleDye=i=>['Ivory','Silver','Pink'].includes(colors[i])   // these covers take a dark name
// Cover art starts with the cards people know best
const known=[89631139,46986414,38033121,73580471,44508094,70095154,40640057,33396948,72989439,77585513,89943723,64631466,73915051,55144522,83764719,44330098,57774843,37742478,34853266,58820853,7391448,44095762,71625222,78193831,15341821,26202165,41420027,1546123,65192027,53129443]
const artwork=[89631139,46986414,73580471,44508094,38033121,70095154]
const volume=i=>'Vol. '+String(i+1).padStart(2,'0')
export function library({state,info,esc,modal,persist,current,go,open,compact=false,phone,field,art,arts,filter,friend='',thumb}){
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
   return `<span class="bookCover${paleDye(v.color)?' pale':''}" style="--dye:${palette[v.color]};--art:url(${a.src})"><i class="${a.whole?'whole':''}"></i><b>${esc(v.name)}</b></span>`
  }
  return `<span class="cover" style="--dye:${palette[v.color]}"><img class="scan" loading="lazy" decoding="async" alt="" src="../../img/${v.art}.webp"><small>LR · ${volume(i)}</small><b>${esc(v.name)}</b></span>`
 }
 // Cards: the binders themselves. The search box and New binder sit above the list and stay put.
 function bar(){
  const full=books.length>=100
  if(friend)return `<div class="shelfBar">${field(phone?'Search binders':'Search by binder name','','Search by binder name')}</div><div class="lcCount"><span class="lcLab">${phone?esc(friend)+' · ':''}${books.length} binder${books.length===1?'':'s'}</span></div>`
  return `<div class="shelfBar">${field(phone?'Search binders':'Search binders, or a card inside them','','Search binders, or a card inside them')}<button class="lcCta" data-lib="new" ${full?'disabled':''}>${full?(phone?'Limit reached':'Binder limit reached'):'+ New binder'}</button></div>`
 }
 // Your own shelf (Zack, 2026-12-25): covers standing on a ledge, and the cards that aren't in a binder yet
 const pen='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/></svg>'
 function rack(){
  const filed=new Set(books.flatMap(v=>v.cards)),loose=Object.keys(state.owned).filter(k=>state.owned[k]>0&&!filed.has(k)),n=loose.length
  const recent=new Map((state.recent||[]).map((k,i)=>[k,i])),faces=loose.sort((a,b)=>(recent.get(a)??1e9)-(recent.get(b)??1e9)).slice(0,12).map(k=>{const c=info(k);return thumb(c.id,c.r,c.scan)}).join('')
  const left=n?`<section class="looseCards"><div><b>${n.toLocaleString('en-US')} card${n===1?' isn’t':'s aren’t'} in a binder</b><button type="button" class="${phone?'lcKey':'lcCta'}" data-lib="fill">Put ${n===1?'it':'them'} in a binder</button></div><button type="button" class="looseRow" data-lib="fill" tabindex="-1" aria-hidden="true">${faces}</button></section>`:''
  return `<div class="rack${books.length>6?' many':''}"><div class="bookList">${books.map((v,i)=>`<div class="bookTile"><button data-lib="open" data-i="${i}" aria-label="Open ${esc(v.name)}, ${total(v)}">${cover(v,i)}<small>${count(v)?total(v):'Empty'}</small></button><button class="penKey" data-lib="edit" data-i="${i}" aria-label="Edit ${esc(v.name)}">${pen}</button></div>`).join('')}</div><p class="bookEmpty" hidden>No matching binders.</p>${books.length?'':'<p class="noBooks">Make a binder to keep your cards in.</p>'}${left}</div>`
 }
 function tiles(){
  reconcile(state)
  if(!friend)return rack()
  return `<div class="bookList">${books.map((v,i)=>{
   const a=art(v.art,false)
   return `<div class="bookTile" style="--dye:${palette[v.color]};--art:url(${a.src})"><i class="${a.whole?'whole':''}"></i><button data-lib="open" data-i="${i}">${cover(v,i)}<b>${esc(v.name)}</b><small>${total(v)}</small><span class="peek">${v.cards.filter(Boolean).slice(0,3).map(k=>`<img loading="lazy" alt="" src="img/t/${info(k).scan}.webp">`).join('')}</span></button>${friend?`<button class="lcKey" data-lib="open" data-i="${i}" aria-label="Open ${esc(v.name)}">Open</button>`:`<button class="lcKey" data-lib="edit" data-i="${i}" aria-label="Customize ${esc(v.name)}">Customize</button>`}</div>`}).join('')}</div>
   <p class="bookEmpty" hidden>No matching binders.</p>${books.length?'':friend?`<p>${esc(friend)} has no binders yet.</p>`:'<p>Create a binder to organize cards from My cards.</p>'}`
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
   ${books.length?'':'<p>Create a binder to organize cards from My cards.</p>'}</div>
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
   <p>${info(k).tag} · ${state.owned[k]} ${state.owned[k]===1?'copy':'copies together'} ${source?'from '+esc(source.name):'in My cards'}</p>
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
  if(compact)return page(i,k)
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
 // Edit binder and New binder: a full page. Any card's art can be the cover (Zack, 2026-12-24).
 function page(i,k){
  const fresh=i===books.length
  const v=fresh?{name:'',art:artwork[i%6],color:i%6,cards:[]}:{...books[i]}
  const icon=id=>`<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${id}"/></svg>`
  const first=v.art,names=new Map(),nameOf=id=>{if(!names.has(id))names.set(id,info(id+'.0').name);return names.get(id)}
  const scans=keys=>[...new Set(keys.map(k=>info(k).scan))]
  const lists={
   all:()=>{const every=new Set(arts.all());return [...new Set([first,...known.filter(id=>every.has(id)),...every,...arts.alt()])]},
   book:()=>scans(v.cards.filter(Boolean)),
   mine:()=>scans(Object.keys(state.owned).filter(k=>state.owned[k]>0)),
   alt:()=>arts.alt()
  }
  const per=phone?30:20
  let show='all',term='',at=0,hits=[],menu
  const nameBox=`<form id="bdForm"><label class="bdName"><small>Binder name</small><input required maxlength="32" name="title" autocomplete="off" placeholder="Name your binder" value="${esc(v.name)}"></label></form>`
  const keys=`<div class="bdKeys"><button type="button" class="lcKey" data-dismiss>Cancel</button><button class="lcCta" form="bdForm">${fresh?k?'Create and move':'Create binder':'Save'}</button></div>`
  const del=fresh?'':`<button type="button" class="bdDel" data-remove>${icon('trash')}Delete binder</button>`
  const swatches=`<div class="bdDyes">${shown.map(j=>`<button type="button" data-color="${j}" style="--c:${palette[j]}"><s>${icon('check')}</s><em>${colors[j]}</em></button>`).join('')}</div>`
  const tools=`<div class="bdTools">${field(phone?'Search cards':'Search by card name','','Search cover art by card name')}<div class="finishFilter bdShow"></div>${phone?'':`<div class="bdPager"><button type="button" data-turn="-1" aria-label="Previous page">${icon('back')}</button><b></b><button type="button" data-turn="1" aria-label="Next page">${icon('back')}</button></div>`}</div>`
  modal.page(fresh?'New binder':'Edit binder')
  modal.innerHTML=phone
   ?`<div class="bdPn bdTop"><div class="sample"></div><div>${nameBox}${del}</div></div>
     <div class="bdTabs" role="tablist"><button type="button" role="tab" data-tab="art">Cover art</button><button type="button" role="tab" data-tab="color">Color</button></div>
     <div class="bdPn bdBody"><div class="bdArt">${tools}<div class="lcLab bdCount" role="status"></div><div class="bdGrid"></div></div><div class="bdColor" hidden>${swatches}</div></div>${keys}`
   :`<div class="bdPn bdLeft"><div class="sample"></div>${nameBox}${keys}${del}</div>
     <div class="bdPn bdColor"><div class="lcLab">Color<u class="bdDye"></u></div>${swatches}</div>
     <div class="bdPn bdArt"><div class="lcLab">Cover art<u class="bdCount" role="status"></u></div>${tools}<div class="bdGrid"></div></div>`
  const $=q=>modal.querySelector(q),input=$('#bdForm').elements.title,find=$('.bdTools input'),grid=$('.bdGrid')
  function marks(){
   for(const b of modal.querySelectorAll('[data-color],[data-art]'))b.setAttribute('aria-pressed',b.dataset.color!=null?+b.dataset.color===v.color:+b.dataset.art===v.art)
   if(!phone)$('.bdDye').textContent=colors[v.color]
  }
  function preview(){
   v.name=input.value.trim()
   input.setCustomValidity(!v.name?'Enter a name':books.some((b,j)=>j!==i&&b.name.toLowerCase()===v.name.toLowerCase())?'Choose a different name':'')
   $('.sample').innerHTML=cover({...v,name:v.name||'Your binder'},i)
   marks()
  }
  // Only the arts on this page (or, on phones, scrolled to) are ever loaded
  function cells(from){
   return hits.slice(from,from+per).map(id=>{const a=art(id,true);return `<button type="button" data-art="${id}"><i class="${a.whole?'whole':''}" style="background-image:url(${a.src})"></i><em>${esc(nameOf(id))}</em><s>${icon('check')}</s></button>`}).join('')
  }
  function fill(){
   grid.innerHTML=cells(at)||`<p>${term?'No card art found.':show==='book'?'No cards in this binder yet.':'No cards yet.'}</p>`
   grid.scrollTop=0
   if(!phone){
    const pages=Math.max(1,Math.ceil(hits.length/per)),now=at/per+1
    $('.bdPager b').textContent=now+' / '+pages
    $('[data-turn="-1"]').disabled=now===1;$('[data-turn="1"]').disabled=now===pages
   }
   marks()
  }
  function search(){
   term=find.value.trim().toLowerCase();at=0
   hits=lists[show]().filter(id=>!term||nameOf(id).toLowerCase().includes(term))
   $('.bdCount').textContent=hits.length.toLocaleString('en-US')+(term?hits.length===1?' match':' matches':hits.length===1?' card art':' card arts')
   fill()
  }
  function tab(t){
   for(const b of modal.querySelectorAll('[data-tab]'))b.setAttribute('aria-selected',b.dataset.tab===t)
   $('.bdArt').hidden=t!=='art';$('.bdColor').hidden=t!=='color'
  }
  menu=filter($('.bdShow'),'coverArt','Which art to show',[['all','All art'],['book','In this binder','Binder'],['mine','My cards'],['alt','Alternate arts','Alt arts']],show,x=>{show=x;search()})
  $('.bdShow').onmousedown=e=>e.preventDefault()   // a press on a choice must not move focus to the page: that closes the list first
  if(phone){$('.bdShow').dataset.short='';tab('art');grid.onscroll=()=>{if(at+per<hits.length&&grid.scrollHeight-grid.scrollTop-grid.clientHeight<300){at+=per;grid.insertAdjacentHTML('beforeend',cells(at));marks()}}}
  search();preview()
  modal.oninput=e=>{if(e.target===find)search();else if(e.target===input)preview()}
  modal.oncancel=()=>{const ask=$('.bdAsk');if(ask)return ask.remove();if(menu())return;close()}
  modal.onclick=e=>{
   const b=e.target.closest('button')
   if(!b)return
   const d=b.dataset
   if('keep' in d)return $('.bdAsk').remove()
   if('dismiss' in d)return close()
   if('remove' in d){
    modal.scrollTop=0
    modal.insertAdjacentHTML('beforeend',`<div class="bdAsk" role="alertdialog" aria-label="Delete binder"><div><h2>Delete ${esc(books[i].name)}?</h2><p>All cards stay in your collection. This binder’s layout and cover will be lost.</p><div class="bdKeys"><button type="button" class="lcKey" data-keep>Cancel</button><button type="button" class="lcCta" data-confirm>Delete binder</button></div></div></div>`)
    return $('[data-keep]').focus()
   }
   if('confirm' in d){
    const previous=active()
    books.splice(i,1)
    state.volume=Math.max(0,books.indexOf(previous))
    close()
    if(save())go('shelf')
    return
   }
   if(d.tab)return tab(d.tab)
   if(d.turn){at+=per*d.turn;return fill()}
   if(d.color)v.color=+d.color
   else if(d.art)v.art=+d.art
   else return
   preview()
  }
  modal.onsubmit=e=>{
   e.preventDefault();books[i]=v;close()
   if(k)return transfer(k,i)
   if(fresh)return enter(i)
   if(save())go(document.querySelector('#lrCards .bookList')?'shelf':'binder')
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
   case 'fill':if(!books.length)return edit(0);state.volume=index();if(save())open(null,true);break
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
