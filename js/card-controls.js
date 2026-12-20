import {ranks,canonical} from './prints/pool.js?v=847&b=1797798425'
import {hand} from './prints/finish.js?v=847&b=1797798425'

export function finishFilter(root,rank,change){
   return marketFilter(root,'finish','Filter by rarity',[-1,1,2,3,4].map(i=>[i,ranks[i]||'All rarities']),rank,change)
}
export function marketFilter(root,key,title,options,rank,change){
 const values=options.map(([value])=>value)
 root.innerHTML='<button type="button" role="combobox" aria-expanded="false"><span></span><svg viewBox="0 0 16 16"><path d="m3 6 5 5 5-5"/></svg></button><div class="marketOptions" role="listbox" inert></div>'
 const [trigger,list]=root.children
 list.id=key+'-options'
 trigger.setAttribute('aria-controls',list.id)
 trigger.setAttribute('aria-label',title)
 const rows=options.map(([value,label])=>{
   const el=document.createElement('div')
   el.id=key+'-'+value
   el.setAttribute('role','option')
   el.innerHTML='<span></span><svg><use href="#i-check"/></svg>'
   el.firstChild.textContent=label
   list.append(el)
   return el
 })
 let cursor,watch
 function select(i){
   rank=i
   rows.forEach((el,n)=>el.setAttribute('aria-selected',values[n]===i))
   trigger.firstChild.textContent=options[values.indexOf(i)][1]
 }
 function point(n){
   cursor=Math.min(rows.length-1,Math.max(n,0))
   rows.forEach((el,i)=>el.classList.toggle('pointed',i===cursor))
   trigger.setAttribute('aria-activedescendant',rows[cursor].id)
   const row=rows[cursor]
   if(row.offsetTop<list.scrollTop)list.scrollTop=row.offsetTop
   else if(row.offsetTop+row.offsetHeight>list.scrollTop+list.clientHeight)list.scrollTop=row.offsetTop+row.offsetHeight-list.clientHeight
 }
 function close(){
   if(!watch)return false
   watch.abort();watch=null
   trigger.setAttribute('aria-expanded','false')
   trigger.removeAttribute('aria-activedescendant')
   list.inert=true
   return true
 }
 function open(){
   if(watch)return
   watch=new AbortController()
   list.inert=false
   trigger.setAttribute('aria-expanded','true')
   trigger.focus({preventScroll:true});point(values.indexOf(rank))
   const outside=e=>{if(!root.contains(e.target))close()}
   for(const [name,fn] of [['pointerdown',outside],['focusin',outside],['resize',close],['blur',close],['lr:show',close]])
     window.addEventListener(name,fn,{signal:watch.signal,capture:name==='pointerdown'})
 }
 function apply(n){close();select(values[n]);change(rank)}
 trigger.onclick=()=>{if(!close())open()}
 rows.forEach((el,i)=>{el.onclick=()=>apply(i);el.onpointerenter=()=>point(i)})
 trigger.onkeydown=e=>{
   if(['ArrowUp','ArrowDown','Home','End'].includes(e.key)){
     e.preventDefault();open()
     point(e.key==='Home'?0:e.key==='End'?rows.length-1:cursor+(e.key==='ArrowDown'?1:-1))
   }else if(watch&&['Enter',' '].includes(e.key)){e.preventDefault();apply(cursor)}
   else if(e.key==='Tab')close()
 }
 select(rank)
 return close
}

const deckKey=d=>d?.key?.startsWith('my:')?d.key.slice(3):d?.id
export function finishes(s,d){
 return {...s.wear,...s.byDeck?.[deckKey(d)]}
}
export function builderFinishes({read,store,toast}){
 function decorate(grid,d,s){
   if(!grid||!d?.id)return
   if(!s)try{s=read()}catch{return}
   const wear=finishes(s,d),count={}
   for(const tile of grid.querySelectorAll('.x[data-id]')){
     const scan=+tile.dataset.id,id=canonical(scan),r=wear[id]
     if(!r&&!tile.dataset.foil)continue
     const i=count[id]=(count[id]||0)+1
     hand(tile,r&&i<=s.owned[id+'.'+r]?{scan,r}:null)
   }
 }
 function picker(z,d,scan,total){
   if(!d?.id||!total)return
   let s
   try{s=read()}catch{return}
   const id=canonical(scan),options=[1,2,3,4].filter(r=>s.owned[id+'.'+r])
   if(!options.length)return
   const img=z.querySelector('.zc'),frame=document.createElement('span')
   frame.className='zc finishFrame';img.className='';img.replaceWith(frame);frame.append(img)
   const line=document.createElement('div')
   line.className='deckFinish';line.setAttribute('role','group');line.setAttribute('aria-label','Rarity for this deck')
   z.querySelector('.zi h3').after(line)
   function refresh(){
     const r=finishes(s,d)[id]||0,n=r?Math.min(total,s.owned[id+'.'+r]||0):0
     hand(frame,n?{scan,r}:null)
     line.innerHTML='<small>Deck rarity'+(r?' · '+n+' of '+total:'')+'</small><div>'+[0,...options].map(i=>'<button type="button" data-rank="'+i+'" aria-pressed="'+(i===r)+'">'+ranks[i]+'</button>').join('')+'</div>'
   }
   line.onclick=e=>{
     const b=e.target.closest('[data-rank]');if(!b)return
     e.stopPropagation()
     const r=+b.dataset.rank
     try{
       const fresh=read()
       if(r&&!fresh.owned[id+'.'+r])return toast('That rarity is no longer available.')
       fresh.byDeck??={};fresh.byDeck[d.id]??={}
       fresh.byDeck[d.id][id]=r
       store(fresh);s=fresh
     }catch{return toast('Could not save this rarity.')}
     z.dataset.pinned='1';refresh();decorate(document.querySelector('#bDeck'),d,s)
     line.querySelector('[aria-pressed=true]').focus({preventScroll:true})
   }
   refresh()
 }
 return {decorate,picker}
}
