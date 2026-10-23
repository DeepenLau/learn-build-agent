import {runExerciseChecks,sameValue,type BehaviorCheck,type CheckOptions,type ProjectCheckSource} from '../execution/check';
import type {ConversationSnapshot,ExecutionOptions,ModelRequest,SandboxRequest,SandboxResult} from '../execution/types';
import type {ProjectLesson} from './guide';
import {TaskStore,emptyTaskDatabase} from './task-store';
import type {TaskHandler} from './task-types';
import {ReportStore,emptyReportLedger,reportIdentity,type ReportDecision} from './report-store';
import {salesQueryCheckData} from './sales-query-checks';
const object=(value:unknown):Record<string,unknown>=>value!==null&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};
const task=(result:SandboxResult)=>object(object(result.value).task);
const requests=(result:SandboxResult)=>result.events?.filter(event=>event.kind==='model-request').map(event=>event.input as ModelRequest)??[];
const facts=(result:SandboxResult)=>Array.isArray(task(result).facts)?(task(result).facts as unknown[]).map(object):[];
const stages=['task-order','task-json','task-checkpoint','task-resume','task-approval','task-challenge'];
export async function runTaskChecks(lesson:ProjectLesson,current:Pick<ProjectCheckSource,'project'|'revision'>,options:CheckOptions={}){
 current={...current,project:structuredClone(current.project)};
 const stage=stages.indexOf(lesson.check),checks:BehaviorCheck[]=[];let originalContext:ConversationSnapshot|undefined,otherContext:ConversationSnapshot|undefined;let database=emptyTaskDatabase(),ledger=emptyReportLedger(),now=1000,saves=0,deliveries=0,effects=0,effectMode:'confirmed'|'unknown'='confirmed';
 const leases=new Set<string>(),store=new TaskStore({async transact(change){const draft=structuredClone(database),value=change(draft);database=draft;return structuredClone(value);},async lock(key){if(leases.has(key))return null;leases.add(key);return()=>{leases.delete(key);};}},()=>now);
 const reports=new ReportStore({async transact(change){const draft=structuredClone(ledger),value=change(draft);ledger=draft;return structuredClone(value);}},async()=>{effects++;return {status:effectMode,message:effectMode==='unknown'?'已派发但确认丢失，请人工核对':'课程本地交付夹具已确认'};},()=>now);
 const entry=(id='query-task')=>database.projects[current.project.id]?.[id];
 const pass=(id:string,label:string,input:unknown,test:(result:SandboxResult)=>boolean,data:unknown=salesQueryCheckData)=>checks.push({id,label,input,data,verify:result=>({passed:test(result),evidence:`${result.status}；保存 ${saves} 次；交付调用 ${deliveries} 次；累计文件效果 ${effects} 次；${result.error??JSON.stringify(result.value)}`})});
 const fail=(id:string,label:string,input:unknown,code:string)=>checks.push({id,label,input,expectedStatus:'failed',data:salesQueryCheckData,verify:result=>({passed:!!result.error?.includes(code)&&requests(result).length===0&&saves===0&&deliveries===0,evidence:result.error??JSON.stringify(result.value)})});
 const start=(id:string)=>({action:'task-start',id,question:'2026-10华东线上销售额'}),resume=(id='query-task',steps=1)=>({action:'task-resume',id,steps}),inspect=(id='query-task')=>({action:'task-inspect',id});
 if(stage<2){
  pass('ordered','先查询再写模型报告，有限循环停在待审批',start('in-memory'),result=>task(result).position==='approval'&&facts(result)[0]?.amountCents===1000&&object(task(result).report).body!==undefined&&requests(result).length===3&&result.events!.filter(event=>event.kind==='tool-call').length===1&&JSON.stringify(requests(result).at(-1)?.input).includes('compose-report')&&saves===0);
  pass('failed-query','查询失败转入 blocked，不生成缺事实报告',start('incomplete'),result=>task(result).position==='blocked'&&task(result).report===null&&!requests(result).some(request=>JSON.stringify(request.input).includes('compose-report'))&&saves===0,{...salesQueryCheckData,failRegion:'华东'});
 }
 const fixtureFact={status:'found',amountCents:1000,rowIds:['a','b'],filters:{month:'2026-10',region:'华东',channel:'online'},dataset:'query-check-v2',unit:'分'};
 const contractFixture={schema:1,id:'serializable',project:await reportIdentity(current.project),runtime:{mode:'simulated',model:null},question:'2026-10华东线上销售额',createdAt:1000,updatedAt:1000,position:'approval',facts:[fixtureFact],report:{title:'结构夹具',body:'这份输入用于验证已保存事实的一致性。',facts:[structuredClone(fixtureFact)]},approval:null};
 if(stage===1){
  pass('json-snapshot','序列化保留工程、模式、事实与位置，尚未冒充持久保存',start('serializable'),result=>{let decoded:unknown;try{decoded=JSON.parse(String(object(result.value).json));}catch{return false;}return sameValue(decoded,task(result))&&task(result).schema===1&&object(task(result).project).version===current.project.version&&object(task(result).runtime).mode==='simulated'&&typeof object(result.value).json==='string'&&object(result.value).persisted===false&&saves===0;});
  // Explicit JSON fixtures are captured with the plan; actual model output was checked above.
  for(const [id,label]of [['json-roundtrip','把实际 JSON 读回同一事实'],['json-version','错误结构版本被拒绝'],['json-position','位置与事实矛盾被拒绝'],['json-resource','密钥或临时资源字段不进入检查点'],['json-report','报告事实与保存事实矛盾被拒绝']] as const){
   const bad=id!=='json-roundtrip',value:Record<string,unknown>=structuredClone(contractFixture);if(id==='json-version')value.schema=2;if(id==='json-position')value.position='query';if(id==='json-resource')value.apiKey='fixture-secret';if(id==='json-report')object((object(value.report).facts as unknown[])[0]).amountCents=9999;
   checks.push({id,label,input:{action:'task-validate',json:JSON.stringify(value)},...(bad?{expectedStatus:'failed' as const}:{}),verify:result=>({passed:bad?!!result.error?.includes('task_invalid')&&requests(result).length===0:task(result).id==='serializable'&&facts(result)[0]?.amountCents===1000,evidence:result.error??JSON.stringify(result.value)})});
  }
  fail('json-text','坏 JSON 在字段校验前被拒绝',{action:'task-validate',json:'{'},'task_json');
 }
 if(stage>=2){
  pass('start','先保存 query 检查点，再允许任务继续',start('query-task'),result=>task(result).position==='query'&&entry()?.revision===1&&saves===1&&requests(result).length===0);
  pass('query','实际查询后保存事实与下一执行位置',resume(),result=>task(result).position==='report'&&entry()?.revision===2&&object(entry()?.state).position==='report'&&facts(result)[0]?.amountCents===1000&&JSON.stringify([...(facts(result)[0]?.rowIds as string[]??[])].sort())==='["a","b"]'&&saves===1);
  pass('fresh-read','新运行读取同一检查点，不重新查询',inspect(),result=>task(result).position==='report'&&facts(result)[0]?.amountCents===1000&&saves===0&&requests(result).length===0);
  if(stage>=3){
   for(const [id,label]of [['bad-version','旧结构版本拒绝恢复'],['missing-field','缺少必要字段拒绝恢复'],['bad-position','执行位置与事实矛盾拒绝恢复'],['bad-id','记录身份与读取目标不符被拒绝']] as const)fail(id,label,inspect(),'task_invalid');
   fail('changed-source','源码改变后要求回对应代码检查点或新任务',inspect(),'task_source_changed');
   pass('real-inspect','真实任务缺配置时仍能查看旧事实',inspect(),result=>object(task(result).runtime).mode==='real'&&facts(result)[0]?.amountCents===1000&&requests(result).length===0&&saves===0);
   fail('real-block','真实任务不能静默改用模拟继续',resume(),'task_configuration');
  }
  const changed={...salesQueryCheckData,rows:salesQueryCheckData.rows.map(row=>({...row,amountCents:9000}))};
  pass('compose-only','恢复只生成缺失报告，保留原已核事实与来源',resume(),result=>task(result).position==='approval'&&facts(result)[0]?.amountCents===1000&&object(task(result).report).body!==undefined&&requests(result).length===1&&result.events!.filter(event=>event.kind==='tool-call').length===0&&saves===1,changed);
  pass('report-read','新运行读回同一报告与事实',inspect(),result=>task(result).position==='approval'&&object(task(result).report).body!==undefined&&requests(result).length===0&&saves===0);
  if(stage>=3)fail('save-error','保存失败不返回可恢复成功',{...start('save-error')},'task_write_failed');
 }
 if(stage>=4){
  pass('pending','把已生成报告登记到原审批账本，期限不重置',resume(),result=>object(task(result).approval).status==='pending'&&object(task(result).approval).expiresAt===301000&&requests(result).length===0&&effects===0);
  pass('reject','恢复时保留拒绝决定，不交付',resume(),result=>object(task(result).approval).status==='rejected'&&deliveries===0&&effects===0);
  const renewal=(requestId:string)=>({action:'task-request',id:'query-task',requestId,ttlMs:60000});
  pass('renew-rejected','新审批请求保持原报告，清除旧批准',renewal('after-reject'),result=>object(task(result).approval).status==='pending'&&requests(result).length===0&&effects===0);
  pass('approve','当前可信批准推进到 delivery，尚未写文件',resume(),result=>task(result).position==='delivery'&&object(task(result).approval).status==='approved'&&deliveries===0);
  pass('revoke','恢复前撤销会阻止尚未执行的交付',resume(),result=>object(task(result).approval).status==='revoked'&&effects===0&&deliveries===0);
  pass('renew-revoked','重新请求后必须再次获得明确授权',renewal('after-revoke'),result=>object(task(result).approval).status==='pending'&&effects===0);
  pass('cancel','取消记录保留，不能当作批准继续',resume(),result=>object(task(result).approval).status==='cancelled'&&effects===0);
  pass('renew-cancelled','新请求不自动继承取消前的授权',renewal('after-cancel'),result=>object(task(result).approval).status==='pending');
  fail('expire','跨运行过期的批准不能交付',resume(),'report_expired');
  pass('renew-expired','显式更新有效期后仍等待新的批准',renewal('after-expiry'),result=>object(task(result).approval).status==='pending'&&object(task(result).approval).expiresAt===362000&&requests(result).length===0);
  pass('deliver','合法当前批准只产生一次已确认交付',resume('query-task',2),result=>task(result).position==='complete'&&object(object(task(result).approval).effect).status==='confirmed'&&effects===1&&deliveries===1&&requests(result).length===0);
  pass('repeat','新运行复用原回执，撤销不抹掉已经发生的文件',resume('query-task',2),result=>task(result).position==='complete'&&effects===1&&deliveries===0&&requests(result).length===0);
 }
 if(stage>=5){
  pass('unknown-start','为确认丢失场景保存独立任务',start('unknown-task'),result=>task(result).position==='query');
  pass('unknown-query-report','先完成并保存查询与报告',resume('unknown-task',2),result=>task(result).position==='approval'&&facts(result)[0]?.amountCents===1000);
  pass('unknown-proposal','保存可核对的审批对象',resume('unknown-task'),result=>object(task(result).approval).status==='pending');
  pass('unknown-deliver','效果确认丢失后保持待人工核对',resume('unknown-task',2),result=>task(result).position==='needs-review'&&object(object(task(result).approval).effect).status==='unknown'&&effects===2&&deliveries===1);
  pass('unknown-repeat','再次恢复未知交付不再调用交付端',resume('unknown-task',2),result=>task(result).position==='needs-review'&&effects===2&&deliveries===0&&requests(result).length===0);
  fail('unknown-request','未知效果不能靠重新批准盲目再发',{action:'task-request',id:'unknown-task',requestId:'retry-unknown',ttlMs:60000},'task_effect_recorded');
 }
 if(stage>=2){
  pass('context-anchor','普通聊天保留月份、渠道与来源上下文','2026-10华东线上销售额',result=>object((object(result.value).facts as unknown[])?.[0]).amountCents===1000&&!!result.conversation);
  pass('context-start','开始任务时冻结追问上下文，不调用模型',{action:'task-start',id:'context-task',question:'那上个月呢'},result=>task(result).position==='query'&&requests(result).length===0&&saves===1);
  pass('context-change','另一会话的线下查询不会改写原任务范围','2026-09华东线下销售额',result=>object((object(result.value).facts as unknown[])?.[0]).amountCents===4000&&!!result.conversation);
  pass('context-resume','恢复原追问仍实际查询线上来源，不写入当前会话',resume('context-task'),result=>task(result).position==='report'&&facts(result)[0]?.amountCents===800&&sameValue(facts(result)[0]?.rowIds,['f'])&&result.conversation===undefined&&result.events?.some(event=>event.kind==='tool-result'&&object(event.output).amountCents===800)===true);
 }
 const underlying=options.execute??(async(request:SandboxRequest,execution:ExecutionOptions={})=>{const {executeSandbox}=await import('../execution/sandbox');const {simulateProjectModel}=await import('../execution/project-simulation');return executeSandbox(request,{...execution,simulatedModel:(input,context)=>simulateProjectModel(input,context,request.scenario)});});
 return runExerciseChecks({version:lesson.version,checksVersion:lesson.checksVersion,budget:{timeMs:5000,outputChars:32000},checks},{...current,lessonId:lesson.id,lessonVersion:lesson.version,stage:lesson.stage},{...options,execute:async(request,execution)=>{
  const check=request.runId?.split(':').at(-1)??'';saves=0;deliveries=0;effectMode=check==='unknown-deliver'?'unknown':'confirmed';
  const decisions:Record<string,ReportDecision>={reject:'rejected',approve:'approved',revoke:'revoked',cancel:'cancelled',expire:'approved',deliver:'approved',repeat:'revoked','unknown-deliver':'approved'};
  if(decisions[check]){const id=check==='unknown-deliver'?'unknown-task':'query-task',record=(await reports.list()).find(record=>record.state.subject.reportId===id+'-report');if(record)await reports.review(record.state.subject.reportId,record.binding,decisions[check]);}
  if(check==='expire')now=302000;
  const handler=store.handler(current.project,{mode:'simulated',model:null,configured:true});
  const wrapped:TaskHandler=async(operation,args)=>{
   if(operation==='save'){if(check==='save-error')throw new Error('task_write_failed');saves++;}
   const value=await handler(operation,args);
   if(operation==='load'&&value){const copy=structuredClone(value) as {state:Record<string,unknown>};if(check==='bad-version')copy.state.schema=2;if(check==='missing-field')delete copy.state.question;if(check==='bad-position')copy.state.position='query';if(check==='bad-id')copy.state.id='other';if(check==='changed-source')object(copy.state.project).sourceDigest='0'.repeat(64);if(['real-inspect','real-block'].includes(check))copy.state.runtime={mode:'real',model:{provider:'openai',model:'saved-real-model'}};return copy;}
   return value;
  };wrapped.close=handler.close;
  const report=reports.handler(current.project);
  const conversation=check==='context-anchor'?{id:'task-original-context',revision:0,state:null}:check==='context-start'?originalContext:check==='context-change'?{id:'task-other-context',revision:0,state:null}:check==='context-resume'?otherContext:undefined;
  const result=await underlying({...request,conversation},{...execution,task:wrapped,report:async(operation,args)=>{if(operation==='deliver')deliveries++;return report(operation,args);}});
  if(check==='context-anchor')originalContext=result.conversation;
  if(check==='context-change')otherContext=result.conversation;
  return result;
 }});
}
