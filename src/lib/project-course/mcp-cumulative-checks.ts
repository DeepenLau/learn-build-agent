import { runExerciseChecks, sameValue, type BehaviorCheck, type CheckOptions, type ProjectCheckSource } from '../execution/check';
import type { ConversationSnapshot, ExecutionOptions, SandboxRequest, SandboxResult } from '../execution/types';
import type { ProjectLesson } from './guide';
import { mcpCheckPlan } from './mcp-checks';
import { projectCheckPlan } from './check-cases';
import { PreferenceStore, emptyPreferenceDatabase } from './preference-store';
import { TaskStore, emptyTaskDatabase } from './task-store';

const object=(value:unknown):Record<string,unknown>=>value!==null&&typeof value==='object'?value as Record<string,unknown>:{};
const task=(result:SandboxResult)=>object(object(result.value).task);
const fact=(result:SandboxResult)=>object((object(result.value).facts as unknown[])?.[0]);
const hasQuery=(result:SandboxResult,amount:number)=>result.events?.some(event=>event.kind==='tool-result'&&object(event.output).amountCents===amount)===true;
const usesMcp=(result:SandboxResult)=>result.events?.some(event=>event.kind==='mcp-message')===true;
const requests=(result:SandboxResult)=>result.events?.filter(event=>event.kind==='model-request')??[];

