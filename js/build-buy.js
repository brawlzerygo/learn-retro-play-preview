// Website import contract. Only send original card passcodes, never account,
// binder, deck history, cosmetics or notes. The website reads little-endian YDKE.
const preview=['preview-play.learnretro.com','localhost','127.0.0.1'].includes(location.hostname);
export function canSendDeck(format,deck){
  return preview && (format==='goat'||format==='edison') &&
    [deck?.main,deck?.extra,deck?.side].some(zone=>zone?.length);
}
export function buildBuyLink(format,deck){
  if(!canSendDeck(format,deck))return null;
  const sections=[];
  for(const zone of [deck.main,deck.extra,deck.side]){
    if(zone!=null&&!Array.isArray(zone))return null;
    const ids=zone||[];
    const bytes=new DataView(new ArrayBuffer(ids.length*4));
    for(const [i,id] of ids.entries()){
      if(!/^\d{1,10}$/.test(String(id))||+id<=0||+id>0xffffffff)return null;
      bytes.setUint32(i*4,+id,true);
    }
    sections.push(btoa(String.fromCharCode(...new Uint8Array(bytes.buffer))));
  }
  const url=new URL('/'+format+'/buy/','https://preview.learnretro.com');
  url.searchParams.set('deck',sections.join('!')+'!');
  url.searchParams.set('name',deck.name||'My deck');
  return url.href;
}
