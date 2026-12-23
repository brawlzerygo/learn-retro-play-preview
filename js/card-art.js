// Cosmetic inventory uses scan.rarity. Engine and deck identities stay canonical.
import {canonical,price,marketRank} from './prints/pool.js'
import {scans} from './art-catalog.js'
const groups=new Map(scans.map(row=>[row[0],row]))
export const artPool=scans.flatMap(([id,...alts])=>alts.filter(scan=>canonical(scan)!==id).map(scan=>({id,scan})))
const bases=new Map(artPool.map(({id,scan})=>[scan,id]))
export const artBase=v=>bases.get(+v)??canonical(v)
export const artChance=.10
export const artCost=r=>r===0?25:price[r]
export const choices=id=>groups.get(canonical(id))
export const safeScan=(id,v,rank)=>rank===4?canonical(id):choices(id)?.includes(v)?v:id
export const hasArt=(s,v)=>[0,1,2,3].some(r=>s.owned?.[v+'.'+r]>0)
export const unlocked=(s,id,v,r)=>!!choices(id)?.includes(v)&&(canonical(v)===canonical(id)||(r==null?hasArt(s,v):r>=0&&r<=3&&s.owned?.[v+'.'+r]>0))
export function rankCount(s,id,r){
 const base=canonical(id)
 let count=s.owned[base+'.'+r]||0
 if(r&&r<4)for(const v of groups.get(base)||[])if(bases.has(v))count+=s.owned[v+'.'+r]||0
 return count
}
// Explicit slots have priority, even if a later copy is pinned.
export function artScan(s,id,deck,index,rank,values=[rank]){
 const base=canonical(id), group=groups.get(base)
 if(rank===4)return base
 if(!group)return id
 if(!rank&&!s.artDefault?.[base]&&!s.artSlots)return id
 const key=deck?.key?.startsWith('my:')?deck.key.slice(3):deck?.id
 const slots=key!=null?s.artSlots?.['d'+key]?.[base]:null
 const used=new Map(),out=[]
 function take(i,v){
   if(!unlocked(s,base,v,rank))return false
   const ref=canonical(v),n=used.get(ref)||0
   if((rank||bases.has(v))&&n>=(s.owned[ref+'.'+rank]||0))return false
   used.set(ref,n+1);out[i]=v;return true
 }
 const indexes=values.map((r,i)=>r===rank?i:-1).filter(i=>i>=0)
 for(const i of indexes)take(i,slots?.[i])
 for(const i of indexes)if(!out[i]&&!take(i,s.artDefault?.[base]))!take(i,+id)&&group.some(v=>take(i,v))
 return out[index??0]??id
}
export function grantArt(s,scan,r){
 const k=scan+'.'+r
 ;(s.seenArt??={})[scan]=true
 s.owned[k]=(s.owned[k]||0)+1
 s.recent=[k,...(s.recent||[]).filter(x=>x!==k)].slice(0,30)
}
export function changeArt(s,{id,scan,deck,index,purchase,r,total}){
 if(!groups.has(id)||scan!==null&&!groups.get(id).includes(scan))return false
 if(deck!==undefined&&(typeof deck!=='string'||!deck||deck.length>128||Object.hasOwn(Object.prototype,deck)||!Number.isInteger(total)||total<1||total>3||!Number.isInteger(index)||index<0||index>=total))return false
 const paid=bases.has(scan)
 if(paid&&![0,1,2,3].includes(r))return false
 if(purchase===true){
   if(!paid||r>marketRank(id)||!(s.tickets>=artCost(r))||s.owned[scan+'.'+r]>=3)return false
   s.tickets-=artCost(r);grantArt(s,scan,r)
 }else if(scan!==null&&!unlocked(s,id,scan,r))return false
 if(deck===undefined){
   s.artDefault??={}
   if(scan===null)delete s.artDefault[id]
   else s.artDefault[id]=scan
   if(paid)s.wear[id]=r
 }else{
   const slots=((s.artSlots??={})['d'+deck]??={})
   const list=slots[id]??=[]
   if(paid){
     const prefs=(s.byDeck??={})[deck]??={}
     const prev=prefs[id]??s.wear[id]
     const counts={}
     const next=Array.from({length:total},(_,i)=>{
       const n=Array.isArray(prev)?prev[i]:prev
       return n&&(counts[n]=(counts[n]||0)+1)<=rankCount(s,id,n)?n:0
     })
     if(r&&next[index]!==r&&next.filter(n=>n===r).length>=rankCount(s,id,r))next[next.lastIndexOf(r)]=next[index]
     next[index]=r;prefs[id]=next
     const others=next.flatMap((n,i)=>i!==index&&n===r&&list[i]===scan?[i]:[])
     if(others.length>=s.owned[scan+'.'+r])list[others[0]]=null
   }
   list[index]=scan
 }
 return true
}
export function bonusOptions(s,pool,pack){
 const ids=pack===0?null:new Set(pool)
 return artPool.filter(({id,scan})=>(!ids||ids.has(id))&&!s.seenArt?.[scan]&&!hasArt(s,scan))
}
export function awardArt(s,options,random){
 delete s.pendingArt
 if(!options.length||random()>=artChance)return
 const art=options[Math.floor(random()*options.length)]
 grantArt(s,art.scan,1)
 s.pendingArt=art
}