export function runMcpCumulativeChecks(lesson:ProjectLesson,current:Pick<ProjectCheckSource,'project'|'revision'>,options:CheckOptions={}){
 const base=projectCheckPlan(lesson),sample=mcpCheckPlan({...lesson,check:'mcp-query'}).checks[0].data;
 const data=lesson.check==='repair-challenge'?{...object(sample),rows:(object(sample).rows as unknown[]).map(row=>({...object(row),quantity:4}))}:sample;
 let conversation:ConversationSnapshot|undefined,analysisConversation:ConversationSnapshot|undefined,database=emptyTaskDatabase();
 let memories=emptyPreferenceDatabase();
 const preferences=new PreferenceStore({async transact(change){const next=structuredClone(memories),value=change(next);memories=next;return structuredClone(value);}},()=>1000);
 const tasks=new TaskStore({async transact(change){const next=structuredClone(database),value=change(next);database=next;return structuredClone(value);},async lock(){return()=>{};}},()=>1000);
 const check=(id:string,label:string,input:unknown,verify:(result:SandboxResult)=>boolean):BehaviorCheck=>({id,label,input,data,verify:result=>({passed:verify(result),evidence:`${result.status}；${result.error??JSON.stringify(result.value)}`})});
 const checks:BehaviorCheck[]=[...base.checks,
  check('cumulative-chat','MCP 查询仍写入可追问的配对历史','2026-10华东线上销售额',result=>fact(result).amountCents===7100&&hasQuery(result,7100)&&!!result.conversation),
  check('cumulative-followup','保留前一轮条件，实际查询上月来源','那上个月呢',result=>fact(result).amountCents===50000&&sameValue(fact(result).rowIds,['mcp-old'])&&hasQuery(result,50000)),
  check('cumulative-preview','显式报告沿用当前查询及实际模型正文',{action:'preview-report',question:'2026-10华东线上销售额'},result=>typeof object(object(result.value).report).body==='string'&&object((object(object(result.value).report).facts as unknown[])?.[0]).amountCents===7100&&hasQuery(result,7100)&&JSON.stringify(requests(result).at(-1)?.input).includes('compose-report')),
  check('cumulative-observation','显式观察仍先查询选中服务，再保存带来源事实',{action:'remember-observation',id:'mcp-observation',question:'2026-10华东线上销售额',keywords:['销售'],explicit:true,reusable:true,ttlMs:60000},result=>object(object(result.value).memory).status==='stored'&&hasQuery(result,7100)&&object(object(object(result.value).memory).entry).kind==='observation'),
  check('cumulative-task-start','任务先保存原追问范围，无模型或连接',{action:'task-start',id:'mcp-cumulative',question:'那上个月呢'},result=>task(result).position==='query'&&!usesMcp(result)&&requests(result).length===0&&!!database.projects[current.project.id]?.['mcp-cumulative']),
  check('cumulative-task-query','新运行从任务保存范围实际查询，不借用当前会话',{action:'task-resume',id:'mcp-cumulative',steps:1},result=>task(result).position==='report'&&object((task(result).facts as unknown[])?.[0]).amountCents===50000&&hasQuery(result,50000)&&result.conversation===undefined),
  check('cumulative-task-compose','恢复已核事实只写正文，不重连或重查',{action:'task-resume',id:'mcp-cumulative',steps:1},result=>task(result).position==='approval'&&object((task(result).facts as unknown[])?.[0]).amountCents===50000&&!usesMcp(result)&&requests(result).length===1&&!result.events?.some(event=>event.kind==='tool-call')),
 ];
 if(['analysis-challenge','repair-challenge'].includes(lesson.check)){
  checks.push(check('cumulative-analysis','原会话追问实际生成并校验新的分析产物','那上个月也分析并生成JSON产物',result=>fact(result).kind==='regions'&&fact(result).amountCents===50000&&sameValue(fact(result).rowIds,['mcp-old'])&&result.events?.some(event=>event.kind==='analysis-result'&&object(event.output).status==='completed')===true));
  checks.push(check('cumulative-analysis-next','分析轮进入摘要后仍可理解范围并重新查询','那同月线上销售额',result=>fact(result).amountCents===50000&&hasQuery(result,50000)));
 }
 if(lesson.check==='repair-challenge'){
  const question='分析2026-10华东线上销售额并修复错误';
  checks.push(check('cumulative-repair-report','保留首次错误，真实修复后可写已核报告',{action:'preview-report',question},result=>object((object(object(result.value).report).facts as unknown[])?.[0]).quantity===4&&result.events?.filter(event=>event.kind==='analysis-result').length===2&&result.events?.some(event=>event.kind==='tool-result'&&object(event.output).code==='analysis_validation')===true));
  checks.push(check('cumulative-repair-start','为分析任务先保存独立起点',{action:'task-start',id:'repair-cumulative',question},result=>task(result).position==='query'&&requests(result).length===0));
  checks.push(check('cumulative-repair-task','已核修复推进任务而非因历史首错永远阻断',{action:'task-resume',id:'repair-cumulative',steps:1},result=>task(result).position==='report'&&object((task(result).facts as unknown[])?.[0]).quantity===4&&result.events?.filter(event=>event.kind==='analysis-result').length===2));
  checks.push(check('cumulative-repair-compose','新运行复用已核事实，不重复分析或修复',{action:'task-resume',id:'repair-cumulative',steps:1},result=>task(result).position==='approval'&&requests(result).length===1&&!usesMcp(result)&&!result.events?.some(event=>event.kind==='analysis-result'||event.kind==='tool-call')));
 }
 const execute=options.execute??(async(request:SandboxRequest,execution:ExecutionOptions={})=>{const {executeSandbox}=await import('../execution/sandbox');const {simulateProjectModel}=await import('../execution/project-simulation');return executeSandbox(request,{...execution,simulatedModel:(input,context)=>simulateProjectModel(input,context,request.scenario)});});
 return runExerciseChecks({...base,checks},{...current,lessonId:lesson.id,lessonVersion:lesson.version,stage:lesson.stage},{...options,execute:async(request,execution)=>{
  const id=request.runId?.split(':').at(-1);
  const selected=id==='cumulative-chat'?{id:'mcp-original',revision:0,state:null}:id==='cumulative-followup'||id==='cumulative-task-start'||id==='cumulative-analysis'?conversation:id==='cumulative-analysis-next'?analysisConversation:id==='cumulative-task-query'?{id:'other-current-conversation',revision:0,state:null}:undefined;
  const result=await execute({...request,conversation:selected},{...execution,preference:preferences.handler(current.project.id,'mcp-check-session'),task:tasks.handler(current.project,{mode:'simulated',model:null,configured:true})});
  if(id==='cumulative-chat')conversation=result.conversation;
  if(id==='cumulative-analysis')analysisConversation=result.conversation;
  return result;
 }});
}
