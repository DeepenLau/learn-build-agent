import {runExerciseChecks,type BehaviorCheck,type CheckOptions,type ProjectCheckSource} from '../execution/check';
import type {ExecutionOptions,ProjectScenario,SandboxRequest,SandboxResult} from '../execution/types';
import type {ProjectLesson} from './guide';
import {projectModelBudget} from '../models/project';
import {PreferenceStore,emptyPreferenceDatabase} from './preference-store';
import {TaskStore,emptyTaskDatabase} from './task-store';
import {ReportStore,emptyReportLedger} from './report-store';
const object=(v:unknown):Record<string,unknown>=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:{};
const list=(v:unknown)=>Array.isArray(v)?v.map(object):[];
const value=(r:SandboxResult)=>object(r.value),task=(r:SandboxResult)=>object(value(r).task),circuit=(r:SandboxResult)=>object(value(r).circuit);
const count=(r:SandboxResult,kind:string,label?:string)=>r.events?.filter(e=>e.kind===kind&&(!label||e.label===label)).length??0;
const calls=(r:SandboxResult)=>r.events?.filter(e=>{const v=object(e.output);return e.kind==='mcp-message'&&v.direction==='sent'&&object(v.message).method==='tools/call';}).length??0;
const modeledReport=(r:SandboxResult,report:Record<string,unknown>)=>r.events?.some(event=>{if(event.kind!=='model-response')return false;try{const output=JSON.parse(String(object(event.output).output_text));return output.body===report.body&&output.title===report.title&&typeof output.body==='string'&&output.body.length>0;}catch{return false;}})??false;
const quiet=(r:SandboxResult)=>count(r,'model-request')===0&&count(r,'mcp-message')===0&&count(r,'tool-call')===0;
const query={month:'2026-10',region:'华东',channel:'online'};
const before={...query,month:'2026-09'},probe={...query,region:'华南'},parallelProbe={...query,channel:'offline'},after={...probe,month:'2026-09'};
export const circuitCheckData={dataset:'circuit-check-v2',rows:[
 {id:'east-a',month:'2026-10',region:'华东',channel:'online',product:'A',amountCents:700,quantity:2},
 {id:'east-b',month:'2026-10',region:'华东',channel:'online',product:'B',amountCents:300,quantity:1},
 {id:'south-a',month:'2026-10',region:'华南',channel:'online',product:'C',amountCents:900,quantity:1},
 {id:'exclude-offline',month:'2026-10',region:'华东',channel:'offline',product:'A',amountCents:8700,quantity:4},
]};
const lab=(steps:unknown[])=>'熔断实验 '+JSON.stringify({steps});
const stages=['circuit-open','circuit-probe','circuit-fallback','circuit-partial','circuit-challenge'];
export async function runCircuitChecks(lesson:ProjectLesson,current:Pick<ProjectCheckSource,'project'|'revision'>,options:CheckOptions={}){
 current={...current,project:structuredClone(current.project)};const stage=stages.indexOf(lesson.check),checks:BehaviorCheck[]=[];
 let memories=emptyPreferenceDatabase();const preferences=new PreferenceStore({async transact(change){const next=structuredClone(memories),value=change(next);memories=next;return structuredClone(value);}});
 let database=emptyTaskDatabase(),ledger=emptyReportLedger(),effects=0,writes=0;const locks=new Set<string>();
 const tasks=new TaskStore({async transact(change){const next=structuredClone(database),result=change(next);database=next;return structuredClone(result);},async lock(key){if(locks.has(key))return null;locks.add(key);return()=>{locks.delete(key);};}});
 const reports=new ReportStore({async transact(change){const next=structuredClone(ledger),result=change(next);ledger=next;return structuredClone(result);}},async()=>{effects++;return{status:'confirmed',message:'课程检查确认一次本地效果'};});
 const sources={primary:circuitCheckData,backup:circuitCheckData},partial={primary:circuitCheckData,backup:null};
 const add=(id:string,label:string,input:unknown,verify:(r:SandboxResult)=>boolean,scenario:ProjectScenario='normal',extra:Partial<BehaviorCheck>={})=>checks.push({id,label,input,data:sources,scenario,...extra,verify:r=>({passed:verify(r),evidence:`${r.status}；主服务调用 ${calls(r)}，备用调用 ${count(r,'tool-call','query_sales_backup')}，模型 ${count(r,'model-request')}，效果 ${effects}；${r.error??String(circuit(r).phase??task(r).position??'已返回')}`})});
 add('normal','当前主服务实际查询变化数据并由模型写完整报告',{action:'preview-report',question:'2026-10华东线上销售额'},r=>{const report=object(value(r).report),fact=list(report.facts)[0];return report.completeness==='complete'&&list(report.missing).length===0&&fact?.amountCents===1000&&fact.dataset==='circuit-check-v2'&&fact.unit==='分'&&JSON.stringify(fact.filters)===JSON.stringify(query)&&JSON.stringify([...(fact.rowIds as string[]??[])].sort())==='["east-a","east-b"]'&&calls(r)>0&&modeledReport(r,report);});
 add('opens','两次真实暂时故障后打开，第三次不再调用主服务',lab([{query},{query:before},{query:probe}]),r=>circuit(r).phase==='open'&&circuit(r).consecutiveFailures===2&&calls(r)===2&&list(value(r).receipts).length===3,'mcp-circuit-down',{data:{primary:circuitCheckData,backup:null}});
 add('permission','权限拒绝不计暂时故障，也不转向镜像',lab([{query:{month:'2026-11'}}]),r=>circuit(r).consecutiveFailures===0&&calls(r)<=1&&count(r,'tool-call','query_sales_backup')===0&&object(list(value(r).receipts)[0]?.result).code==='mcp_permission','mcp-circuit-down');
 add('protocol','协议错误保留原类别，不触发替代',lab([{query}]),r=>circuit(r).consecutiveFailures===0&&calls(r)===1&&count(r,'tool-call','query_sales_backup')===0&&object(list(value(r).receipts)[0]?.result).code==='mcp_protocol','mcp-protocol-error');
 if(stage>=1){
  add('recovers','真实冷却后并发只放一个探测，成功才恢复',lab([{query},{query:before},{waitMs:650},{parallel:[probe,parallelProbe]}]),r=>circuit(r).phase==='closed'&&circuit(r).probes===1&&calls(r)===3&&list(circuit(r).observations).filter(o=>o.route==='probe'&&o.ok===true).length===1,'mcp-circuit-recover',{data:{primary:circuitCheckData,backup:null}});
  add('healthy-after-probe','独立实验在探测后实际读取新的健康范围',lab([{query},{query:before},{waitMs:650},{query:probe},{query:after}]),r=>circuit(r).phase==='closed'&&circuit(r).probes===1&&calls(r)===4,'mcp-circuit-recover',{data:{primary:circuitCheckData,backup:null}});
  add('remains-open','失败探测继续暂停，再等一次也不重领探测额度',lab([{query},{query:before},{waitMs:650},{query:probe},{waitMs:650},{query:after}]),r=>circuit(r).phase==='open'&&circuit(r).probes===1&&calls(r)===3&&list(circuit(r).observations).filter(o=>o.route==='probe'&&o.ok===false).length===1,'mcp-circuit-down',{data:{primary:circuitCheckData,backup:null}});
 }
 if(stage>=2){
  add('mirror','等价镜像真实执行，返回完整金额、来源与条件',lab([{query}]),r=>{const f=list(value(r).facts)[0];return count(r,'tool-call','query_sales_backup')===1&&f?.amountCents===1000&&f.dataset==='circuit-check-v2'&&f.unit==='分'&&JSON.stringify([...(f.rowIds as string[]??[])].sort())==='["east-a","east-b"]'&&JSON.stringify(f.filters)===JSON.stringify(query);},'mcp-circuit-down');
  for(const [id,backup]of [['wrong-version',{...circuitCheckData,dataset:'old-version'}],['wrong-ids',{...circuitCheckData,rows:circuitCheckData.rows.map(row=>({...row,id:'other-'+row.id}))}],['wrong-amount',{...circuitCheckData,rows:circuitCheckData.rows.map(row=>({...row,amountCents:row.amountCents+1}))}],['no-mirror',null]] as const)add(id,'不等价或不存在的镜像不能冒充事实',lab([{query}]),r=>list(value(r).facts).length===0&&list(value(r).missing).length===1&&['fallback_not_equivalent','fallback_unavailable'].includes(String(object(list(value(r).receipts)[0]?.result).code)),'mcp-circuit-down',{data:{primary:circuitCheckData,backup}});
  const alternate={dataset:'filter-specific-v1',rows:[{id:'scope-row',month:'2026-09',region:'华南',channel:'offline',product:'D',amountCents:1900,quantity:1}]};const alternateQuery={month:'2026-09',region:'华南',channel:'offline'};
  add('other-scope','更换月份、地区与渠道后仍返回当前范围',lab([{query:alternateQuery}]),r=>{const f=list(value(r).facts)[0];return f?.amountCents===1900&&JSON.stringify(f.filters)===JSON.stringify(alternateQuery)&&JSON.stringify(f.rowIds)==='["scope-row"]';},'mcp-circuit-down',{data:{primary:alternate,backup:alternate}});
  const zero={dataset:'zero-circuit-v1',rows:[{...circuitCheckData.rows[0],id:'zero',amountCents:0}]};
  add('zero','金额零仍是找到记录，不能变成空集',lab([{query}]),r=>list(value(r).facts)[0]?.amountCents===0&&list(value(r).facts)[0]?.status==='found','mcp-circuit-down',{data:{primary:zero,backup:zero}});
  const empty={dataset:'empty-circuit-v1',rows:[]};
  add('empty','正常空集保留null金额与空来源，不伪造零金额',lab([{query}]),r=>list(value(r).facts)[0]?.amountCents===null&&list(value(r).facts)[0]?.status==='empty'&&JSON.stringify(list(value(r).facts)[0]?.rowIds)==='[]','mcp-circuit-down',{data:{primary:empty,backup:empty}});
  add('open-denial','服务已打开也不能借镜像读取未授权月份',lab([{query},{query:before},{query:{month:'2026-11'}}]),r=>calls(r)===2&&count(r,'tool-call','query_sales_backup')===2&&object(list(value(r).receipts)[2]?.result).code==='mcp_permission','mcp-circuit-down');
 }
 const start=(id:string,question='2026-10华东和华南线上销售额')=>add('start-'+id,'新建任务先保存，尚不连接MCP',{action:'task-start',id,question},r=>task(r).position==='query'&&quiet(r));
 const resume=(id:string,steps=1)=>({action:'task-resume',id,steps});
 if(stage>=3){
  start('partial');add('partial-query','无可用镜像时分别保存已核事实与缺项',resume('partial'),r=>task(r).position==='partial-report'&&list(task(r).facts)[0]?.amountCents===1000&&list(task(r).facts).length===1&&list(object(task(r).retry).facts).length===1&&list(task(r).missing)[0]?.code==='fallback_unavailable','mcp-circuit-region',{data:partial});
  add('inspect','读取旧状态不连接MCP或调用模型',{action:'task-inspect',id:'partial'},r=>task(r).position==='partial-report'&&quiet(r));
  add('partial-report','模型依据保存事实和缺项写partial报告，无重查',resume('partial'),r=>{const report=object(task(r).report);return task(r).position==='partial'&&object(task(r).retry).status==='handoff'&&report.completeness==='partial'&&list(report.facts)[0]?.amountCents===1000&&list(report.missing)[0]?.code==='fallback_unavailable'&&object(list(report.missing)[0]?.filters).region==='华南'&&task(r).approval===null&&count(r,'mcp-message')===0&&count(r,'model-request')===1;},'normal',{data:{primary:{...circuitCheckData,rows:circuitCheckData.rows.map(row=>({...row,amountCents:9000}))},backup:null}});
  add('partial-repeat','新运行只读回部分交接，不能重新获得额度',resume('partial',2),r=>task(r).position==='partial'&&object(task(r).retry).status==='handoff'&&quiet(r));
  add('partial-request','部分成果不进入完整报告审批',{action:'task-request',id:'partial',requestId:'forbidden',ttlMs:300000},r=>!!r.error?.includes('partial_handoff')&&quiet(r)&&effects===0,'normal',{expectedStatus:'failed'});
  start('mirror-budget');add('mirror-budget','不等价镜像核验耗尽查询额度时保留事实并交接',resume('mirror-budget'),r=>task(r).position==='query'&&object(task(r).retry).status==='handoff'&&list(object(task(r).retry).facts).length===1&&object(object(task(r).retry).firstError).code==='fallback_not_equivalent'&&task(r).report===null&&task(r).approval===null&&count(r,'model-request')===1,'mcp-circuit-region',{data:{primary:circuitCheckData,backup:{...circuitCheckData,dataset:'not-current-version'}}});
  add('mirror-budget-repeat','重新继续不把预算交接冒充部分报告，也不重开额度',resume('mirror-budget',2),r=>task(r).position==='query'&&object(task(r).retry).status==='handoff'&&task(r).report===null&&quiet(r));
  for(const scene of ['circuit-report-omit-missing','circuit-report-false-complete'] as const){const id=scene==='circuit-report-omit-missing'?'omit':'false-complete';start(id);add('query-'+id,'准备有一项缺失的真实查询',resume(id),r=>task(r).position==='partial-report','mcp-circuit-region',{data:partial});add(id,'模型漏缺项或伪称完整时，不保存为报告',resume(id),r=>task(r).report===null&&object(task(r).retry).status==='handoff'&&String(object(object(task(r).retry).handoff).reason).includes(scene==='circuit-report-omit-missing'?'report_missing':'report_completeness'),'normal',{scenario:scene});}
  start('complete','2026-10华东线上销售额');add('complete-query','完整查询仍走当前主服务',resume('complete'),r=>task(r).position==='report'&&calls(r)===1);add('complete-report','完整事实仍生成complete报告',resume('complete'),r=>task(r).position==='approval'&&object(task(r).report).completeness==='complete'&&count(r,'mcp-message')===0);add('pending','已存报告进入原可信审批，无新查询',resume('complete'),r=>object(task(r).approval).status==='pending'&&quiet(r));add('deliver','明确批准后仍只交付一次本地效果',resume('complete',2),r=>task(r).position==='complete'&&effects===1&&quiet(r));add('repeat-delivery','已确认效果恢复后复用原回执',resume('complete',2),r=>task(r).position==='complete'&&effects===1&&quiet(r));
 }
 if(stage>=4){
  add('stop-wait','实际冷却等待中停止，不继续探测',lab([{query},{query:before},{waitMs:650},{query:probe}]),r=>r.status==='stopped'&&calls(r)===2,'mcp-circuit-down',{expectedStatus:'stopped',stopAfterEvent:'wait-start',data:{primary:circuitCheckData,backup:null}});
  start('stop-task');add('stop-task','实际连接中停止，保留running意图',resume('stop-task'),r=>r.status==='stopped','mcp-circuit-down',{expectedStatus:'stopped',stopAfterEvent:'mcp-message'});add('recover-stop','新运行把未结算链交接，不重连或探测',resume('stop-task'),r=>object(task(r).retry).status==='handoff'&&object(object(task(r).retry).handoff).costUncertain===true&&quiet(r));
  add('missing-state','缺失熔断记录时拒绝恢复，不补零',{action:'task-inspect',id:'partial'},r=>!!r.error?.includes('task_invalid')&&quiet(r)&&writes===0,'normal',{expectedStatus:'failed'});
  start('budget');add('budget-facts','镜像读取消耗额度后保留事实，预留收尾与保存',resume('budget'),r=>object(task(r).retry).status==='handoff'&&list(object(task(r).retry).facts).length===2&&count(r,'model-request')===1,'mcp-circuit-down');add('budget-repeat','预算交接不因新运行而重新领取',resume('budget'),r=>object(task(r).retry).status==='handoff'&&quiet(r));
 }
 const underlying=options.execute??(async(request:SandboxRequest,execution?:ExecutionOptions)=>{const {executeSandbox}=await import('../execution/sandbox');const {simulateProjectModel}=await import('../execution/project-simulation');return executeSandbox(request,{...execution,simulatedModel:(input,context)=>simulateProjectModel(input,context,request.scenario)});});
 return runExerciseChecks({version:lesson.version,checksVersion:lesson.checksVersion,budget:projectModelBudget,checks},{...current,lessonId:lesson.id,lessonVersion:lesson.version,stage:lesson.stage},{...options,execute:async(request,execution)=>{
  writes=0;const id=request.runId?.split(':').at(-1);if(id==='deliver'){const record=(await reports.list()).find(r=>r.state.subject.reportId==='complete-report');if(record)await reports.review(record.state.subject.reportId,record.binding,'approved');}
  const original=tasks.handler(current.project,{mode:'simulated',model:null,configured:true});const taskHandler:NonNullable<ExecutionOptions['task']>=async(operation,args)=>{if(operation==='save')writes++;const result=await original(operation,args);if(operation==='load'&&result&&id==='missing-state'){const copy=structuredClone(result) as {state:Record<string,unknown>};delete copy.state.circuit;return copy;}return result;};taskHandler.close=original.close;
  return underlying(request,{...execution,onEvent:event=>{if(id==='stop-wait'&&event.kind==='wait-start'&&object(event.input).ms!==650)return;execution?.onEvent?.(event);},task:taskHandler,preference:preferences.handler(current.project.id,'circuit-check'),report:reports.handler(current.project)});
 }});
}
