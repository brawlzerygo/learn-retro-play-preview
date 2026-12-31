// Stable card identities for the collectible catalog. Never substitute these in engine inputs.
export const mythic = new Set([
  89631139,46986414,38033121,74677422,33396948,77585513,72989439,63519819,
  70095154,40044918,9411399,56570271,65192027,27346636,57774843,69031175,
  9748752,44508094,73580471,50321796,55144522,44095762,19613556,73915051,
  // Tengu, REDU and HAT, 6 each (Zack, 2026-12-21). They only exist in the Collection once their format is on
  52687916,84013237,76774528,90953320,10028593,10802915,
  54719828,56840427,80117527,78156759,25341652,64332231,
  48739166,46772449,22110647,85103922,91812341,54447022
])
// 5 and 6 only come from a member's or supporter's upgrade (js/member-rules.js): never pulled, sold, bought or traded
export const ranks=['Common','Rare','Epic','Legendary','Mythic','Ruby','Black Diamond']
export const usual=ranks.slice(0,5)   // every list of prices, trade-ins and filters: upgrades have no price
export const price=[0,75,200,500,1250]
const alias=new Map([[87322378,87322377],[18807108,18807109],[80604092,80604091],[14898067,14898066],[57116034,57116033]])
export const canonical=id=>alias.get(+id)??+id
import {legendary,epicOnly} from './rarity-pool.js'
import {tokens,isToken,tokenTop} from './token-set.js?v=1186&b=1798696163'
// Existing inventory, trades and replays keep the historical range.
// The top rarity a card can be pulled at.
export function offerRank(id){
 const base=canonical(id)
 if(isToken(base))return tokenTop
 return mythic.has(base)?4:legendary.has(base)?3:epicOnly.has(base)?2:1
}
// Market and the Deck Builder sell every card up to Legendary (Zack, 2026-12-23: pulls are the known and relevant cards, "but any card can be
// bought as a legendary"). Packs, duel drops and set progress keep offerRank. No card is Legacy any more (legacyCard in card-rewards.js).
export const marketRank=id=>Math.max(3,offerRank(id))
export const maxRank=id=>mythic.has(canonical(id))?4:3
export function catalog(formats,artworks){
 const all=new Map()
 for(const f of ['edison','pc','goat','tengu','redu','hat']){
  if(!formats[f])continue
  for(const card of formats[f].cards){
   const id=canonical(card.id)
   if(id>=501000000&&id<=501000003)continue
   if(!all.has(id)) all.set(id,{id,name:card.n,formats:{},alt:artworks.find(a=>a[1]===id)?.[2]})
   all.get(id).formats[f]=card
  }
 }
 // The tokens cards in these formats can make. Never part of a deck or the engine's cards
 for(const t of tokens.values()){
  const on=t.formats.filter(f=>formats[f])
  if(on.length)all.set(t.id,{id:t.id,name:t.name,token:true,by:t.by,formats:Object.fromEntries(on.map(f=>[f,{id:t.id,n:t.name,k:'token'}]))})
 }
 return all
}
export function describe(pool,key){
 const [id,r,a]=key.split('.').map(Number),c=pool.get(id)
 if(!c||!Number.isInteger(r)||r<0||r>maxRank(id)||!(a===0||a===1&&c.alt))throw Error('Unsupported print '+key)
 const cost=price[r]+150*a
 return {...c,i:id,r,a,scan:a?c.alt:id,cost,refund:Math.floor(cost*3/10),tag:ranks[r]+(a?' · Alt art':'')}
}
export const free=(state,k)=>(state.owned[k]||0)-state.slots.filter(x=>x===k).length-state.listings.filter(l=>l.give===k).length
export function tradeIn(state,pool,k){
 const p=describe(pool,k)
 if(!p.r||free(state,k)<1)return false
 state.owned[k]--;state.wallet+=p.refund
 return true
}
export function list(state,pool,give,want){
 if(free(state,give)<1||give===want||state.listings.length>=3)return false
 const from=describe(pool,give),to=describe(pool,want)
 if(!from.r||from.r!==to.r||state.owned[want]>=3)return false
 state.listings.push({id:++state.serial,give,want,offers:[]})
 return true
}
export function accept(state,pool,id,offer){
 const l=state.listings.find(x=>x.id===id)
 if(!l||!l.offers.some(x=>x.key===offer)||free(state,l.give)<0||state.owned[offer]>=3||offer===l.give)return false
 if(describe(pool,offer).r!==describe(pool,l.give).r)return false
 state.owned[l.give]--;state.owned[offer]=(state.owned[offer]||0)+1
 state.listings=state.listings.filter(x=>x!==l)
 return true
}
