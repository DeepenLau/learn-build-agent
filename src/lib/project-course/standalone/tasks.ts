import {createHash} from 'node:crypto';
import {mkdir,open,readFile,rename,unlink,stat} from 'node:fs/promises';
import {resolve} from 'node:path';
import {TaskStore,emptyTaskDatabase,readTaskDatabase,type TaskStorage} from '../task-store';
import {acquireFileLock} from './file-lock';
export function createFileTaskStore(root:string){
 const directory=resolve(root,'.course-tasks'),file=resolve(directory,'records.json');
 const storage:TaskStorage={
  async lock(key){await mkdir(directory,{recursive:true,mode:0o700});return acquireFileLock(resolve(directory,'run-'+createHash('sha256').update(key).digest('hex')+'.lock'),'task',1);},
  async transact(change){
   await mkdir(directory,{recursive:true,mode:0o700});const release=await acquireFileLock(resolve(directory,'records.lock'),'task_store'),temporary=resolve(directory,'records-'+crypto.randomUUID()+'.tmp');
   try{
    let raw:string|null=null;try{if((await stat(file)).size>8000000)throw new Error('task_storage_limit');raw=await readFile(file,'utf8');}catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error;}
    const database=raw===null?emptyTaskDatabase():readTaskDatabase(JSON.parse(raw)),before=JSON.stringify(database),value=change(database),after=JSON.stringify(readTaskDatabase(database));
    if(after!==before){const output=await open(temporary,'wx',0o600);try{await output.writeFile(after);await output.sync();}finally{await output.close();}await rename(temporary,file);}
    return structuredClone(value);
   }finally{await unlink(temporary).catch(()=>{});await release();}
  },
 };
 return new TaskStore(storage);
}
