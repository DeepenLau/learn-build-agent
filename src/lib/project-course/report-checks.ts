import { PreferenceStore, emptyPreferenceDatabase } from './preference-store';
import { runExerciseChecks, sameValue, type BehaviorCheck, type CheckOptions, type ProjectCheckSource } from '../execution/check';
import type { ExecutionOptions, ModelRequest, ModelResponse, SandboxRequest, SandboxResult } from '../execution/types';
import type { ProjectLesson } from './guide';
import { salesQueryCheckData } from './sales-query-checks';
import { ReportStore, emptyReportLedger, type ReportRecord, type ReportStorage } from './report-store';
const object=(value:unknown):Record<string,unknown>=>value!==null&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};
const question='比较2026-09和2026-10华东线上销售额';
const record=(result:SandboxResult)=>object(result.value).record as ReportRecord|undefined;
function reportEvidence(result:SandboxResult) {
  const report=object(object(result.value).report), events=result.events??[];
  const last=events.filter(e=>e.kind==='model-response').at(-1)?.output as ModelResponse|undefined;
  const request=events.filter(e=>e.kind==='model-request').at(-1)?.input as ModelRequest|undefined;
  let composed;try{composed=JSON.parse(last?.output_text??'');}catch{return false;}
  return request?.stream===true&&sameValue(report,composed)&&Array.isArray(report.facts)&&report.facts.some(f=>object(f).kind==='comparison'&&object(f).deltaCents===200)&&events.filter(e=>e.kind==='tool-result').length===3;
}
function requestedPreferences(result:SandboxResult) {
  const request=object(result.events?.filter(event=>event.kind==='model-request').at(-1)?.input);
  return (Array.isArray(request.input)?request.input:[]).flatMap(value=>{const item=object(value);if(item.role!=='assistant')return [];try{const payload=object(JSON.parse(String(item.content)));return payload.kind==='retrieved_memory'&&Array.isArray(payload.entries)?payload.entries.map(object):[];}catch{return [];}});
}
export function runReportChecks(lesson:ProjectLesson,current:Pick<ProjectCheckSource,'project'|'revision'>,options:CheckOptions={}) {
  let firstBody:unknown, storedMemory:unknown;
  const memoryEntries=()=>{const entries=object(storedMemory).entries;return Array.isArray(entries)?entries.map(object):[];};
  const checks:BehaviorCheck[]=[{id:'report-from-model',label:'模型生成正文，替换数据后金额与来源仍一致',input:{action:'preview-report',question},data:salesQueryCheckData,verify:result=>{firstBody=object(object(result.value).report).body;return {passed:reportEvidence(result),evidence:`${result.status}；核对最后模型返回、三次工具事实和 200 分差额`};}}];
  if(lesson.check==='report-contract'||lesson.check==='report-delivery') {
    const preference={kind:'preference',key:'report_length',keywords:['报告','销售'],explicit:true,reusable:true,ttlMs:60000};
    checks.push({id:'remember-report-preference',label:'保留明确保存的报告偏好',input:{...preference,action:'remember',id:'report-style-old',value:'brief'},verify:()=>({passed:memoryEntries().some(entry=>entry.id==='report-style-old'&&entry.value==='brief'&&object(entry.source).kind==='explicit-user'),evidence:JSON.stringify(storedMemory)})});
    checks.push({id:'initial-report-preference',label:'实际生成纠正前的简短报告',conversation:'report-style-first-session',input:{action:'preview-report',question},data:salesQueryCheckData,verify:result=>{firstBody=object(object(result.value).report).body;return {passed:reportEvidence(result)&&requestedPreferences(result).some(entry=>entry.id==='report-style-old'&&entry.value==='brief'&&object(entry.source).kind==='explicit-user'),evidence:JSON.stringify(object(result.value).report)};}});
    checks.push({id:'correct-report-preference',label:'纠正旧偏好并保留关联',input:{...preference,action:'correct-memory',id:'report-style-new',oldIds:['report-style-old'],value:'detailed'},verify:()=>({passed:memoryEntries().some(entry=>entry.id==='report-style-new'&&entry.value==='detailed'&&object(entry.source).kind==='user-correction')&&memoryEntries().some(entry=>entry.id==='report-style-old'&&entry.supersededBy==='report-style-new'),evidence:JSON.stringify(storedMemory)})});
    checks.push({id:'corrected-report-preference',label:'新会话的实际报告使用纠正后的偏好',conversation:'report-style-next-session',input:{action:'preview-report',question},data:salesQueryCheckData,verify:result=>{
      const entries=requestedPreferences(result);
      return {passed:reportEvidence(result)&&object(object(result.value).report).body!==firstBody&&entries.some(entry=>entry.id==='report-style-new'&&entry.value==='detailed'&&object(entry.source).kind==='user-correction')&&!entries.some(entry=>entry.id==='report-style-old'),evidence:JSON.stringify({entries,report:object(result.value).report})};
    }});
  }
  const failure=(id:string,label:string,input:unknown,error:string,scenario?:BehaviorCheck['scenario'],data:unknown=salesQueryCheckData,extra=()=>true)=>checks.push({id,label,input:typeof input==='string'?{action:'preview-report',question:input}:input,scenario,data,expectedStatus:'failed',verify:result=>({passed:!!result.error?.includes(error)&&!result.events?.some(event=>event.kind==='final')&&extra(),evidence:result.error??'没有拒绝'})});
  failure('report-json','报告坏 JSON 不能通过',question,'report_json','report-bad-json');
  failure('report-source','报告缺少来源不能通过',question,'report_schema','report-missing-source');
  if(lesson.check!=='report-contract'){
    failure('report-amount','合法 JSON 中的错误金额不能通过',question,'report_facts','report-wrong-amount');
    failure('report-scope','范围变化不能通过',question,'report_facts','report-wrong-scope');
    failure('report-incomplete','失败的查询不生成可交付报告',question,'report_incomplete','normal',{...salesQueryCheckData,failMonth:'2026-10'});
  }
  let ledger=emptyReportLedger(),now=1000,delivered=0,deliveryCalls=0;
  const storage:ReportStorage={async transact(change){const draft=structuredClone(ledger),result=change(draft);ledger=draft;return structuredClone(result);}};
  let preferences=emptyPreferenceDatabase();
  const preferenceStore=new PreferenceStore({async transact(change){const draft=structuredClone(preferences),value=change(draft);preferences=draft;return structuredClone(value);}},()=>now);
  const store=new ReportStore(storage,async()=>{delivered++;return {status:'confirmed',message:'检查夹具已读回；没有浏览器下载或外部发送。'};},()=>now);
  const success=(id:string,label:string,input:unknown,verify:(value:ReportRecord|undefined,result:SandboxResult)=>boolean)=>checks.push({id,label,input,data:salesQueryCheckData,verify:result=>({passed:verify(record(result),result),evidence:`${result.status}；审批 ${String(record(result)?.state.status)}；实际交付 ${delivered} 次；${result.error??''}`})});
  if(['report-request','report-review','report-delivery'].includes(lesson.check)){
    success('prepare','生成固定版本和本机范围的待审批对象',{action:'prepare',id:'checked-report',requestId:'approval-1',question},value=>value?.state.status==='pending'&&value.state.subject.project.sourceDigest.length===64&&value.state.subject.recipient==='local-device'&&value.state.subject.scope==='one-report-file'&&delivered===0);
    success('prepare-duplicate','同一生成命令不创建另一份报告',{action:'prepare',id:'checked-report',requestId:'approval-1',question},(value,result)=>value?.revision===1&&!result.events?.some(e=>e.kind==='model-request'));
  }
  if(['report-review','report-delivery'].includes(lesson.check)){
    failure('untrusted-approve','代码不能自行伪造用户批准',{action:'approve',id:'checked-report'},'report_user_action_required');
    success('approve','可信用户决定经过核心转换为 approved',{action:'approve',id:'checked-report'},value=>value?.state.status==='approved'&&delivered===0);
    success('revoke','撤销当前批准',{action:'revoke',id:'checked-report'},value=>value?.state.status==='revoked'&&delivered===0);
    success('request-again','重新请求审批保留报告但更换授权对象',{action:'request',id:'checked-report',requestId:'approval-2',ttlMs:60000},value=>value?.state.status==='pending'&&!value.grant);
    success('approve-again','新请求需重新批准',{action:'approve',id:'checked-report'},value=>value?.state.status==='approved');
  }
  if(lesson.check==='report-delivery'){
    // Insert the denial before approval, so removing the learner guard cannot pass by relying on host denial.
    checks.splice(checks.findIndex(check=>check.id==='approve'),0,{id:'pending-delivery',label:'未批交付在核心停止，未触及效果适配',input:{action:'deliver',id:'checked-report'},expectedStatus:'failed',verify:result=>({passed:!!result.error?.includes('report_not_approved')&&deliveryCalls===0,evidence:result.error??'未拒绝'})});
    success('deliver','批准后仅交付当前文件',{action:'deliver',id:'checked-report'},(value,result)=>value?.effect?.status==='confirmed'&&delivered===1&&object(object(result.value).delivery).fresh===true);
    success('deliver-duplicate','新运行的重复命令不重复效果',{action:'deliver',id:'checked-report'},(_value,result)=>delivered===1&&object(object(result.value).delivery).fresh===false);
    failure('expired','已过期审批不触及交付适配',{action:'deliver',id:'checked-report'},'report_expired',undefined,salesQueryCheckData,()=>deliveryCalls===0&&delivered===1);
  }
  const underlying=options.execute??(async(request:SandboxRequest,execution:ExecutionOptions={})=>{
    const {executeSandbox}=await import('../execution/sandbox');const {simulateProjectModel}=await import('../execution/project-simulation');
    return executeSandbox(request,{...execution,simulatedModel:(input,context)=>simulateProjectModel(input,context,request.scenario)});
  });
  return runExerciseChecks({version:lesson.version,checksVersion:lesson.checksVersion,budget:{timeMs:5000,outputChars:32000},checks},{...current,lessonId:lesson.id,lessonVersion:lesson.version,stage:lesson.stage},{...options,execute:async(request,execution)=>{
    const key=request.runId?.split(':').at(-1),stored=(await store.list()).find(row=>row.state.subject.reportId==='checked-report');
    if(stored && (key==='approve'||key==='approve-again'||key==='revoke'))await store.review('checked-report',stored.binding,key==='revoke'?'revoked':'approved');
    if(key==='expired')now=1000000;
    deliveryCalls=0;const handler=store.handler(request.project!);
    const preference=preferenceStore.handler(request.project!.id,request.conversation?.id??'report-style-original');
    const outcome=await underlying(request,{...execution,preference,report:async(operation,args)=>{if(operation==='deliver')deliveryCalls++;return handler(operation,args);}});
    storedMemory=object(await preference('load',null)).state;return outcome;
  }});
}
