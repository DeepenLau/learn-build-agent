import {TaskStore,emptyTaskDatabase,readTaskDatabase,type TaskStorage} from './task-store';
const key='agent-lab:task-checkpoints:v1';let store:TaskStore|undefined;
export function browserTaskStore(){
 if(store)return store;
 const storage:TaskStorage={
  async lock(id){if(!navigator.locks)throw new Error('task_lock_unavailable');return new Promise((resolve,reject)=>{void navigator.locks.request(key+':run:'+id,{ifAvailable:true},async lock=>{if(!lock){resolve(null);return;}let release!:()=>void;const held=new Promise<void>(done=>{release=done;});resolve(release);await held;}).catch(reject);});},
  async transact(change){if(!navigator.locks)throw new Error('task_lock_unavailable');return navigator.locks.request(key,()=>{const raw=localStorage.getItem(key);if(raw!==null&&raw.length>2000000)throw new Error('task_storage_limit');const database=raw===null?emptyTaskDatabase():readTaskDatabase(JSON.parse(raw)),before=JSON.stringify(database),value=change(database),after=JSON.stringify(readTaskDatabase(database));if(after!==before)localStorage.setItem(key,after);return structuredClone(value);});},
 };
 store=new TaskStore(storage);return store;
}
export function temporaryTaskStore(){let database=emptyTaskDatabase();const locks=new Set<string>();return new TaskStore({async transact(change){const draft=structuredClone(database),result=change(draft);database=draft;return structuredClone(result);},async lock(key){if(locks.has(key))return null;locks.add(key);return()=>{locks.delete(key);};}});}
