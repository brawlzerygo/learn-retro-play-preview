// Only the visible example owns an image. No timers or media downloads on Home.
const clips = [
 ['find','Search & Considering','Open Add card. Try “Pot of Gred”, then open the artwork and choose Consider for this deck. Ideas stay on this device and don’t count toward your deck.'],
 ['deck','Edit copies & restore a save','On web, right-click to move a card to or from the Side Deck. Shift + right-click removes one copy. Open History → Revisions to compare a previous save before restoring it.'],
 ['quick','Active deck & Quick Play','On Home, open Active deck to search your lists. Choose Quick Play to pick a format and your deck, then duel the computer or a random player online.'],
 ['gauntlet','Start a Gauntlet run','Open Duel → Gauntlet. Choose your format, difficulty and Theme draft. Review the theme’s core cards, then choose one card at a time to round out your deck.'],
 ['pool','Browse the card pool','Under Cards, set Add to before tapping +. Filter by type or favorites. Available hides cards at their copy limit. Tap the page number to jump ahead.'],
 ['shortlist','Hold to add or consider','Hold a card or its + in the pool. Choose a legal quantity for your deck or Side Deck, or save the idea to Considering. Find that grid next to Fusion or Extra and Side on your phone.'],
 ['replace','Replace one copy','Open a card in your deck and choose Replace. Search for a legal replacement in the same section. The deck size stays the same.'],
 ['compare','Compare saved decks','On your phone, open the three dots in Your deck, then History. On web, open History on the deck bar. Choose Compare decks and pick two lists in this format. Plus and minus show changes from the first to the second.'],
 ['undo','Undo an edit','After removing, moving or replacing a card, tap Undo in the message. The deck toolbar also keeps an Undo button. Below 40, the count shows how many more cards you need.'],
 ['recent','Return to a search','Tap an empty search field to revisit a recent search in this format. Clear removes the history from this browser. Swipe across pool cards to change pages.'],
 ['hand','Sort & read your hand','On a phone, tap the hand tool to sort, then again to shuffle. Hold a card still to read it. Swipe across the details to read the next card.'],
 ['pile','Read a pile','Open your Graveyard or Fusion / Extra Deck. Point to cards on web to compare them. On a phone, open one and swipe through the pile.'],
 ['notes','Count cards & take notes','In a computer duel, select your deck for alphabetical counts. Press Notes to write match notes (on phones it is in the duel menu). Only you see them. They clear when you leave the match or reload.'],
 ['siding','Notes between games','Select Notes beside Side your deck to check what you wrote during the match. You can add reminders for the next game, too.'],
 ['timer','Check a countdown','Look for turns left on cards like Swords of Revealing Light. Open the card for the full countdown.'],
 ['replay','Watch both hands','In a computer replay on mobile, tap the eye to reveal the other hand. Tap again to hide it. Online replays keep hidden cards private.'],
 ['friend','Add a friend','After an online match, select Add friend under the players. Review incoming requests in Friends. This example uses a test account.'],
 ['xp','Track your progress','After a duel, check how much XP is left until your next level and when your next rank unlocks.'],
 ['motion','Reduce motion','Open Settings → Performance → Reduce motion to limit flashes, camera shake and battle zoom.']
];
const home = [
 ['#hp .identity, .screen.on .tbar :is(.tbMe,.tbLv)','Your profile','Open your avatar to check your level, XP and profile.'],
 ['#hp .loadout','Pick your active deck','Open the deck name to switch decks. Favorites appear first.'],
 ['#hp .cta','Start a duel','Play now shows every way to duel. Online, Gauntlet and Tournaments go straight there. If a game is saved, use Resume or choose New duel.'],
 ['#hp .quickCPU','Quick Play','Pick your deck and duel the computer or a random player online. Rematch starts a new duel with your last computer setup.'],
 ['#sxHome','Skills','Every duel trains your nine skills, up to lvl 99. Each one unlocks a title, coin, deck box, sleeve, board and player card. Open it to see what earns XP.'],
 ['#hp .dest:first-child','Deck Builder','Open Decks to edit your active list, browse deck lists or organize your saved decks.'],
 ['#hp .dest:nth-child(2)','Ranks','Find the leaderboard, popular decks and badges here. Use the dropdowns to narrow the results.'],
 ['#hp .dest:nth-child(3)','Collection','Your cards, packs, binders, sleeves and other items are all in one menu here. You can replay these guides in Settings → Help & language.']
];
const phone = [
 ['#mbTabs','Find your decks','Browse Cards, edit Your deck, explore Lists or organize folders in My decks. New deck starts an empty one or a copy.'],
 ['#dk3q','Find a card','Search by name or card text. Small typos are OK. Use the filters beside search to narrow the pool. Tap + for one copy. Hold for quantities or Considering.','pool'],
 ['.poolDest','Choose where cards go','Set Add to before tapping +. Use the second menu for card types. The star shows favorites and Available hides cards at their copy limit.','pool'],
 ['#findAdd','Add without leaving','Tap Add card to search right here. Pick Main, Fusion or Extra, or Side. Tap the artwork to read a card or save it to Considering.','deck'],
 ['#deckActions','Deck menu','Edit deck renames, duplicates or deletes. Practice has test hands and odds. History has revisions and comparisons. Share sends, imports and exports.','deck'],
 ['.d3yd .d3g[data-zone=main] .x, .d3yd .dropme, .mainTools','Arrange your deck','Drag to reorder. Tap a card to replace it, adjust copies or move it to Side.','deck'],
 ['#bDeck [data-ideas]','Considering','Open your shortlist beside Side. Tap + to search for ideas. They stay separate from your playable cards.','deck'],
 ['#dk3s','Save your deck','Save changes to My decks. Revisions lets you compare previous saves and bring one back into the editor.','deck']
];
const desktop = [
 ['#bView','Find your decks','Build edits your list. Browse Deck lists for a starting point or manage folders in My decks. New deck starts an empty one or a copy.'],
 ['#bQ','Search the card pool','Search by name or card text, even with a small typo. Use the nearby filters to narrow the pool.'],
 ['#dkBar [data-tool="add"]','Add from the deck','Open Add card and choose a destination. Click the artwork to read a card or put it in Considering without changing your list.'],
 ['#bDeck .pc, #bDeck [data-id], #bDeck .dropme','Edit copies','Drag to reorder. Right-click moves a card to or from the Side Deck. Shift + right-click removes one copy. Undo reverses an edit.'],
 ['#dkBar [data-dm="practice"]','Practice','Draw a test hand, check your odds or open Considering, your shortlist of cards. Hold a pool card to add it to Considering or choose a quantity.'],
 ['#bMenu','Deck tools','Deck renames, duplicates or deletes. History compares decks and brings back earlier saves. Share sends, imports and exports a list.'],
 ['#bSave','Save your changes','Save updates My decks. Restoring a revision brings it into the editor so you can review it before saving.']
];
// Once, for players who knew the builder before its tabs and deck bar (Zack, 2026-12-22)
const newBuilder = [
 ['#bView','Your deck has tabs now','Build is where you edit your deck. Deck lists, My decks and Favorites sit right beside it.'],
 ['#bView [data-newdeck]','New deck','Pick a format and a banlist first. Then start from scratch, or copy one of your decks or a prebuilt one.'],
 ['#dkBar','Every deck tool on one bar','The old Deck menu is split up. Deck renames, duplicates and deletes. Practice has test hands and odds. History has earlier saves. Share imports and exports. Undo and Save are at the end.'],
 ['.dkpool [data-dd=fmt]','Format and card type','These are dropdowns now. Pick the format you’re building for here, and the card type beside it.']
];
const newPhone = [
 ['#mbTabs','Your deck has tabs now','Cards, Your deck, Lists and My decks are where they were. The open page has the orange line.'],
 ['#mbTabs [data-newdeck]','New deck','Tap it from any page. Pick a format and a banlist, then start from scratch, or copy one of your decks or a prebuilt one.'],
 ['#deckActions','A shorter Deck menu','Edit deck, Practice, History and Share each open their own list. Favorites is at the bottom.','deck']
];
// Once, for players who knew Home before 1.99 (Zack, 2026-12-23: "a new quick tour of the new home screen and new formats")
const newHome = [
 ['#hp .cta','Home has a new layout','Play now is where every duel starts: the computer, online or the Gauntlet. If you have a saved duel, it says Resume.'],
 ['#hp .goOnline','Online','This goes straight to the Online page. Find a match there, or open a room for a friend.'],
 ['#hp .goGx','Gauntlet','Straight to the Gauntlet: build a deck and beat 10 duelists and 3 bosses across Retro City.'],
 ['#hp .quickCPU','Quick Play and 3 new formats','Pick both decks, the format, the level and Life Points on one screen. Tengu, REDU and HAT are in the format list now.'],
 ['#hp .loadout','Your deck','This is the deck you duel with. Open it to switch. After a computer duel, Rematch shows up here too.'],
 ['#hp .homeTiles','Everything else','Build in Decks, check the leaderboards in Ranks, open packs in Collection and set up a board in Practice.']
];
// Once, when Skills arrives (Zack, 2026-12-31)
const newSkills = [
 ['#sxHome','Skills','Every duel trains your nine skills, up to lvl 99. Each one unlocks a title, coin, deck box, sleeve, board and player card. The duels you already finished count too.'],
 ['#sxHome .ks','Pick its size','Make it bigger to see your next reward, or pin it to the side. Your choice is kept.']
];
// phones name Home's buttons Play, Online, Quick and New (Zack, 2026-12-25)
const short=x=>/#hp /.test(x[0])?x.map((t,i)=>i&&t?t.replace(/Play now/g,'Play').replace('choose New duel','choose New'):t):x;
const key=(action,label,cls='')=>`<button type="button" data-guide="${action}" class="${cls}">${label}</button>`;
function find(selector){
 for(const query of selector.split(/,(?![^(]*\))/)){   // not at a comma inside :is(a,b): that left half a selector and the guide stopped (2027-01-01)
  const visible=[...document.querySelectorAll(query)].find(el=>el.getBoundingClientRect().width>0);
  if(visible)return visible;
 }
}
export function playerGuides(api,start='hub'){
 if(document.getElementById('lrGuide'))return;
 const d=document.createElement('dialog');
 d.id='lrGuide';d.setAttribute('aria-labelledby','guideTitle');
 document.body.append(d);
 let mode,index=0,change=0,origin,watch,frame,swipe,restore,paused=false;
 const stop=()=>{
  swipe=null;
  change++;cancelAnimationFrame(frame);watch?.disconnect();
  const img=d.querySelector('img');if(img){img.onload=img.onerror=null;img.removeAttribute('src')}
  d.replaceChildren();
 };
 const leave=()=>{
  stop();d.close();d.remove();
  window.removeEventListener('lr:show',leave);
  window.removeEventListener('resize',resize);
  window.removeEventListener('keydown',keyboard,true);
  if(restore)restore();
 };
 const head=(label,title)=>`<div class="guideTop"><b>${label}</b>${key('exit','Close')}</div><h2 id="guideTitle" tabindex="-1">${title}</h2>`;
 function render(content,kind){
  d.className=kind+(api.reduced()?" calm":"");
  d.innerHTML='<section>'+content+'</section>';
  if(!d.open)d.showModal();
  d.querySelector('h2').focus({preventScroll:true});
 }
 function hub(){
  stop();mode='hub';
  if(restore){restore();restore=null}
  render(head('LEARN RETRO  /  GUIDES','What’s new?')+
   '<p>Take a tour on your own screen or watch a feature in action.</p>'+
   key('newSkills','Skills <small>Nine skills to train, lvl 1 to 99</small>','choice primary')+
   key('newHome','New on Home <small>Online, Quick Play and 3 new formats</small>','choice')+
   key('home','Home tour <small>Profile, active deck and every tile</small>','choice')+
   key('build','Deck Builder tour <small>Search, deck tools and saved versions</small>','choice')+
   key('library','Feature guides <small>Swipe through '+clips.length+' examples</small>','choice')+
   '<p class="guideHint">Find these again in Settings → Help &amp; language.</p>','hub');
 }
 function library(){
  stop();mode='library';
  render(head('1.96  /  PLAYER TOOLS','Feature guides')+'<div class="guideList">'+clips.map(([,title],i)=>key(i,title,'choice')).join('')+'</div><footer>'+key('hub','All tours')+'</footer>','library');
 }
 function media(i){
  stop();mode='media';index=i;
  const [id,title,copy]=clips[i],still=id==='xp';
  const wide=id==='pile'||id==='deck';
  render(head('FEATURE '+(i+1)+' / '+clips.length,title)+
   '<div class="example"><span>Loading…</span></div><p>'+copy+'</p>'+
   '<div class="guideLinks">'+key('library','All guides')+(still?'':key('pause','Pause'))+'</div>'+
   '<footer>'+key('prev',i?'Previous':'Back')+key('next',i===clips.length-1?'Done':'Next','primary')+'</footer>','media'+(wide?' wide':''));
  const box=d.querySelector('.example'),toggle=d.querySelector('[data-guide=pause]');
  function load(){
   const img=new Image();img.alt=title;img.decoding='async';
   box.innerHTML='<span>Loading…</span>';box.append(img);
   img.onload=()=>{box.querySelector('span')?.remove();if(toggle)toggle.disabled=false};
   img.onerror=()=>{box.innerHTML=key('retry','Retry preview');if(toggle)toggle.disabled=true};
   if(toggle){toggle.disabled=true;toggle.textContent='Pause'}
   img.src='assets/gallery/guides196/'+id+(still?'.png':'.gif');
  }
  if(!still&&(api.reduced()||paused||navigator.connection?.saveData)){
   box.innerHTML='<span>Animation off</span>';toggle.textContent='Play';
  }else load();
  if(toggle)toggle.onclick=()=>{
   const img=box.querySelector('img');paused=!!img;
   if(!img)return load();
   const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;
   c.getContext('2d').drawImage(img,0,0);img.replaceWith(c);img.removeAttribute('src');toggle.textContent='Replay';
  };
 }
 let steps=[],place,brief=false;
 function resize(){if(mode==='tour'){cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>place?.())}}
 function step(i,dir=1){
  stop();mode='tour';index=i;place=null;
  if(!steps[i])return leave();
  const [sel,title,text,tab]=steps[i],ticket=change;
  const changed=tab&&tab!==api.tab();
  if(changed){
   // Keep the backdrop in place while the actual tab changes underneath it.
   d.className='waiting';api.switchTab(tab);
  }
  const draw=()=>{
   if(ticket!==change)return;
   const target=find(sel);
   if(!target)return step(i+dir,dir);
   if(target.getBoundingClientRect().top<0||target.getBoundingClientRect().bottom>innerHeight)
    target.scrollIntoView({block:'center',behavior:'instant'});
   render(head(origin+'  /  '+(i+1)+' of '+steps.length,title)+'<p>'+text+'</p>'+(i===steps.length-1&&!brief?key('hub','Explore more guides','choice'):'')+'<footer>'+(steps.length>1?key('prev',i?'Back':'Skip tour'):'')+key('next',i===steps.length-1?'Done':'Next','primary')+'</footer>','tour');
   const rim=document.createElement('div');rim.className='guideRim';d.append(rim);
   const card=d.querySelector('section');
   place=()=>{
    const r=target.getBoundingClientRect(),w=innerWidth,h=innerHeight;
    const width=card.offsetWidth,height=card.offsetHeight;
    const clamp=(x,limit)=>Math.max(10,Math.min(limit-10,x));
    let x=r.left+(r.width-width)/2,y=r.bottom+15;
    if(y+height>h-10){
     if(r.top>=height+25)y=r.top-height-15;
     else if(Math.max(r.left,w-r.right)>width+25){x=r.left>width+25?r.left-width-15:r.right+15;y=r.top}
     else y=r.top+r.height/2<h/2?h-height-10:10;
    }
    Object.assign(rim.style,{left:r.left-4+'px',top:r.top-4+'px',width:r.width+8+'px',height:r.height+8+'px'});
    Object.assign(card.style,{left:clamp(x,w-width)+'px',top:clamp(y,h-height)+'px'});
   };
   {// a short phone: no room above or below the target, so it scrolls up under the top bar and the card goes below it
    const r=target.getBoundingClientRect(),need=card.offsetHeight+25;
    if(api.mobile&&r.bottom+need>innerHeight&&r.top<need&&r.height+need+70<innerHeight){
     let box=target.parentElement;
     while(box&&!(box.scrollHeight>box.clientHeight+1&&/auto|scroll/.test(getComputedStyle(box).overflowY)))box=box.parentElement;
     box?.scrollBy({top:r.top-70,behavior:'instant'});
    }
   }
   place();
   if(window.ResizeObserver){watch=new ResizeObserver(resize);watch.observe(target);watch.observe(card)}
  };
  if(changed)setTimeout(draw,api.reduced()?20:320);else frame=requestAnimationFrame(draw);
 }
 function tour(which){
  const want=which,onHome=which==='newHome'||which==='newSkills',fresh=which==='newBuilder'||onHome;if(fresh)which=onHome?'title':'build';
  const deck=which==='build';
  if(api.screen()!==which){
   leave();api.navigate(which,onHome?want:'');return;
  }
  brief=onHome;api.seen(which);origin=fresh?'NEW':deck?'DECK BUILDER':'HOME';
  const tab=api.tab();
  if(deck&&api.mobile&&['deck','pool','lists'].includes(tab))restore=()=>{if(api.screen()==='build'&&tab!==api.tab())api.switchTab(tab)};
  steps=(want==='newHome'?newHome:want==='newSkills'?newSkills:fresh?api.mobile?newPhone:newBuilder:deck?api.mobile?phone:desktop:home).filter(([sel,,,tab])=>tab||find(sel)).map(api.mobile?short:x=>x);
  step(0);
 }
 function go(action){
  if(action==='exit')return leave();
  if(action==='hub')return hub();
  if(action==='library')return library();
  if(action==='newBuilder'||action==='newHome'||action==='newSkills')return tour(action);
  if(action==='home'||action==='build')return tour(action==='home'?'title':'build');
  if(action==='retry')return media(index);
  if(/^\d+$/.test(action))return media(Number(action));
  if(action!=='next'&&action!=='prev')return;
  const dir=action==='next'?1:-1,n=index+dir;
  if(mode==='tour')return step(n,dir);
  if(mode==='media')return clips[n]?media(n):n<0?library():leave();
 }
 function keyboard(e){
  if(!d.open)return;
  e.stopPropagation();
  if(e.key==='Escape'){e.preventDefault();mode==='media'?library():leave()}
  else if(['tour','media'].includes(mode)&&['ArrowRight','ArrowLeft'].includes(e.key)){
   e.preventDefault();if(!e.repeat)go(e.key==='ArrowRight'?'next':'prev');
  }
 }
 d.onclick=e=>{const b=e.target.closest('[data-guide]');if(b)go(b.dataset.guide)};
 d.oncancel=e=>{e.preventDefault();leave()};
 d.addEventListener('touchstart',e=>{swipe=e.touches.length===1&&!e.target.closest('button')?e.touches[0]:null},{passive:true});
 d.addEventListener('touchcancel',()=>{swipe=null});
 d.addEventListener('touchend',e=>{
  if(!swipe||!['media','tour'].includes(mode))return;
  const dx=e.changedTouches[0].clientX-swipe.clientX,dy=e.changedTouches[0].clientY-swipe.clientY;swipe=null;
  if(Math.abs(dx)>52&&Math.abs(dx)>Math.abs(dy)*1.6){if(e.cancelable)e.preventDefault();go(dx<0?'next':'prev')}
 },{passive:false});
 window.addEventListener('keydown',keyboard,true);
 window.addEventListener('resize',resize);
 window.addEventListener('lr:show',leave);
 go(start);
}
