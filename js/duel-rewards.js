// What a duel earned: a panel that stays until the player closes it, and the pack reel for a random drop.
// Blueprint: mockups/cards-look (Zack, 2026-12-21: "a, pack reel, A animation should be longer", "player should close it out").
// The accounts service has already picked the pack. The reel only shows it.
import {boosters,packOn,duelTickets} from './card-rewards.js?v=1018&b=1798102534';
import {artBase} from './card-art.js';
import {hand} from './prints/finish.js?v=1018&b=1798102534';
import {SET_SLEEVES,SHOP_BOARDS} from './sleeve-set.js?v=1018&b=1798102534';

const LEAD=250,SPIN=6800,ROLL=7600;   // lead-in, roll, and when the reveal starts
const FROM=5,LAND=49,STOPS=136;      // the roll passes 44 packs
// Fast at once (about 22 packs a second), slowing all the way to a stop. `left` is the share of the way still to go.
// Above about 5 packs a second a smeared copy covers the sharp packs, or the reel strobes (Zack, 2026-12-21: "shouldnt look glitchy").
const roll=(()=>{
  const speed=u=>Math.min(1,u/.02)*(1-u)**2.4,sum=[0];
  for(let i=0;i<STOPS;i++)sum.push(sum[i]+speed((i+.5)/STOPS));
  const all=sum[STOPS];
  return sum.map((x,i)=>({offset:i/STOPS,left:1-x/all,smear:Math.max(0,Math.min(1,(speed(i/STOPS)/all*STOPS/(SPIN/1000)*(LAND-FROM)-5)/8))}));
})();
const tones=['#ff9a4a','#5fb4ff','#b08cff','#5fdf95','#ff6b74','#d992ee','#c49aff','#a996ff','#ff7da0','#4fd3e6','#ffc04d'];
// a dropped sleeve (1.98) travels as its id, a pack as its number; the rarity colors are the Collection's
// and a dropped card as its scan and rarity ('46986414.3'). Mythic is the icy white of a Mythic card (Zack, 2026-12-22).
const RARITY={r:['Rare','#5fd1c4'],e:['Epic','#c89afa'],l:['Legendary','#ffcf3f'],m:['Mythic','#c8efff']},ODDS={r:'About 1 in 50 duels',e:'About 1 in 75 duels',board:'About 1 in 150 duels',l:'About 1 in 100 duels',m:'About 1 in 1,000 duels',2:'About 1 in 40 duels',3:'About 1 in 150 duels'};
const isCard=d=>/^\d+\.[23]$/.test(d),isBoard=d=>typeof d==='string'&&d.startsWith('board:'),boardId=d=>d.slice(6),isSleeve=d=>typeof d==='string'&&!isCard(d)&&!isBoard(d),special=d=>typeof d==='string';
const rarity=d=>isBoard(d)?'e':isCard(d)?(d.endsWith('3')?'l':'e'):SET_SLEEVES[d][2];
const isGrand=d=>isCard(d)||(isSleeve(d)&&'lm'.includes(rarity(d)));   // Rare and Epic sleeves and boards use the pack's reveal (1.98.1)
// a Legendary or Mythic sleeve has its own entrance: a mystery sleeve lands, builds up, and turns over (ms)
const TURN=1750,GRAND=3100;
const order=[0,3,4,5,7,8,9,1,2,10,6].filter(packOn),kinds=order.length;
const step=[3,2,5].find(n=>kinds%n);   // neighbours differ and every pack shows before one repeats
const next='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>';
const LEVELS={beginner:'Beginner',intermediate:'Intermediate',advanced:'Advanced',tournament:'Tournament',online:'Online'};

export function mergeRewards(a,b){
  if(!a)return b;
  return {tickets:(a.tickets||0)+(b.tickets||0),packs:(a.packs||0)+(b.packs||0),choices:(a.choices||0)+(b.choices||0),
    drops:[...dropsOf(a),...dropsOf(b)],cards:[...cardsOf(a),...cardsOf(b)],sleeves:[...sleevesOf(a),...sleevesOf(b)],boards:[...boardsOf(a),...boardsOf(b)].map(boardId),why:a.why&&b.why?[...a.why,...b.why]:undefined};
}
const dropsOf=r=>(r.drops||(r.bonus!=null?[r.bonus]:[])).filter(i=>boosters[i]);

