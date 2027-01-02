/* Trade in cards on the pack results (approved pictures 2026-12-23, mockups/pack-trade; a player's idea). js/cards.js draws the results with
   data-pi on each pull, its place in the pack. This file puts the ticket values, checks and keys over them, and says which pulls to trade. */
import {tradeValue,tradeLimit,tradeBlock,packPulls,keptCopies} from './card-rewards.js?v=1277&b=1798868486';
import {ranks} from './prints/pool.js?v=1277&b=1798868486';
import {next} from './card-opening.js?v=1277&b=1798868486';
const svg=(p,c='')=>'<svg class="'+c+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>';
export const lock=(c='')=>svg('<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',c);
// The Protect key on a card's page, in My cards and on a card just pulled. It keeps the copies you have now; with more than one, pick how many.
export function protectKey(s,k){
  const n=(s.real||s.owned)[k]||0,all=keptCopies(s,k),safe=Math.min(all,n),step=(a,t,off,say)=>'<button type="button" data-do="keep:'+a+'"'+(off?' disabled':'')+' aria-label="'+say+'">'+t+'</button>';
  return '<button type="button" class="ptLock'+(safe?' on':'')+'" data-do="protect" aria-pressed="'+!!safe+'">'+lock()+'<span>'+(safe?'Protected':'Protect this card')+'</span></button>'+
    (safe&&n>1?'<div class="ptKeep" role="group" aria-label="Copies to protect">'+step('less','−',safe<2,'Protect one fewer')+'<span aria-live="polite"><b>'+safe+'</b> of '+n+' copies</span>'+step('more','+',safe>=n,'Protect one more')+'</div>':'')+
    '<p class="ptNote">'+(!safe?'Stops you from trading it away by mistake.':safe<n?(n-safe===1?'The other copy':'The other '+(n-safe)+' copies')+' can be traded.':all>n?"It can't be traded in or traded away.":n>1?"These copies can't be traded. New copies can.":"This copy can't be traded. New copies can.")+'</p>';
}
const check=svg('<path d="M20 6 9 17l-5-5"/>'),tick=svg('<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M14 5v2m0 4v2m0 4v2"/>','ptT');
/* X: {G, page, btn, info, s} */
export function packTrade(X){
  const M=X.G.MOBILE;
  let on=false,picked=new Set(),said='',turned=0;
  const rank=k=>+k.split('.')[1],owned=k=>(X.s.real||X.s.owned)[k]||0;
  const count=k=>{const all=packPulls(X.s);let n=0;for(const i of picked)if(all[i].k===k)n++;return n};
  const turn=v=>{on=v;picked=new Set();said='';turned=performance.now()};
  // the counts are worked out once per card, not once per copy
  let limits=new Map();
  const limit=k=>{if(!limits.has(k))limits.set(k,tradeLimit(X.s,k,X.G.marketDecks()));return limits.get(k)};
  // why a pull can't be traded: [short label, sentence], or null
  function why(p){
    const name=X.info(p.k).name;
    if(p.t)return ['Traded in',name+' is already traded in.'];
    if(p.extra)return ['Paid','You already got tickets for this extra copy.'];
    if(limit(p.k)>0)return null;
    if(owned(p.k)&&keptCopies(X.s,p.k)>=owned(p.k))return ['Protected',name+' is protected.'];
    if(!owned(p.k))return ['Gone','You no longer own this copy.'];
    const b=tradeBlock(X.s,p.k,X.G.marketDecks());
    return ['In use',/^In use in /.test(b)?name+' is in '+b.slice(10)+'.':'Your decks use '+name+'.'];
  }
  function line(){
    if(said)return said;
    const last=new Set([...picked].map(i=>packPulls(X.s)[i].k).filter(k=>count(k)>=owned(k))).size;
    return last?'Last copy of '+last+(last===1?' card':' cards')+' picked.':'';
  }
  function keys(left){
    const {btn}=X,all=packPulls(X.s),multi=!!X.s.pendingQuantity;
    if(!on){
      const can=all.some(p=>!p.t&&!p.extra),web=(a,b)=>M?b:a;
      const trade=btn('pickPulls',web('Trade in cards','Trade in'),'lcKey',!can);
      return (left?btn('another','Open another · '+left+' left'+next,'lcCta'):'')+btn('collect',web('View my cards'+(multi?next:''),'My cards'),left?'lcKey':'lcCta')+trade+btn('again',web('Back to packs','Packs'),'lcKey');
    }
    const gain=[...picked].reduce((n,i)=>n+tradeValue(rank(all[i].k)),0),text='Trade in '+picked.size+' · +'+gain+' tickets';
    return btn('pullsOff','Cancel','lcKey')+btn('pullSpares',M?'Spares':'Select spares','lcKey')+btn('tradePulls',text,'lcCta'+(text.length>24?' long':''),!picked.size);
  }
  return {
    get on(){return on},
    // a second tap on the same spot must not press the key that just took its place
    get fresh(){return performance.now()-turned<450},
    bar:left=>keys(left),
    reset(text=''){turn(false);said=text},
    picks:()=>[...picked].sort((a,b)=>a-b),
    gain:()=>{const all=packPulls(X.s);return [...picked].reduce((n,i)=>n+tradeValue(rank(all[i].k)),0)},
    start(){turn(true);this.mark()},
    stop(){turn(false);this.mark()},
    tap(i){
      const p=packPulls(X.s)[i];if(!p)return;
      said='';
      if(picked.has(i))picked.delete(i);
      else{
        const no=why(p);
        if(no)said=no[1];
        else if(count(p.k)>=limit(p.k))said='Your other '+X.info(p.k).name+(keptCopies(X.s,p.k)?' is protected.':' is in use.');
        else picked.add(i);
      }
      this.mark();
    },
    spares(){
      said='';picked=new Set();
      packPulls(X.s).forEach((p,i)=>{if(!why(p)&&count(p.k)<Math.min(limit(p.k),owned(p.k)-1))picked.add(i)});
      if(!picked.size)said='No spares here. Each is your only copy.';
      this.mark();
    },
    mark(){
      const {page}=X,all=packPulls(X.s);limits=new Map();
      const had=page.contains(document.activeElement)&&document.activeElement.closest('.lcActs,.lcDone')?document.activeElement.dataset.do:null;
      for(const el of page.querySelectorAll('[data-pi]')){
        const i=+el.dataset.pi,p=all[i];if(!p)continue;
        const {name,r}=X.info(p.k),no=why(p),pick=picked.has(i),big=el.classList.contains('big');
        el.classList.toggle('pt1',pick);el.classList.toggle('pt0',!!p.t||on&&!!no&&no[0]!=='Protected');
        for(const c of ['.ptC','.ptP','.ptB'])el.querySelector(c)?.remove();
        const safe=!on&&!p.t&&X.s.protect?.[p.k];if(safe)el.insertAdjacentHTML('beforeend','<span class="ptB">'+lock()+'</span>');
        const own=el.querySelector('b,small'),bonus=el.classList.contains('bonusArtwork');
        if(own&&!bonus)own.hidden=on||!!p.t;
        if(on&&no?.[0]==='Protected')el.insertAdjacentHTML('beforeend','<span class="ptC lk">'+lock()+'</span>');
        else if(pick)el.insertAdjacentHTML('beforeend','<span class="ptC">'+check+'</span>');
        const worth=tick+tradeValue(r),label=no?no[0]:worth;
        if(big){const say=el.parentElement.querySelector('.ptW');if(say)say.innerHTML=p.t||on?' · '+(no?no[0]:'<i>'+worth+'</i>'):''}
        else if(p.t||on&&no?.[0]!=='Protected')el.insertAdjacentHTML('beforeend','<span class="ptP'+(no?' no':'')+'">'+label+'</span>');
        el.dataset.do=on?'pull:'+i:'card:'+p.k;
        if(on&&!no)el.setAttribute('aria-pressed',String(pick));else el.removeAttribute('aria-pressed');
        el.setAttribute('aria-label',name+', '+ranks[r]+(no&&(on||p.t||safe)?', '+no[0]:on?', '+tradeValue(r)+' tickets':''));
      }
      page.querySelector('.lcLast .present')?.classList.toggle('pt0',!!X.s.pending.at(-1)?.t);   // the large card of a single pack
      const bar=page.querySelector('.lcActs,.lcDone');if(!bar)return;
      bar.classList.toggle('pt2',on);bar.classList.toggle('pt3',!on);bar.innerHTML=(on||said?'<p class="ptLine" role="status">'+X.G.esc(line())+'</p>':'')+keys(+bar.dataset.left);
      const top=page.querySelector('.ptTop');if(top)top.textContent=on?'Tap the cards to trade in':'Your five cards';
      if(had)[...bar.querySelectorAll('button')].find(b=>b.dataset.do===had&&!b.disabled)?.focus({preventScroll:true});
    },
  };
}
