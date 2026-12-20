import {orbit} from './room.js'
import {library} from './shelf.js'
import {album} from './album.js'
import {ranks,price,mythic,describe,maxRank,free,list,accept,tradeIn} from './pool.js'
import {read,save,credit,key} from './wallet.js'
import {paint as paintPrint} from './finish.js'
const $=q=>document.querySelector(q),main=$('main'),modal=$('dialog'),pool=parent.lrPrints.pool
const tones=['#d9cbb4','#5fc4b8','#b28ae8','#ffcf3f','#ff7a90']
let samplePack=false
let state=read(),page=['shelf','exchange','trade','binder','earn','packs'].find(k=>location.search.includes(k))||'shelf',pick=state.goal,notice='',offers=null,result=null
let stored=localStorage.getItem(key)
function persist(){save(state);stored=localStorage.getItem(key)}
const log=text=>{state.history.unshift(text);state.history.length=Math.min(20,state.history.length);persist()}
const info=k=>{const c=describe(pool,k);return {...c,tone:tones[c.r]}}
const owned=k=>state.owned[k]||0
const used=k=>state.slots.filter(x=>x===k).length
const count=i=>state.slots.filter(x=>info(x).i===i).length
const fmt=n=>n.toLocaleString('en-US')
const btn=(act,label,cls='',off=false)=>`<button data-do="${act}" class="${cls}" ${off?'disabled':''}>${label}</button>`
const ticket=n=>`<span class="ticket"><svg viewBox="0 0 24 20" width="21" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 3h20v5a2 2 0 0 0 0 4v5H2v-5a2 2 0 0 0 0-4zM15 5v3m0 3v4"/></svg>${fmt(n)}</span>`
const badge=k=>`<small style="color:${info(k).tone}">${info(k).tag}</small>`
const face=(k,cls='')=>`<div class="card ${cls}" data-card="${k}" style="--tone:${info(k).tone}"><img alt="${esc(info(k).name)}" src="../../img/${info(k).scan}.webp"><i></i></div>`
function paint(root){
 for(const el of root.querySelectorAll('[data-card]')){
  const img=el.querySelector('img'), {r}=info(el.dataset.card)
  if(!r)continue
  const load=()=>{
   if(!el.isConnected)return
   const canvas=document.createElement('canvas')
   canvas.width=421;canvas.height=614
   canvas.getContext('2d').drawImage(paintPrint(img,r),0,0)
   img.after(canvas)
  }
  if(img.complete&&img.naturalWidth)load();else img.onload=load
 }
}
const select=(id,list,i)=>`<select aria-label="${id}" data-select="${id}">${list.map((v,j)=>`<option value="${j}" ${i===j?'selected':''}>${esc(v)}</option>`).join('')}</select>`
const row=(...items)=>'<div class="row">'+items.join('')+'</div>'
function ask(title,body,action,label){
 modal.innerHTML=`<small>LOCAL DEMO</small><h2>${title}</h2>${body}${row(btn('cancel','Cancel'),btn(action,label,'primary'))}`
 modal.showModal();paint(modal)
}
const meter=(n,total)=>`<progress value="${Math.min(n,total)}" max="${total}"></progress>`
function target(k){
 const c=info(k)
 return `<div class="goal">${face(k,'mini')}<div>${badge(k)}<h3>${c.name}</h3>${meter(state.wallet,c.cost)}<div class="balance">${ticket(state.wallet)}<span>/ ${fmt(c.cost)}</span></div></div></div>`
}
function earn(type){
 const r=credit(state,type);persist();go('exchange','+'+(r.base+r.bonus)+' tickets · '+r.pack+' packs')
}
function exchange(){
 const c=info(pick), n=owned(pick), left=c.cost-state.wallet
 return `<div class="split exchange"><div class="stage">${orbit}${face(pick)}</div><section>
 <p>Choose a card and a finish. Spend tickets to unlock one copy.</p>
 <div class="balance"><h3>${esc(c.name)}</h3>${btn('catalog','Find a card')}</div>
 ${c.alt?row(btn('original','Original',!c.a?'on':''),btn('alternate','Alternate +150',c.a?'on':'')):''}
 <label><div class="balance"><small>Finish</small><b>${n} / 3 owned</b></div>
 ${select('Finish',ranks.slice(1,maxRank(c.i)+1).map((s,i)=>s+' · '+fmt(price[i+1]+c.a*150)+' tickets'),c.r-1)}</label>
 ${left>0&&n<3?btn('earn','Earn '+fmt(left)+' more tickets','primary'):
 btn('purchase',n===3?'Playset complete':'Unlock one · '+fmt(c.cost)+' tickets','primary',n>=3)}
 ${row(btn('pin',state.goal===pick?'On wishlist':'Save to wishlist','text',state.goal===pick),n?btn('inspect','Manage copies','text'):'')}
 </section></div>`
}
function acquired(){
 const c=info(pick), n=owned(pick), active=used(pick),full=count(c.i)>=3
 const canEquip=free(state,pick)>0&&!full
 return `<div class="split showcase"><div class="stage reveal">${orbit}${face(pick)}</div><section>
 <div class="balance">${badge(pick)}<p>${notice?esc(notice)+' · ':''}${n} owned · ${active} equipped</p></div>
 <h2>${esc(c.name)}</h2>
 <div class="row">${active?btn('duel','See in a duel','primary'):canEquip?btn('equip','Equip one copy','primary'):btn('exchange','View in Exchange','primary')}
 <details class="cardTools"><summary>More</summary><div>
 ${active&&canEquip?btn('equip','Equip another copy'):''}
 ${active?btn('remove','Unequip one'):''}
 <button data-lib="move">Move to binder</button><button data-lib="art">Use as cover</button>
 ${active||canEquip?btn('exchange','View in Exchange'):''}
 ${btn('sell','Trade in · +'+c.refund+' tickets','',free(state,pick)<1)}
 ${free(state,pick)<1?'<p>Unequip or unlist a copy to trade it in.</p>':''}
 </div></details></div>
 ${!active&&!canEquip?'<p>'+(full?'Three copies are already equipped.':'This card is reserved for a trade.')+'</p>':''}
 </section></div>`
}
function grid(keys,action){
 return '<div class="grid">'+keys.map(k=>btn(action+':'+k,face(k)+badge(k)+'<b>'+info(k).name+'</b>'+(action==='view'?'<span>×'+owned(k)+(used(k)?' · Equipped':'')+'</span>':''),'tile')).join('')+'</div>'
}
const shelf=library({state,info,esc:v=>esc(v),modal,persist,current:()=>localStorage.getItem(key)===stored,go,open:k=>{book.locate(k);go('binder')}})
const book=album({state,shelf,face,info,used,paint,esc:v=>esc(v),persist,current:()=>localStorage.getItem(key)===stored})
const binder=()=>book.html()
const pools=[[89631139,46986414,38033121,14898066,87322377,18807109],[44508094,73580471,70095154,57116033,18807109],[89631139,46986414,38033121,44508094,73580471]]
let cupIndex=2
function cup(){
 return `<section><small>CPU CUP · SIMULATED FINAL</small><h2>${offers?'Choose a Legendary':'Choose a prize pool'}</h2>
 ${offers?'':select('Pool',['Battle City','Synchro era','Signature monsters'],cupIndex)}
 <p>${offers?'Choose one card. A completed playset converts to 60 tickets.':'Three match wins earn one choice from three cards. One premium prize per demo week.'}</p>
 ${grid((offers||pools[cupIndex]).map(i=>i+'.3.0'),offers?'prize':'sample')}
 ${offers?'':btn('cupWin',state.cup?'Weekly prize claimed':'Simulate cup win','primary',state.cup)}</section>`
}
function unseal(){
 const k=result[state.shown], c=info(k)
 return `<section class="packs opening"><small>${samplePack?'Sample':'Retro Icons'} · ${state.shown+1} of 5</small>
 <div class="burst"><button class="flip reveal" data-do="next">${face(k)}</button></div>
 ${badge(k)}<h2>${esc(c.name)}</h2>
 ${btn('next',state.shown===4?'See all five':'Reveal next card','primary')}
 ${state.shown<4?btn('pulls','Reveal all','text'):''}</section>`
}
function packs(){
 return `<section class="packs"><small>Retro Icons · 5 cards per pack</small>
 <h2>${state.packs?state.packs+' unopened pack'+(state.packs===1?'':'s'):'Earn your next pack'}</h2>
 <div class="burst"><button class="wrapper" data-do="${state.packs?'open':'samplePack'}"><small>LEARN RETRO</small><strong>RETRO<br>ICONS</strong><small>5 CARDS</small></button></div>
 <p>${state.packs?'Open a pack, then tap each card to reveal the next. Foils go straight to your binder.':'Play duels to fill the meter. A win earns 2 points and a loss earns 1.'}</p>
 ${btn(state.packs?'open':'earn',state.packs?'Open one pack':'Play to earn points','primary')}
 ${btn('samplePack','Try all five rarities · Demo only','text')}
 ${meter(state.points,6)}<p>Next pack · ${state.points} / 6 points</p></section>`
}
let search='',format=0,offset=0,requested=false
const filters=['All formats','GOAT','Perfect Circle','Edison','Mythic']
const formats=['','goat','pc','edison']
const byName=[...pool.values()].sort((a,b)=>a.name.localeCompare(b.name))
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
function matches(){
 const term=search.toLowerCase().trim()
 return byName.filter(c=>(format===4?mythic.has(c.id):!format||c.formats[formats[format]])&&
 (!requested||maxRank(c.id)>=info(give).r)&&(!term||Object.values(c.formats).some(f=>f.n.toLowerCase().includes(term))))
}
function results(){
 const found=matches(),n=found.length
 const html=found.slice(offset,offset+12).map(c=>btn('choose:'+c.id,`<img alt="" src="../../img/t/${c.id}.webp" loading="lazy"><b>${esc(c.name)}</b><small>${mythic.has(c.id)?'Mythic':'Legendary'}</small>`,'tile')).join('')
 return row(btn('prev','‹','',offset===0),`<span>${n?offset+1:0}–${Math.min(offset+12,n)} of ${fmt(n)}</span>`,btn('nextPage','›','',offset+12>=n))+`<div class="grid catalog">${html||'No matching cards'}</div>`
}
function browse(){
 return `<section><div class="balance"><h2>${requested?'Request a card':'All cards'}</h2>${btn('return','Back')}</div>
 ${select('Format',filters,format)}
 <input id="find" type="search" placeholder="Search by card name" value="${esc(search)}" aria-label="Search by card name">
 <div id="matches">${results()}</div></section>`
}
const available=()=>Object.keys(state.owned).filter(k=>free(state,k)>0)
const label=k=>info(k).name+' · '+info(k).tag
const publicPosts=[
 {user:'Player 02',key:'46986414.2.0',want:'14898066.2.0'},
 {user:'Player 03',key:'89631139.4.0',want:'73580471.4.0'},
 {user:'Player 04',key:'70095154.1.0',want:'57116033.1.0'}
]
let publicView=false
function market(){
 return publicPosts.map(({key,user,want},i)=>{
  if(state.completed?.includes(i))return '<p>'+user+' · Trade complete</p>'
  const pending=state.listings.find(l=>l.external===i)
  const options=available().filter(k=>k!==key&&info(k).r===info(key).r).sort((a,b)=>Number(b===want)-Number(a===want))
  return `<div class="listing"><div class="goal">${face(key,'mini')}<div><small>${user} · ${ranks[info(key).r]}</small><h3>${info(key).name}</h3><p>Wants ${label(want)}</p></div></div>
  ${pending?`<b>Offered ${label(pending.give)}</b>${btn('answer:'+i,'Simulate response','primary')}${btn('unlist:'+pending.id,'Withdraw offer')}`:
  options.length&&owned(key)<3?`<label>You offer<select aria-label="Your offer to ${user}" id="out${i}">${options.map(k=>`<option value="${k}">${esc(label(k))}</option>`).join('')}</select></label>${btn('send:'+i,'Review offer','primary')}`:'<p>No eligible swap available.</p>'}</div>`
 }).join('')
}
let give='14898066.2.0',want='46986414.2.0',review=null
function trade(){
 const keys=available()
 if(!keys.includes(give))give=keys[0]
 if(give&&(!want||want===give||info(give).r!==info(want).r))want=[46986414,44508094,70095154].map(id=>id+'.'+info(give).r+'.0').find(k=>k!==give)
 return `<section class="swapDesk"><small>Simulated players</small>
 <h2>${publicView?'Find a trade':'Trade your cards'}</h2>
 <p>${publicView?'Choose a card to offer in return. You can review the swap before sending it.':'Swap one card for another of the same rarity. No tickets needed.'}</p>
 ${row(btn('mine',state.listings.some(l=>l.external==null)?'My listings':'Post a card',publicView?'':'on'),btn('public','Browse trades',publicView?'on':''))}
 ${publicView?market():`
 ${state.listings.filter(l=>l.external==null).map(l=>`<div class="listing"><div class="goal">${face(l.give,'mini')}<div><small>LISTED</small><h3>${esc(label(l.give))}</h3><p>Seeking ${esc(label(l.want))}</p></div></div>
 ${l.offers.map((offer,j)=>`<div class="offer"><b>${offer.user} offers ${esc(label(offer.key))}</b>${row(btn('review:'+l.id+'-'+j,'Review','primary'),btn('decline:'+l.id+'-'+j,'Decline'))}</div>`).join('')}
 ${!l.sent?btn('simulate:'+l.id,'Simulate incoming offers'):''}
 ${btn('unlist:'+l.id,'Cancel listing')}</div>`).join('')}
 ${keys.length&&state.listings.length<3?`<div class="pair swapPair">
 <div><small>You give</small>${face(give)}<label>Choose your card${select('Give',keys.map(label),keys.indexOf(give))}</label></div>
 <div><small>You want</small>${face(want)}<label>Choose a match${btn('request',esc(info(want).name)+' ▾')}</label></div></div>
 ${btn('post',owned(want)>=3?'Already own three':'List card for trade','primary',give===want||owned(want)>=3)}
 <p>Listing reserves one copy. Review offers before you swap, or cancel to get it back.</p>`:state.listings.length>=3?'<p>All three trade slots are in use. Finish or cancel a trade to free one up.</p>':'<p>Unequip a card or cancel a listing to free up a copy.</p>'}`}
 </section>`
}
function earnView(){
 return `<section><small>PREVIEW · LOCAL BALANCE</small><h2>Earn tickets</h2>${target(state.goal)}${btn('goal','View wishlist in Exchange')}
 ${btn('play','Play the final turn','primary')}<p>Or simulate an eligible result</p>
 ${row(btn('win','CPU +10'),btn('online','Online +15'),btn('loss','Loss +5'))}
 ${btn('cup','CPU Cup · Legendary prize')}
 ${state.history.map(t=>'<p>'+t+'</p>').join('')}</section>`
}
function duel(trial=false){
 const c=info(trial?'70095154.1.0':pick), f=c.formats.edison?'edison':c.formats.pc?'pc':'goat'
 const {n,k}=c.formats[f], monster=!['spell','trap'].includes(k)
 const side={turn:6,m:monster?[null,null,n]:[],hand:monster?['Sangan']:[n,'Sangan']}
 const params=new URLSearchParams({board:JSON.stringify([side,{lp:1500,hand:[]}]),mat:'machine'})
 parent.location.href=new URL('index.html',parent.location.href).href+'?prints&mute&notour&'+(parent.location.search.includes('mobile')?'mobile':'desktop')+'&start='+f+':intermediate&'+(trial?'printTrial&':'')+params
}
function go(next,note=''){
 book.dispose()
 page=next;notice=note;render()
}
function render(){
 main.scrollTop=0
 const home=page==='shelf'
 const back=home?'close':page==='inspect'?'binder':page==='browse'?'return':'shelf'
 history.replaceState(null,'','?'+(['trade','shelf','binder','earn','exchange','packs'].includes(page)?page:'shelf'))
 const views={shelf:shelf.html,browse,binder,exchange,inspect:acquired,earn:earnView,trade,cup,packs,unseal,pulls:()=>'<section><small>'+(samplePack?'DEMO · NO CARDS SAVED':'RETRO ICONS · FOILS SAVED')+'</small><h2>Your pulls</h2>'+grid(result,'pull')+(samplePack?btn('samplePack','Replay sample pack','primary'):btn('binder','My collection','primary'))+'</section>'}
 const titles={packs:'Packs',unseal:'Packs',pulls:'Packs',exchange:'Exchange',trade:'Trade Block',earn:'Earn tickets',inspect:'My cards',cup:'CPU Cup'}
 main.innerHTML=`<article><div class="bar">${btn(back,home?'‹ Back':page==='inspect'?'‹ Binder':page==='browse'?'‹ Back':'‹ Cards','text')}<b>${home?'Learn Retro':page==='binder'?'Binders':page==='browse'?'Card pool':titles[page]||'Collection'}</b>${btn('earn',ticket(state.wallet),'text')}</div>
 <div class="content">${notice&&page!=='inspect'?'<p class="status">'+esc(notice)+'</p>':''}${views[page]()}</div></article>`
 paint(main)
 if($('#find'))$('#find').oninput=e=>{search=e.target.value;offset=0;$('#matches').innerHTML=results()}
 if(page==='binder')book.mount()
 if(page==='shelf')shelf.mount()

}
function obtain(k,label){
 if(owned(k)>=3){state.wallet+=60;log(label+' · +60 tickets');return false}
 state.owned[k]=owned(k)+1;log(label+' · '+info(k).name);return true
}
document.onchange=e=>{
 const i=+e.target.value, c=info(pick)
 switch(e.target.dataset.select){
 case 'Format':format=i;offset=0;break
 case 'Finish':pick=c.i+'.'+(i+1)+'.'+c.a;break
 case 'Pool':cupIndex=i;break
 case 'Give':give=available()[i];break
 default:return
 }
 render()
}
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!modal.open&&$('.cardTools[open]')){
  e.preventDefault();$('.cardTools').open=false;$('.cardTools summary').focus()
 }
})
document.onclick=e=>{
 if(!e.target.closest('.cardTools')&&$('.cardTools[open]'))$('.cardTools').open=false
 const lib=e.target.closest('[data-lib]')
 if(lib)return shelf.handle(lib,pick)
 const el=e.target.closest('[data-do]')
 if(!el||el.disabled)return
 if(localStorage.getItem(key)!==stored){location.reload();return}
 const [a,k]=el.dataset.do.split(':'), c=info(pick)
 if(modal.open)modal.close()
 switch(a){
 case 'cancel':return
 case 'trade':publicView=state.listings.length>0&&state.listings.every(l=>l.external!=null);return go('trade')
 case 'close':return window.frameElement.parentElement.close()
 case 'catalog':case 'request':requested=a==='request';search='';offset=0;format=0;return go('browse')
 case 'nextPage':offset+=12;return render()
 case 'prev':offset=Math.max(0,offset-12);return render()
 case 'return':return go(requested?'trade':'exchange')
 case 'choose':
   if(requested){want=k+'.'+info(give).r+'.0';return go('trade')}
   pick=k+'.'+(format===4?4:Math.min(c.r,maxRank(k)))+'.0';return go('exchange')
 case 'sell':return ask('Trade in one copy?',face(pick,'mini')+'<p>'+esc(label(pick))+'</p><p>Get '+c.refund+' tickets back (30%, rounded down). Balance after trade-in: '+fmt(state.wallet+c.refund)+'. You’ll permanently lose this finish on one copy.</p>','sellConfirm','Trade in')
 case 'sellConfirm':
   if(!tradeIn(state,pool,pick))return
   log('Trade-in · +'+c.refund+' tickets');return go('binder','Received '+c.refund+' tickets')
 case 'public':case 'mine':publicView=a==='public';return go('trade')
 case 'send':{
   const post=publicPosts[+k],offered=$('#out'+k).value
   review={index:+k,offered}
   return ask('Propose a trade?',`<p>Offer ${esc(label(offered))} for ${label(post.key)}. Your copy stays reserved until you withdraw or ${post.user} responds. Acceptance completes the swap.</p>`,'propose','Send offer')
 }
 case 'propose':{
   const {index,offered}=review
   if(!list(state,pool,offered,publicPosts[index].key))return go('trade','You can reserve up to three copies.')
   state.listings.at(-1).external=index;review=null;persist();return go('trade','Offer sent · Copy reserved')
 }
 case 'answer':{
   const l=state.listings.find(x=>x.external===+k),post=publicPosts[+k]
   if(!l)return
   if(l.give===post.want && !(state.owned[l.want]>=3)){
     l.offers=[{key:l.want,user:post.user}]
     if(accept(state,pool,l.id,l.want)){
       (state.completed??=[]).push(+k);pick=l.want;log('Trade · '+info(pick).name)
       return go('inspect','Offer accepted')
     }
   }
   state.listings=state.listings.filter(x=>x!==l);persist();return go('trade','Offer declined · Copy released')
 }
 case 'post':
   if(!list(state,pool,give,want))return
   persist();return go('trade','Listing posted · One copy reserved')
 case 'simulate':{
   const l=state.listings.find(v=>v.id===+k)
   if(!l||l.sent)return
   const other=[73580471,89631139,44508094,70095154].map(id=>id+'.'+info(l.give).r+'.0').find(v=>v!==l.give&&v!==l.want)
   l.offers=[{key:l.want,user:'Player 02'},{key:other,user:'Player 03'}];l.sent=true;persist();return render()
 }
 case 'unlist':state.listings=state.listings.filter(v=>v.id!==+k);persist();return go('trade','Copy released')
 case 'decline':case 'review':{
   const [id,j]=k.split('-').map(Number),l=state.listings.find(v=>v.id===id)
   if(!l?.offers[j])return
   if(a==='decline'){l.offers.splice(j,1);persist();return render()}
   review={id,key:l.offers[j].key}
   const full=owned(review.key)>=3
   return ask('Trade with '+l.offers[j].user+'?',`<div class="pair"><div><small>GIVE</small>${face(l.give)}${esc(label(l.give))}</div><div><small>GET</small>${face(review.key)}${esc(label(review.key))}</div></div><p>${full?'You already have a full playset.':'One copy each. Other offers on this listing will close.'}</p>`,full?'cancel':'accept',full?'Close':'Accept trade')
 }
 case 'accept':
   if(!review||!accept(state,pool,review.id,review.key))return
   pick=review.key;review=null;log('Trade · '+info(pick).name);return go('inspect','Trade completed')
 case 'win':case 'online':case 'loss':return earn({win:'CPU',online:'Online',loss:'Loss'}[a])
 case 'goal':pick=state.goal;return go('exchange')
 case 'pull':if(samplePack){pick=k;return go('exchange')}
 case 'view':pick=k;if(!info(k).r){pick=info(k).i+'.1.0';return go('exchange')}return go('inspect')
 case 'original':case 'alternate':pick=c.i+'.'+c.r+'.'+Number(a==='alternate');return render()
 case 'pin':state.goal=pick;persist();return render()
 case 'purchase':return ask('Unlock one copy?',target(pick)+'<p>Spend '+fmt(c.cost)+' tickets. You’ll have '+fmt(state.wallet-c.cost)+' left.</p>','buy','Unlock')
 case 'buy':
   if(state.wallet<c.cost||owned(pick)>=3)return
   state.wallet-=c.cost;obtain(pick,'Unlocked');return go('inspect','Finish unlocked')
 case 'equip':
   if(free(state,pick)<1||count(c.i)>=3)return
   state.slots.push(pick);persist();return go('inspect','Equipped')
 case 'remove':
   if(!used(pick))return
   state.slots.splice(state.slots.indexOf(pick),1);persist();return go('inspect','Unequipped')
 case 'duel':return duel()
 case 'play':return duel(true)
 case 'cupWin':
   if(state.cup||offers)return
   const cupPool=[...pools[cupIndex]];offers=[]
   while(offers.length<3)offers.push(cupPool.splice(Math.floor(Math.random()*cupPool.length),1)[0])
   return render()
 case 'sample':pick=k;return go('exchange')
 case 'prize':
   if(state.cup||!offers?.includes(info(k).i))return
   state.cup=true;offers=null;pick=k
   return go('inspect',obtain(k,'Cup')?'CPU Cup prize':'Full playset · +60 tickets')
 case 'next':if(state.shown>=4)return go('pulls');state.shown++;return render()
 case 'samplePack':
   samplePack=true;state.shown=0
   result=['38033121.0.0','46986414.1.0','70095154.2.0','89631139.3.0','73580471.4.0']
   return go('unseal')
 case 'open':
   if(!state.packs)return
   samplePack=false
   state.packs--;result=[]
   const ids=[...pool.keys()],roll=Math.random()
   for(const rank of [0,0,0,1,roll<.003?4:roll<.01?3:roll<.2?2:1]){
     const choices=rank===4?ids.filter(id=>mythic.has(id)):ids
     const id=choices[Math.floor(Math.random()*choices.length)]
     ids.splice(ids.indexOf(id),1)
     const key=id+'.'+rank+'.0'
     result.push(key)
     if(rank&&owned(key)<3)state.owned[key]=owned(key)+1
     else if(rank)state.wallet+=info(key).refund
   }
   state.shown=0;log('Pack opened');return go('unseal')
 default:go(a)
 }
}
render()
