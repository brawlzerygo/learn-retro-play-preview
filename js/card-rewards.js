// Preview economy. Pure operations also used by the seeded QA harness.
// A card identity and finish stay separate from every engine and deck id.
import {canonical,maxRank,price} from './prints/pool.js?v=847&b=1797788736';
export const initial=()=>({tickets:0,packs:1,points:0,owned:{},wear:{},recent:[],seen:[],day:''});
export const cost=r=>price[r];
export function award(s,{key,win,turns,day,boss},random=Math.random){
  if(!key||s.seen.includes(key)||(!win&&!(turns>=5)))return;
  s.seen=[key,...s.seen.slice(0,199)];
  const first=win&&s.day!==day;
  if(first)s.day=day;
  const tickets=(win?15:5)+(first?15:0);
  s.tickets+=tickets;
  s.points+=win?2:1;
  const packs=Math.floor(s.points/6)+Number(first)+Number(!!boss&&win)+Number(random()<.1);
  s.points%=6;s.packs+=packs;
  return {tickets,packs};
}
function give(s,k){
  const n=s.owned[k]||0;
  if(n>=3){s.tickets+=5;return false}
  s.owned[k]=n+1;
  return true;
}
export function openPack(s,ids,random=Math.random){
  if(!s.packs||s.pending)return false;
  const pool=[...new Set(ids.map(canonical))].filter(Boolean);
  if(pool.length<5)return false;
  const roll=random(),rare=roll<.01?4:roll<.15?3:2;
  const pulls=[];
  for(const r of [rare,1,0,0,0]){
    const allowed=pool.filter(id=>maxRank(id)>=r);
    if(!allowed.length)return false;
    const id=allowed[Math.floor(random()*allowed.length)];
    pulls.unshift(id+'.'+r);
    pool.splice(pool.indexOf(id),1);
  }
  s.packs--;
  s.pending=pulls.map(k=>({k,extra:!give(s,k)}));
  s.recent=[...pulls.slice().reverse(),...s.recent.filter(k=>!pulls.includes(k))].slice(0,30);
  return true;
}
export function buy(s,id,r){
  if(!Number.isInteger(r)||r<1||r>maxRank(id)||s.tickets<price[r])return false;
  const key=canonical(id)+'.'+r;
  if((s.owned[key]||0)>=3)return false;
  s.tickets-=price[r];give(s,key);
  s.recent=[key,...s.recent.filter(k=>k!==key)].slice(0,30);
  return true;
}
export function equip(s,id,r){
  const key=canonical(id);
  if(!r||s.wear[key]===r)delete s.wear[key];
  else if(s.owned[key+'.'+r])s.wear[key]=r;
}
