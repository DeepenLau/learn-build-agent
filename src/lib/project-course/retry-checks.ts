import {runExerciseChecks,type BehaviorCheck,type CheckOptions,type ProjectCheckSource} from '../execution/check';
import type {ProjectLesson} from './guide';
import type {SandboxRequest,SandboxResult,ExecutionOptions,ProjectScenario,ConversationSnapshot} from '../execution/types';
import {TaskStore,emptyTaskDatabase} from './task-store';
import {ReportStore,emptyReportLedger} from './report-store';
import {projectModelBudget} from '../models/project';
import {salesQueryCheckData} from './sales-query-checks';
const object=(value:unknown):Record<string,unknown>=>value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};
const task=(r:SandboxResult)=>object(object(r.value).task),retry=(r:SandboxResult)=>object(task(r).retry);
const count=(r:SandboxResult,kind:string)=>r.events?.filter(e=>e.kind===kind).length??0;
const attempts=(r:SandboxResult)=>Array.isArray(retry(r).attempts)?(retry(r).attempts as unknown[]).map(object):[];
const stages=['retry-classify','retry-backoff','retry-budget','retry-handoff','retry-challenge'];
export async function runRetryChecks(lesson:ProjectLesson,current:Pick<ProjectCheckSource,'project'|'revision'>,options:CheckOptions={}){
 current={...current,project:structuredClone(current.project)};
 const stage=stages.indexOf(lesson.check),checks:BehaviorCheck[]=[];let conversation:ConversationSnapshot|undefined;let database=emptyTaskDatabase(),ledger=emptyReportLedger(),effects=0,deliveries=0,writes=0,now=1000;
 const locks=new Set<string>();const store=new TaskStore({async transact(change){const draft=structuredClone(database),value=change(draft);database=draft;return structuredClone(value);},async lock(key){if(locks.has(key))return null;locks.add(key);return()=>{locks.delete(key);};}},()=>now);
 const reports=new ReportStore({async transact(change){const draft=structuredClone(ledger),value=change(draft);ledger=draft;return structuredClone(value);}},async()=>{effects++;return{status:'unknown',message:'课程确认丢失夹具，需人工核对'};},()=>now);
 const add=(id:string,label:string,input:unknown,verify:(r:SandboxResult)=>boolean,scenario:ProjectScenario='normal',extra:Partial<BehaviorCheck>={})=>checks.push({id,label,input,scenario,data:salesQueryCheckData,...extra,verify:r=>({passed:verify(r),evidence:`${r.status}；模型 ${count(r,'model-request')} 次，等待 ${count(r,'wait-start')} 次，工具 ${count(r,'tool-call')} 次；交付调用累计 ${deliveries}，效果 ${effects}；${r.error??String(retry(r).status??task(r).position)}`})});
 const start=(id:string)=>add('start-'+id,'保存独立实验任务 '+id,{action:'task-start',id,question:'2026-10华东线上销售额'},r=>task(r).position==='query'&&count(r,'model-request')===0);
 const resume=(id:string)=>({action:'task-resume',id,steps:1});
 start('permission');add('permission','权限错误一次停止，保留结构化首错',resume('permission'),r=>retry(r).status==='handoff'&&object(object(retry(r).handoff).firstError).code==='permission'&&count(r,'model-request')===1&&count(r,'wait-start')===0,'retry-permission');
 start('normal');add('normal-query','变化数据仍实际查询，保存 1000 分与 a/b 来源',resume('normal'),r=>task(r).position==='report'&&object((task(r).facts as unknown[])?.[0]).amountCents===1000&&count(r,'tool-call')===1);
 if(stage>=1){
  start('network');add('three','网络错误第三次后停止，没有第四次请求',resume('network'),r=>retry(r).status==='handoff'&&attempts(r).length===3&&count(r,'model-request')===3&&count(r,'wait-start')===2,'retry-network');
  add('repeat','新运行保留原失败次数，不重启已交接链',resume('network'),r=>retry(r).status==='handoff'&&attempts(r).length===3&&count(r,'model-request')===0);
  start('wait');add('actual-wait','建议的 1150 ms 等待真实发生，不截短成一秒',resume('wait'),r=>retry(r).status==='handoff'&&count(r,'model-request')===3&&(r.events??[]).filter(e=>e.kind==='wait-end').every(e=>(e.durationMs??0)>=1150),'retry-wait');
  for(const scenario of ['retry-wait-equal','retry-wait-long','retry-wait-unknown'] as const){start(scenario);add(scenario,'等于/超过余量或未知等待不派发第二次',resume(scenario),r=>retry(r).status==='handoff'&&count(r,'model-request')===1&&count(r,'wait-start')===0,scenario);}
 }
 if(stage>=2){
  add('compose','下一运行只写报告，并累计之前的请求和执行时间',resume('normal'),r=>task(r).position==='approval'&&count(r,'tool-call')===0&&count(r,'model-request')===1&&object(retry(r).used).maxRequests===3&&Number(object(retry(r).used).timeMs)>0&&Number(object(retry(r).used).timeMs)<12000);
  add('missing-ledger','恢复缺失重试记录时拒绝，不补零或覆盖原记录',resume('normal'),r=>r.status==='failed'&&!!r.error?.includes('task_invalid')&&count(r,'model-request')===0&&writes===0,'normal',{expectedStatus:'failed'});
  start('stop');add('stop','实际等待中停止，没有后续业务派发',resume('stop'),r=>r.status==='stopped'&&count(r,'model-request')===1,'retry-wait',{stopAfterEvent:'wait-start',expectedStatus:'stopped'});
  add('recover-stop','新沙箱读取 running，仅保存人工交接',resume('stop'),r=>retry(r).status==='handoff'&&object(retry(r).handoff).costUncertain===true&&attempts(r).length===1&&count(r,'model-request')===0&&count(r,'wait-start')===0);
 }
 if(stage>=3){
  start('facts');add('partial','末次模型断线仍保留原问题、全部尝试和核验事实',resume('facts'),r=>{const fact=object((retry(r).facts as unknown[])?.[0]);return retry(r).status==='handoff'&&fact.amountCents===1000&&fact.dataset==='query-check-v2'&&JSON.stringify(fact.rowIds)==='["a","b"]'&&object(retry(r).handoff).question==='2026-10华东线上销售额'&&attempts(r).length===4;},'retry-final-network');
  add('pending','使用已保存正文登记具体审批',resume('normal'),r=>task(r).position==='approval'&&object(task(r).approval).status==='pending'&&count(r,'model-request')===0);
  add('approve','人工批准只推进到交付位置',resume('normal'),r=>task(r).position==='delivery'&&count(r,'model-request')===0);
  add('unknown-effect','确认丢失进入人工交接并保留影响身份',resume('normal'),r=>task(r).position==='needs-review'&&retry(r).status==='handoff'&&effects===1&&deliveries===1&&object((object(retry(r).handoff).effects as unknown[])?.[0]).status==='unknown');
  add('repeat-effect','再次恢复不调用交付，也不重查或重写',resume('normal'),r=>retry(r).status==='handoff'&&effects===1&&deliveries===1&&count(r,'model-request')===0&&count(r,'tool-call')===0);
 }
 if(stage===4){
  const currentFact=(r:SandboxResult)=>object((object(r.value).facts as unknown[])?.[0]);
  add('cumulative-chat','重试阶段保留实际 MCP 查询及配对会话','2026-10华东线上销售额',r=>currentFact(r).amountCents===1000&&!!r.conversation&&count(r,'mcp-message')>0);
  add('cumulative-followup','普通追问重新查询上月线上来源','那上个月呢',r=>currentFact(r).amountCents===800&&JSON.stringify(currentFact(r).rowIds)==='["f"]'&&count(r,'mcp-message')>0);
  add('repair-start','修复任务仍先保存意图',{action:'task-start',id:'r',question:'分析2026-10华东线上销售额'},r=>task(r).position==='query'&&count(r,'model-request')===0);
  add('repair-query','有效修复推进任务，账本保留首错与两次分析',resume('r'),r=>task(r).position==='report'&&retry(r).status==='ready'&&object(retry(r).firstError).code==='analysis_validation'&&object(retry(r).used).maxAnalysisAttempts===2&&count(r,'analysis-result')===2,'normal',{data:{dataset:'repair-check',rows:[{...salesQueryCheckData.rows[0],quantity:4}]}});
  add('repair-compose','新运行复用已核修复事实，不重复分析',resume('r'),r=>task(r).position==='approval'&&object(retry(r).used).maxAnalysisAttempts===2&&count(r,'analysis-start')===0&&count(r,'model-request')===1);
 }
 const underlying=options.execute??(async(request:SandboxRequest,execution?:ExecutionOptions)=>{const {executeSandbox}=await import('../execution/sandbox');const {simulateProjectModel}=await import('../execution/project-simulation');return executeSandbox(request,{...execution,simulatedModel:(input,context)=>simulateProjectModel(input,context,request.scenario)});});
 return runExerciseChecks({version:lesson.version,checksVersion:lesson.checksVersion,budget:projectModelBudget,checks},{...current,lessonId:lesson.id,lessonVersion:lesson.version,stage:lesson.stage},{...options,execute:async(request,execution)=>{
  const id=request.runId?.split(':').at(-1);if(id==='compose')now+=86400000;
  if(id==='approve'){const record=(await reports.list())[0];if(record)await reports.review(record.state.subject.reportId,record.binding,'approved');}
  writes=0;const report=reports.handler(current.project),delegate=store.handler(current.project,{mode:'simulated',model:null,configured:true});
  const handler:NonNullable<ExecutionOptions['task']>=async(operation,args)=>{if(operation==='save')writes++;const value=await delegate(operation,args);if(id==='missing-ledger'&&operation==='load'&&value){const copy=structuredClone(value) as {state:Record<string,unknown>};delete copy.state.retry;return copy;}return value;};handler.close=delegate.close;
  const result=await underlying({...request,conversation:id==='cumulative-chat'?{id:'retry-check',revision:0,state:null}:id==='cumulative-followup'?conversation:undefined},{...execution,task:handler,report:async(operation,args)=>{if(operation==='deliver')deliveries++;return report(operation,args);}});
  if(id==='cumulative-chat')conversation=result.conversation;
  return result;
 }});
}
