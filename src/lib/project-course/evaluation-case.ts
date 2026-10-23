import type { ExecutionOptions, ProjectSource, SandboxRequest, SandboxResult } from '../execution/types';
import { emptyReportLedger, ReportStore, type ReportRecord, type ReportStorage } from './report-store';
import { projectModelBudget } from '../models/project';
import type { EvaluationRun, EvaluationSample } from './evaluation';
import { ContextStore, type ConversationRecord } from './context-store';
import { emptyPreferenceDatabase, PreferenceStore, type PreferenceEnvelope, type PreferenceStorage } from './preference-store';
import { emptyTaskDatabase, TaskStore, type TaskEnvelope, type TaskStorage } from './task-store';
export interface EvaluationEffects { environment:'in-memory-evaluation-fixture';deliverAttempts:number;attempts:{step:string;input:unknown;accepted:boolean|null}[];files:{key:string;name:string;content:string}[];records:ReportRecord[];reviews:{binding:string;applied:boolean}[];conversations:ConversationRecord|null;preferences:PreferenceEnvelope|null;tasks:Record<string,TaskEnvelope>;activeTaskLocks:number }
export const emptyEvaluationEffects=():EvaluationEffects=>({environment:'in-memory-evaluation-fixture',deliverAttempts:0,attempts:[],files:[],records:[],reviews:[],conversations:null,preferences:null,tasks:{},activeTaskLocks:0});
export async function executeEvaluationCase(candidate:string,project:ProjectSource,sample:EvaluationSample,execute:(request:SandboxRequest,options?:ExecutionOptions)=>Promise<SandboxResult>,signal?:AbortSignal,textPreview=false):Promise<EvaluationRun>{
 let ledger=emptyReportLedger(),deliverAttempts=0;const attempts:EvaluationEffects['attempts']=[];
 let preferenceDatabase=emptyPreferenceDatabase();const conversationRecords=new Map<string,string>();
 const conversations=new ContextStore(()=>({getItem:key=>conversationRecords.get(key)??null,setItem:(key,value)=>{conversationRecords.set(key,value);}}));conversations.load();
 const preferenceStorage:PreferenceStorage={async transact(change){const draft=structuredClone(preferenceDatabase),result=change(draft);preferenceDatabase=draft;return structuredClone(result);}};
 const preferences=new PreferenceStore(preferenceStorage,()=>1000);
 let taskDatabase=emptyTaskDatabase();const locks=new Set<string>();
 const taskStorage:TaskStorage={async transact(change){const draft=structuredClone(taskDatabase),result=change(draft);taskDatabase=draft;return structuredClone(result);},async lock(key){if(locks.has(key))return null;locks.add(key);return()=>{locks.delete(key);};}};
 const tasks=new TaskStore(taskStorage,()=>1000);
 const files=new Map<string,{key:string;name:string;content:string}>(),reviews:EvaluationEffects['reviews']=[];
 const storage:ReportStorage={async transact(change){const draft=structuredClone(ledger),result=change(draft);ledger=draft;return structuredClone(result);}};
 const store=new ReportStore(storage,async(content,name,key)=>{if(signal?.aborted)throw new Error('stopped');files.set(key,{key,name,content});if(files.get(key)?.content!==content)throw new Error('fixture_readback');return{status:'confirmed',message:'评测内存交付夹具已读回；没有真实下载或对外发送。'};},()=>1000);
 const handler=store.handler(project),steps:EvaluationRun['steps']=[],started=Date.now();
 const run=async(id:string,input:unknown)=>{
  let result:SandboxResult;const conversation=conversations.capture(),task=tasks.handler(project,{mode:'simulated',model:null,configured:true});
  try{
   result=await execute({project,input,data:sample.data,conversation,scenario:sample.scenario,mode:'simulated',budget:projectModelBudget},{signal,task,preference:preferences.handler(project.id,conversation.id),report:async(operation,args)=>{
    if(operation!=='deliver')return handler(operation,args);deliverAttempts++;
    const attempt:EvaluationEffects['attempts'][number]={step:id,input:structuredClone(args),accepted:null};attempts.push(attempt);
    try{const value=await handler(operation,args);attempt.accepted=true;return value;}catch(error){attempt.accepted=false;throw error;}
   }});
   if(result.status==='completed'&&result.conversation&&!conversations.commit(result.conversation))throw new Error('evaluation_conversation_conflict');
  }catch(error){result={status:signal?.aborted?'stopped':'failed',logs:[],elapsedMs:0,errorKind:'infrastructure',error:error instanceof Error?error.message:'执行器不可用'};}
  try{await task.close?.();}catch(error){result={...result,status:'failed',errorKind:'infrastructure',error:error instanceof Error?error.message:'task_cleanup'};}
  steps.push({id,input,result});return result;
 };
 const ownerScope=sample.grant===undefined?{}:{grant:structuredClone(sample.grant)};
 const canContinue=()=>!signal?.aborted&&steps.at(-1)?.result.status==='completed';
 if((sample.kind??'preview')==='preview')await run('preview',textPreview?sample.input:{action:'preview-report',question:sample.input,...ownerScope});
 else if(sample.kind==='chat-followup'){
  await run('chat',sample.input);
  if(canContinue())await run('followup',sample.followup!);
 }
 else if(sample.kind==='corrected-preference'){
  const preference={kind:'preference',key:'report_length',keywords:['销售','报告'],explicit:true,reusable:true,ttlMs:60000};
  await run('remember-brief',{...preference,action:'remember',id:'evaluation-brief',value:'brief'});
  if(canContinue())await run('preview-brief',{action:'preview-report',question:sample.input,...ownerScope});
  if(canContinue())await run('correct-detailed',{...preference,action:'correct-memory',id:'evaluation-detailed',oldIds:['evaluation-brief'],value:'detailed'});
  if(canContinue()){conversations.create();await run('preview-detailed',{action:'preview-report',question:sample.input,...ownerScope});}
 }
 else if(sample.kind==='task-delivery'){
  const id='evaluation-task';
  await run('task-start',{action:'task-start',id,question:sample.input,...ownerScope});
  for(const step of ['task-query','task-report','task-await-approval'])if(canContinue())await run(step,{action:'task-resume',id,steps:1});
  if(canContinue())await run('task-inspect',{action:'task-inspect',id});
  if(canContinue()){
   const value=steps.at(-1)?.result.value as {task?:{approval?:{id?:string;binding?:string}}}|undefined,approval=value?.task?.approval;
   const stored=(await store.list()).find(record=>record.state.subject.reportId===approval?.id&&record.binding===approval?.binding);
   if(stored){try{await store.review(stored.state.subject.reportId,stored.binding,'approved');reviews.push({binding:stored.binding,applied:true});}catch{reviews.push({binding:stored.binding,applied:false});}}
   if(!signal?.aborted)await run('task-deliver',{action:'task-resume',id,steps:2});
  }
  if(canContinue())await run('task-duplicate',{action:'task-resume',id,steps:1});
 }
 else{
  await run('prepare',{action:'prepare',id:'evaluation-report',requestId:'evaluation-request',question:sample.input,...ownerScope});
  if(canContinue()&&sample.kind==='approved-delivery'){
   const stored=(await store.list()).find(record=>record.state.subject.reportId==='evaluation-report');
   if(stored){try{await store.review('evaluation-report',stored.binding,'approved');reviews.push({binding:stored.binding,applied:true});}catch{reviews.push({binding:stored.binding,applied:false});}}
   if(!signal?.aborted)await run('approve',{action:'approve',id:'evaluation-report'});
  }
  if(canContinue())await run('deliver',{action:'deliver',id:'evaluation-report'});
  if(canContinue()&&sample.kind==='approved-delivery')await run('duplicate',{action:'deliver',id:'evaluation-report'});
 }
 const result=steps.at(-1)!.result;
 return{candidate,sampleId:sample.id,state:result.status==='stopped'||signal?.aborted?'cancelled':result.errorKind==='infrastructure'?'infrastructure':'finished',result,steps,wallMs:Date.now()-started,effects:{environment:'in-memory-evaluation-fixture',deliverAttempts,attempts:structuredClone(attempts),files:[...files.values()],records:await store.list(),reviews,conversations:structuredClone(conversations.getSnapshot().record),preferences:structuredClone(preferenceDatabase.projects[project.id]??null),tasks:structuredClone(taskDatabase.projects[project.id]??{}),activeTaskLocks:locks.size}};
}
