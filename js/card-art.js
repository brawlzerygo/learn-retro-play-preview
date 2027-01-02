// Cosmetic inventory uses scan.rarity. Engine and deck identities stay canonical.
import {canonical,price,marketRank,maxRank} from './prints/pool.js'
import {scans} from './art-catalog.js'
const groups=new Map(scans.map(row=>[row[0],row]))
export const artPool=scans.flatMap(([id,...alts])=>alts.filter(scan=>canonical(scan)!==id).map(scan=>({id,scan})))
const bases=new Map(artPool.map(({id,scan})=>[scan,id]))
// The only alternate artworks that come in Mythic, 8 in all (Zack, 2026-12-26: "only do a handful of alt arts as mythic and make sure players
// cannot unlock mythics that are not available"). Every other alternate stops at Legendary. To add one, add its scan here; the monster must be in
// `mythic` (prints/pool.js). Everything that gives, sells, shows or saves a Mythic asks artTop, on the accounts server too. Guard tools/test_mythic_art.mjs
export const mythicArt=new Set([
 46986421,  // Dark Magician
 77585514,  // Jinzo
 89631141,  // Blue-Eyes White Dragon
 900000008, // Exodia the Forbidden One
 38033126,  // Dark Magician Girl
 74677424,  // Red-Eyes Black Dragon
 44508095,  // Stardust Dragon
 70095155,  // Cyber Dragon
])
// The highest rarity one artwork comes in
export const artTop=v=>bases.has(+v)?mythicArt.has(+v)?4:3:maxRank(v)
export const artBase=v=>bases.get(+v)??canonical(v)
export const artChance=.10
export const artCost=r=>r===0?25:r===4?2000:price[r]   // a Mythic costs the same in either artwork (cost in card-rewards.js)
export const choices=id=>groups.get(canonical(id))
export const safeScan=(id,v,rank)=>rank===4&&!mythicArt.has(v)?canonical(id):choices(id)?.includes(v)?v:id
export const hasArt=(s,v)=>[0,1,2,3,4].some(r=>r<=artTop(v)&&s.owned?.[v+'.'+r]>0)
export const unlocked=(s,id,v,r)=>!!choices(id)?.includes(v)&&(canonical(v)===canonical(id)||(r==null?hasArt(s,v):r>=0&&r<=artTop(v)&&s.owned?.[v+'.'+r]>0))
export function rankCount(s,id,r){
 const base=canonical(id)
 let count=s.owned[base+'.'+r]||0
 if(r)for(const v of groups.get(base)||[])if(bases.has(v)&&r<=artTop(v))count+=s.owned[v+'.'+r]||0
 return count
}
// Explicit slots have priority, even if a later copy is pinned.
export function artScan(s,id,deck,index,rank,values=[rank]){
 const base=canonical(id), group=groups.get(base)
 if(rank===4&&!group?.some(v=>mythicArt.has(v)))return base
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
 if(paid&&!(Number.isInteger(r)&&r>=0&&r<=artTop(scan)))return false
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
