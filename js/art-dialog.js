import {choices,artScan,unlocked,artCost,artTop,mythicArt} from './card-art.js'
import {ranks,canonical,marketRank} from './prints/pool.js'
import {hand} from './prints/finish.js?v=1277&b=1798868486'

export function artDialog({s,id,scan,r,title,deck,index,total,values,save}){
 const group=choices(id),tier=r,artPrice=artCost(tier)
 if(!group||r===4&&!group.some(v=>mythicArt.has(v))||document.querySelector('#deckUnlock'))return
 const d=document.createElement('dialog')
 d.id='deckUnlock'
 d.className='chooseArtwork'
 d.setAttribute('aria-labelledby','artCardTitle')
 const scope=deck===undefined?'Collection default':'Copy '+(index+1)+' · This deck'
 const fallback=deck===undefined?scan:artScan(s,scan,null,0,r)
 const current=(deck===undefined?s.artDefault?.[id]:s.artSlots?.['d'+deck]?.[id]?.[index])??null
 const retired=tier>marketRank(id)
 // In a deck, an artwork you own in another rarity is yours to use: that copy takes its rarity too (a player's report, 2026-12-24:
 // an original and an alternate Jinzo in different rarities couldn't go in one deck). undefined: you don't own it.
 const have=v=>{const own=q=>s.owned?.[canonical(v)+'.'+q]>0,base=canonical(v)===canonical(id)
   if(deck===undefined)return unlocked(s,id,v,tier)?tier:undefined
   if(own(tier)||base&&!tier)return tier
   return [4,3,2,1,...base?[]:[0]].find(q=>q<=artTop(v)&&own(q))??(base?0:undefined)}
 const options=[null,...group.filter(v=>!retired&&tier<=artTop(v)||have(v)!==undefined)]
 let pick=options.includes(current)?current:null,checking=false,saving=false
 d.innerHTML='<header><strong>'+s.tickets.toLocaleString('en-US')+' tickets</strong><button type="button" aria-label="Close" data-close>×</button></header>'+
   '<div class="unlockScan"><img alt=""></div><h2 id="artCardTitle"></h2><small>'+scope+'</small>'+
   '<div class="artRail" role="group" aria-label="Choose artwork">'+options.map((v,i)=>
     '<button type="button" data-scan="'+(v??0)+'" aria-label="'+(v?'Artwork '+i:'Default artwork')+'">'+
     (v?'<img src="img/t/'+v+'.webp" alt=""><small>'+(have(v)===undefined?artPrice:have(v)===tier?'Owned':ranks[have(v)])+'</small>':'Default')+'</button>').join('')+
   '</div><p role="status"></p><button type="button" data-another hidden></button><div class="unlockActions"><button type="button" data-back>Cancel</button><button type="button" data-spend></button></div>'
 d.querySelector('h2').textContent=title
 const hero=d.querySelector('.unlockScan'),status=d.querySelector('p'),pay=d.querySelector('[data-spend]')
 const another=d.querySelector('[data-another]')
 function draw(){
   const face=pick??fallback,locked=pick!==null&&have(pick)===undefined,at=pick===null||locked||checking?tier:have(pick)
   hero.querySelector('img').src='img/'+face+'.webp'
   hand(hero,at?{scan:face,r:at}:null)
   for(const b of d.querySelectorAll('[data-scan]'))b.setAttribute('aria-pressed',+b.dataset.scan===(pick??0))
   const paid=pick!==null&&canonical(pick)!==canonical(id)
   const count=paid?(s.owned[pick+'.'+at]||0):0
   const used=paid&&values?values.flatMap((rank,i)=>rank===at&&artScan(s,scan,{id:deck},i,at,values)===pick?[i]:[]):[]
   const move=count>0&&used.length>=count&&!used.includes(index)
   another.hidden=retired||pick!==null&&tier>artTop(pick)||checking||!count||at===tier&&count>=3
   another.textContent=(at===tier?'Unlock another · ':'Unlock '+ranks[tier]+' · ')+artPrice+' tickets'
   another.disabled=s.tickets<artPrice
   status.textContent=checking?'Unlock one '+ranks[tier]+' copy? '+(s.tickets-artPrice)+' tickets will remain.'+((s.tickets-artPrice<s.bound?.tickets||s.bound?.first&&s.bound.tickets)?' Account only.':''):
     move?''+count+' of '+count+' in use. Equipping moves one from another copy.':
     at!==tier?'You own this artwork in '+ranks[at]+'. This copy changes to '+ranks[at]+'.':
     count?count+' owned · '+ranks[tier]+(another.disabled&&count<3?' · '+(artPrice-s.tickets)+' more tickets needed':''):
     locked?'One '+ranks[tier]+' copy. Each artwork and rarity is collected separately.':deck===undefined?'Used unless you override a copy in Your Deck.':'Only this copy changes. Your rarity stays the same.'
   pay.textContent=checking?'Confirm · '+artPrice:locked?'Unlock · '+artPrice+' tickets':move?'Move here':current===pick&&at===tier?'Equipped':'Equip'
   pay.disabled=checking?s.tickets<artPrice:pick===current&&at===tier&&!locked&&!move||locked&&s.tickets<artPrice
   d.querySelector('[data-back]').textContent=checking?'Back':'Cancel'
 }
 d.onclick=async e=>{
   const b=e.target.closest('button')
   if(!b||saving||b.disabled)return
   if(b.hasAttribute('data-close'))return d.close()
   if(b.dataset.scan){pick=+b.dataset.scan||null;checking=false;return draw()}
   if(b!==pay&&b!==another){if(!checking)return d.close();checking=false;return draw()}
   const purchase=checking||b===another||(pick!==null&&have(pick)===undefined)
   if(purchase&&!checking){
     checking=true;draw();pay.disabled=true
     const chosen=pick
     setTimeout(()=>{if(d.open&&checking&&pick===chosen&&!saving)pay.disabled=false},450)
     return
   }
   saving=true;pay.disabled=true;another.disabled=true
   try{await save({id,scan:pick,deck,index,total,r:purchase||pick===null?tier:have(pick),purchase});d.close()}
   catch{status.textContent='Could not save. Reopen Cards to refresh your collection.';pay.hidden=true;another.hidden=true}
   finally{saving=false}
 }
 d.onkeydown=e=>e.stopPropagation()
 d.oncancel=e=>{if(saving)e.preventDefault()}
 d.onclose=()=>d.remove()
 document.body.append(d);d.showModal();draw()
 d.querySelector('[aria-pressed=true]').scrollIntoView({block:'nearest',inline:'nearest'})
}
