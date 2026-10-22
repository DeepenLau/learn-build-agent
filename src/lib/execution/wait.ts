/** The caller supplies the existing task signal; this never creates a new budget. */
export function waitForDuration(ms:number,signal:AbortSignal):Promise<void>{
 return new Promise((resolve,reject)=>{
  if(signal.aborted){reject(new Error('wait_stopped'));return;}
  const until=Date.now()+ms;
  let timer:ReturnType<typeof setTimeout>;
  const cleanup=()=>{clearTimeout(timer);signal.removeEventListener('abort',stop);};
  const stop=()=>{cleanup();reject(new Error('wait_stopped'));};
  const ready=()=>{const remaining=until-Date.now();if(remaining>0){timer=setTimeout(ready,remaining);return;}cleanup();resolve();};
  timer=setTimeout(ready,ms);
  signal.addEventListener('abort',stop,{once:true});
 });
}
