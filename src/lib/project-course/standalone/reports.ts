import { mkdir, open, readFile, rename, unlink } from 'node:fs/promises';
import { resolve } from 'node:path';
import { ReportStore, emptyReportLedger, type ReportStorage } from '../report-store';
export function createFileReportStore(root:string) {
  const directory=resolve(root,'.course-reports'),ledgerPath=resolve(directory,'ledger.json'),lockPath=resolve(directory,'lock');
  const storage:ReportStorage={async transact(change){
    await mkdir(directory,{recursive:true,mode:0o700});
    let lock;
    for(let attempt=0;attempt<40;attempt++){
      try{lock=await open(lockPath,'wx',0o600);break;}catch(error){if((error as NodeJS.ErrnoException).code!=='EEXIST')throw error;await new Promise(resolve=>setTimeout(resolve,10));}
    }
    if(!lock)throw new Error('report_store_busy：报告记录被占用，请检查本地服务状态');
    const temporary=resolve(directory,`ledger-${crypto.randomUUID()}.tmp`);
    try{
      let ledger;try{ledger=JSON.parse(await readFile(ledgerPath,'utf8'));}catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error;ledger=emptyReportLedger();}
      const value=change(ledger),content=JSON.stringify(ledger);
      if(content.length>1000000)throw new Error('report_storage_limit');
      const file=await open(temporary,'wx',0o600);try{await file.writeFile(content);await file.sync();}finally{await file.close();}
      await rename(temporary,ledgerPath);return structuredClone(value);
    }finally{await unlink(temporary).catch(()=>{});await lock.close();await unlink(lockPath);}
  }};
  return new ReportStore(storage,async(content,filename)=>{
    const file=resolve(directory,filename);
    let handle;
    try{handle=await open(file,'wx',0o600);}catch(error){return (error as NodeJS.ErrnoException).code==='EEXIST'?{status:'unknown',message:'文件已经存在，请核对原文件；未覆盖或重写。'}:{status:'not_started',message:'尚未创建报告文件，可修复本地写入权限后重试。'};}
    try{await handle.writeFile(content);await handle.sync();await handle.close();if(await readFile(file,'utf8')!==content)throw new Error('readback');return {status:'confirmed',message:'本地服务已写入并读回核对文件；浏览器下载需要另行核对。'};}
    catch{await handle.close().catch(()=>{});return {status:'unknown',message:'文件可能已写入，结果未知；请核对文件，不自动重试。'};}
  });
}

export { reportIdentity } from '../report-store';