const cardsOf=r=>(r.cards||(r.card?[r.card]:[])).filter(isCard);
const sleevesOf=r=>(r.sleeves||(r.sleeve?[r.sleeve]:[])).filter(id=>Object.hasOwn(SET_SLEEVES,id)).sort((a,b)=>'mler'.indexOf(SET_SLEEVES[a][2])-'mler'.indexOf(SET_SLEEVES[b][2]));
const boardsOf=r=>(r.boards||(r.board?[r.board]:[])).filter(id=>Object.hasOwn(SHOP_BOARDS,id)).map(id=>'board:'+id);

// Ticket lines and packs in plain words. Without `why` (an older server) only the totals show.
export function rewardLines(r){
  const drops=dropsOf(r),why=r.why||[],lines=[],packs=[],groups=new Map();
  for(const w of why){
    const k=(w.win?'win':'loss')+'/'+(LEVELS[w.level]?w.level:''),g=groups.get(k)||{w,n:0};
    g.n++;groups.set(k,g);
  }
  for(const {w,n} of groups.values()){
    const word=w.win?(n>1?'wins':'win'):(n>1?'losses':'loss'),name=LEVELS[w.level]?LEVELS[w.level]+' '+word:'Duel '+word;
    lines.push([name+(n>1?' ×'+n:''),duelTickets(w.win,w.level)*n]);
  }
  const firsts=why.filter(w=>w.first).length,bosses=why.filter(w=>w.boss&&w.win).length;
  if(firsts)lines.push([firsts>1?'First win of the day ×'+firsts:'First win today',15*firsts]);
  // Every guaranteed pack is Retro Icons, so they share one row.
  const n=Math.max((r.packs||0)-drops.length,0);
  if(n)packs.push({i:0,name:'Retro Icons pack'+(n>1?' ×'+n:''),
    why:firsts&&bosses?'First win of the day and a Gauntlet boss':firsts?'Your first win of the day':bosses?'You beat a Gauntlet boss':'Saved to your packs',
    short:firsts&&bosses?'First win and boss win':firsts?'First win today':bosses?'Boss win':'Guaranteed'});
  if(r.choices)packs.push({i:null,name:r.choices>1?r.choices+' free packs to choose':'A free pack to choose',why:'From your XP',short:'XP reward'});
  return {lines,packs,drops};
}

