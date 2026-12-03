/** Large learning records use asynchronous storage; small test adapters may remain synchronous. */
export interface RecordStorage {
  getItem(key:string): string|null|Promise<string|null>;
  setItem(key:string,value:string): void|Promise<void>;
  removeItem?(key:string): void|Promise<void>;
  commitMigration?(key:string,validatedRaw:string): Promise<void>;
  getMigrationBackup?(key:string): Promise<string|null>;
}
const databaseName = 'agent-lab-project-records';
const table = 'records';
const backupKey = (key:string) => ['migration-original',key];

export function createBrowserRecordStorage(access:()=>Pick<Window,'indexedDB'|'localStorage'>=()=>window):RecordStorage {
  let opening:Promise<IDBDatabase>|undefined;
  const pending = new Map<string,{raw:string;expectedPrimary:string|null}>();
  const observed = new Map<string,string|null>();
  const open = () => opening ??= new Promise<IDBDatabase>((resolve,reject)=>{
    const request=access().indexedDB.open(databaseName,1);let abandoned=false;
    request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains(table))request.result.createObjectStore(table);};
    request.onblocked=()=>{abandoned=true;reject(new Error('工程记录数据库正在等待旧页面关闭。'));};
    request.onerror=()=>reject(request.error??new Error('工程记录数据库无法打开。'));
    request.onsuccess=()=>{if(abandoned){request.result.close();return;}request.result.onversionchange=()=>{request.result.close();opening=undefined;};resolve(request.result);};
  }).catch(error=>{opening=undefined;throw error;});
  const legacy = (key:string) => key.startsWith('agent-lab:project-') ? access().localStorage.getItem(key) : null;
  const read = async(key:IDBValidKey) => {
    const database=await open();
    return new Promise<string|null>((resolve,reject)=>{
      const transaction=database.transaction(table,'readonly'),request=transaction.objectStore(table).get(key);let value:string|null=null;
      request.onsuccess=()=>{if(request.result!==undefined&&typeof request.result!=='string'){transaction.abort();return;}value=request.result??null;};
      transaction.oncomplete=()=>resolve(value);
      transaction.onabort=()=>reject(transaction.error??new Error('工程记录无法读取。'));
      transaction.onerror=()=>reject(transaction.error??new Error('工程记录无法读取。'));
    });
  };
  const write = async(change:(store:IDBObjectStore,abort:(reason:Error)=>void)=>void) => {
    const database=await open();
    await new Promise<void>((resolve,reject)=>{
      const transaction=database.transaction(table,'readwrite',{durability:'strict'});let failure:Error|undefined;
      const abort=(reason:Error)=>{failure=reason;transaction.abort();};
      transaction.oncomplete=()=>resolve();
      transaction.onabort=()=>reject(failure??transaction.error??new Error('工程记录未能保存。'));
      transaction.onerror=()=>reject(failure??transaction.error??new Error('工程记录未能保存。'));
      try{change(transaction.objectStore(table),abort);}catch(error){abort(error instanceof Error?error:new Error('工程记录未能保存。'));}
    });
  };
  return {
    async getItem(key){
      let current:string|null;
      try{current=await read(key);}catch(error){const raw=legacy(key);if(raw===null)throw error;pending.set(key,{raw,expectedPrimary:null});return raw;}
      observed.set(key,current);
      if(current!==null){
        let raw:string|null;try{raw=legacy(key);}catch{return current;}
        if(raw!==null){
          const original=await read(backupKey(key));
          if(original!==null){
            pending.set(key,{raw,expectedPrimary:original===raw?current:null});
            if(original!==raw)return raw; // A changed legacy copy needs explicit recovery, never silent replacement.
          }
        }
        return current;
      }
      const raw=legacy(key);if(raw!==null)pending.set(key,{raw,expectedPrimary:null});return raw;
    },
    async setItem(key,value){
      if(pending.has(key))throw new Error('旧工程记录尚未完成迁移，原记录仍保留。');
      const known=observed.has(key),expected=observed.get(key);
      await write((store,abort)=>{
        const current=store.get(key);
        current.onsuccess=()=>{
          if(known&&(current.result??null)!==expected){abort(new Error('工程记录已被另一页面更新，当前编辑未覆盖它，请导出后刷新核对。'));return;}
          try{store.put(value,key);}catch(error){abort(error instanceof Error?error:new Error('工程记录未能保存。'));}
        };
      });
      observed.set(key,value);
    },
    async removeItem(key){
      if(pending.has(key))throw new Error('旧工程记录尚未完成迁移，原记录仍保留。');
      const known=observed.has(key),expected=observed.get(key);
      await write((store,abort)=>{
        const current=store.get(key);
        current.onsuccess=()=>{
          if(known&&(current.result??null)!==expected){abort(new Error('工程记录已被另一页面更新，当前操作未覆盖它，请导出后刷新核对。'));return;}
          try{store.delete(key);}catch(error){abort(error instanceof Error?error:new Error('工程记录未能清空。'));}
        };
      });
      observed.set(key,null);
    },
    async commitMigration(key,validatedRaw){
      const migration=pending.get(key);if(!migration)return;
      if(legacy(key)!==migration.raw)throw new Error('旧工程记录在迁移时变化，请先导出原文并刷新核对。');
      await write((store,abort)=>{
        const current=store.get(key);
        current.onsuccess=()=>{
          if((current.result??null)!==migration.expectedPrimary){abort(new Error('工程记录已变化，旧副本仍保留，请刷新核对。'));return;}
          const original=store.get(backupKey(key));
          original.onsuccess=()=>{
            if(original.result!==undefined&&original.result!==migration.raw){abort(new Error('旧工程记录与已保存原文不同，原记录仍保留。'));return;}
            try{store.put(migration.raw,backupKey(key));store.put(validatedRaw,key);}catch(error){abort(error instanceof Error?error:new Error('工程记录迁移失败。'));}
          };
        };
      });
      observed.set(key,validatedRaw);
      // The original and validated record have committed together before touching the old copy.
      if(legacy(key)!==migration.raw)throw new Error('旧工程记录在迁移时变化，新旧副本均保留，请导出后核对。');
      access().localStorage.removeItem(key);pending.delete(key);
    },
    getMigrationBackup: key=>read(backupKey(key)),
  };
}
