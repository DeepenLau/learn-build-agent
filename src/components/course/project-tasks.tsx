'use client';
import {useEffect,useRef,useState} from 'react';
import {Button} from '../ui/button';
import type {SandboxResult} from '../../lib/execution/types';
import type {ReportDecision,ReportRecord} from '../../lib/project-course/report-store';
import type {ReportControlsIO} from './project-report-controls';
export interface TaskControlsIO {list():Promise<{id:string;revision:number}[]>;reports:ReportControlsIO}
const object=(value:unknown):Record<string,unknown>=>value!==null&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};
export function ProjectTasks({question,disabled,io,execute,ownerScope=false}:{question:string;disabled:boolean;io:TaskControlsIO;execute:(input:unknown)=>Promise<SandboxResult|undefined>;ownerScope?:boolean}){
 const [tasks,setTasks]=useState<{id:string;revision:number}[]>([]),[selected,setSelected]=useState(''),[value,setValue]=useState<Record<string,unknown>|null>(null),[reports,setReports]=useState<ReportRecord[]>([]),[error,setError]=useState(''),[persisted,setPersisted]=useState<boolean|null>(null),[busy,setBusy]=useState(false);
 const [scoped,setScoped]=useState(false),[months,setMonths]=useState('2026-10'),[region,setRegion]=useState('华东'),[channel,setChannel]=useState('online');
 const active=useRef(false),id=selected||tasks.at(-1)?.id,approval=object(value?.approval);
 const record=reports.find(record=>record.state.subject.reportId===approval.id&&record.binding===approval.binding);
 useEffect(()=>{let current=true;void Promise.all([io.list(),io.reports.list()]).then(([tasks,reports])=>{if(current){setTasks(tasks);setReports(reports);}},reason=>{if(current)setError(String(reason));});return()=>{current=false;};},[io]);
 async function act(action:string,steps=1,decision?:ReportDecision){
  if(active.current)return;active.current=true;setBusy(true);setError('');
  try{
   if(action==='list'){setTasks(await io.list());return;}
   const target=action==='task-start'?crypto.randomUUID():id;if(!target)throw new Error('请先选择或开始一个任务。');
   if(decision){if(!record)throw new Error('请先读取任务，并核对当前报告账本预览。');await io.reports.review(record.state.subject.reportId,record.binding,decision);}
   const scope=ownerScope&&scoped?{grant:{queries:months.split(/[,，]/).map(month=>month.trim()).filter(Boolean).map(month=>({month,...(region?{region}:{}),...(channel?{channel}:{})}))}}:{};
   const command=action==='task-start'?{action,id:target,question,...scope}:action==='task-resume'?{action,id:target,steps}:action==='task-request'?{action,id:target,requestId:crypto.randomUUID(),ttlMs:300000}:{action,id:target};
   const result=await execute(command);if(!result||result.status!=='completed')throw new Error(result?.error??'任务操作未完成');
   const task=object(object(result.value).task);if(typeof task.position!=='string')throw new Error('当前工程尚未返回任务状态，请按导读接通 task 命令。');
   setValue(task);setPersisted(object(result.value).persisted===true);setSelected(target);
  }catch(reason){setError(reason instanceof Error?reason.message:'任务操作失败');}
  finally{try{const [tasks,reports]=await Promise.all([io.list(),io.reports.list()]);setTasks(tasks);setReports(reports);}catch(reason){setError(String(reason));}active.current=false;setBusy(false);}
 }
 const blocked=disabled||busy;
 return <section className="my-3 space-y-3 rounded border p-3 text-sm" aria-label="业务任务检查点">
  <h3 className="font-semibold">业务任务检查点</h3>
  <p className="text-muted-foreground">任务检查点记录执行位置与已核实事实，与学习进度、偏好和会话记录分开保存。刷新页面后先读取任务，继续时由当前挂载的 TypeScript 核心核对版本、配置与授权。</p>
  {ownerScope&&<fieldset disabled={blocked} className="min-w-0 space-y-2"><label><input type="checkbox" checked={scoped} onChange={event=>setScoped(event.target.checked)} />明确限定新任务查询</label>{scoped&&<div className="flex flex-wrap gap-3"><label>月份（最多四个，用逗号分隔）<input aria-label="任务授权月份" value={months} onChange={event=>setMonths(event.target.value)} /></label><label>地区<select aria-label="任务授权地区" value={region} onChange={event=>setRegion(event.target.value)}><option value="">全部地区</option>{['华东','华南','华北'].map(value=><option key={value}>{value}</option>)}</select></label><label>渠道<select aria-label="任务授权渠道" value={channel} onChange={event=>setChannel(event.target.value)}><option value="">全部渠道</option><option value="online">线上</option><option value="offline">线下</option></select></label></div>}<p className="text-muted-foreground">勾选后只允许按这些完整条件查询。范围随新任务保存；恢复旧任务继续使用它原来的授权。</p></fieldset>}
  <div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" disabled={blocked} onClick={()=>void act('task-start')}>开始任务</Button><Button size="sm" variant="outline" disabled={blocked} onClick={()=>void act('list')}>刷新任务列表</Button></div>
  {!!tasks.length&&<label className="block min-w-0">任务记录<select className="block w-full min-w-0" aria-label="任务记录" value={id??''} onChange={event=>{setSelected(event.target.value);setValue(null);setPersisted(null);setError('');}}>{tasks.map(task=><option key={task.id} value={task.id}>{task.id} · 修订 {task.revision}</option>)}</select></label>}
  <div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" disabled={blocked||!id} onClick={()=>void act('task-inspect')}>读取任务检查点</Button><Button size="sm" variant="outline" disabled={blocked||!id} onClick={()=>void act('task-resume')}>继续一个阶段</Button><Button size="sm" variant="outline" disabled={blocked||!id} onClick={()=>void act('task-resume',2)}>最多继续两个阶段</Button><Button size="sm" variant="outline" disabled={blocked||!id} onClick={()=>void act('task-request')}>为此任务重新请求审批</Button></div>
  {persisted===false&&<p>这次只有内存或 JSON 结果，尚未保存业务任务检查点。</p>}
  {value&&<><p role="status">核心返回位置：{String(value.position)} · 原运行模式：{String(object(value.runtime).mode??'仅本次运行')}</p><details open><summary>任务 JSON 与已保存事实</summary><pre className="whitespace-pre-wrap break-all">{JSON.stringify(value,null,2)}</pre></details></>}
  {record&&<><p>报告账本当前状态：{String(record.state.status)} · 用户决定：{record.grant?.decision??'尚未决定'} · 有效期至 {new Date(record.state.subject.expiresAt).toLocaleString()}</p><p>下面的文件预览来自持久报告账本。批准绑定这个版本、参数和来源，范围仍是本机一个 JSON 文件。</p><details open><summary>本次批准的完整文件</summary><pre className="whitespace-pre-wrap break-all">{record.state.subject.artifact}</pre></details><div className="flex flex-wrap gap-2">{([['approved','批准任务报告'],['rejected','拒绝任务报告'],['revoked','撤销任务批准'],['cancelled','取消任务交付']] as const).map(([decision,label])=><Button key={decision} size="sm" variant="outline" disabled={blocked} onClick={()=>void act('task-resume',1,decision)}>{label}</Button>)}</div>{record.effect&&<p role="status">{record.effect.status}：{record.effect.message} 文件：{record.effect.filename}</p>}</>}
  {object(value?.retry).status==='handoff'&&<p role="status">自动执行已交接：{String(object(object(value?.retry).handoff).reason)}。原任务、全部尝试、首错、事实与未完成项保存在下方任务 JSON；继续不会重新开始这条自动链。</p>}
  {value?.position==='partial'&&<p role="status">部分结果，待人工处理。已保存事实和缺项；尚未生成或交付已批准文件，不能视为全部完成。</p>}
  {value?.position==='needs-review'&&<p>交付需要人工核对。打开实际文件，比对完整内容和文件标识；当前记录不会自动再次生成文件或请求下载。</p>}
  <p className="text-muted-foreground">网页刷新与独立包的新进程分别恢复各自任务。下载工程不携带任务、密钥或批准；批准不跨宿主继承。</p>
  {error&&<p role="alert">{error}</p>}
 </section>;
}
