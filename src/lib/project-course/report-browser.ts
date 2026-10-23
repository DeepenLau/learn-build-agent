import { emptyReportLedger, ReportStore, type ReportStorage } from './report-store';
const personalKey='project-course-report-ledger-v1';
const stores=new Map<'personal'|'experience',ReportStore>();
export function browserReportStore(scope:'personal'|'experience'='personal') {
  const cached=stores.get(scope);if(cached)return cached;
  const key=scope==='experience'?personalKey+':experience':personalKey;
  const storage:ReportStorage={async transact(change){
    if(!navigator.locks)throw new Error('当前浏览器没有安全的报告记录锁，请使用支持 Web Locks 的浏览器。');
    return navigator.locks.request(key,()=>{
      const raw=localStorage.getItem(key), ledger=raw?JSON.parse(raw):emptyReportLedger();
      const result=change(ledger),next=JSON.stringify(ledger);
      if(next.length>1000000)throw new Error('报告记录空间已达上限');
      localStorage.setItem(key,next);return structuredClone(result);
    });
  }};
  const store=new ReportStore(storage,async(content,filename)=>{
    let url:string;
    try{url=URL.createObjectURL(new Blob([content],{type:'application/json;charset=utf-8'}));}catch{return {status:'not_started',message:'尚未触发下载，可修复浏览器环境后重试。'};}
    try{const anchor=document.createElement('a');anchor.href=url;anchor.download=filename;anchor.click();}
    finally{setTimeout(()=>URL.revokeObjectURL(url),1000);}
    return {status:'requested',message:'已请求浏览器下载。页面无法证明文件已写入磁盘，请打开下载文件核对；重复交付不会再触发下载。'};
  });
  stores.set(scope,store);return store;
}
