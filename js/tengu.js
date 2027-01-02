// The formats after Edison (Tengu, REDU, HAT): their data, card scans, rulings and the read order with Xyz materials.
import '../data/tengu.js?v=1277&b=1798868486';
import '../data/redu.js?v=1277&b=1798868486';
import '../data/hat.js?v=1277&b=1798868486';
import '../data/starter-decks.js?v=1277&b=1798868486';
import {NEW_FORMATS} from './formats.js?v=1277&b=1798868486';
if(NEW_FORMATS.length){
  const scans=Object.assign({},...NEW_FORMATS.map(f=>self[f.toUpperCase()+'_SCANS']||{}));
  self.tenguFace=id=>scans[id] ? 'img/'+scans[id]+'.webp' : null;
  document.documentElement.classList.add('tengu-lab');
}

const rules=new Map();
self.tenguRules=async (id,fmt='tengu')=>{
  const shard=Number(id)%32, key=fmt+'/'+shard;
  if(!Number.isInteger(shard)||shard<0)return [];
  if(!rules.has(key)) rules.set(key,fetch('data/rulings/'+key+'.json').then(r=>{
    if(!r.ok)throw Error('Missing ruling shard '+key);
    return r.json();
  }));
  try{return (await rules.get(key))[id]||[];}
  catch{rules.delete(key);return [];}
};

// Keep physical instances distinct. Read only information in the player's view,
// never the engine's hidden piles. Each material follows the monster it is under.
self.tenguReadRows=view=>{
  const [mine,other]=view.p, rows=[];
  for(const card of [other.fz,...other.st,...other.m,...mine.m,...mine.st,mine.fz,...mine.hand]){
    if(card?.id==null)continue;
    rows.push(card);
    if(card.up)for(const m of card.materials||[]){
      if(m?.id!=null)rows.push({...m,host:card});
    }
  }
  return rows;
};
