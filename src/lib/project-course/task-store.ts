import {taskStorageError} from './task-errors';
import type { ProjectSource } from '../execution/types';
import { reportIdentity } from './report-store';
import type { TaskHandler } from './task-types';
export interface TaskRuntime {mode:'simulated'|'real';model:{provider:'openai'|'deepseek';model:string}|null;configured:boolean}
export interface TaskEnvelope {revision:number;state:unknown}
export interface TaskDatabase {schema:1;projects:Record<string,Record<string,TaskEnvelope>>}
export interface TaskStorage {
 transact<T>(change:(database:TaskDatabase)=>T):Promise<T>;
 lock(key:string):Promise<null|(()=>void|Promise<void>)>;
}
export const emptyTaskDatabase=():TaskDatabase=>({schema:1,projects:{}});
function taskId(value:unknown):string {if(typeof value!=='string'||!/^[A-Za-z0-9_-]{1,40}$/.test(value)||['constructor','prototype','__proto__'].includes(value))throw new Error('task_id');return value;}
export function readTaskDatabase(value:unknown):TaskDatabase {
 if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('task_storage_invalid');
 const database=value as TaskDatabase;
 if(database.schema!==1||!database.projects||typeof database.projects!=='object'||Array.isArray(database.projects)||Object.keys(database).some(key=>!['schema','projects'].includes(key))||Object.keys(database.projects).length>8)throw new Error('task_storage_invalid');
 for(const [projectId,records]of Object.entries(database.projects)){
  if(!/^[A-Za-z0-9-]{1,80}$/.test(projectId)||!records||typeof records!=='object'||Array.isArray(records)||Object.keys(records).length>20)throw new Error('task_storage_invalid');
  for(const [id,entry]of Object.entries(records)){
   taskId(id);if(!entry||typeof entry!=='object'||!Number.isSafeInteger(entry.revision)||entry.revision<1||!Object.hasOwn(entry,'state')||Object.keys(entry).some(key=>!['revision','state'].includes(key)))throw new Error('task_storage_invalid');
  }
 }
 if(JSON.stringify(database).length>2000000)throw new Error('task_storage_limit');return database;
}
/** Opaque checkpoints plus a per-run lease. All task positions and business transitions live in learner TypeScript. */
export class TaskStore {
 constructor(private storage:TaskStorage,private now=()=>Date.now()){}
 async list(projectId:string){try{return await this.storage.transact(database=>{readTaskDatabase(database);return Object.entries(Object.hasOwn(database.projects,projectId)?database.projects[projectId]:{}).map(([id,entry])=>({id,revision:entry.revision}));});}catch(error){throw taskStorageError(error);}}
 handler(project:ProjectSource,runtime:TaskRuntime):TaskHandler {
  const identity=reportIdentity(structuredClone(project)),captured=structuredClone(runtime);let locked:string|undefined,release:(()=>void|Promise<void>)|undefined,closed=false,pending:Promise<void>|undefined;
  const assertOpen=()=>{if(closed)throw new Error('task_closed');};
  const handler:TaskHandler=async(operation,args)=>{
   try{
   assertOpen();const current=await identity;assertOpen();
   if(operation==='context')return {...current,now:this.now(),runtime:captured};
   if(operation==='list')return this.list(project.id);
   const value=args as {id?:unknown;revision?:unknown;state?:unknown},id=taskId(value?.id);
   if(operation==='lock'){
    if(locked===id)return true;if(locked||pending)throw new Error('task_scope');
    pending=(async()=>{const unlock=await this.storage.lock(project.id+':'+id);if(!unlock)throw new Error('task_busy：另一个运行正在推进此任务，请等它结束后读取');if(closed){await unlock();throw new Error('task_closed');}release=unlock;locked=id;})();
    await pending;return true;
   }
   if(locked!==id)throw new Error('task_lock_required');
   return await this.storage.transact(database=>{
    assertOpen();readTaskDatabase(database);
    const records=Object.hasOwn(database.projects,project.id)?database.projects[project.id]:{};
    const previous=Object.hasOwn(records,id)?records[id]:null;
    if(operation==='load')return structuredClone(previous);
    if(operation!=='save')throw new Error('task_operation');
    if(value.revision!==(previous?.revision??0))throw new Error('task_conflict：检查点已变化，请重新读取');
    const serialized=JSON.stringify(value.state);if(!serialized||serialized.length>14000)throw new Error('task_storage_limit');
    if(!previous&&Object.keys(records).length>=20)throw new Error('task_storage_limit');
    const next={revision:(previous?.revision??0)+1,state:JSON.parse(serialized)};records[id]=next;database.projects[project.id]=records;readTaskDatabase(database);return structuredClone(next);
   });
   }catch(error){throw taskStorageError(error);}
  };
  handler.close=async()=>{closed=true;try{await pending;}catch{}const unlock=release;release=undefined;try{await unlock?.();}catch(error){throw taskStorageError(error);}};return handler;
 }
}
