// Website import contract. Only send original card passcodes, never account,
// binder, deck history, cosmetics or notes. The website reads little-endian YDKE.
const site=location.hostname==='play.learnretro.com' ? 'https://learnretro.com'
  : ['preview-play.learnretro.com','localhost','127.0.0.1'].includes(location.hostname)
    ? 'https://preview.learnretro.com' : null;
// each format's page on the website; the four after Goat and Edison live under /buy/ (Zack, 2026-12-24)
const PAGE={goat:'/goat/buy/',edison:'/edison/buy/',pc:'/buy/perfect-circle/',tengu:'/buy/tengu/',redu:'/buy/redu/',hat:'/buy/hat/'};
export function canSendDeck(format,deck){
  return !!site && Object.prototype.hasOwnProperty.call(PAGE,format) &&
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
  const url=new URL(PAGE[format],site);
  url.searchParams.set('deck',sections.join('!')+'!');
  url.searchParams.set('name',deck.name||'My deck');
  return url.href;
}
