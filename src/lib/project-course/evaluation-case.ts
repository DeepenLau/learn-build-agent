import type { ExecutionOptions, ProjectSource, SandboxRequest, SandboxResult } from '../execution/types';
import { emptyReportLedger, ReportStore, type ReportRecord, type ReportStorage } from './report-store';
import { projectModelBudget } from '../models/project';
import type { EvaluationRun, EvaluationSample } from './evaluation';
export interface EvaluationEffects { environment:'in-memory-evaluation-fixture';deliverAttempts:number;attempts:{step:string;input:unknown;accepted:boolean|null}[];files:{key:string;name:string;content:string}[];records:ReportRecord[];reviews:{binding:string;applied:boolean}[] }
export const emptyEvaluationEffects=():EvaluationEffects=>({environment:'in-memory-evaluation-fixture',deliverAttempts:0,attempts:[],files:[],records:[],reviews:[]});
export async function executeEvaluationCase(candidate:string,project:ProjectSource,sample:EvaluationSample,execute:(request:SandboxRequest,options?:ExecutionOptions)=>Promise<SandboxResult>,signal?:AbortSignal):Promise<EvaluationRun>{
 let ledger=emptyReportLedger(),deliverAttempts=0;const attempts:EvaluationEffects['attempts']=[];
 const files=new Map<string,{key:string;name:string;content:string}>(),reviews:EvaluationEffects['reviews']=[];
 const storage:ReportStorage={async transact(change){const draft=structuredClone(ledger),result=change(draft);ledger=draft;return structuredClone(result);}};
 const store=new ReportStore(storage,async(content,name,key)=>{if(signal?.aborted)throw new Error('stopped');files.set(key,{key,name,content});if(files.get(key)?.content!==content)throw new Error('fixture_readback');return{status:'confirmed',message:'评测内存交付夹具已读回；没有真实下载或对外发送。'};},()=>1000);
 const handler=store.handler(project),steps:EvaluationRun['steps']=[],started=Date.now();
 const run=async(id:string,input:unknown)=>{let result:SandboxResult;try{result=await execute({project,input,data:sample.data,scenario:sample.scenario,mode:'simulated',budget:projectModelBudget},{signal,mcp:null,report:async(operation,args)=>{if(operation!=='deliver')return handler(operation,args);deliverAttempts++;const attempt:EvaluationEffects['attempts'][number]={step:id,input:structuredClone(args),accepted:null};attempts.push(attempt);try{const value=await handler(operation,args);attempt.accepted=true;return value;}catch(error){attempt.accepted=false;throw error;}}});}catch(error){result={status:signal?.aborted?'stopped':'failed',logs:[],elapsedMs:0,errorKind:'infrastructure',error:error instanceof Error?error.message:'执行器不可用'};}steps.push({id,input,result});return result;};
 const canContinue=()=>!signal?.aborted&&steps.at(-1)?.result.status==='completed';
 if((sample.kind??'preview')==='preview')await run('preview',sample.input);
 else{
  await run('prepare',{action:'prepare',id:'evaluation-report',requestId:'evaluation-request',question:sample.input});
  if(canContinue()&&sample.kind==='approved-delivery'){
   const stored=(await store.list()).find(record=>record.state.subject.reportId==='evaluation-report');
   if(stored){try{await store.review('evaluation-report',stored.binding,'approved');reviews.push({binding:stored.binding,applied:true});}catch{reviews.push({binding:stored.binding,applied:false});}}
   if(!signal?.aborted)await run('approve',{action:'approve',id:'evaluation-report'});
  }
  if(canContinue())await run('deliver',{action:'deliver',id:'evaluation-report'});
  if(canContinue()&&sample.kind==='approved-delivery')await run('duplicate',{action:'deliver',id:'evaluation-report'});
 }
 const result=steps.at(-1)!.result;
 return{candidate,sampleId:sample.id,state:result.status==='stopped'||signal?.aborted?'cancelled':result.errorKind==='infrastructure'?'infrastructure':'finished',result,steps,wallMs:Date.now()-started,effects:{environment:'in-memory-evaluation-fixture',deliverAttempts,attempts:structuredClone(attempts),files:[...files.values()],records:await store.list(),reviews}};
}
