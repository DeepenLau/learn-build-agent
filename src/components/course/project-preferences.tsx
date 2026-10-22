'use client';
import { useRef,useState } from 'react';
import { Button } from '../ui/button';
import type { SandboxResult } from '../../lib/execution/types';
const record=(value:unknown):Record<string,unknown>=>value!==null&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};
const choices={report_length:[['brief','简短'],['detailed','详细']],report_format:[['paragraphs','段落'],['bullets','要点']],answer_language:[['zh','中文'],['en','英文']]};
export function ProjectPreferences({question,disabled,execute}:{question:string;disabled:boolean;execute:(input:unknown)=>Promise<SandboxResult|undefined>}) {
 const [key,setKey]=useState<keyof typeof choices>('report_length'),[value,setValue]=useState('brief'),[keywords,setKeywords]=useState('销售,报告'),[ttl,setTtl]=useState(7*86400000),[consent,setConsent]=useState(false);
 const [entries,setEntries]=useState<Record<string,unknown>[]>([]),[completeList,setCompleteList]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const inFlight=useRef(false);
 async function act(action:string){
  if(inFlight.current)return;
  inFlight.current=true;setBusy(true);setError('');
  try{
   const common={id:crypto.randomUUID(),keywords:keywords.split(/[,，]/).map(word=>word.trim()).filter(Boolean),explicit:consent,reusable:consent,ttlMs:ttl};
   const input=action==='list-memory'?{action}:action==='recall-memory'?{action,query:question}:action==='remember-observation'?{action,...common,question}:action==='correct-memory'?{action,...common,kind:'preference',key,value,oldIds:entries.filter(entry=>entry.kind==='preference'&&entry.key===key&&!entry.supersededBy).map(entry=>entry.id)}:{action,...common,kind:'preference',key,value};
   const result=await execute(input);
   if(!result||result.status!=='completed')throw new Error(result?.error??'操作尚未执行');
   const memory=record(record(result.value).memory);
   if(typeof memory.status!=='string')throw new Error('当前工程没有返回记忆结果，请按导读接通命令入口。');
   setMessage(`核心返回：${memory.status}${memory.error?' · '+String(memory.error):''}。换会话或刷新后读取，可核对是否实际保存。`);
   setCompleteList(action==='list-memory');
   setEntries(Array.isArray(memory.entries)?memory.entries.map(record):memory.entry?[record(memory.entry)]:[]);
  }catch(reason){setError(reason instanceof Error?reason.message:'偏好操作失败');}
  finally{inFlight.current=false;setBusy(false);}
 }
 return <section className="my-3 space-y-3 rounded border p-3 text-sm" aria-label="跨会话偏好">
  <h3 className="font-semibold">跨会话偏好</h3>
  <p className="text-muted-foreground">这些按钮调用当前工程的记忆命令。普通问答不会自动保存偏好；记忆与会话、报告审批和任务检查点分开。</p>
  <div className="flex flex-wrap gap-3"><label>偏好键<select aria-label="偏好键" value={key} onChange={event=>{const next=event.target.value as keyof typeof choices;setKey(next);setValue(choices[next][0][0]);}}>{[['report_length','报告长度'],['report_format','报告格式'],['answer_language','回答语言']].map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
   <label>偏好值<select aria-label="偏好值" value={value} onChange={event=>setValue(event.target.value)}>{choices[key].map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
   <label>有效期<select aria-label="偏好有效期" value={ttl} onChange={event=>setTtl(Number(event.target.value))}><option value={60000}>1 分钟</option><option value={7*86400000}>7 天</option><option value={30*86400000}>30 天</option></select></label></div>
  <label className="block">检索关键词<input className="ml-2 rounded border bg-background px-2 py-1" aria-label="记忆关键词" value={keywords} onChange={event=>setKeywords(event.target.value)} /></label>
  <p className="text-muted-foreground">关键词用逗号分隔。不在关键词或来源中填写密钥、密码，也不粘贴整段对话。偏好值仅限上方列出的表达选项。</p>
  <label className="flex gap-2"><input type="checkbox" aria-label="明确保存可复用信息" checked={consent} onChange={event=>setConsent(event.target.checked)} />这是我明确希望跨会话复用的信息</label>
  <div className="flex flex-wrap gap-2">
   <Button variant="outline" size="sm" disabled={disabled||busy||!consent} onClick={()=>void act('remember')}>保存偏好</Button>
   <Button variant="outline" size="sm" disabled={disabled||busy} onClick={()=>void act('list-memory')}>读取全部记忆</Button>
   <Button variant="outline" size="sm" disabled={disabled||busy} onClick={()=>void act('recall-memory')}>按当前问题召回</Button>
   <Button variant="outline" size="sm" disabled={disabled||busy||!consent||!completeList} onClick={()=>void act('correct-memory')}>纠正这个偏好键</Button>
  </div>
  <details><summary>显式保存一次历史查询观察</summary><p>按当前问题重新查询，只保留核对过的事实、来源和时点。它不会成为以后的当前数据，也不会保存提问或模型段落。</p><Button variant="outline" size="sm" disabled={disabled||busy||!consent} onClick={()=>void act('remember-observation')}>查询并保留历史观察</Button></details>
  <p className="text-muted-foreground">纠正前先读取全部记忆；核心会关联该键的旧条目并拒绝遗漏的冲突。这里只显示最近一次记忆命令的结果。</p>
  {message&&<p role="status">{message}</p>}{error&&<p role="alert">{error}</p>}
  {entries.map(entry=><details key={String(entry.id)}><summary>{String(entry.kind)} · {String(entry.key)} · {String(entry.id)}{entry.supersededBy?' · 已被纠正':''}</summary><pre className="whitespace-pre-wrap break-all">{JSON.stringify(entry,null,2)}</pre></details>)}
 </section>;
}
