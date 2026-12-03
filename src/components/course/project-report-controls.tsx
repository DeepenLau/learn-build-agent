'use client';
import { useEffect, useRef, useState } from 'react';
import type { ReportDecision, ReportRecord } from '../../lib/project-course/report-store';
export interface ReportControlsIO {
  list():Promise<ReportRecord[]>;
  review(id:string,binding:string,decision:ReportDecision):Promise<unknown>;
}
export function ProjectReportControls({question,disabled,io,execute,approval=true,ownerScope=false}:{question:string;disabled:boolean;io:ReportControlsIO;execute:(input:unknown)=>Promise<unknown>;approval?:boolean;ownerScope?:boolean}) {
  const [records,setRecords]=useState<ReportRecord[]>([]),[selected,setSelected]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const [scoped,setScoped]=useState(false),[months,setMonths]=useState('2026-10'),[region,setRegion]=useState('华东'),[channel,setChannel]=useState('online');
  const inFlight=useRef(false);
  const record=records.find(item=>item.state.subject.reportId===selected)??records.at(-1);
  useEffect(()=>{if(!approval)return;let current=true;void io.list().then(items=>{if(current)setRecords(items);},reason=>{if(current)setError(String(reason));});return()=>{current=false;};},[approval,io]);
  async function act(action:string,decision?:ReportDecision) {
    if(disabled||inFlight.current||(!approval&&action!=='preview-report'))return;
    const preview=action==='preview-report';
    inFlight.current=true;setBusy(true);setError('');
    try {
      const scope=ownerScope&&scoped?{grant:{queries:months.split(/[,，]/).map(month=>month.trim()).filter(Boolean).map(month=>({month,...(region?{region}:{}),...(channel?{channel}:{})}))}}:{};
      if(preview){await execute({action:'preview-report',question,...scope});return;}
      const id=action==='prepare'?crypto.randomUUID():record?.state.subject.reportId;
      if(!id)throw new Error('请先生成报告。');
      if(decision && record)await io.review(id,record.binding,decision);
      await execute(action==='prepare'?{action,id,requestId:crypto.randomUUID(),question,...scope}:action==='request'?{action,id,requestId:crypto.randomUUID(),ttlMs:300000}:{action,id});
      setSelected(id);
    }catch(reason){setError(reason instanceof Error?reason.message:'报告操作失败，请查看运行结果。');}
    finally{if(approval&&!preview)try{setRecords(await io.list());}catch(reason){setError(String(reason));}inFlight.current=false;setBusy(false);}
  }
  return <section className="project-report-controls space-y-3 rounded border p-3" aria-label={approval?'报告预览与审批':'报告预览'}>
    <h3 className="font-semibold">{approval?'报告预览与审批':'报告预览'}</h3>
    <p className="text-sm text-muted-foreground">{approval?'先核对正文、事实与来源，再批准当前版本。交付范围仅为本机一个 JSON 文件，不发送给外部收件人。报告记录与学习进度、会话记录分开保存。':'预览显示在运行结果中，先核对正文、事实与来源。'}</p>
    {ownerScope&&<fieldset disabled={disabled||busy} className="min-w-0 space-y-2"><label><input type="checkbox" checked={scoped} onChange={event=>setScoped(event.target.checked)} />明确限定本次报告查询</label>{scoped&&<div className="flex flex-wrap gap-3"><label>月份（最多四个，用逗号分隔）<input aria-label="报告授权月份" value={months} onChange={event=>setMonths(event.target.value)} /></label><label>地区<select aria-label="报告授权地区" value={region} onChange={event=>setRegion(event.target.value)}><option value="">全部地区</option>{['华东','华南','华北'].map(value=><option key={value}>{value}</option>)}</select></label><label>渠道<select aria-label="报告授权渠道" value={channel} onChange={event=>setChannel(event.target.value)}><option value="">全部渠道</option><option value="online">线上</option><option value="offline">线下</option></select></label></div>}<p className="text-sm text-muted-foreground">勾选后只允许按这些完整条件查询。未勾选时沿用服务权限；普通聊天不附带此限定。已生成报告保留原授权。</p></fieldset>}
    <button type="button" disabled={disabled||busy} onClick={()=>void act('preview-report')}>生成报告预览</button>
    {approval && <button type="button" disabled={disabled||busy} onClick={()=>void act('prepare')}>生成待审批报告</button>}
    {approval && records.length>0 && <label className="block min-w-0">报告记录<select className="block w-full min-w-0" aria-label="报告记录" value={record?.state.subject.reportId??''} onChange={event=>setSelected(event.target.value)}>{records.map(item=><option key={item.state.subject.reportId} value={item.state.subject.reportId}>{item.state.subject.reportId} · 版本 {item.state.subject.reportVersion}</option>)}</select></label>}
    {approval && record && <>
      <p>审批状态：{String(record.state.status)} · 接收对象：{record.state.subject.recipient} · 影响范围：{record.state.subject.scope}</p>
      <p className="text-sm">有效期至 {new Date(record.state.subject.expiresAt).toLocaleString()} · 工程 {record.state.subject.project.version}</p>
      <details><summary>报告标识、参数与源码摘要</summary><pre className="whitespace-pre-wrap break-all">{JSON.stringify({...record.state.subject,artifact:undefined},null,2)}</pre></details>
      <details open><summary>待审批文件全文</summary><pre className="whitespace-pre-wrap break-all">{record.state.subject.artifact}</pre></details>
      <p className="text-sm">程序已核对事实字段。正文中的解释与表达仍需人工审读，不能据此宣称全文正确。</p>
      <div className="flex flex-wrap gap-2">{([
        ['approve','批准当前版本','approved'],['reject','拒绝当前版本','rejected'],['revoke','撤销批准','revoked'],['cancel','取消交付','cancelled'],['request','重新请求审批',undefined],['deliver','交付本机文件',undefined],['inspect','刷新报告记录',undefined],
      ] as const).map(([action,label,decision])=><button type="button" key={action} disabled={disabled||busy} onClick={()=>void act(action,decision)}>{label}</button>)}</div>
      {record.effect && <p role="status">{record.effect.status}：{record.effect.message} 文件：{record.effect.filename}</p>}
    </>}
    {error && <p role="alert">{error}</p>}
  </section>;
}
