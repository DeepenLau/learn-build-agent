import { PreferenceStore,emptyPreferenceDatabase,readPreferenceDatabase,type PreferenceStorage } from './preference-store';
const key='agent-lab:persistent-preferences:v1';
let store:PreferenceStore|undefined;
export function browserPreferenceStore() {
 if(store)return store;
 const storage:PreferenceStorage={async transact(change){
  if(!navigator.locks)throw new Error('memory_storage_lock：当前浏览器不能安全协调偏好写入');
  return navigator.locks.request(key,()=>{
   const raw=localStorage.getItem(key);if(raw!==null&&raw.length>120000)throw new Error('memory_storage_limit');
   const database=raw===null?emptyPreferenceDatabase():readPreferenceDatabase(JSON.parse(raw));
   const before=JSON.stringify(database),result=change(database),after=JSON.stringify(readPreferenceDatabase(database));
   if(after!==before)localStorage.setItem(key,after);
   return structuredClone(result);
  });
 }};
 store=new PreferenceStore(storage);return store;
}
export function temporaryPreferenceStore() {
 let database=emptyPreferenceDatabase();
 return new PreferenceStore({async transact(change){const draft=structuredClone(database),result=change(draft);database=draft;return structuredClone(result);}});
}
