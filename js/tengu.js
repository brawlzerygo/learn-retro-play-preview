import '../data/tengu.js?v=855&b=1797836137';
self.tenguFace=id=>self.TENGU_SCANS[id] ? 'img/'+self.TENGU_SCANS[id]+'.webp' : null;
document.documentElement.classList.add('tengu-lab');

const rules=new Map();
self.tenguRules=async id=>{
  const key=Number(id)%32;
  if(!Number.isInteger(key)||key<0)return [];
  if(!rules.has(key)) rules.set(key,fetch('data/rulings/tengu/'+key+'.json').then(r=>{
    if(!r.ok)throw Error('Missing Tengu ruling shard');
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
