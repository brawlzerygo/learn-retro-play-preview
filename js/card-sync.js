// Only the accounts service can change signed-in balances. A failed response
// invalidates the local revision, including writes queued behind it.
export function cardSync(request,uid,cache,notify,opened=s=>s){
  let queue=Promise.resolve(),owner=null,rev=null;
  function run(body){
    const user=uid();
    const task=queue.then(async()=>{
      if(!user||uid()!==user)throw Error('Account changed');
      if(body.action!=='sync'&&(owner!==user||rev===null))throw Error('Refresh required');
      let r;
      do{
        r=await request(user,{...body,rev});
        if(uid()!==user||r?.status!==200||r.uid!==user||!Number.isSafeInteger(r.rev)||!r.state)
          throw Error(r?.status===409?'Collection changed on another device.':'Could not sync Cards.');
        if(r.fdr)r.state.fdr=1;else delete r.state.fdr;   // the Founder's mark: js/cards.js opens every card
        opened(r.state);
        owner=user;rev=r.rev;
        if(r.earned?.tickets||r.earned?.choices)notify(r.earned,r.state);
      }while(r.earned?.more);
      if(body.action!=='layout')cache(r.state);
      return r.state;
    });
    queue=task.catch(()=>{rev=null});
    return task;
  }
  return run;
}
