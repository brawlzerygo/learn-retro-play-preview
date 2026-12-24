// Local Collection study. All spending and prize choices stay outside the account ledger.
import {artLab, artworks as cards, loadStudy, saveStudy} from './alternate-art.js?v=1016&b=1798101593';

const pools = {
  'Battle City': [4,5,6,0,2,3],
  'Synchro era': [7,8,1,0,3],
  'Signature monsters': [4,5,6,7,8]
};
const ranks = ['Original','Rare','Epic','Legendary','Mythic'];
const prices = [0,60,120,240,480];
const tones = ['#d9cbb4','#5fc4b8','#b28ae8','#ffcf3f','#ff7a90'];
export function showArtPicker(onClose){
  if(!artLab || document.querySelector('#artStudy'))return;
  const dialog=document.createElement('dialog');
  const host=document.createElement('div');
  host.id='artStudy';
  dialog.append(host);
  dialog.style.cssText='margin:auto;inset:0;position:fixed;box-shadow:0 0 0 100vmax #100905dc;padding:0;border:0;border-radius:18px;max-width:96vw;max-height:94dvh;background:#19110d;color:#fff2de';
  document.body.append(dialog);
  const root=host.attachShadow({mode:'open'});
  root.innerHTML=`<link rel="stylesheet" href="css/art-picker.css?v=1016&b=1798101593"><section></section>`;
  const view=root.querySelector('section');
  let cup=new URLSearchParams(location.search).has('cup');
  let index=cup?4:0, rank=cup?3:0, art=0, pool='Signature monsters', offers=null, message='';
  const close=()=>dialog.close();
  const keys=e=>{
    if(e.key==='Escape'){e.preventDefault();close()}
    e.stopImmediatePropagation();
  };
  document.addEventListener('keydown',keys,true);
  dialog.onclose=()=>{document.removeEventListener('keydown',keys,true);dialog.remove();onClose?.()};
  dialog.onclick=e=>{if(!e.composedPath().includes(host))close()};
  const options=(values,current)=>values.map((x,i)=>`<option value="${i}" ${current===i?'selected':''}>${x}</option>`).join('');
  function render(){
    const s=loadStudy(), [name,base,...alts]=cards[index], id=[base,...alts][art];
    const n=s.copies[id+':'+rank]||0, cost=prices[rank], need=Math.max(0,cost-s.credit);
    const active=s.preferred[base]===id;
    view.innerHTML=`<header><div><small>COLLECTION · LOCAL DEMO</small><h1>Pick a print</h1></div><button data-a="close" aria-label="Close">×</button></header>
    <div class="row tabs"><button data-a="shop" aria-pressed="${!cup}">Artwork & tickets</button><button data-a="tournament" aria-pressed="${cup}">CPU Cup</button></div>
    <output role="status">${message}</output><div class="layout"><div class="preview">
    <div class="face r${rank}"><img src="img/${id}.webp" alt="${name}"><i></i></div>
    <b style="color:${tones[rank]}">${ranks[rank]} · ${art?'Alternate':'Original'} art</b>
    </div><div class="tools">
    <div class="tools" ${cup?"hidden":""}><label>Card<select id="which">${options(cards.map(c=>c[0]),index)}</select></label>
    ${alts.length?`<div class="row">${[base,...alts].map((x,i)=>`<button data-art="${i}" aria-pressed="${art===i}">${i?(alts.length>1?'Alt '+i:'Alternate'):'Original'}</button>`).join('')}</div>
    <div class="row"><button data-a="apply" ${active?'disabled':''}>${active?'Art in use':'Use artwork'}</button><button data-a="default" ${!s.preferred[base]?'disabled':''}>Format default</button></div>
    <p>Artwork applies to all visible copies on this device. Foils are a preview.</p>`:'<p>Original art available. Alternate scans pending.</p>'}
    <label>Finish<select id="rank">${options(ranks.map((x,i)=>i?x+' · '+prices[i]+' tickets':x),rank)}</select></label>
    <div class="balance"><b>${s.credit} tickets</b><span>${rank?n+' / 3 copies':'Free artwork'}</span></div>
    ${rank?`<progress max="${cost}" value="${Math.min(s.credit,cost)}"></progress>
    <button class="primary" data-a="buy" ${need||n===3?'disabled':''}>${n===3?'Playset complete':need?need+' more tickets · '+Math.ceil(need/10)+' wins':'Get one copy · '+cost+' tickets'}</button>`:''}
    <p>Simulate eligible duels · No account changes</p>
    <div class="row"><button data-a="win">Win +10</button><button data-a="loss">Loss +5</button><button data-a="ten">5W 5L +75</button></div>
    </div><div class="tools" ${cup?"":"hidden"}><h2>Choose your cup</h2><p>Win three CPU matches and pick one of three Legendary prints. Preview the pool before entering.</p>
    <label>Prize pool<select id="pool" ${offers?'disabled':''}>${options(Object.keys(pools),Object.keys(pools).indexOf(pool))}</select></label>
    ${!offers?`<div class="lineup">${pools[pool].map(v=>`<span><img src="img/t/${cards[v][1]}.webp" alt="">${cards[v][0]}</span>`).join('')}</div>`:''}
    ${offers?`<p>Choose one Legendary print. A full playset pays 60 tickets.</p><div class="row prizes">${offers.map(i=>`<button data-prize="${i}"><img src="img/t/${cards[i][1]}.webp" alt="">${cards[i][0]}</button>`).join('')}</div>`:'<button data-a="cup" class="primary">Simulate tournament win</button>'}
    </div></div></div>`;
    view.querySelector('.face img').onerror=()=>{view.querySelector('[data-a=apply]')?.setAttribute('disabled','');view.querySelector('[data-a=buy]')?.setAttribute('disabled','');view.querySelector('output').textContent='Image unavailable. Select another print.'};
  }
  view.onchange=e=>{
    const {id,value}=e.target;
    if(id==='which'){index=+value;art=0}
    if(id==='rank')rank=+value;
    if(id==='pool'&&!offers){pool=Object.keys(pools)[+value];index=pools[pool][0];rank=3;art=0}
    message='';render();
  };
  view.onclick=e=>{
    const button=e.target.closest('button');
    if(!button||button.disabled)return;
    const {a,art:pick,prize}=button.dataset;
    if(a==='close')return close();
    const s=loadStudy(),[,base]=cards[index];
    message='';
    if(a==='shop'||a==='tournament'){
      cup=a==='tournament';
      if(cup){index=offers?.[0]??pools[pool][0];rank=3;art=0}
      host.scrollTop=0;
    }
    if(pick!=null)art=+pick;
    if(a==='apply'){s.preferred[base]=cards[index][art+1];message='Artwork selected.'}
    if(a==='default'){delete s.preferred[base];message='Restored the native art for each format.'}
    if(a==='win'||a==='loss'||a==='ten')s.credit+={win:10,loss:5,ten:75}[a];
    if(a==='buy'){
      const k=cards[index][art+1]+':'+rank;
      if(!rank||s.credit<prices[rank]||s.copies[k]>=3)return;
      s.credit-=prices[rank];s.copies[k]=(s.copies[k]||0)+1;message='One demo copy added.';
    }
    if(a==='cup'&&!offers){
      const list=[...pools[pool]];offers=[];
      while(offers.length<3)offers.push(list.splice(Math.floor(Math.random()*list.length),1)[0]);
      index=offers[0];
    }
    if(prize!=null&&offers?.includes(+prize)){
      index=+prize;art=0;rank=3;offers=null;cup=false;
      const k=cards[index][1]+':3';
      if(s.copies[k]===3){s.credit+=60;message='Full playset · 60 tickets added.'}
      else {s.copies[k]=(s.copies[k]||0)+1;message='Legendary '+cards[index][0]+' added.'}
      host.scrollTop=0;
    }
    if(!saveStudy(s))message='Could not save this demo in your browser.';
    render();
    if(message)host.scrollTop=0;
    if(a==='cup')view.querySelector('.prizes').scrollIntoView({block:'nearest'});
  };
  render();
  root.querySelector('link').onload=()=>{if(dialog.isConnected)dialog.showModal()};
  root.querySelector('link').onerror=()=>{dialog.remove();document.removeEventListener('keydown',keys,true)};
}
