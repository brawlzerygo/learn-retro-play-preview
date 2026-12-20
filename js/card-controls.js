import {ranks,canonical} from './prints/pool.js?v=847&b=1797801320'
import {hand} from './prints/finish.js?v=847&b=1797801320'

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
import {copyRanks,assignRank,bestRanks} from './card-rewards.js?v=847&b=1797801320'

function occurrences(d,id){
 const zones=[]
 for(const zone of ['main','extra','side']){
   for(const scan of d[zone]||[])if(canonical(scan)===id)zones.push(zone)
 }
 return zones
}
export function builderFinishes({read,store,toast}){
 function decorate(grid,d,s){
   if(!grid||!d?.id)return
   if(!s)try{s=read()}catch{return}
   const wear=finishes(s,d),seen=new Map()
   for(const tile of grid.querySelectorAll('.x[data-id]')){
     const scan=+tile.dataset.id,id=canonical(scan)
     if(![1,2,3,4].some(r=>s.owned[id+'.'+r])&&!tile.dataset.foil)continue
     if(!seen.has(id)){
       const zones=occurrences(d,id)
       seen.set(id,{zones,values:copyRanks(s,id,wear[id],zones.length)})
     }
     const {zones,values}=seen.get(id)
     const side=tile.dataset.s==='side'
     const index=zones.findIndex(z=>z && (z==='side')===side)
     if(index<0)continue
     zones[index]=null
     tile.dataset.copyIndex=index
     const r=values[index]
     hand(tile,r?{scan,r}:null)
   }
 }
 function picker(z,d,scan,index,zone,select){
   if(!d?.id)return
   let s
   try{s=read()}catch{return}
   const id=canonical(scan),options=[1,2,3,4].filter(r=>s.owned[id+'.'+r])
   const zones=occurrences(d,id),total=zones.length
   if(!options.length||!total||total>3)return
   if(!Number.isInteger(index)||index<0)index=zone==='side'?Math.max(0,zones.indexOf('side')):0
   index=Math.min(index,total-1)
   const img=z.querySelector('.zc'),frame=document.createElement('span')
   frame.className='zc finishFrame';img.className='';img.replaceWith(frame);frame.append(img)
   const line=document.createElement('div')
   line.className='deckFinish';line.setAttribute('role','group');line.setAttribute('aria-label','Rarity for this deck')
   z.querySelector('.zi h3').after(line)
   function current(state){return copyRanks(state,id,finishes(state,d)[id],total)}
   function refresh(){
     const values=current(s),r=values[index]
     z.dataset.copyIndex=index
     select(index)
     hand(frame,r?{scan,r}:null)
     const copies=total>1?'<div class="copySlots">'+values.map((v,i)=>
       '<button type="button" data-copy="'+i+'" aria-pressed="'+(i===index)+'"><small>'+(zones[i]==='side'?'Side ':'Copy ')+(i+1)+'</small>'+ranks[v]+'</button>').join('')+'</div>':''
     line.innerHTML='<div class="copyTitle"><small>Deck rarity</small><button type="button" data-best>Equip best available</button></div>'+copies+
       '<div class="copyChoices">'+[0,...options].map(i=>{
         const swap=i&&i!==r&&values.filter(v=>v===i).length>=s.owned[id+'.'+i]
         return '<button type="button" data-rank="'+i+'" aria-pressed="'+(i===r)+'">'+ranks[i]+(swap?' <small>Swap</small>':'')+'</button>'
       }).join('')+'</div>'
   }
   line.onclick=e=>{
     const b=e.target.closest('button');if(!b)return
     e.stopPropagation()
     z.dataset.pinned='1'
     if(b.hasAttribute('data-copy')){
       index=+b.dataset.copy;refresh()
       line.querySelector('[data-copy][aria-pressed=true]').focus({preventScroll:true})
       return
     }
     const best=b.hasAttribute('data-best')
     try{
       const fresh=read()
       const next=best?bestRanks(fresh,id,total):assignRank(fresh,id,current(fresh),index,+b.dataset.rank)
       if(!next)return toast('That rarity is no longer available.')
       fresh.byDeck??={};fresh.byDeck[d.id]??={}
       fresh.byDeck[d.id][id]=next
       store(fresh);s=fresh
       if(best)index=0
     }catch{return toast('Could not save this rarity.')}
     refresh();decorate(document.querySelector('#bDeck'),d,s)
     line.querySelector(best?'[data-best]':'[data-rank][aria-pressed=true]').focus({preventScroll:true})
   }
   refresh()
 }
 return {decorate,picker}
}
