import { open,readFile,rename,unlink,stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { PreferenceStore,emptyPreferenceDatabase,readPreferenceDatabase,type PreferenceStorage } from '../preference-store';
export function createFilePreferenceStore(root:string) {
 const file=resolve(root,'.course-preferences.json'),lockFile=resolve(root,'.course-preferences.lock');
 const storage:PreferenceStorage={async transact(change){
  let lock;
  for(let attempt=0;attempt<40;attempt++){
   try{lock=await open(lockFile,'wx',0o600);break;}catch(error){if((error as NodeJS.ErrnoException).code!=='EEXIST')throw error;await new Promise(done=>setTimeout(done,10));}
  }
  if(!lock)throw new Error('memory_store_busy：偏好记录被占用，请检查本地服务');
  const temporary=resolve(root,`.course-preferences-${crypto.randomUUID()}.tmp`);
  try{
   let raw:string|null=null;
   try{if((await stat(file)).size>512000)throw new Error('memory_storage_limit');raw=await readFile(file,'utf8');}catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error;}
   const database=raw===null?emptyPreferenceDatabase():readPreferenceDatabase(JSON.parse(raw));
   const before=JSON.stringify(database),result=change(database),after=JSON.stringify(readPreferenceDatabase(database));
   if(after!==before){
    const output=await open(temporary,'wx',0o600);try{await output.writeFile(after);await output.sync();}finally{await output.close();}
    await rename(temporary,file);
   }
   return structuredClone(result);
  }finally{await unlink(temporary).catch(()=>{});await lock.close();await unlink(lockFile);}
 }};
 return new PreferenceStore(storage);
}
