import {artChance,artPool} from './card-art.js'
// The original pack study's gestures and reveal choreography, using the live binder finishes.
import {hand} from './prints/finish.js?v=862&b=1797898367'
import {boosters,maxBulk,countPacks,packXP,archiveOdds,foilOdds,bonusRate} from './card-rewards.js?v=862&b=1797898367'
import {ranks} from './prints/pool.js?v=862&b=1797898367'
const tones=['#ecd9bc','#71e3da','#c89afa','#ffca63','#c8efff']
const slugs=['standard','holo','ultimate','starlight','ghost']
const duration=[.52,.93,1.32,2.18,2.35]
const examples=[38033121,46986414,70095154,89631139,73580471]
export function openingView({G,s,info,btn,test,pack,redeeming,checkout,xp,setSizes,choosing,quantity,eligible}){
 const {esc}=G
 const panel=(body,description,cls='',vars='')=>`<div class="lr-opening ${cls}" style="${vars}"><div class="stage">${body}</div><div class="lr-description">${description}</div></div>`
 const index=s.pending?s.pendingPack??0:pack
 const choice=boosters[index]||boosters[0],count=countPacks(s,index)
 // Text stays outside the foil so it never inherits the wrapper scale.
 const wrapper=(b=choice)=>'<span class="cardsFoil" aria-hidden="true" style="--edge:'+b.col+';background-image:url('+esc(new URL(G.artSrc(b.art,b!==choice||pack===null),document.baseURI).href)+')"></span>'
 const card=k=>`<span class="lc-scan" data-pull="${k}" data-scan="${info(k).scan}"><img draggable="false" src="img/${s.pendingQuantity?"t/":""}${info(k).scan}.webp" alt="${esc(info(k).name)}"></span>`
 const order=[0,3,4,5,1,2,6]
 const testing=test!==null
 const choices=()=>'<div class="try-pulls">'+ranks.map((r,i)=>btn('try:'+i,r,test===i?'sel':'')).join('')+'</div>'
 const odds='<div class="oddsBox"><b>Pack odds</b><span>Guaranteed</span><div><span>3 Common <b>100%</b></span><span>1 Rare <b>100%</b></span></div><span>Fifth card</span><div>'+Object.values(choice.archives?archiveOdds:foilOdds).map((pct,i)=>'<span style="color:'+tones[i+1]+'">'+ranks[i+1]+' <b>'+pct+'%</b></span>').join('')+'</div></div>'
 if(!s.pending&&!testing&&pack===null){
   const owned=order.map(i=>{
     const b=boosters[i],n=countPacks(s,i)
     return n?btn('choosePack:'+i,'<span class="lc-pack pack">'+wrapper(b)+'</span><span class="packCopy"><b>'+b.name+'</b><strong>'+n+' unopened</strong></span>','ownedPack'):''
   }).join('')
   const free=s.freeChoices?btn('freePacks','<span>XP reward · '+s.freeChoices+' ready</span><b>Choose a free pack ›</b>','xpChoice'):''
   const meter='<div class="packMeter"><b>Next free pack</b><span>'+(xp==null?'Syncing XP':(packXP-xp%packXP)+' XP to go')+'</span>'+(xp==null?'':'<progress aria-label="XP toward free pack" max="'+packXP+'" value="'+xp%packXP+'"></progress>')+'</div>'
   const tiles=order.map(i=>{
     const b=boosters[i]
     return '<div class="packListing" style="--ink:'+b.col+'">'+btn('redeemPack:'+i,'<span class="lc-pack pack">'+wrapper(b)+'</span><span class="packCopy"><b>'+b.name+'</b><span>'+(b.archives?artPool.length+' alternate arts':setSizes[i]+' cards')+'</span><strong>'+(choosing?'Free':b.price+' tickets')+'</strong></span>','packOffer')+btn('setList:'+i,'View set list','setLink')+'</div>'
   }).join('')
   const top=choosing?'':'<section class="packTop"><h2>Your unopened packs</h2>'+(owned?'<div class="ownedLine">'+owned+'</div>':'<p>No unopened packs yet.</p>')+free+meter+'</section>'
   return '<div class="packStore">'+top+'<section class="packCatalog"><div class="packHeading"><h2>'+(choosing?'Choose a free pack':'Redeem tickets')+'</h2></div>'+(choosing?'<p>'+s.freeChoices+' free '+(s.freeChoices===1?'pack':'packs')+' remaining. Choose any set.</p>':'')+'<div class="packLine">'+tiles+'</div>'+odds+'<p class="bonusOdds">Standard packs have a 10% chance of an extra Rare alternate while new artwork remains. Alternate Archives guarantees one alternate instead. Select it for odds.</p></section>'+
    (choosing?'':'<details><summary>How to earn packs</summary><p>Every '+packXP+' XP earns your choice of pack. The first win each day and each Gauntlet boss win earn Retro Icons. Each eligible duel has a '+Math.round(bonusRate*100)+'% chance of a bonus pack. All '+boosters.length+' sets are equally likely. You keep repeat pulls. Trade in unwanted copies in All cards. Wins earn 5–20 tickets depending on difficulty, plus 15 for your first win each day. Qualifying losses earn 2–7 tickets. Signed-in rewards follow confirmed XP.</p></details>')+'</div>'
 }
 if(!s.pending&&!testing){
   const price=choice.price
   const art=redeeming?'<span class="lc-pack pack">'+wrapper()+'</span>':'<button class="lc-pack pack" data-do="open" aria-label="Tear open pack">'+wrapper()+'</button>'
   const actions=!redeeming?'<p>Swipe across the seal or tap to open.</p>'+btn('open','Open pack','on')+(count>1?btn('quantity:2','Open multiple'):'')+btn('back','Back to packs'):
     choosing?btn('claimPack','Claim free pack','on')+btn('contents','View set list')+btn('back','Choose another pack'):
     checkout?((s.tickets-price<s.bound?.tickets||s.bound?.first&&s.bound.tickets)?'<p>Account only · cards from this pack stay on your account.</p>':'')+'<b>Balance after redemption · '+(s.tickets-price)+' tickets</b>'+btn('purchasePack','Confirm · '+price+' tickets','on')+btn('cancelPack','Cancel'):
     btn('checkout',s.tickets<price?'Need '+(price-s.tickets)+' more tickets':'Redeem for '+price+' tickets','on',s.tickets<price)+btn('contents','View set list')+btn('back','Back to packs')
   const hero='--hero:url("'+new URL(G.artSrc(choice.art,false),document.baseURI).href+'");--ink:'+choice.col
   const details='<small>'+(choosing?s.freeChoices+' free remaining':redeeming?'Redeem tickets':count+' unopened'+(s.bound?.packs[pack]?' · '+s.bound.packs[pack]+' account only':''))+' · 5 cards</small><h2>'+choice.name+'</h2><p>'+choice.desc+' · '+(choice.archives?artPool.length+' alternate arts':setSizes[index]+' cards')+'</p>'+(!redeeming&&!choice.archives&&eligible?'<small>10% chance of an extra Rare alternate</small>':'')
   if(!redeeming&&quantity){
     const max=Math.min(count,maxBulk)
     const controls='<div class="batchCount">'+btn('quantity:'+(quantity-1),'−','',quantity<=2,'One fewer pack')+
       '<b>'+quantity+' packs</b>'+btn('quantity:'+(quantity+1),'+','',quantity>=max,'One more pack')+'</div>'
     return panel('<span class="lc-pack pack">'+wrapper()+'</span>',
       '<h2>'+choice.name+'</h2><small>'+count+' unopened · '+maxBulk+' max per pull</small>'+controls+
       btn('openBatch','Open '+quantity+' packs · '+(5*quantity)+' cards','on')+btn('back','Cancel'),
       'sealed ownedHero','--hero:url('+new URL(G.artSrc(choice.art,false),document.baseURI).href+')')
   }
   if(!redeeming)return panel(art,details+actions,'sealed ownedHero','--hero:url('+new URL(G.artSrc(choice.art,false),document.baseURI).href+')')
   const rail=checkout?'':'<div class="boosterRail" aria-label="Select a pack">'+order.map(i=>
     '<button type="button" aria-label="'+esc(boosters[i].name)+'" aria-pressed="'+(index===i)+'" data-do="feature:'+i+'"><span class="lc-pack pack">'+wrapper(boosters[i])+'</span></button>'
   ).join('')+'</div>'
   return '<div class="packFeature"><div class="packHero" style="'+esc(hero)+'">'+art+'<div class="heroInfo">'+details+actions+'</div></div>'+rail+(choice.archives?'<p class="bonusOdds">Fifth card · guaranteed alternate art</p>':eligible?'<p class="bonusOdds">'+Math.round(artChance*100)+'% chance of an extra Rare alternate · '+eligible+' unowned in this set</p>':'')+odds+'</div>'

 }
 const shown=testing?5:s.revealStep??-1
 const cards=s.pending
 // Only already-settled packs from before duplicate retention carry a refund.
 if(s.pendingQuantity&&cards){
   const ordered=cards.slice().sort((a,b)=>info(b.k).r-info(a.k).r||Number(!!b.newArt)-Number(!!a.newArt))
   const hits=ordered.map(({k,newArt,bonus})=>{
     const {name,r}=info(k)
     return btn('card:'+k,card(k)+'<b style="color:'+tones[r]+'">'+ranks[r]+'</b><span>'+esc(name)+'</span>'+
       (bonus?'<small>Bonus art</small>':newArt?'<small>New art</small>':''),'lr-result')
   }).join('')
   return '<div class="lr-summary multiPull"><h2>'+s.pendingQuantity+' packs · '+cards.length+' cards</h2><div>'+
     btn('again','Back to packs')+btn('collect','View all cards','on')+'</div><div>'+hits+'</div></div>'
 }
 if(shown===6)return '<div class="lr-summary"><h2>Pack opened</h2>'+(s.pendingArt?'<aside class="bonusArtwork"><img src="img/t/'+s.pendingArt.scan+'.webp" alt=""><span>New artwork · Rare bonus<b>'+esc(info(s.pendingArt.id+'.0').name)+'</b>Equip in Market or Your Deck</span></aside>':'')+'<div>'+cards.map(({k,extra,refund,newArt})=>{
   const {name,r}=info(k)
   return btn('card:'+k,card(k)+'<b style="color:'+tones[r]+'">'+(newArt?'New art · ':'')+ranks[r]+'</b><span>'+esc(name)+'</span>'+(s.bound?.owned[k]?'<small>Account only ×'+s.bound.owned[k]+'</small>':'')+(extra?'<small>+'+(refund??5)+' tickets</small>':s.owned[k]>1?'<small>Owned ×'+s.owned[k]+'</small>':''),'lr-result')
 }).join('')+'</div><div>'+btn('collect','View all cards','on')+btn('again','Back to packs')+'</div></div>'
 const item=testing?{k:examples[test]+'.'+test}:cards[shown-1]
 const c=item&&info(item.k)
 const trail=()=>'<div class="trail">'+cards.map(({k},i)=>i<shown?card(k):'<span class="back"></span>').join('')+'</div>'
 if(shown===5){
   const f=c.r
   return panel(`<div class="aura" aria-hidden="true">${revealEffects(f)}</div>
   <button class="present" data-do="finish" aria-label="Skip reveal"><span class="rotor"><span class="back"></span><span class="flipFront">${card(item.k)}</span></span></button>
   <span class="typePlate">${item.newArt?'New art · ':choice.archives?'Alt · ':''}${ranks[f]}</span><button class="skip" data-do="finish">Skip</button>`,
   '<small>'+(testing?'Sample · No cards saved':choice.name+' · 5 / 5')+'</small>'+
   '<div class="caption"><h2>'+esc(c.name)+'</h2>'+(testing?'':item.extra?'Playset complete · +'+(item.refund??5)+' tickets':'Saved to All cards · ×'+s.owned[item.k])+'</div>'+
   (testing?choices()+btn('try:'+test,'Replay','on')+btn('exitTest','Back to packs'):btn('next','See all five','on')+btn('card:'+item.k,'Inspect foil')),
   'reveal '+(item.newArt?'artDebut ':'')+slugs[f],'--time:'+duration[f]+'s;--color:'+tones[f])
 }
 const torn=shown===-1
 const hint=torn?'Pull cards up':!shown?'Flip first card':shown===4?'Reveal foil':'Next card'
 return panel(`<button class="deal" data-do="next" aria-label="${hint}">
 ${torn?'<span class="back"></span>':'<span class="flip '+(c?'turned':'')+'"><span class="back"></span>'+(c?'<span class="flipFront">'+card(item.k)+'</span>':'')+'</span>'}</button>
 ${shown>1?'<span class="previous">'+card(cards[shown-2].k)+'</span>':''}
 ${shown===0?'<span class="lc-pack pack spent">'+wrapper()+'</span>':''}
 ${torn?'<button class="lc-pack pack sleeve" data-do="next" aria-label="Pull out cards">'+wrapper()+'</button><span class="strip"></span>':''}`,
 '<small>'+choice.name+' · '+Math.max(0,shown)+' / 5</small>'+
 (c?'<div class="identity"><h2>'+esc(c.name)+'</h2><b style="color:'+tones[c.r]+'">'+ranks[c.r]+(item.extra?' · +'+(item.refund??5)+' tickets':' · ×'+s.owned[item.k])+'</b></div>':'<h2>'+(torn?'Seal broken':'Five cards inside')+'</h2>')+
 '<p>'+(torn?'Drag up or tap to pull out the stack.':'Swipe sideways or tap to flip.')+'</p>'+trail()+btn('next',hint,'on')+btn('all','Reveal all'),
 'opening'+(torn?' pulling':''),'--ink:#bc5420')
}
export function bindOpening(page,test,last){
 const stage=page.querySelector('.lr-opening .stage')
 const hero=page.querySelector('.packHero')
 if(hero){
   const buttons=[...page.querySelectorAll('.boosterRail button')]
   if(!buttons.length)return
   const index=buttons.findIndex(b=>b.getAttribute('aria-pressed')==='true')
   const shift=delta=>buttons[(index+delta+buttons.length)%buttons.length].click()
   let start
   hero.onpointerdown=e=>{
     if(!e.isPrimary||e.button||e.target.closest('button'))return
     start=[e.clientX,e.clientY];hero.setPointerCapture(e.pointerId)
   }
   hero.onpointercancel=()=>start=null
   hero.onpointerup=e=>{
     if(!start)return
     const dx=e.clientX-start[0],dy=e.clientY-start[1];start=null
     if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.4)shift(dx<0?1:-1)
   }
   return
 }
 for(const el of page.querySelectorAll('[data-pull]')){
   const [scan,r]=el.dataset.pull.split('.').map(Number)
   if(r)hand(el,{scan:+el.dataset.scan||scan,r})
 }
 if(!stage)return
 const rotor=stage.querySelector('.rotor')
 if(rotor){
   const finish=()=>{
     stage.parentElement.classList.add('settled')
     const b=stage.querySelector('.present')
     b.dataset.do=test===null?'card:'+last:'try:'+test
     b.setAttribute('aria-label',test===null?'Inspect foil':'Replay reveal')
   }
   stage.querySelector('.skip').onclick=stage.querySelector('.present').onclick=e=>{
     if(!stage.parentElement.classList.contains('settled')){e.stopPropagation();finish()}
   }
   if(getComputedStyle(rotor).animationName==='none')finish()
   else rotor.onanimationend=e=>{if(e.target===rotor)finish()}
   return
 }
 if(stage.parentElement.classList.contains('pulling'))stage.classList.add('torn')
 stage.ondragstart=()=>false
 const deal=stage.querySelector('.deal'),pull=stage.classList.contains('torn')
 const target=deal||stage.querySelector('.pack')
 let start=null
 stage.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0||!e.target.closest('button'))return
  start={x:e.clientX,y:e.clientY,id:e.pointerId}
  e.target.closest('button').setPointerCapture(e.pointerId)
  stage.classList.add('moving')
 }
 function delta(e){
  return pull?Math.max(0,start.y-e.clientY):e.clientX-start.x
 }
 stage.onpointermove=e=>{
  if(e.pointerId!==start?.id)return
  const x=delta(e),f=Math.max(-1,Math.min(1,x/(target.offsetWidth*.55)))
  stage.style.setProperty('--tear',Math.abs(f)*100+'%')
  stage.style.setProperty('--pull',(-f*55)+'%')
  stage.style.setProperty('--slide',f*36+'%')
  stage.style.setProperty('--turn',f*12+'deg')
 }
 function end(){
  start=null
  stage.classList.remove('moving')
  for(const prop of ['tear','pull','slide','turn'])stage.style.removeProperty('--'+prop)
 }
 stage.onpointercancel=end
 stage.onpointerup=e=>{
  if(e.pointerId!==start?.id)return
  const drag=Math.hypot(e.clientX-start.x,e.clientY-start.y)>9
  const enough=Math.abs(delta(e))>target.offsetWidth*.26
  end()
  if(!drag)return
  // Consume the pointer's synthetic click even if a short gesture springs back.
  if(enough)target.click()
  else {
   const skip=e=>e.stopPropagation()
   stage.addEventListener('click',skip,{once:true})
   setTimeout(()=>stage.removeEventListener('click',skip),120)
  }
 }
}
function revealEffects(f){
 if(!f)return ''
 if(f===1)return '<i class="ribbon"></i>'
 if(f===2)return '<i class="strike"></i><i class="strike second"></i>'
 if(f===4)return '<i class="mist"></i><i class="mist second"></i><i class="halo"></i><i class="halo second"></i>'
 return '<i class="rays"></i>'+Array.from({length:32},(_,i)=>{
  const a=i*2.39996,d=30+(i*17%31)
  return `<i class="spark" style="--dx:${Math.cos(a)*d}cqw;--dy:${Math.sin(a)*d}cqh;--d:${(i%6)*.045}s;--size:${4+i*7%15}px"></i>`
 }).join('')
}
