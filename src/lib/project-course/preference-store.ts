export type PreferenceOperation='context'|'load'|'save';
export type PreferenceHandler=(operation:PreferenceOperation,args:unknown)=>Promise<unknown>;
export interface PreferenceEnvelope {revision:number;state:unknown}
export interface PreferenceDatabase {schema:1;projects:Record<string,PreferenceEnvelope>}
export interface PreferenceStorage {transact<T>(change:(database:PreferenceDatabase)=>T):Promise<T>}
export const emptyPreferenceDatabase=():PreferenceDatabase=>({schema:1,projects:{}});
export function readPreferenceDatabase(value:unknown):PreferenceDatabase {
 if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('memory_storage_invalid');
 const record=value as PreferenceDatabase;
 if(Object.keys(record).some(key=>!['schema','projects'].includes(key))||record.schema!==1||!record.projects||typeof record.projects!=='object'||Array.isArray(record.projects)||Object.keys(record.projects).length>8)throw new Error('memory_storage_invalid');
 for(const [key,envelope]of Object.entries(record.projects))if(!/^[a-zA-Z0-9-]{1,80}$/.test(key)||!envelope||Object.keys(envelope).some(key=>!['revision','state'].includes(key))||!Number.isSafeInteger(envelope.revision)||envelope.revision<0||!Object.hasOwn(envelope,'state'))throw new Error('memory_storage_invalid');
 if(JSON.stringify(record).length>120000)throw new Error('memory_storage_limit');
 return record;
}
/** The host stores opaque learner state and enforces size/CAS; entry meaning stays in memory.ts. */
export class PreferenceStore {
 constructor(private storage:PreferenceStorage,private now=()=>Date.now()){}
 handler(projectId:string,sessionId:string):PreferenceHandler {
  if(!/^[a-zA-Z0-9-]{1,80}$/.test(projectId))throw new Error('memory_scope');
  return async(operation,args)=>{
   if(operation==='context')return {now:this.now(),projectId,sessionId};
   return this.storage.transact(database=>{
    readPreferenceDatabase(database);
    const previous=Object.hasOwn(database.projects,projectId)?database.projects[projectId]:{revision:0,state:null};
    if(operation==='load')return structuredClone(previous);
    if(operation!=='save'||!args||typeof args!=='object')throw new Error('memory_operation');
    const value=args as {revision:unknown;state:unknown};
    if(value.revision!==previous.revision)throw new Error('memory_conflict：记录已更新，请重新读取后纠正');
    if(!Object.hasOwn(value,'state')||JSON.stringify(value.state).length>14000)throw new Error('memory_storage_limit');
    const next={revision:previous.revision+1,state:structuredClone(value.state)};
    database.projects[projectId]=next;readPreferenceDatabase(database);return structuredClone(next);
   });
  };
 }
}
