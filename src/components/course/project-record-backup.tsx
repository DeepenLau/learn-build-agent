'use client';
import {useState} from 'react';
import {Button} from '@/components/ui/button';
export function ProjectRecordBackup({read,filename}:{read:()=>Promise<string|null>;filename:string}){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 return <><Button variant="outline" disabled={busy} onClick={async()=>{
  setBusy(true);setError('');
  try{const raw=await read();if(raw===null)throw new Error('没有找到迁移前的原文。');const url=URL.createObjectURL(new Blob([raw],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download=filename;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  catch{setError('迁移原文暂时无法导出，已保存的记录仍保留，请稍后重试。');}
  finally{setBusy(false);}
 }}>导出迁移前原文</Button>{error&&<p role="alert">{error}</p>}</>;
}
