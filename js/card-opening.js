import {artChance,artPool} from './card-art.js'
// The original pack study's gestures and reveal choreography, using the live binder finishes.
import {hand} from './prints/finish.js?v=1277&b=1798868486'
import {boosters,boundPacks,packOn,packsOn,maxBulk,countPacks,packXP,packOdds,bonusRate} from './card-rewards.js?v=1277&b=1798868486'
import {ranks} from './prints/pool.js?v=1277&b=1798868486'
const tones=['#ecd9bc','#71e3da','#c89afa','#ffca63','#c8efff']
const slugs=['standard','holo','ultimate','starlight','ghost']
const duration=[.52,.93,1.32,2.18,2.35]
export const order=[0,11,3,4,5,7,8,9,1,2,10,6].filter(packOn)
const columns=order.length>7?Math.ceil(order.length/2):7   // more than 7 packs: two even rows
export const ticket='<svg class="lcTk" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M14 5v2m0 4v2m0 4v2"/></svg>'
export const next='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>'
// Pack art is the artwork alone. Only Alternate Archives shows a whole card.
export const cropSrc=(G,id,small)=>{const u=G.artSrc(id,small);return !u.includes('assets/art/')&&(self.CUT_ART||[]).some(c=>+c===+id)?'assets/art/'+id+'.webp':u}
const full=u=>new URL(u,document.baseURI).href
export function oddsHTML(b){
 const odds=Object.values(packOdds(b))
 return '<div class="oddsBox"><b>Pack odds</b><span>Guaranteed</span><div><span>3 Common <b>100%</b></span><span>1 Rare <b>100%</b></span></div><span>Fifth card</span><div>'+odds.map((pct,i)=>'<span style="color:'+tones[i+1]+'">'+ranks[i+1]+' <b>'+pct+'%</b></span>').join('')+'</div></div>'
}
// Choosing free packs: the count under each set, and the bar with what is picked and Claim (play/mockups/free-packs/)
const minus='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg>',plus='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/><path d="M12 5v14"/></svg>'
const mixUsed=mix=>[...mix.values()].reduce((a,b)=>a+b,0)
export function mixStep(btn,s,mix,i){
 const n=mix.get(i)||0,left=s.freeChoices-mixUsed(mix)
 return btn('mixLess:'+i,minus,'',!n,'One fewer '+boosters[i].name)+'<b aria-live="polite">'+n+'</b>'+btn('mixMore:'+i,plus,'',left<1,'One more '+boosters[i].name)
}
export function mixBar(btn,s,mix){
 const used=mixUsed(mix),left=s.freeChoices-used
 return '<div><b>'+used+' of '+s.freeChoices+' picked</b><span>'+(left?left+' left to pick<span class="onWeb">. You can save '+(left>1?'them':'it')+' for later.</span>':'All picked')+'</span></div>'+
  (used?btn('mixClear','Clear','lcKey'):'')+btn('claimMix',used?'Claim '+used+(used>1?' packs':' pack'):'Claim packs','lcCta',!used)
}
// How much of a pack's set you own, on the pack itself: all of it but the Commons, then each rarity in its own color (players' ideas, I-2432, 2026-12-24, and I-2597, 2026-12-26)
const share=(n,of)=>of?(n>=of?100:Math.min(99,Math.floor(n/of*100))):0
function setOwned(p){
 const up=p.ranks.filter(([r])=>r>0),sum=i=>up.reduce((n,x)=>n+x[i],0),all=share(sum(1),sum(2)),says=p.ranks.map(([r,n,of])=>ranks[r]+' '+share(n,of)+'%').join(', ')
 return '<span class="pkOwn" role="img" aria-label="You have '+all+'% of the Rare and higher cards in this set. '+says+'" title="'+says+'"><b>'+all+'%<span> collected</span></b><span class="pkRar">'+
  p.ranks.map(([r,n,of])=>'<i style="--tone:'+tones[r]+';--p:'+share(n,of)+'%"><em>'+share(n,of)+'%</em></i>').join('')+'</span></span>'
}
export function openingView({G,s,info,btn,pack,lead,redeeming,checkout,xp,setSizes,setProgress,choosing,mix,quantity,buyN=1,eligible,keys}){
 const {esc}=G
 const panel=(body,description,cls='',vars='')=>`<div class="lr-opening ${cls}" style="${vars}"><div class="stage">${body}</div><div class="lr-description">${description}</div></div>`
 const index=s.pending?s.pendingPack??0:pack
 const choice=boosters[index]||boosters[0],count=countPacks(s,index)
 const art=(b,small)=>esc(full(cropSrc(G,b.art,small)))
 // Text stays outside the foil so it never inherits the wrapper scale.
 const wrapper=(b=choice)=>'<span class="cardsFoil" aria-hidden="true" style="--edge:'+b.col+';background-image:url('+art(b,b!==choice||pack===null)+')"></span>'
 const foil=b=>'<span class="pkFoil"><span class="cardsFoil" aria-hidden="true" style="--edge:'+b.col+';background-image:url('+art(b,false)+')"></span></span>'
 const card=(k,small)=>`<span class="lc-scan" data-pull="${k}" data-scan="${info(k).scan}"><img draggable="false" src="img/${small?"t/":""}${info(k).scan}.webp" alt="${esc(info(k).name)}"></span>`
 const odds=oddsHTML(choice)
 if(!s.pending&&pack===null){
   const mine=order.filter(i=>countPacks(s,i))
   const top=mine.includes(lead)?lead:mine[0]??0,b=boosters[top],n=countPacks(s,top),all=Math.min(n,maxBulk)
   const tiles=order.map(i=>{
     const b=boosters[i]
     return '<div class="pkTile'+(choosing&&mix.get(i)?' has':'')+'" data-set="'+i+'" style="--ink:'+b.col+';--art:url('+art(b,false)+')">'+
       btn((choosing?'mixMore:':'redeemPack:')+i,foil(b)+(b.archives?'<span class="chibiTag">New Chibis</span>':'')+'<span class="pkName"><b>'+b.name+'</b>'+(choosing?'':'<strong>'+ticket+b.price+'</strong>')+setOwned(setProgress(i))+'</span>','packOffer')+
       (choosing?'<div class="fpStep">'+mixStep(btn,s,mix,i)+'</div>':'')+
       btn('setList:'+i,'<span class="onWeb">View set list</span><span class="onPhone">Set list</span>','setLink',false,b.name+' set list')+'</div>'
   }).join('')
   const line='<div class="packLine" style="--rail:'+columns+'">'+tiles+'</div>'
   if(choosing)return '<div class="packStore choosing"><div class="lcLab">Choose your free packs</div><p>You have '+s.freeChoices+' free '+(s.freeChoices===1?'pack':'packs')+'. Pick any mix of sets.</p>'+line+(G.MOBILE?'':'<div class="fpBar">'+mixBar(btn,s,mix)+'</div>')+'</div>'
   // More than one kind of pack: names on the picture on the web, a row of small packs under it on phones.
   const sets=mine.length<2?'':'<div class="pkMine" role="group" aria-label="Your unopened packs">'+mine.map(i=>'<button type="button" data-do="lead:'+i+'" aria-pressed="'+(i===top)+'"'+(G.MOBILE?' aria-label="'+boosters[i].name+', '+countPacks(s,i)+' unopened">'+foil(boosters[i]):'>'+boosters[i].name+' ')+'<b>'+countPacks(s,i)+'</b></button>').join('')+'</div>'
   const hero='<section class="pkHero'+(sets?' many':'')+'" style="--ink:'+b.col+';--art:url('+art(b,false)+')">'+
     (G.MOBILE?'':sets)+
     (n?btn('choosePack:'+top,(n>1?foil(b):'')+foil(b),'pkStack ownedPack'+(n>1?' two':''),false,b.name+', '+n+' unopened'):'<span class="pkStack">'+foil(b)+'</span>')+
     '<div class="pkCopy"><div class="lcLab">'+(n?n+' ready to open':'No packs ready')+'</div><h2>'+b.name+'</h2><div class="pkGo">'+
     (n?btn('choosePack:'+top,'Open pack'+next,'lcCta')+(n>1?btn('openAll:'+top,'<span class="onWeb">Open '+(n>all?all:'all '+n)+'</span><span class="onPhone">'+(n>all?all:'All '+n)+'</span>','lcKey',false,'Open '+all+' packs at once'):'')
      :btn('redeemPack:'+top,'Get a pack · '+b.price+' tickets'+next,'lcCta'))+'</div></div></section>'+(G.MOBILE?sets:'')
   const free=s.freeChoices||0,left=xp==null?'Syncing XP':(packXP-xp%packXP)+' XP to go'
   const meter='<section class="pkNext"><div><h2>Next free pack</h2><span>'+left+'</span></div><i class="pkBar" role="progressbar" aria-label="XP toward free pack" aria-valuemax="'+packXP+'" aria-valuenow="'+(xp==null?0:xp%packXP)+'"><i style="width:'+(xp==null?0:xp%packXP/packXP*100)+'%"></i></i>'+
     (free?btn('freePacks',(free>1?'Choose free packs · ':'Choose a free pack · ')+free+' ready'+next,'xpChoice'):'<p>Every '+packXP+' XP lets you pick any pack.</p>')+'</section>'
   const chances='<section class="pkOdds"><h2>What’s in a pack</h2><p>'+(b.tokens?'Each pack gives 5 of the '+setSizes[top]+' tokens: 3 Commons, 1 Rare and one that can be:':'3 Commons, 1 Rare and a fifth card that can be:')+'</p><div'+(b.tokens?' class="three"':'')+'>'+Object.values(packOdds(b)).map((pct,i)=>'<span style="--tone:'+tones[i+1]+'">'+ranks[i+1]+'<b>'+pct+'%</b></span>').join('')+'</div></section>'
   return '<div class="packStore">'+hero+meter+chances+'<div class="pkMore"><div class="lcLab">Get more packs</div>'+btn('odds','Pack odds','onPhone')+'</div>'+line+
     '<div class="pkNotes"><p class="bonusOdds">Standard packs have a 10% chance of an extra Rare alternate while new artwork remains. Alternate Archives guarantees one alternate instead. Select it for odds.</p>'+
     '<details><summary>How to earn packs</summary><p>Every '+packXP+' XP earns your choice of pack. The first win each day and each Gauntlet boss win earn Retro Icons. Each eligible duel has a '+Math.round(bonusRate*100)+'% chance of a random drop: a pack'+(self.LR_198?'. Outside Beginner duels it can also be a boss monster or alternate art (Epic about 1 in 40 duels, Legendary about 1 in 150), a sleeve (Rare about 1 in 50, Epic 1 in 75, Legendary 1 in 100, Mythic 1 in 1,000) or a board that costs tickets (about 1 in 150)':'')+'. All '+packsOn().length+' sets are equally likely. You keep repeat pulls. Trade in unwanted copies in All cards. Wins earn 5–20 tickets depending on difficulty, plus 15 for your first win each day. Qualifying losses earn 2–7 tickets. Signed-in rewards follow confirmed XP.</p></details></div></div>'
 }
 if(!s.pending){
   const price=choice.price,most=Math.floor(s.tickets/price),many=Math.max(1,Math.min(buyN,most)),total=price*many
   const kept=redeeming?boundPacks(s.bound,s.tickets,price,many).packs:0
   const several='<div class="batchCount buyCount">'+btn('buyN:'+(many-1),'−','',many<2,'One fewer pack')+'<b aria-live="polite">'+many+'<i>'+(many>1?' packs':' pack')+'</i></b>'+btn('buyN:'+(many+1),'+','',many>=most,'One more pack')+btn('buyN:'+most,'Max','buyMax',many>=most,'As many as you can afford, '+most)+'</div>'
   const art=redeeming?'<span class="lc-pack pack">'+wrapper()+'</span>':'<button class="lc-pack pack" data-do="open" aria-label="Tear open pack">'+wrapper()+'</button>'
   const actions=!redeeming?'<p>Swipe across the seal or tap to open.</p>'+btn('open','Open pack','on')+(count>1?btn('quantity:2','Open multiple'):'')+btn('back','Back to packs'):
     checkout?(kept?'<p>Account only · cards from '+(many<2?'this pack':kept===many?'these packs':kept+' of these packs')+' stay on your account.</p>':'')+'<b>Balance after redemption · '+(s.tickets-total)+' tickets</b>'+btn('purchasePack','Confirm · '+(many>1?many+' packs · ':'')+total+' tickets','on')+btn('cancelPack','Cancel'):
     (most>1?several:'')+btn('checkout',s.tickets<price?'Need '+(price-s.tickets)+' more tickets':'Redeem '+(many>1?many+' packs ':'')+'for '+total+' tickets','on',s.tickets<price)+btn('contents','View set list')+btn('back','Back to packs')
   const picture=full(cropSrc(G,choice.art,false))
   const details='<small>'+(redeeming?'Redeem tickets':count+' unopened'+(s.bound?.packs[pack]?' · '+s.bound.packs[pack]+' account only':''))+' · 5 cards</small><h2>'+choice.name+'</h2><p>'+choice.desc+' · '+(choice.archives?artPool.length+' alternate arts':setSizes[index]+(choice.tokens?' tokens':' cards'))+'</p>'+(!redeeming&&!choice.archives&&eligible?'<small>10% chance of an extra Rare alternate</small>':'')
   if(!redeeming&&quantity){
     const max=Math.min(count,maxBulk)
     const controls='<div class="batchCount">'+btn('quantity:'+(quantity-1),'−','',quantity<=2,'One fewer pack')+
       '<b>'+quantity+' packs</b>'+btn('quantity:'+(quantity+1),'+','',quantity>=max,'One more pack')+'</div>'
     return panel('<span class="lc-pack pack">'+wrapper()+'</span>',
       '<h2>'+choice.name+'</h2><small>'+count+' unopened · '+maxBulk+' max per pull</small>'+controls+
       btn('openBatch','Open '+quantity+' packs · '+(5*quantity)+' cards','on')+btn('back','Cancel'),
       'sealed ownedHero','--hero:url('+picture+')')
   }
   if(!redeeming)return panel(art,details+actions,'sealed ownedHero','--hero:url('+picture+')')
   const rail=checkout?'':'<div class="boosterRail" style="--rail:'+columns+'" aria-label="Select a pack">'+order.map(i=>
     '<button type="button" aria-label="'+esc(boosters[i].name)+'" aria-pressed="'+(index===i)+'" data-do="feature:'+i+'"><span class="lc-pack pack">'+wrapper(boosters[i])+'</span></button>'
   ).join('')+'</div>'
   return '<div class="packFeature"><div class="packHero" style="'+esc('--hero:url("'+picture+'");--ink:'+choice.col)+'">'+art+'<div class="heroInfo">'+details+actions+'</div></div>'+rail+(choice.archives?'<p class="bonusOdds">Now featuring Chibi artwork · One guaranteed alternate art</p>':eligible?'<p class="bonusOdds">'+Math.round(artChance*100)+'% chance of an extra Rare alternate · '+eligible+' unowned in this set</p>':'')+odds+'</div>'
 }
 const shown=s.revealStep??-1,cards=s.pending
 const bound=k=>s.bound?.owned[k]?'Account only ×'+s.bound.owned[k]:''
 // Several packs at once: one panel each, its fifth card large. The pulls are stored pack by pack, a bonus artwork after its pack.
 if(s.pendingQuantity){
   const packs=[],tag=(html,x)=>html.replace('<button','<button data-pi="'+cards.indexOf(x)+'"')
   for(const item of cards){
     if(item.bonus&&packs.length)packs.at(-1).push(item)
     else if(!packs.length||packs.at(-1).length>=5)packs.push([item])
     else packs.at(-1).push(item)
   }
   return '<div class="multiPull" data-packs="'+packs.length+'">'+packs.map((five,i)=>{
     const best=five[4]||five.at(-1),c=info(best.k)
     return '<section class="pkResult" style="--tone:'+tones[c.r]+'"><div class="lcLab"><span class="onWeb">'+choice.name+' · </span>Pack '+(i+1)+'</div>'+
       tag(btn('card:'+best.k,card(best.k),'lr-result big',false,c.name+', '+ranks[c.r]),best)+
       '<div class="pkBest"><b>'+esc(c.name)+'</b><span>'+(best.newArt?'New art · ':'')+ranks[c.r]+'<i class="ptW"></i></span></div>'+
       '<div class="pkRest">'+five.filter(x=>x!==best).map(x=>tag(btn('card:'+x.k,card(x.k,true)+(x.bonus?'<small>Bonus art</small>':x.newArt?'<small>New art</small>':''),'lr-result',false,info(x.k).name+', '+ranks[info(x.k).r]),x)).join('')+'</div></section>'
   }).join('')+'</div>'
 }
 // The last card stays until the player moves on, with all five beside it.
 if(shown>=5){
   const item=cards[4]||cards.at(-1),c=info(item.k),f=c.r,left=countPacks(s,index)
   const five=cards.map(({k,newArt},i)=>{
     const r=info(k).r
     return btn('card:'+k,card(k,true)+'<b>'+(newArt?'New art':ranks[r])+'</b>','lr-result'+(k===item.k?' last':''),false,info(k).name+', '+ranks[r]).replace('<button','<button data-pi="'+i+'" style="--tone:'+tones[r]+'"')
   }).join('')
   const note=item.t?'Traded in':item.extra?'Playset complete · +'+(item.refund??5)+' tickets':'Saved to My cards'+(s.owned[item.k]>1?' · ×'+s.owned[item.k]:'')
   const extras=cards.filter(x=>x!==item&&x.extra).reduce((n,x)=>n+(x.refund??5),0)
   return `<div class="lr-opening reveal lcLast ${item.newArt?'artDebut ':''}${slugs[f]}${shown>5?' settled':''}" style="--time:${duration[f]}s;--color:${tones[f]};--tone:${tones[f]}">
    <div class="stage"><div class="aura" aria-hidden="true">${revealEffects(f)}</div>
    <button class="present" data-do="finish" aria-label="Skip reveal"><span class="rotor"><span class="back"></span><span class="flipFront">${card(item.k)}</span></span></button>${shown===5&&cards[3]?`<span class="previous">${card(cards[3].k)}</span>`:''}<button class="skip" data-do="finish">Skip</button></div>
    <div class="lcInfo"><div class="lcLab onWeb">${choice.name} · 5 of 5</div><h2>${esc(c.name)}</h2><p><b>${item.newArt?'New art · ':choice.archives?'Alt · ':''}${ranks[f]}</b> · ${note}${bound(item.k)?' · '+bound(item.k):''}${extras?' · +'+extras+' tickets for extra copies':''}</p>
    <div class="lcLab onWeb ptTop">Your five cards</div><div class="lcFive">${five}</div>
    ${s.pendingArt?'<button type="button" class="bonusArtwork" data-pi="'+cards.length+'" data-do="card:'+s.pendingArt.scan+'.1"><img src="img/t/'+s.pendingArt.scan+'.webp" alt=""><span>New artwork · Rare bonus<b>'+esc(info(s.pendingArt.id+'.0').name)+'</b>Equip in Market or Your Deck</span></button>':''}
    <div class="lcActs${left?'':' few'}" data-left="${left}">${keys(left)}</div></div></div>`
 }
 const item=cards[shown-1]
 const c=item&&info(item.k)
 const trail=()=>'<div class="trail">'+cards.map(({k},i)=>i<shown?card(k):'<span class="back"></span>').join('')+'</div>'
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
export function bindOpening(page,last){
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
     b.dataset.do='card:'+last
     b.setAttribute('aria-label','Inspect foil')
   }
   stage.querySelector('.skip').onclick=stage.querySelector('.present').onclick=e=>{
     if(!stage.parentElement.classList.contains('settled')){e.stopPropagation();finish()}
   }
   if(stage.parentElement.classList.contains('settled')||getComputedStyle(rotor).animationName==='none')finish()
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
