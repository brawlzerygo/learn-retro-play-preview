import {room} from './room.js'
const merchants=[
 ['packs','Packs','gauntlet-faces/kari.png'],
 ['exchange','Exchange','gauntlet-art/stops/face-trader.png'],
 ['trade','Trade Block','gauntlet-art/stops/face-scout.png']
]
export function plaza(state,info,esc){
 const goal=info(state.goal),gap=goal.cost-state.wallet
 const pending=state.listings.reduce((n,l)=>n+l.offers.length,0)
 const captions=[state.packs?state.packs+' unopened':'Open packs','Find a card',pending?pending+' offer'+(pending===1?'':'s'):'Demo trades']
 const stalls=merchants.map(([action,title,src],i)=>`<button class="stall" data-do="${action}"><img src="../../assets/${src}" alt=""><b>${title}</b><span>${captions[i]}</span></button>`).join('')
 const line=(action,c,detail,value)=>`<button class="order" data-do="${action}"><img src="../../img/t/${c.id}.webp" alt=""><span><b>${esc(c.name)}</b><small>${c.tag} · ${detail}</small></span><strong>${value} ›</strong></button>`
 const orders=state.listings.flatMap(l=>{
  if(l.external!=null)return line('public',info(l.want),'Offer sent','Manage')
  if(!l.offers.length)return line('mine',info(l.give),'Listed','Manage')
  return l.offers.map((o,j)=>line('review:'+l.id+'-'+j,info(o.key),'Demo offer','Review'))
 })
 const goalStatus=(state.owned[state.goal]||0)>=3?'Playset':gap>0?gap.toLocaleString('en-US')+' to go':'Available'
 const wish=line('goal',goal,'Wishlist',goalStatus)
 return `<div class="plaza">
  <div class="market">
   ${room(true,innerWidth>=724)}
   <div class="marquee"><small>Retro City · <span>Night market</span></small><h1>Cards</h1></div>
   <button class="moon" aria-label="Toggle day and night" title="Toggle day and night"></button>
   <div class="street"><div class="vendors">${stalls}</div></div>
   
  </div>
  <div class="ledger">
   <div class="priority">${orders[0]||wish}<button class="expand" aria-expanded="false">Activity</button></div>
   <div class="ledgerBody"><div class="balance"><h3>My activity</h3><button class="text" data-do="earn">Earn tickets ›</button></div>
   <div class="${orders.length?'':'topResult'}">${wish}</div>
   ${orders.length?'<div class="topResult">'+orders[0]+'</div>':''}
   <details><summary>${orders.length>1?'More trades ('+(orders.length-1)+')':'Trade activity'}<span>${pending?pending+' pending':'Demo'}</span></summary>
   ${orders.slice(1).join('')||'<button class="text" data-do="trade">Manage listings and offers ›</button>'}
   <button class="text" data-do="public">Browse trades ›</button></details>
   <button data-do="earn" class="packMeter"><span>Next pack</span><i style="--fill:${state.points*100/6}%"></i><b>${state.points} / 6</b></button>
  </div></div></div>`
}
export function lightPlaza(){
 const market=document.querySelector('.market')
 const expand=document.querySelector('.expand')
 expand.onclick=()=>expand.setAttribute('aria-expanded',String(expand.closest('.ledger').classList.toggle('expanded')))
 const toggle=day=>{
  market.classList.toggle('day',day)
  market.querySelector('.marquee span').textContent=day?'Day market':'Night market'
  market.querySelector('.moon').setAttribute('aria-pressed',String(day))
 }
 toggle(sessionStorage.getItem('lr:market-day')==='yes')
 market.querySelector('.moon').onclick=()=>{
  const day=!market.classList.contains('day')
  toggle(day);sessionStorage.setItem('lr:market-day',day?'yes':'no')
 }
}
