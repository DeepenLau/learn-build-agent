import {open,readFile,unlink,stat} from 'node:fs/promises';
interface Owner {pid:number;token:string}
function alive(pid:number){try{process.kill(pid,0);return true;}catch(error){return (error as NodeJS.ErrnoException).code!=='ESRCH';}}
async function owner(path:string):Promise<Owner>{if((await stat(path)).size>4096)throw new Error('invalid lock size');const value=JSON.parse(await readFile(path,'utf8'));if(!Number.isSafeInteger(value.pid)||value.pid<=0||typeof value.token!=='string')throw new Error('invalid lock owner');return value;}
async function removeOwned(path:string,expected:Owner){const current=await owner(path);if(current.pid!==expected.pid||current.token!==expected.token)throw new Error('lock_owner_changed');await unlink(path);}
/** Fixed host paths only. Unknown owners are retained; only a demonstrably dead owner is reclaimed. */
export async function acquireFileLock(path:string,label:string,attempts=40):Promise<()=>Promise<void>>{
 let collisions=0,reclaims=0,unknownReads=0,spins=0;
 while(collisions<attempts&&spins++<attempts+20){
  const mine={pid:process.pid,token:crypto.randomUUID()};let handle;
  try{handle=await open(path,'wx',0o600);}catch(error){if((error as NodeJS.ErrnoException).code!=='EEXIST')throw error;}
  if(handle){
   try{await handle.writeFile(JSON.stringify(mine));await handle.sync();}catch(error){await handle.close();await unlink(path).catch(()=>{});throw error;}
   await handle.close();let released=false;return async()=>{if(released)return;released=true;await removeOwned(path,mine);};
  }
  let previous;
  try{previous=await owner(path);}catch(error){if((error as NodeJS.ErrnoException).code==='ENOENT')continue;if(unknownReads++<10){await new Promise(done=>setTimeout(done,10));continue;}throw new Error(label+'_lock_unknown：无法确认锁所有者。先停止本目录所有服务，保留锁文件备份，再移走 '+path+' 后启动。');}
  if(alive(previous.pid)){collisions++;if(collisions<attempts)await new Promise(done=>setTimeout(done,10));continue;}
  // Reclaimers serialize their check+unlink. A second reclaimer must reread a newly acquired owner's token.
  const guardPath=path+'.recovery';let guard;
  try{guard=await open(guardPath,'wx',0o600);}catch(error){if((error as NodeJS.ErrnoException).code!=='EEXIST')throw error;throw new Error(label+'_lock_recovery：已有锁恢复操作。若所有服务均已停止，请备份并移走 '+guardPath+' 后重试。');}
  try{const current=await owner(path);if(current.pid===previous.pid&&current.token===previous.token&&!alive(current.pid)){await unlink(path);reclaims++;}}
  catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error;}
  finally{await guard.close();await unlink(guardPath);}
  if(reclaims>2)throw new Error(label+'_lock_changed：锁连续变化，请检查并发服务');
 }
 throw new Error(label+'_busy：记录仍由运行中的进程持有，请等待该进程结束。');
}
