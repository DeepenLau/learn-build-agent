/** The caller supplies the existing task signal; this never creates a new budget. */
export function waitForDuration(ms:number,signal:AbortSignal):Promise<void>{
 return new Promise((resolve,reject)=>{
  if(signal.aborted){reject(new Error('wait_stopped'));return;}
  const cleanup=()=>{clearTimeout(timer);signal.removeEventListener('abort',stop);};
  const stop=()=>{cleanup();reject(new Error('wait_stopped'));};
  const timer=setTimeout(()=>{cleanup();resolve();},ms);
  signal.addEventListener('abort',stop,{once:true});
 });
}
