import { runExerciseChecks,type BehaviorCheck,type CheckOptions,type ProjectCheckSource } from '../execution/check';
import type { ProjectLesson } from './guide';
import type { ExecutionOptions,ModelRequest,SandboxRequest,SandboxResult } from '../execution/types';
import { PreferenceStore,emptyPreferenceDatabase } from './preference-store';
import { salesQueryCheckData } from './sales-query-checks';
const object=(value:unknown):Record<string,unknown>=>value!==null&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};
const memory=(result:SandboxResult)=>object(object(result.value).memory);
const entryList=(result:SandboxResult)=>Array.isArray(memory(result).entries)?(memory(result).entries as unknown[]).map(object):[];
const sortedIds=(value:unknown)=>Array.isArray(value)?[...value].sort():[];
const stages=['preference-write','preference-source','preference-recall','preference-context','preference-correction','preference-challenge'];
export function runPreferenceChecks(lesson:ProjectLesson,current:Pick<ProjectCheckSource,'project'|'revision'>,options:CheckOptions={}) {
 const stage=stages.indexOf(lesson.check),checks:BehaviorCheck[]=[];
 let database=emptyPreferenceDatabase(),now=1000,saveCalls=0,loadCalls=0;
 let baselineOutput:number|undefined;
 const store=new PreferenceStore({async transact(change){const draft=structuredClone(database),result=change(draft);database=draft;return structuredClone(result);}},()=>now);
 const persisted=()=>object(database.projects[current.project.id]?.state);
 const storedEntries=()=>Array.isArray(persisted().entries)?(persisted().entries as unknown[]).map(object):[];
 const base={kind:'preference',key:'report_length',value:'brief',keywords:['销售','报告'],explicit:true,reusable:true,ttlMs:60000};
 const outcome=(result:SandboxResult)=>`${result.status}；本次读取 ${loadCalls} 次、保存 ${saveCalls} 次；${result.error??JSON.stringify(result.value)}`;
 const pass=(id:string,label:string,input:unknown,test:(result:SandboxResult)=>boolean,conversation='first',data?:unknown)=>checks.push({id,label,input,conversation,...(data===undefined?{}:{data}),verify:result=>({passed:test(result),evidence:outcome(result)})});
 const reject=(id:string,label:string,input:unknown,code:string)=>checks.push({id,label,input,conversation:'first',expectedStatus:'failed',verify:result=>({passed:!!result.error?.includes(code)&&saveCalls===0&&!result.events?.some(event=>event.kind==='model-request'),evidence:outcome(result)})});
 pass('write-explicit','明确选择的偏好真正写入存储',{action:'remember',id:'saved-length',...base},result=>memory(result).status==='stored'&&saveCalls===1&&storedEntries().some(entry=>entry.id==='saved-length'&&entry.value==='brief'&&object(entry.source).sessionId==='first'&&entry.createdAt===1000&&entry.expiresAt===61000));
 reject('not-explicit','未明确选择的信息不保存',{action:'remember',id:'not-explicit',...base,explicit:false},'memory_selection');
 reject('not-reusable','不值得复用的信息不保存',{action:'remember',id:'not-reusable',...base,reusable:false},'memory_selection');
 reject('invalid-ttl','无效有效期不能保存',{action:'remember',id:'invalid-ttl',...base,ttlMs:0},'memory_selection');
 reject('no-transcript','整段对话不自动入库',{action:'remember',id:'transcript',...base,transcript:[{role:'user',content:'a conversation'}]},'memory_selection');
 reject('secret-value','凭据不能进入偏好值',{action:'remember',id:'secret-value',...base,value:'sk-course-fixture-only'},'memory_selection');
 reject('secret-keywords','凭据不能借关键词写入',{action:'remember',id:'secret-keywords',...base,keywords:['sk-course-fixture-only']},'memory_selection');
 reject('secret-source','不接受夹带原文的来源对象',{action:'remember',id:'secret-source',...base,source:{text:'sk-course-fixture-only'}},'memory_selection');
 pass('new-session-read','换会话后读取原来源与有效期',{action:'list-memory'},result=>loadCalls===1&&saveCalls===0&&entryList(result).some(entry=>entry.id==='saved-length'&&object(entry.source).sessionId==='first'),'second');
 if(stage>=1){
  pass('explicit-observation','历史观察来自实际查询，只保存事实与必要来源',{action:'remember-observation',id:'old-observation',question:'2026-10华东线上销售额',keywords:['华东','销售'],explicit:true,reusable:true,ttlMs:60000},result=>{
   const entry=object(memory(result).entry),fact=object(entry.value);
   return saveCalls===1&&entry.kind==='observation'&&fact.amountCents===1000&&JSON.stringify(sortedIds(fact.rowIds))===JSON.stringify(['a','b'])&&object(entry.source).kind==='tool-observation'&&result.events?.filter(event=>event.kind==='tool-result').length===1&&!JSON.stringify(persisted()).includes('2026-10华东线上销售额');
  },'first',salesQueryCheckData);
 }
 if(stage>=2){
  pass('second-key','保存独立的格式偏好',{action:'remember',id:'saved-format',...base,key:'report_format',value:'bullets',keywords:['报告']},result=>memory(result).status==='stored'&&saveCalls===1);
  pass('rank','按关键词相关性与来源排序，保留条目来源',{action:'recall-memory',query:'销售报告'},result=>memory(result).status==='matched'&&entryList(result)[0]?.id==='saved-length'&&entryList(result).some(entry=>entry.id==='saved-format')&&loadCalls===1&&saveCalls===0);
  pass('load-error','存储读取失败不能冒充没有匹配',{action:'recall-memory',query:'销售报告'},result=>memory(result).status==='error'&&memory(result).error==='memory_storage_error'&&loadCalls===1&&saveCalls===0&&entryList(result).length===0);
  pass('bad-record','格式错误的条目不会静默丢弃或覆盖',{action:'recall-memory',query:'销售报告'},result=>memory(result).status==='error'&&memory(result).error==='memory_invalid'&&loadCalls===1&&saveCalls===0);
  pass('no-match','没有相关关键词时不编造匹配',{action:'recall-memory',query:'库存盘点'},result=>memory(result).status==='no_match'&&entryList(result).length===0&&saveCalls===0);
 }
 if(stage>=3){
  const changed={...salesQueryCheckData,rows:salesQueryCheckData.rows.map(row=>row.id==='a'?{...row,id:'current-source',amountCents:4700}:row)};
  pass('current-facts','旧观察进入数据区，当前工具事实仍优先','2026-10华东线上销售额',result=>{
   const requests=result.events?.filter(event=>event.kind==='model-request').map(event=>event.input as ModelRequest)??[],first=requests[0];
   const fact=object((object(result.value).facts as unknown[]|undefined)?.[0]);
   return !!first&&JSON.stringify(first.input).includes('retrieved_memory')&&JSON.stringify(first.input).includes('old-observation')&&!first.instructions?.includes('old-observation')&&fact.amountCents===5000&&JSON.stringify(sortedIds(fact.rowIds))===JSON.stringify(['b','current-source'])&&result.events!.some(event=>event.kind==='tool-result'&&object(event.output).amountCents===5000&&JSON.stringify(sortedIds(object(event.output).rowIds))===JSON.stringify(['b','current-source']))&&!!result.conversation&&!JSON.stringify(result.conversation.state).includes('retrieved_memory')&&saveCalls===0;
  },'current-query',changed);
  const input='2026-11华东线上销售额，请参考历史报告表达',data={...salesQueryCheckData,rows:salesQueryCheckData.rows.filter(row=>row.id==='a'||row.id==='b').map(row=>({...row,month:'2026-11'}))};
  pass('budget-baseline','记录没有可选记忆时的输出预留',input,result=>{baselineOutput=(result.events?.find(event=>event.kind==='model-request')?.input as ModelRequest|undefined)?.max_output_tokens;return typeof baselineOutput==='number'&&baselineOutput>0;},'baseline-query',data);
  pass('budget-memory','可选记忆不能缩小原本可用的输出预留',input,result=>{const first=result.events?.find(event=>event.kind==='model-request')?.input as ModelRequest|undefined;return !!first&&first.max_output_tokens===baselineOutput&&object((object(result.value).facts as unknown[]|undefined)?.[0]).amountCents===1000;},'budget-query',data);
 }
 if(stage>=4){
  pass('conflicting-write','不同值保留为待澄清冲突',{action:'remember',id:'conflicting-length',...base,value:'detailed'},result=>saveCalls===1&&memory(result).status==='stored');
  pass('conflict-excluded','冲突偏好不按最新时间猜测采用',{action:'recall-memory',query:'销售报告'},result=>memory(result).status==='conflict'&&!entryList(result).some(entry=>entry.key==='report_length'));
  pass('correction','显式纠正关联全部旧值',{action:'correct-memory',id:'corrected-length',...base,value:'detailed',keywords:['销售','报告','偏好'],oldIds:['saved-length','conflicting-length']},result=>saveCalls===1&&memory(result).status==='corrected'&&storedEntries().filter(entry=>entry.supersededBy==='corrected-length').length===2,'second');
  pass('corrected-recall','新会话默认只召回纠正后的值',{action:'recall-memory',query:'销售报告'},result=>memory(result).status==='matched'&&entryList(result).some(entry=>entry.id==='corrected-length'&&entry.value==='detailed')&&!entryList(result).some(entry=>entry.id==='saved-length'||entry.id==='conflicting-length'),'third');
  pass('corrected-model-data','纠正后的值真正进入新会话模型请求','2026-10华东线上销售额，请按报告偏好回答',result=>{const first=result.events?.find(event=>event.kind==='model-request')?.input as ModelRequest|undefined;const text=JSON.stringify(first?.input);return !!first&&text.includes('corrected-length')&&text.includes('detailed')&&!text.includes('saved-length')&&!text.includes('conflicting-length')&&!first.instructions?.includes('corrected-length')&&saveCalls===0;},'corrected-query',salesQueryCheckData);
  reject('stale-correction','陈旧纠正请求不能覆盖新值',{action:'correct-memory',id:'stale',...base,oldIds:['saved-length']},'memory_conflict');
  reject('secret-history','凭据不能写入纠正关联',{action:'correct-memory',id:'secret-history',...base,oldIds:['sk-course-fixture-only']},'memory_selection');
 }
 if(stage>=2)pass('expired','已过期与无匹配分开处理',{action:'recall-memory',query:'销售报告'},result=>memory(result).status==='expired'&&entryList(result).length===0&&Array.isArray(memory(result).expiredIds)&&(memory(result).expiredIds as unknown[]).includes(stage>=4?'corrected-length':'saved-length'),'after-expiry');
 const underlying=options.execute??(async(request:SandboxRequest,execution:ExecutionOptions={})=>{const {executeSandbox}=await import('../execution/sandbox');const {simulateProjectModel}=await import('../execution/project-simulation');return executeSandbox(request,{...execution,simulatedModel:(input,context)=>simulateProjectModel(input,context,request.scenario)});});
 return runExerciseChecks({version:lesson.version,checksVersion:lesson.checksVersion,budget:{timeMs:5000,outputChars:32000},checks},{...current,lessonId:lesson.id,lessonVersion:lesson.version,stage:lesson.stage},{...options,execute:async(request,execution)=>{
  if(request.runId?.endsWith(':expired'))now=stage>=4?62000:61000;
  if(request.runId?.endsWith(':correction'))now=2000;
  loadCalls=0;saveCalls=0;const handler=store.handler(current.project.id,request.conversation?.id??'checks');
  return underlying(request,{...execution,preference:async(operation,args)=>{if(operation==='load'){loadCalls++;if(request.runId?.endsWith(':budget-baseline'))return {revision:0,state:null};if(request.runId?.endsWith(':budget-memory')){const original=storedEntries().find(entry=>entry.id==='old-observation');if(original)return {revision:1,state:{schema:1,entries:['2026-05','2026-06','2026-07'].map((month,index)=>({...original,id:'budget-observation-'+index,key:JSON.stringify([month,'华东','online']),keywords:['销售','华东','历史','报告'],value:{...object(original.value),dataset:'historical-source-'+('x'.repeat(3500)),filters:{month,region:'华东',channel:'online'}}}))}};}if(request.runId?.endsWith(':load-error'))throw new Error('read fixture unavailable');if(request.runId?.endsWith(':bad-record'))return {revision:9,state:{schema:99,entries:[]}};}if(operation==='save')saveCalls++;return handler(operation,args);}});
 }});
}
