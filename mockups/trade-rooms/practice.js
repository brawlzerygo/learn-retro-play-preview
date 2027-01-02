// Preview-only transport. No sockets, account API, wallet or persistent writes.
export function launch(createRoom){
  const own=['40044919.1','89631139.4','46986414.3','38033121.2','74677422.1','33396948.2','77585513.1','72989439.3','63519819.2'];
  const shared=['55144522.1','40044918.4','9411399.3','56570271.2','65192027.4','27346636.1','57774843.2','69031175.3','9748752.1'];
  // More pages to leaf through, with an empty pocket or two like a real binder.
  const more=['70095154.2','5318639.1','19613556.1','14087893.1','53129443.2','44095762.1','26202165.3','12580477.1','4031928.4','69243953.1'];
  const mine=[...own,...more.slice(0,4),null,...more.slice(4)],theirs=[...shared,...more.slice(5),null,...more.slice(0,5)];
  const inventory={owned:Object.fromEntries(mine.filter(Boolean).map(k=>[k,1])),wear:{},volumes:[{name:'Showcase',color:1,cards:mine}]};
  const history=[];
  const room=createRoom({practiceMode:true,signed:()=>true,face:()=>'background-image:url(assets/art/89631139.webp)',pic:()=>89631139,friends:()=>[{name:'Sam',id:'demo',level:24,pfp:89631139}],
    refresh:async()=>({s:inventory,decks:[]}),send});
  let round;
  function send(m){
    queueMicrotask(()=>respond(m));
    return true;
  }
  function respond(m){
    if(m.op==='history')return room.receive({history});
    if(m.op==='status')return room.receive({status:{error:'Demo cards only. No real trades.'}});
    if(m.op==='invite'){
      round={id:'demo-'+(history.length+1),revision:0,phase:'edit',
        me:{offer:[],requests:[],shared:[],v:2,sl:['tablet-exodia','manga-dm-violet','boss-dmg','tablet-ra','gx_sl_gold','fav-greed','wide-mokey','monarch-zaborg','attr-chaos','manga-redeyes','boss-bls','moonlit-sea','fav-kuriboh','tablet-dm','wide-neos','boss-stardust','glass'],kept:[]},
        other:{uid:'demo',name:'Sam',v:2,sl:['manga-bewd-moon','tomb','boss-jinzo','fav-greed','wide-ojama'],kept:[],board:'water',book:'Sam’s picks',color:2,shared:theirs,offer:shared.map(k=>[k,1]),requests:[]}};
    }
    const {me,other}=round;
    switch(m.op){
      case 'sample':
        me.offer=me.offer.length===9?[]:own.map(k=>[k,1]);
        me.requests=[];other.offer=shared.map(k=>[k,1]);
        break;
      case 'offer':{
        const offers=new Map(me.offer);
        if(!inventory.owned[m.k]&&!(m.k.startsWith('s:')&&me.sl.includes(m.k.slice(2))))return;
        if(m.delta>0)offers.set(m.k,1);else offers.delete(m.k);
        me.offer=[...offers];break;
      }
      case 'share':me.book=m.index===0?'Showcase':'';break;
      case 'request':
        me.requests=me.requests.includes(m.k)?me.requests.filter(k=>k!==m.k):[...me.requests,m.k];
        other.offer=(me.requests.length?me.requests:shared).map(k=>[k,1]);break;
      case 'ready':round.phase='review';break;
      case 'edit':round.phase='edit';break;
      case 'leave':round.phase=null;round.end='Practice canceled';break;
      case 'confirm':
        if(round.phase!=='review')return;
        history.unshift({id:round.id,name:'Sam',date:new Date().toISOString().slice(0,16).replace('T',' '),gave:me.offer,got:other.offer});
        round.phase=null;round.end='complete';break;
    }
    round.revision++;
    return room.receive(JSON.parse(JSON.stringify(round)));
  }
  room.open('demo');
}