export function rewardsScreen({G,ticketIcon,number}){
  const {esc}=G;
  let shown=null;
  // Packs whose card has an art-only crop use it, as in the mock-up; artSrc alone gives the whole card for some.
  const src=(i,small)=>{const id=boosters[i].art,u=G.artSrc(id,small);return !u.includes('assets/art/')&&(self.CUT_ART||[]).some(c=>+c===id)?'assets/art/'+id+'.webp':u};
  const art=(i,small)=>esc(new URL(src(i,small),document.baseURI).href);
  const slv=d=>isBoard(d)?'assets/gallery/'+boardId(d)+'-web.jpg?v=3&b=1798102534':isCard(d)?'img/'+parseInt(d)+'.webp':'assets/sleeves/'+d+'.webp?v=1&b=1798102534',tone=d=>special(d)?RARITY[rarity(d)][1]:tones[d];
  const cardName=d=>G.cardName?.(artBase(parseInt(d)))||'Card';
  const dropName=d=>isBoard(d)?G.boardName(boardId(d))+' board':isCard(d)?RARITY[rarity(d)][0]+' '+cardName(d):isSleeve(d)?SET_SLEEVES[d][0]+' sleeve':boosters[d].name+' pack';
  const foil=(i,small=true,cls='')=>special(i)?'<span class="drPack drSleeve '+(isBoard(i)?'drBoard ':'')+cls+'" style="--e:'+tone(i)+';background-image:url('+esc(new URL(slv(i),document.baseURI).href)+')"></span>':'<span class="drPack '+cls+'" style="--e:'+boosters[i].col+';background-image:url('+art(i,small)+')"></span>';
  const mystery=d=>'<span class="drQ"><b>?</b><small>'+(isBoard(d)?'Board':isCard(d)?'Card':'Sleeve')+'</small></span>';   // a mystery sleeve, not a card back (Zack, 2026-12-22)
  const hidden=id=>'<span class="drPack drSleeve secret" style="--e:'+tone(id)+';--tone:'+tone(id)+'">'+mystery(id)+'</span>';   // the reel shows only that it is rare, not which one
  const button=(act,text,cls='')=>'<button type="button" data-dr="'+act+'" class="drKey '+cls+'">'+text+'</button>';

  // The packs smeared sideways, drawn once from the same art: a quarter of the width is plenty once it is blurred.
  function smeared(imgs,seq,w,g,sigma){
    const st=w+g,h=w*42/26,q=.25,W=Math.round(kinds*st*q),H=Math.round(h);
    const canvas=(cw,ch)=>{const c=document.createElement('canvas');c.width=cw;c.height=ch;const x=c.getContext('2d');x.fillStyle='#0b0604';x.fillRect(0,0,cw,ch);return [c,x]};
    const [sharp,s]=canvas(W,H),logo=imgs.logo;
    s.save();s.scale(W/(kinds*st),1);
    for(let i=0;i<kinds;i++){
      const x=i*st,m=imgs[seq[i]];
      s.fillStyle=boosters[seq[i]].col;s.fillRect(x,0,w,h);
      if(m?.naturalWidth){
        const k=Math.max(w/m.naturalWidth,h/m.naturalHeight),sw=w/k,sh=h/k;
        s.drawImage(m,(m.naturalWidth-sw)/2,(m.naturalHeight-sh)/2,sw,sh,x,0,w,h);
      }
      const dark=s.createLinearGradient(0,h*.6,0,h*.95);dark.addColorStop(0,'#160d0900');dark.addColorStop(1,'#160d09bf');
      s.fillStyle=dark;s.fillRect(x,h*.6,w,h*.4);s.fillStyle='#ffffff14';s.fillRect(x,0,w,h);
      s.fillStyle='#cfc4b2';s.fillRect(x,0,w,w*.03);s.fillRect(x,h-w*.03,w,w*.03);
      const r=w*.15,cy=h*.93-r;s.fillStyle='#180f0bd9';s.beginPath();s.arc(x+w/2,cy,r,0,7);s.fill();
      if(logo?.naturalWidth)s.drawImage(logo,x+w/2-r*.84,cy-r*.84,r*1.68,r*1.68);
    }
    s.restore();
    // A running average of shifted copies is a true sideways blur, and works where canvas filters don't (Safari).
    const [soft,b]=canvas(W,H),reach=Math.round(sigma*q*2.5);let total=0;
    for(let d=-reach;d<=reach;d++){
      const share=Math.exp(-.5*(d/(sigma*q))**2);total+=share;b.globalAlpha=share/total;
      b.drawImage(sharp,d,0);b.drawImage(sharp,d+(d<0?W:-W),0);
    }
    const [strip,t]=canvas(Math.round(W*seq.length/kinds),H);
    for(let x=0;x<strip.width;x+=W)t.drawImage(soft,x,0);
    strip.style.cssText='width:'+seq.length*st+'px;height:'+h+'px';
    return strip;
  }

  function close(){if(shown){shown.end();shown=null}}
  function show(reward,state){
    close();
    const phone=!!G.MOBILE,{lines,packs,drops:won}=rewardLines(reward),all=sleevesOf(reward),drops=[...all.filter(isGrand),...cardsOf(reward),...boardsOf(reward),...all.filter(d=>!isGrand(d)),...won];   // the biggest prize shows first
    const el=document.createElement('div');
    el.id='duelRewards';el.className=phone?'dr-m':'dr-w';el.tabIndex=-1;
    el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label','Duel rewards');
    let timer,born=performance.now(),rush=null;   // rush: finishes a sleeve's entrance early
    const me=shown={end(){
      clearTimeout(timer);rush=null;removeEventListener('keydown',key,true);removeEventListener('resize',fit);el.remove();
    }};
    const alive=()=>shown===me;
    function fit(){
      const late=el.querySelector('.drInfo');if(!late)return;
      // Reveal: the mock-up's places at 390x844 and 1920x1080, moved up and shrunk on shorter phones.
      const H=G.stage.clientHeight,W=G.stage.clientWidth,off=phone?Math.max(0,(H-844)/2):0;
      const css=getComputedStyle(el),bar=n=>parseFloat(css.getPropertyValue(n))||0,pad=phone?6+bar('padding-bottom'):40,h=late.offsetHeight,top=Math.min((phone?456:610)+off,H-pad-h);
      const head=phone?Math.max(Math.min(74+off,Math.max(14,top-330)),4+bar('padding-top')):58,from=head+el.querySelector('.drTag').offsetHeight+(phone?7:12),room=top-from-(phone?14:24);
      const w=Math.min(phone?172:252,room*26/42/1.04),cy=Math.min(phone?292+off:368,top-(phone?14:24)-w*42/26*.52);
      el.style.setProperty('--cy',cy+'px');el.style.setProperty('--w',w+'px');el.style.setProperty('--cx',W/2+'px');
      late.style.top=top+'px';el.querySelector('.drTag').style.top=head+'px';
    }
    function sheet(){
      el.innerHTML='<div class="drVeil"></div><div class="drMid"><div class="drSheet"><i class="drStripe"></i><div class="drLab">Duel rewards</div>'+
        (reward.tickets?'<div class="drSum">'+ticketIcon+'<b>+'+number(reward.tickets)+'</b><span><b>'+number(state.tickets)+'</b>tickets in all</span></div>':'')+
        (lines.length?'<div class="drLines">'+lines.map(([a,n])=>'<div><span>'+esc(a)+'</span><b>+'+n+'</b></div>').join('')+'</div>':'')+
        packs.map(p=>'<div class="drRow">'+(p.i==null?'<span class="drPick">'+[3,1,0].map(i=>foil(i)).join('')+'</span>':foil(p.i))+'<span><b>'+esc(p.name)+'</b><small>'+esc(p.why)+'</small></span></div>').join('')+
        '<div class="drKeys">'+button('cards','Go to Cards '+next,'on')+button('close','Close')+'</div></div></div>';
    }
    function reveal(){
      clearTimeout(timer);
      if(isGrand(drops[0]))return grand();
      if(isBoard(drops[0]))return boardDrop();
      const i=drops[0],b=boosters[i],board=isBoard(i),size=phone?[120,170,9,14]:[300,420,16,22];
      const sparks=still()?'':Array.from({length:34},(_,n)=>{
        const a=n*2.39996,r=size[0]+n*37%size[1];
        return '<i class="drSpark" style="--dx:'+(Math.cos(a)*r|0)+'px;--dy:'+(Math.sin(a)*r|0)+'px;--dl:'+n%6*40+'ms;--z:'+(size[2]+n*7%size[3])+'px"></i>';
      }).join('');
      const also=[...packs.map(p=>[p.short,p.name]),...drops.slice(1).map(d=>['Also dropped',dropName(d)])];
      el.style.setProperty('--tone',tone(i));
      el.innerHTML='<div class="drVeil still"></div><div class="drRev"><div class="drGlow"></div><div class="drRays"></div>'+sparks+
        '<div class="drHero"><span>'+foil(i,false,'big')+'</span></div><div class="drTag">Random drop</div>'+
        '<div class="drInfo"><h2>'+esc(b?b.name:board?G.boardName(boardId(i)):SET_SLEEVES[i][0])+'</h2><p>'+(b?(phone?'':esc(b.desc)+' · ')+'5 cards · Saved to your packs':(board?'Board':RARITY[rarity(i)][0]+' sleeve')+' · '+ODDS[board?'board':rarity(i)])+'</p>'+
        '<div class="drAlso'+(also.length>2?' many':'')+'"><div><b class="drTk">'+ticketIcon+' +'+number(reward.tickets)+' tickets</b><span>'+number(state.tickets)+' total</span></div>'+
        also.map(([a,n])=>'<div><span>'+esc(a)+(phone?'':':')+'</span><b>'+esc(n)+'</b></div>').join('')+'</div>'+
        '<div class="drKeys three">'+(b?button('open','Open pack now '+next,'on')+button('cards','Go to Cards'):board?button('board','Use this board','on')+button('boards','See your boards'):button('wear','Use this sleeve','on')+button('sleeves','See your sleeves'))+button('close','Close')+'</div></div></div>'+
        (still()?'':'<div class="drFlash"></div>');
      fit();el.focus({preventScroll:true});
    }
    // A board (1.98.1; Zack OK'd the drawing 2026-12-22, mockups/post-duel shots2/4): its own table picture on its own colours.
    function boardDrop(){
      const id=boardId(drops[0]),pic='assets/gallery/'+id+(phone?'-phone':'-web')+'.jpg?v=3&b=1798102534',g=G.boardGlow(id),quiet=still();
      el.style.setProperty('--g',g);el.style.setProperty('--pic','url('+new URL(pic,document.baseURI).href+')');
      el.innerHTML='<div class="drBd'+(quiet?'':' go')+'"><i class="drBdBg"></i><i class="drBdRays"></i>'+
        Array.from({length:phone?18:40},(_,k)=>'<i class="drBdEm" style="left:'+(k*61.8%100).toFixed(1)+'%;top:'+(k*38.2%100).toFixed(1)+'%;width:'+(4+k*7%6)+'px;height:'+(4+k*7%6)+'px"></i>').join('')+
        '<h2>Random drop</h2><div class="drBdPic"><span></span></div><div class="drBdNm"><b>'+esc(G.boardName(id))+'</b><p>Board · '+ODDS.board+'</p></div>'+
        '<div class="drBdKeys">'+button('board','Use this board','on')+button('boards','See your boards')+button('close','Close')+'</div>'+
        '<div class="drBdBar">'+(phone?self.lrBarRow():self.lrBarHome())+'</div>'+(quiet?'':'<i class="drFlash"></i>')+'</div>';
      self.lrBarSync?.();el.focus({preventScroll:true});
    }
    // The reveal of a sleeve or a card. Everything is one page of timed layers (transform and opacity only), so a tap can jump to the end.
    function grand(){
      const id=drops[0],card=isCard(id),r=rarity(id),[rank,color]=RARITY[r],name=card?cardName(id):SET_SLEEVES[id][0],odds=ODDS[card?id.slice(-1):r],epic=r==='e',size=phone?[130,210,9,15]:[320,520,16,26],quiet=still();
      const bits=(n,cls,f)=>quiet?'':Array.from({length:n},(_,k)=>'<i class="'+cls+'" style="'+f(k)+'"></i>').join('');
      const also=[...packs.map(p=>[p.short,p.name]),...drops.slice(1).map(d=>['Also dropped',dropName(d)])];
      el.style.setProperty('--tone',color);el.style.setProperty('--at',TURN+'ms');
      el.innerHTML='<div class="drVeil still dark"></div><div class="drRev grand '+(r==='m'?'mythic':epic?'epic':'legend')+'"><div class="drGlow"></div><div class="drRays"></div>'+(epic?'':'<div class="drRays two"></div>')+
        bits(epic?1:3,'drRing',k=>'--dl:'+k*150+'ms')+
        bits(epic?26:56,'drSpark',k=>{const a=k*2.39996,d=size[0]+k*37%size[1];return '--dx:'+(Math.cos(a)*d|0)+'px;--dy:'+(Math.sin(a)*d|0)+'px;--dl:'+(TURN+k%7*35)+'ms;--z:'+(size[2]+k*7%size[3])+'px'})+
        bits(phone?14:26,'drEmber',k=>'--x:'+(k*61.8%100).toFixed(1)+'%;--dl:'+(TURN+k*230)+'ms;--t:'+(4200+k*370%2600)+'ms;--z:'+(3+k%4)+'px')+
        '<div class="drHero"><span><span class="drTurn">'+foil(id,false,'big')+'<span class="drBack">'+mystery(id)+'</span></span></span></div>'+
        '<div class="drTag"><b>'+rank+'</b></div>'+
        '<div class="drInfo"><h2>'+esc(name)+'</h2><p>'+rank+(card?(artBase(parseInt(id))!==parseInt(id)?' alternate art · ':' boss monster · ')+odds:' sleeve · '+odds+' · Never sold')+'</p>'+
        '<div class="drAlso'+(also.length>2?' many':'')+'"><div><b class="drTk">'+ticketIcon+' +'+number(reward.tickets)+' tickets</b><span>'+number(state.tickets)+' total</span></div>'+
        also.map(([a,n])=>'<div><span>'+esc(a)+(phone?'':':')+'</span><b>'+esc(n)+'</b></div>').join('')+'</div>'+
        (card?'<div class="drKeys three two">'+button('mine','See your cards '+next,'on'):'<div class="drKeys three">'+button('wear','Use this sleeve','on')+button('sleeves','See your sleeves'))+button('close','Close')+'</div></div></div>'+
        (quiet?'':'<div class="drFlash late"></div>');
      fit();el.focus({preventScroll:true});
      if(card)hand(el.querySelector('.drTurn .drPack'),{scan:parseInt(id),r:+id.slice(-1)});   // the same foil it has in your binders and on the table
      if(quiet)return;
      const done=()=>{if(rush===hurry)rush=null},turn=setTimeout(()=>{if(alive()&&rush)G.S.play('synchro')},TURN-60);
      const hurry=rush=()=>{clearTimeout(timer);clearTimeout(turn);done();for(const a of el.getAnimations({subtree:true}))if(a.effect.getTiming().iterations!==Infinity)a.finish();G.S.play('synchro')};
      timer=setTimeout(done,GRAND);
    }
    function reel(imgs){
      const n=54,land=LAND,at=Math.max(0,order.indexOf(drops[0])),shift=((at-land*step)%kinds+kinds)%kinds;
      const w=phone?132:214,g=phone?18:34,H=G.stage.clientHeight,W=G.stage.clientWidth;
      const cy=phone?410+(H-844)/2:560,end=W/2-land*(w+g)-w/2;
      const seq=Array.from({length:n},(_,i)=>order[(i*step+shift)%kinds]);
      el.style.setProperty('--rw',w+'px');el.style.setProperty('--rg',g+'px');el.style.setProperty('--ry',Math.max(phone?212:560,cy)+'px');
      el.innerHTML='<div class="drVeil"></div><div class="drReel" data-dr="skip"><div class="drBar up"></div><div class="drBar dn"></div>'+
        '<div class="drTrack"><div class="drStrip">'+seq.map((i,n)=>n===land&&special(drops[0])?hidden(drops[0]):foil(i)).join('')+'</div><div class="drSmear"></div><i></i></div>'+
        '<div class="drFrame"></div>'+(special(drops[0])?'<div class="drFrame hot" style="--tone:'+tone(drops[0])+'"></div>':'')+'<div class="drBig">Random drop!</div><div class="drSkip">'+(phone||G.touch?.()?'Tap':'Click')+' to skip</div></div>';
      const smear=el.querySelector('.drSmear'),copy=smeared(imgs,seq,w,g,phone?24:40),time={duration:SPIN,delay:LEAD,fill:'both'};
      smear.append(copy);
      const move=roll.map(k=>({offset:k.offset,transform:'translateX('+(end+(land-FROM)*(w+g)*k.left).toFixed(2)+'px)'}));
      el.querySelector('.drStrip').animate(move,time);copy.animate(move,time);
      smear.animate(roll.map(k=>({offset:k.offset,opacity:k.smear})),time);
      timer=setTimeout(()=>{if(alive())reveal()},ROLL);
    }
    const still=()=>!!G.still?.()||matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.onclick=e=>{
      e.stopPropagation();
      const act=e.target.closest('[data-dr]')?.dataset.dr;
      if(rush)return rush();
      if(alive()&&self.lrBarTap?.(e,()=>{close();G.closed?.()}))return;   // the bar over a board drop
      if(!act||!alive())return;
      if(act==='wear'||act==='board'){if((act==='wear'?G.wear?.(drops[0]):G.useBoard?.(boardId(drops[0])))!==false){const b=e.target.closest('button');G.S.play('place');b.textContent='In use';b.disabled=true;el.querySelector('[data-dr=close]').focus()}return}
      // The tap that closed the XP card must not also skip the reel.
      if(act==='skip'){if(performance.now()-born>450)reveal();return}
      G.S.play('click');
      close();
      if(act==='cards')G.toCards();
      else if(act==='sleeves'||act==='boards')G.toCards(act);
      else if(act==='mine')G.toCards('owned');
      else if(act==='open')G.toCards('packs:'+drops[0]);
      else G.closed?.();
    };
    function key(e){
      if(!alive()||e.metaKey||e.ctrlKey||e.altKey)return;
      if(document.querySelector('#mmOv'))return;
      e.stopImmediatePropagation();
      const reeling=!!el.querySelector('.drReel');
      if(e.key==='Tab'){
        const keys=[...el.querySelectorAll('button')];e.preventDefault();
        if(keys.length)keys[(keys.indexOf(document.activeElement)+(e.shiftKey?-1:1)+keys.length)%keys.length].focus();
        return;
      }
      if(!['Escape','Enter',' '].includes(e.key))return;
      if(e.repeat||performance.now()-born<450){e.preventDefault();return}
      if(rush){e.preventDefault();rush();return}
      if(reeling){e.preventDefault();reveal();return}
      if(e.key!=='Escape'&&el.contains(document.activeElement)&&document.activeElement.matches('button'))return;
      e.preventDefault();el.querySelector('[data-dr=close]').click();
    }
    addEventListener('keydown',key,true);addEventListener('resize',fit);
    G.stage.append(el);
    if(!drops.length)sheet();
    else if(still())reveal();
    else{
      el.innerHTML='<div class="drVeil"></div>';
      // Start rolling once the packs can be drawn, or after a second on a slow connection.
      const imgs={},load=(k,src)=>{const m=imgs[k]=new Image();m.src=src;return m.decode().catch(()=>{})};
      const ready=Promise.all([...order.map(i=>load(i,src(i,true))),load('logo','assets/logo-t4.png')]);
      Promise.race([ready,new Promise(r=>setTimeout(r,1000))]).then(()=>{if(alive()){born=performance.now();reel(imgs)}});
      new Image().src=special(drops[0])?slv(drops[0]):src(drops[0],false);
    }
    el.focus({preventScroll:true});
  }
  // the post-duel screen's prizes (js/post-duel.js): the packs, what dropped, the tickets
  function prizes(r,state){
    const {lines,packs,drops}=rewardLines(r),cards=cardsOf(r),all=[...sleevesOf(r),...cards,...boardsOf(r),...drops];
    const list=packs.map(p=>p.i==null?{kind:'pack',img:src(3,true),e:boosters[3].col,name:p.name,short:'Free pack',note:p.short}:{kind:'pack',img:src(p.i,true),e:boosters[p.i].col,name:p.name,short:boosters[p.i].name,note:p.short,shortNote:p.short.replace(' today','')});
    for(const d of all)list.push(special(d)?{kind:isBoard(d)?'board':'sleeve',img:slv(d),e:tone(d),name:dropName(d),short:isCard(d)?cardName(d):dropName(d),note:isBoard(d)?'Random drop':RARITY[rarity(d)][0]+' drop',shortNote:isBoard(d)?'Drop':RARITY[rarity(d)][0]}:{kind:'pack',img:src(d,true),e:boosters[d].col,name:boosters[d].name+' pack',short:boosters[d].name,note:'Random drop',shortNote:'Drop'});
    if(r.tickets)list.push({kind:'tickets',n:r.tickets,name:'Tickets',note:number(state.tickets)+' in all'});
    return {list,lines,dropped:all.length>0};
  }
  return {show,close,prizes,open:()=>!!shown};
}
