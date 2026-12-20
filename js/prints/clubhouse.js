import {room} from './room.js'
import {read} from './wallet.js'

export function collectionRoom(mobile,items,back){
 const state=read()
 const offers=state.listings.reduce((n,l)=>n+l.offers.length,0)
 const destination=offers?'cardtrade':state.packs?'cardpacks':'binders'
 const tip=offers?'You have '+offers+' trade offer'+(offers===1?'':'s')+' to review.':
  state.packs?'You have '+state.packs+' unopened pack'+(state.packs===1?'':'s')+'. Tap to open one!':'Browse your binders or visit the Exchange.'
 const labels=items.map(({key,name,icon,stats})=>`<button class="roomLink ${key}" data-k="${key}"><span>${icon}${name}</span><small>${stats[0]} / ${stats[1]}</small></button>`).join('')
 const stack=[46986414,38033121,89631139].map(id=>`<img alt="" src="img/t/${id}.webp">`).join('')
 return `<div class="colx clubHouse ${mobile?'portable':'large'}">
  <div class="clubTop"><button data-k="back" aria-label="Back to home">${back}</button><b>Collection</b><button data-k="challenges">Challenges <small>SOON</small></button></div>
  <div class="clubInterior">
   <div class="cabinet">
    ${room(false,!mobile)}
    <div class="clubSign"><small>RETRO CITY</small><b>Clubhouse</b></div>
    <div class="roomSleeves" data-k="sleeves"><img alt="" src="assets/sleeves/blue-eyes.v2.webp"><img alt="" src="assets/sleeves/red-eyes.v2.webp"></div>
    <div class="roomTable" data-k="boards"></div>
    <div class="roomFan" data-k="binders">${stack}</div><div class="roomPack" data-k="cardpacks">RETRO<br>ICONS</div>
    ${labels}
    <button class="roomSpeech" data-k="${destination}"><img alt="" src="assets/gauntlet-faces/kari.png"><span><small>KARI</small>${tip}</span><b>›</b></button>
   </div>
   ${mobile?'':`<div class="roomFeature"><small>ON YOUR DESK</small><strong>Retro Icons</strong>
    <div class="roomPack" data-k="cardpacks">RETRO<br>ICONS<small>5 CARDS</small></div>
    <button data-k="${state.packs?'cardpacks':'binders'}">${state.packs?'Open packs · '+state.packs:'Visit Cards'} &nbsp; ›</button></div>`}
  </div>
 </div>`
}
