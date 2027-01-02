// Both layouts share one popup outside the report's nested scroll areas.
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
export function filterKey(key,label,value,items){
 const active=items.find(([v])=>String(v)===String(value))||items[0];
 return `<button type="button" class="rankSelect" data-filter-key="${key}" aria-haspopup="listbox" aria-expanded="false" aria-label="${escape(label)}, ${escape(active[1])}" role="combobox"><span>${escape(active[1])}</span><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 6 5 5 5-5"/></svg><template>${items.map(([v,text,disabled])=>`<div role="option" data-choice="${escape(v)}" aria-selected="${v===active[0]}" aria-disabled="${!!disabled}">${escape(text)}${disabled?'<small>Soon</small>':''}</div>`).join('')}</template></button>`
}
// the same picker in the dark pane look (css/panes.css): its name above the choice
export const ddKey=(key,label,value,items)=>filterKey(key,label,value,items).replace('class="rankSelect"','class="dd pz-dd"').replace('<span>',`<small class="pz-ddl">${escape(label)}</small><b>`).replace('</span><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 6 5 5 5-5"/></svg>','</b><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>');
let opened;
export function dismissRanks(){
 if(!opened)return;
 const {anchor,popup,events,shield}=opened;
 opened=null;events.abort();
 anchor.setAttribute('aria-expanded','false');anchor.removeAttribute('aria-controls');anchor.removeAttribute('aria-activedescendant');
 shield.remove();popup.inert=true;popup.removeAttribute('id');
 for(const r of popup.children)r.removeAttribute('id');
 const remove=()=>popup.remove();
 if(matchMedia('(prefers-reduced-motion:reduce)').matches||!popup.animate)return remove();
 popup.animate([{opacity:getComputedStyle(popup).opacity,transform:getComputedStyle(popup).transform},{opacity:0,transform:'translateY(-6px) scaleY(.95)'}],{duration:145,easing:'ease-out'}).onfinish=remove
}
export function bindRanks(host,commit){
 const trigger=e=>e.target.closest('[data-filter-key]');
 function open(anchor){
  if(opened?.anchor===anchor)return opened;
  dismissRanks();
  const popup=document.createElement('div'),shield=document.createElement('div'),events=new AbortController();
  const key=anchor.dataset.filterKey;
  const listen=(target,type,fn,capture=false)=>target.addEventListener(type,fn,{signal:events.signal,capture});
  popup.className='rankOptions';popup.id='rankOptions';popup.setAttribute('role','listbox');
  popup.setAttribute('aria-label',anchor.getAttribute('aria-label').split(',')[0]);
  popup.append(anchor.querySelector('template').content.cloneNode(true));
  const rows=[...popup.children].filter(x=>x.getAttribute('aria-disabled')!=='true');
  rows.forEach((x,i)=>x.id='rank-option-'+i);
  const rect=anchor.getBoundingClientRect(),stage=document.querySelector('#stage'),scale=stage.getBoundingClientRect().width/stage.offsetWidth;
  const desktop=!stage.classList.contains('m');
  const bottom=Math.min(innerHeight,document.querySelector('#mTabs')?.getBoundingClientRect().top||innerHeight);
  const available=bottom-rect.bottom-12,up=available<Math.min(180,rows.length*44)&&rect.top>available;
  const width=Math.min(innerWidth-16,Math.max(rect.width,desktop?176:152));
  popup.style.cssText=`width:${width}px;left:${Math.max(8,Math.min(innerWidth-width-8,rect.left))}px;${up?'bottom':'top'}:${(up?innerHeight-rect.top:rect.bottom)+5}px;max-height:${Math.max(80,up?rect.top-13:available)}px;font-size:${host.closest('dialog')?15:desktop?Math.max(14,Math.min(20,20*scale)):14}px;transform-origin:${up?'bottom':'top'}`;
  shield.className='rankShield';
  (host.closest('dialog[open]')||document.body).append(shield,popup);   // an open dialog covers the page, so its list goes inside it
  if(host.closest('dialog[open]'))for(const e of [shield,popup])for(const t of ['touchstart','touchmove','touchend'])e.addEventListener(t,x=>x.stopPropagation(),{passive:true});
  // Leave the other filters and header tabs directly tappable.
  const holes=[...host.querySelectorAll('[data-filter-key],[data-rksw],[data-side]')].map(x=>x.getBoundingClientRect());
  shield.style.clipPath='polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,'+holes.map(r=>`${r.left}px ${r.top}px,${r.right}px ${r.top}px,${r.right}px ${r.bottom}px,${r.left}px ${r.bottom}px,${r.left}px ${r.top}px,0 0`).join(',')+')';
  anchor.setAttribute('aria-expanded','true');anchor.setAttribute('aria-controls',popup.id);anchor.focus({preventScroll:true});
  let index=0,letters='',last=0;
  function point(i){
   index=Math.max(0,Math.min(rows.length-1,i));
   rows.forEach((r,j)=>r.classList.toggle('pointed',index===j));
   const r=rows[index];anchor.setAttribute('aria-activedescendant',r.id);
   if(r.offsetTop<popup.scrollTop)popup.scrollTop=r.offsetTop;
   else if(r.offsetTop+r.offsetHeight>popup.scrollTop+popup.clientHeight)popup.scrollTop=r.offsetTop+r.offsetHeight-popup.clientHeight+4
  }
  function choose(row){
   if(!rows.includes(row))return;
   dismissRanks();
   if(row.getAttribute('aria-selected')!=='true')commit(key,row.dataset.choice);
   host.querySelector('[data-filter-key="'+key+'"]')?.focus({preventScroll:true})
  }
  function move(e){
   if(e.key==='Enter'||e.key===' ')return choose(rows[index]);
   if(e.key==='Home'||e.key==='End')return point(e.key==='Home'?0:rows.length-1);
   if(e.key==='ArrowUp'||e.key==='ArrowDown')return point(index+(e.key==='ArrowDown'?1:-1));
   const now=performance.now();letters=(now-last<700?letters:'')+e.key.toLowerCase();last=now;
   const i=rows.findIndex(r=>r.textContent.toLowerCase().startsWith(letters));if(i>=0)point(i)
  }
  opened={anchor,popup,shield,events,move};point(rows.findIndex(r=>r.getAttribute('aria-selected')==='true'));
  listen(popup,'click',e=>choose(e.target.closest('[data-choice]')));
  listen(popup,'mousedown',e=>e.preventDefault());   // in a dialog the press would move focus and close the list before the click
  listen(anchor,'mousedown',e=>e.preventDefault());   // Safari moves focus off a pressed button: the list closed, then the same tap opened it again (2026-12-23)
  listen(shield,'click',dismissRanks);
  listen(window,'resize',dismissRanks);listen(window,'blur',dismissRanks);listen(window,'lr:show',dismissRanks);
  listen(document,'keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();dismissRanks()}else if(e.key==='Tab')dismissRanks()},true);
  listen(document,'focusin',e=>{if(e.target!==anchor&&!popup.contains(e.target))dismissRanks()},true);
  listen(document,'scroll',e=>{if(e.target!==popup)dismissRanks()},true);
  return opened
 }
 host.addEventListener('click',e=>{
  const b=trigger(e);if(!b)return;
  e.stopImmediatePropagation();if(opened?.anchor===b)dismissRanks();else open(b)
 },true);
 host.addEventListener('keydown',e=>{
  const b=trigger(e);if(!b||e.ctrlKey||e.metaKey||e.altKey)return;
  if(!['ArrowDown','ArrowUp','Home','End','Enter',' '].includes(e.key)&&e.key.length!==1)return;
  e.preventDefault();e.stopPropagation();
  if(!opened&&['Enter',' '].includes(e.key))open(b);else open(b).move(e)
 },true)
}
