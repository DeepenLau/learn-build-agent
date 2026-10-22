import {sameValue} from '../../src/lib/execution/check';
import {createBrowserRecordStorage} from '../../src/lib/project-course/record-storage';
import {ProjectProgressStore,projectProgressKey} from '../../src/lib/project-course/progress';
import {ProjectDraftStore,projectDraftKey} from '../../src/lib/project-course/drafts';
const output=document.querySelector('pre')!;
document.querySelector('button')!.addEventListener('click',async()=>{
 output.textContent='running';
 try{
  const [before,after,draft]=await Promise.all(['/progress-before','/progress-after','/draft-after'].map(path=>fetch(path).then(response=>response.json())));
  const storage=createBrowserRecordStorage();await storage.setItem(projectProgressKey,JSON.stringify(after));await storage.setItem(projectDraftKey,JSON.stringify(draft));
  const store=new ProjectProgressStore(()=>storage);await store.load();const saved=await store.recordCheck(before.checks['compact-tool-context']);
  const restarted=new ProjectProgressStore(()=>storage);await restarted.load();
  output.textContent=JSON.stringify({saved,error:store.getSnapshot().error,restoredChecks:Object.keys(restarted.getSnapshot().record.checks).length,sourceAndEventsEqual:sameValue(JSON.parse(JSON.stringify(restarted.getSnapshot().record.checks['compact-tool-context'])),before.checks['compact-tool-context']),progressChars:JSON.stringify(store.getSnapshot().record).length,draftChars:JSON.stringify(draft).length},null,2);
 }catch(error){output.textContent=JSON.stringify({failed:String(error)},null,2);}
});

