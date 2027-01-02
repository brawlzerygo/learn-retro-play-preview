import {artScan,choices,mythicArt,rankCount} from './card-art.js'
import {artDialog} from './art-dialog.js?v=1277&b=1798868486'
import {ranks,canonical,marketRank} from './prints/pool.js?v=1277&b=1798868486'
import {hand} from './prints/finish.js?v=1277&b=1798868486'

export function finishFilter(root,rank,change){
   return marketFilter(root,'finish','Filter by rarity',[-1,0,1,2,3,4].map(i=>[i,ranks[i]||'All rarities']),rank,change)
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
 let cursor,watch,row,slid=0
 function select(i){
   rank=i
   rows.forEach((el,n)=>el.setAttribute('aria-selected',values[n]===i))
   const o=options[values.indexOf(i)]
   trigger.firstChild.textContent='short' in root.dataset&&o[2]||o[1]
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
   if(row){row.classList.remove('held');row.style.removeProperty('--x');row.scrollLeft=slid;row=null}
   trigger.setAttribute('aria-expanded','false')
   trigger.removeAttribute('aria-activedescendant')
   list.inert=true
   return true
 }
 function open(){
   if(watch)return
   watch=new AbortController()
   // Phones: a filter row that scrolls sideways would cut its own list off, so hold it still and let the list out.
   row=root.closest('.lcPick')
   if(row){slid=row.scrollLeft;row.style.setProperty('--x',-slid+'px');row.classList.add('held')
     const r=root.getBoundingClientRect(),box=row.getBoundingClientRect();list.classList.toggle('right',r.left-box.left>box.width/2)}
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
import {cost,copyRanks,assignRank,bestRanks} from './card-rewards.js?v=1277&b=1798868486'

function occurrences(d,id){
 const zones=[]
 for(const zone of ['main','extra','side']){
   for(const scan of d[zone]||[])if(canonical(scan)===id)zones.push(zone)
 }
 return zones
}
export function builderFinishes({read,store,toast,ownerKey,name,redeem,saveArt}){
 function decorate(grid,d,s){
   if(!grid||!d?.id)return
   if(!s)try{s=read()}catch{return}
   const wear=finishes(s,d),seen=new Map()
   for(const tile of grid.querySelectorAll('.x[data-id]')){
     const scan=+tile.dataset.id,id=canonical(scan)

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
     const face=artScan(s,scan,d,index,r,values)
     const pic=tile.querySelector('img'),src='img/t/'+face+'.webp'
     if(choices(scan)&&pic.getAttribute('src')!==src)pic.src=src   // setting the same picture again makes it blink
     hand(tile,r?{scan:face,r}:null)
   }
 }
 function picker(z,d,scan,index,zone,select){
   if(!d?.id)return
   let s
   try{s=read()}catch{return}
   const id=canonical(scan)
   const zones=occurrences(d,id),total=zones.length
   if(!total||total>3||!name(id))return
   if(!Number.isInteger(index)||index<0)index=zone==='side'?Math.max(0,zones.indexOf('side')):0
   index=Math.min(index,total-1)
   const img=z.querySelector('.zc'),frame=document.createElement('span')
   frame.className='zc finishFrame';img.className='';img.replaceWith(frame);frame.append(img)
   const line=document.createElement('div')
   line.className='deckFinish';line.setAttribute('role','group');line.setAttribute('aria-label','Rarity for this deck')
   z.querySelector('.zi h3').after(line)
   function current(state){return copyRanks(state,id,finishes(state,d)[id],total)}
   function refresh(){
     const values=current(s),r=values[index],options=[1,2,3,4].filter(i=>rankCount(s,id,i))
     z.dataset.copyIndex=index
     select(index)
     const face=artScan(s,scan,d,index,r,values)
     if(choices(scan))img.src='img/'+face+'.webp'
     hand(frame,r?{scan:face,r}:null)
     const copies=total>1?'<div class="copySlots">'+values.map((v,i)=>
       '<button type="button" data-copy="'+i+'" aria-pressed="'+(i===index)+'"><small>'+(zones[i]==='side'?'Side ':'Copy ')+(i+1)+'</small>'+ranks[v]+'</button>').join('')+'</div>':''
     const unlock='<button type="button" data-unlock>Unlock rarity</button>'
     line.innerHTML='<div class="copyTitle"><small>Deck rarity</small>'+(options.length?'<button type="button" data-best>Equip best available</button>':unlock)+'</div>'+copies+
       (options.length?'<div class="copyChoices">'+[0,...options].map(i=>{
         const swap=i&&i!==r&&values.filter(v=>v===i).length>=rankCount(s,id,i)
         return '<button type="button" data-rank="'+i+'" aria-pressed="'+(i===r)+'">'+ranks[i]+(swap?' <small>Swap</small>':'')+'</button>'
       }).join('')+unlock+'</div>':'')
     if(r===4&&!choices(id)?.some(v=>mythicArt.has(v)))line.insertAdjacentHTML('beforeend','<small>This Mythic uses the original artwork.</small>')
     else if(choices(id))line.insertAdjacentHTML('beforeend','<button type="button" data-copy-art>Artwork · '+choices(id).length+' options</button>')
   }
   const openingOwner=ownerKey()
   line.onclick=e=>{
     const b=e.target.closest('button');if(!b)return
     e.stopPropagation()
     if(openingOwner!==ownerKey())return toast('Reopen this deck after switching profiles.')
     if(b.hasAttribute('data-copy-art')){
       const expected=JSON.stringify(s)
       return artDialog({s,id,scan,r:current(s)[index],values:current(s),title:name(id),deck:String(d.id),index,total,async save(body){
         if(!z.isConnected||ownerKey()!==openingOwner)throw Error()
         s=await saveArt(body,expected)
         // the original in another rarity: the art step keeps this copy's rarity, so set it here (an alternate's comes with its art)
         if(body.scan!==null&&canonical(body.scan)===id&&current(s)[index]!==body.r){
           const fresh=read(),next=assignRank(fresh,id,current(fresh),index,body.r)
           if(next){((fresh.byDeck??={})[d.id]??={})[id]=next;store(fresh);s=fresh}
         }
         if(!z.isConnected||ownerKey()!==openingOwner)return
         refresh();decorate(document.querySelector('#bDeck'),d,s)
       }})
     }
     if(b.hasAttribute('data-unlock')){
       const owner=ownerKey()
       try{s=read()}catch{return toast('Open Cards to refresh your collection.')}
       const expected=JSON.stringify(s)
       return unlockDialog({scan:id,id,title:name(id),s,index,total,async confirm(r){
         if(!z.isConnected||owner!==ownerKey())throw Error('Deck closed')
         const saved=await redeem({id,r,deck:String(d.id),index,total},expected)
         if(!z.isConnected||owner!==ownerKey())return
         s=saved;refresh();decorate(document.querySelector('#bDeck'),d,s)
         toast(ranks[r]+' equipped · '+s.tickets+' tickets left')
       }})
     }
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
 function moveCosmetic(d,scan,index,to){
   if(!d?.id||!Number.isInteger(index)||index===to||to<0||to>2)return
   try{
     const id=canonical(scan),s=read(),total=occurrences(d,id).length
     const ranks=s.byDeck?.[d.id]?.[id],arts=s.artSlots?.['d'+d.id]?.[id]
     if(!Array.isArray(ranks)&&!Array.isArray(arts))return
     for(const values of [ranks,arts])if(Array.isArray(values)){
       while(values.length<total)values.push(values===arts?null:0)
       values.splice(to,0,values.splice(index,1)[0])
     }
     store(s)
   }catch{toast('Could not move card appearance.')}
 }
 return {decorate,picker,moveCosmetic}
}

function unlockDialog({scan,id,title,s,index,total,confirm}){
 if(document.querySelector('#deckUnlock'))return
 const dialog=document.createElement('dialog')
 dialog.id='deckUnlock'
 dialog.setAttribute('aria-labelledby','unlockCardName')
 const available=Array.from({length:marketRank(id)},(_,i)=>i+1)
 const count=r=>s.owned[id+'.'+r]||0
 let r=available.find(i=>count(i)===0)||available.find(i=>count(i)<3)||1
 let checking=false,saving=false
 dialog.innerHTML='<header><strong>'+s.tickets.toLocaleString('en-US')+' tickets</strong><button type="button" aria-label="Close" data-close>×</button></header>'+
  '<div class="unlockScan"><img alt="" src="img/'+scan+'.webp"></div><h2 id="unlockCardName"></h2>'+
  '<div class="offerRanks">'+available.map(i=>'<button type="button" data-offer="'+i+'">'+ranks[i]+'<small>'+cost(i).toLocaleString('en-US')+'</small></button>').join('')+'</div>'+
  '<p role="status"></p><div class="unlockActions"><button type="button" data-back>Cancel</button><button type="button" data-spend></button></div>'
 dialog.querySelector('h2').textContent=title
 const pay=dialog.querySelector('[data-spend]'),status=dialog.querySelector('p')
 function draw(){
   const face=r===4?id:scan
   dialog.querySelector('.unlockScan img').src='img/'+face+'.webp'
   hand(dialog.querySelector('.unlockScan'),{scan:face,r})
   for(const b of dialog.querySelectorAll('[data-offer]'))b.setAttribute('aria-pressed',+b.dataset.offer===r)
   const balance=s.tickets-cost(r),full=count(r)>=3
   const slot=total>1?'copy '+(index+1):'this card'
   status.textContent=checking?'Equip '+ranks[r]+' on '+slot+'? You’ll have '+balance.toLocaleString('en-US')+' tickets left.'+((balance<s.bound?.tickets||s.bound?.first&&s.bound.tickets)?' Account only.':''):
    full?'You already own a full playset.':balance<0?(-balance).toLocaleString('en-US')+' more tickets needed.':
    'Owned ×'+count(r)+' · '+balance.toLocaleString('en-US')+' tickets after unlocking'
   pay.disabled=full||balance<0
   pay.textContent=checking?'Confirm · '+cost(r).toLocaleString('en-US')+' tickets':'Unlock & equip'
   dialog.querySelector('[data-back]').textContent=checking?'Back':'Cancel'
 }
 dialog.onclick=async e=>{
   const b=e.target.closest('button')
   if(saving||!b)return
   if(b.hasAttribute('data-close'))return dialog.close()
   if(b.dataset.offer){r=+b.dataset.offer;checking=false;return draw()}
   if(b.hasAttribute('data-back')){
     if(!checking)return dialog.close()
     checking=false;return draw()
   }
   if(b!==pay||pay.disabled)return
   if(!checking){
     checking=true;draw()
     pay.disabled=true
     setTimeout(()=>{if(dialog.open&&checking&&!saving)pay.disabled=false},450)
     return
   }
   saving=true;pay.disabled=true;pay.textContent='Saving…'
   try{await confirm(r);dialog.close()}
   catch{
     status.textContent='Could not confirm. Reopen Cards to check your balance.'
     dialog.querySelector('.unlockActions').hidden=true
     dialog.querySelectorAll('button').forEach(b=>b.disabled=!b.hasAttribute('data-close'))
   }finally{saving=false}
 }
 dialog.onkeydown=e=>e.stopPropagation()
 dialog.oncancel=e=>{if(saving)e.preventDefault()}
 dialog.onclose=()=>dialog.remove()
 document.body.append(dialog);dialog.showModal();draw()
}
