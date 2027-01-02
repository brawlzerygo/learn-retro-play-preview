/* Why My cards, Binders or Packs didn't open. Every failure used to say "Check your connection", a fault in the game too, so nobody could tell what was
   wrong (a player's report, 2026-12-28: on one Mac only, with a good connection). say: for the player; note: goes with their next report;
   refresh: a refresh is worth offering. Guard: tools/test_cards_reason.mjs */
export function cardsReason(e){
  const msg=String(e?.message||e||''),st=e?.status,code=String(e?.code||''),note=[st&&'status '+st,code,msg].filter(Boolean).join(', ').slice(0,160);
  if(e?.signin||/^Account (not ready|changed)$/.test(msg)||st===401||st===403||(code.startsWith('auth/')&&!/network/.test(code)))
    return {say:"Your cards are safe, but your sign-in didn't finish on this device. An ad blocker or privacy setting can cause this.",note,refresh:true};
  if(/timed out/.test(msg))return {say:'Your cards are safe, but the game took too long to answer. Try again in a minute.',note};
  if(st)return {say:'Your cards are safe, but the game had a problem loading them. Try again in a minute.',note};
  if(/network/.test(code)||(e?.name==='AbortError')||/failed to fetch|load failed|networkerror|network connection|fetch/i.test(msg))
    return {say:"Couldn't reach the game's server. Check your connection, and any ad blocker or VPN.",note};
  return {say:'Your cards are safe, but something went wrong opening this screen.',note,refresh:true};
}

// Only the accounts service can change signed-in balances. A failed response
// invalidates the local revision, including writes queued behind it.
export function cardSync(request,uid,cache,notify,opened=s=>s,waits=[700,2000]){
  let queue=Promise.resolve(),owner=null,rev=null;
  // keep: what to do with the answer in place of saving it on this device
  function run(body,keep=cache){
    const user=uid();
    const task=queue.then(async()=>{
      if(!user||uid()!==user)throw Error('Account changed');
      if(body.action!=='sync'&&(owner!==user||rev===null))throw Error('Refresh required');
      let r;
      do{
        r=await request(user,{...body,rev});
        // The server had a bad moment (503): opening Cards only reads what is saved, so ask again before showing an error (R-2815, R-2880).
        // Anything that spends or changes cards is never sent twice.
        for(const w of body.action==='sync'?waits:[]){
          if(r?.status!==503||uid()!==user)break;
          await new Promise(go=>setTimeout(go,w));
          r=await request(user,{...body,rev});
        }
        if(uid()===user&&r?.status===429)throw Object.assign(Error('Too many requests.'),{limited:true});   // nothing was changed, so this device's copy still stands
        if(uid()!==user||r?.status!==200||r.uid!==user||!Number.isSafeInteger(r.rev)||!r.state)
          throw Object.assign(Error(r?.status===409?'Collection changed on another device.':'Could not sync Cards.'),{status:r?.status,code:r?.why});
        if(r.fdr)r.state.fdr=1;else delete r.state.fdr;   // the Founder's mark: js/cards.js opens every card
        opened(r.state);
        owner=user;rev=r.rev;
        if(r.earned?.tickets||r.earned?.choices)notify(r.earned,r.state);
      }while(r.earned?.more);
      if(body.action!=='layout')keep(r.state);
      return r.state;
    });
    queue=task.catch(e=>{if(!e?.limited)rev=null});
    return task;
  }
  return run;
}