const migrate=document.createElement('button');migrate.textContent='迁移旧记录并核对原文';document.body.insertBefore(migrate,output);
migrate.addEventListener('click',async()=>{
 output.textContent='running migration';
 try{
  const after=await fetch('/progress-after').then(response=>response.json()),raw=JSON.stringify(after);
  localStorage.setItem(projectProgressKey,raw);localStorage.setItem('agent-lab:draft:v1:0.3','legacy untouched sentinel');
  const storage=createBrowserRecordStorage(),store=new ProjectProgressStore(()=>storage);await store.load();
  const reopened=new ProjectProgressStore(()=>createBrowserRecordStorage());await reopened.load();
  output.textContent=JSON.stringify({loadedChecks:Object.keys(store.getSnapshot().record.checks).length,reloadedChecks:Object.keys(reopened.getSnapshot().record.checks).length,status:store.getSnapshot().status,error:store.getSnapshot().error,originalBackupEqual:(await storage.getMigrationBackup?.(projectProgressKey))===raw,legacyProjectCopyRemoved:localStorage.getItem(projectProgressKey)===null,legacyCourseUntouched:localStorage.getItem('agent-lab:draft:v1:0.3')==='legacy untouched sentinel'},null,2);
 }catch(error){output.textContent=JSON.stringify({failed:String(error)},null,2);}
});
const whole=document.createElement('button');whole.textContent='保存全部课程并重建';document.body.insertBefore(whole,output);
const reopen=document.createElement('button');reopen.textContent='仅读回全部课程记录';document.body.insertBefore(reopen,output);
async function completeRecords(seed:boolean){
 output.textContent='running full records';
 try{
  const [progress,draft]=await Promise.all(['/full-progress','/full-draft'].map(path=>fetch(path).then(response=>response.json())));
  const storage=createBrowserRecordStorage();if(seed){await storage.setItem(projectProgressKey,JSON.stringify(progress));await storage.setItem(projectDraftKey,JSON.stringify(draft));}
  const savedProgress=new ProjectProgressStore(()=>storage),savedDraft=new ProjectDraftStore(()=>storage);await savedProgress.load();await savedDraft.load(draft.current.base);
  const clean=(value:unknown)=>JSON.parse(JSON.stringify(value));
  output.textContent=JSON.stringify({seeded:seed,progressStatus:savedProgress.getSnapshot().status,draftStatus:savedDraft.getSnapshot().status,lessons:Object.keys(savedProgress.getSnapshot().record.checks).length,checkpoints:savedDraft.getSnapshot().record!.checkpoints.length,allProgressEqual:sameValue(clean(savedProgress.getSnapshot().record),progress),allDraftEqual:sameValue(clean(savedDraft.getSnapshot().record),draft),progressBytes:new TextEncoder().encode(JSON.stringify(progress)).length,draftBytes:new TextEncoder().encode(JSON.stringify(draft)).length},null,2);
 }catch(error){output.textContent=JSON.stringify({failed:String(error)},null,2);}
}
whole.addEventListener('click',()=>void completeRecords(true));reopen.addEventListener('click',()=>void completeRecords(false));
async function diskValue(key:IDBValidKey){return new Promise<unknown>((resolve,reject)=>{const request=indexedDB.open('agent-lab-project-records',1);request.onerror=()=>reject(request.error);request.onsuccess=()=>{const db=request.result,tx=db.transaction('records','readonly'),read=tx.objectStore('records').get(key);let value:unknown;read.onsuccess=()=>{value=read.result;};tx.oncomplete=()=>{db.close();resolve(value);};tx.onabort=()=>{db.close();reject(tx.error);};};});}
function mapped(storage:ReturnType<typeof createBrowserRecordStorage>,key:string){return {getItem:()=>storage.getItem(key),setItem:(_key:string,value:string)=>storage.setItem(key,value),commitMigration:(_key:string,value:string)=>storage.commitMigration!(key,value),getMigrationBackup:()=>storage.getMigrationBackup!(key)};}
const faultButton=document.createElement('button');faultButton.textContent='验证迁移中断与损坏保护';document.body.insertBefore(faultButton,output);
faultButton.addEventListener('click',async()=>{
 output.textContent='running migration failures';
 try{
  const results=[];
  for(const mode of ['abort','corrupt','unavailable','cleanup','changed'] as const){
   const key='agent-lab:project-storage-fixture:'+mode+':'+crypto.randomUUID();
   const raw=mode==='corrupt'?'{"schema":99,"keep":"exact original"}':JSON.stringify({schema:1,readings:['legacy-'+mode],references:[],checks:{}});localStorage.setItem(key,raw);
   const abortedFactory={open(name:string,version?:number){const request=indexedDB.open(name,version);request.addEventListener('success',()=>{const db=request.result,transact=db.transaction.bind(db);db.transaction=(...args:Parameters<IDBDatabase['transaction']>)=>{const tx=transact(...args);if(args[1]==='readwrite'){const get=tx.objectStore.bind(tx);tx.objectStore=(name:string)=>{const store=get(name),put=store.put.bind(store);store.put=(value:unknown,key?:IDBValidKey)=>{const request=put(value,key);if(Array.isArray(key)&&key[0]==='migration-original')request.addEventListener('success',()=>tx.abort(),{once:true});return request;};return store;};}return tx;};},{once:true});return request;}} as IDBFactory;
   const denied={open(){throw new Error('IndexedDB denied fixture');}} as unknown as IDBFactory;
   const legacy=mode==='cleanup'?new Proxy(localStorage,{get(target,property){if(property==='removeItem')return()=>{throw new Error('cleanup denied fixture');};const value=Reflect.get(target,property,target);return typeof value==='function'?value.bind(target):value;}}):localStorage;
   const storage=createBrowserRecordStorage(()=>({indexedDB:mode==='abort'?abortedFactory:mode==='unavailable'?denied:indexedDB,localStorage:legacy}));
   const adapter=mapped(storage,key);let newer=raw;
   if(mode==='changed'){const commit=adapter.commitMigration;adapter.commitMigration=async(keyName,value)=>{newer=JSON.stringify({schema:1,readings:['newer-legacy'],references:[],checks:{}});localStorage.setItem(key,newer);await commit(keyName,value);};}
   const store=new ProjectProgressStore(()=>adapter);await store.load();
   const primary=await diskValue(key),backup=await diskValue(['migration-original',key]);
   const item:{mode:string;status:string;legacyPreserved:boolean;originalRawPreserved:boolean;primaryPresent:boolean;backupPresent:boolean;atomic:boolean;retrySaved?:boolean}={mode,status:store.getSnapshot().status,legacyPreserved:localStorage.getItem(key)===newer,originalRawPreserved:store.getSnapshot().originalRaw===raw,primaryPresent:primary!==undefined,backupPresent:backup!==undefined,atomic:mode==='cleanup'?typeof primary==='string'&&backup===raw:primary===undefined&&backup===undefined};
   if(mode==='cleanup'){const normal=createBrowserRecordStorage(),reopened=new ProjectProgressStore(()=>mapped(normal,key));await reopened.load();item.retrySaved=reopened.getSnapshot().status==='saved'&&localStorage.getItem(key)===null&&(await normal.getMigrationBackup!(key))===raw;}
   results.push(item);
  }
  output.textContent=JSON.stringify({passed:results.every(item=>item.status==='failed'&&item.legacyPreserved&&item.originalRawPreserved&&item.atomic&&(item.retrySaved??true)),results},null,2);
 }catch(error){output.textContent=JSON.stringify({failed:String(error)},null,2);}
});
const staleButton=document.createElement('button');staleButton.textContent='验证两个独立页面的旧快照保护';document.body.insertBefore(staleButton,output);
staleButton.addEventListener('click',async()=>{
 output.textContent='running independent writers';
 try{
  const key='business-assistant:record-writer-fixture:'+crypto.randomUUID(),seed=createBrowserRecordStorage();await seed.setItem(key,JSON.stringify({schema:1,readings:[],references:[],checks:{}}));
  const left=new ProjectProgressStore(()=>mapped(createBrowserRecordStorage(),key));
  const leftStorage=createBrowserRecordStorage(),rightStorage=createBrowserRecordStorage(),first=new ProjectProgressStore(()=>mapped(leftStorage,key)),second=new ProjectProgressStore(()=>mapped(rightStorage,key));
  await first.load();await second.load();const firstSaved=await first.markRead('first-page',true),secondSaved=await second.markRead('second-page',true);await left.load();
  output.textContent=JSON.stringify({firstSaved,secondSaved,persistedReadings:left.getSnapshot().record.readings,secondMemory:second.getSnapshot().record.readings,secondStatus:second.getSnapshot().status,passed:firstSaved&&!secondSaved&&sameValue(left.getSnapshot().record.readings,['first-page'])&&sameValue(second.getSnapshot().record.readings,['second-page'])},null,2);
 }catch(error){output.textContent=JSON.stringify({failed:String(error)},null,2);}
});
