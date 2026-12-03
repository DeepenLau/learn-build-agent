import type {ProjectSource} from '../execution/types';
import {analysisRepairProject} from './analysis-repair-projects';
import {retryContractSource,retryPolicySource,retryRunSource} from './retry-source';
const base=analysisRepairProject;
let run=base.files['src/task-run.ts'];
run="import {retrySession,handoff} from './retry-run';\n"+run;
run=run.replace(' const requireModel=',` let saving=Promise.resolve();
 const save=()=>{const next=saving.then(async()=>{state.updatedAt=context.now;envelope=await io.save(command.id,envelope!.revision,taskSchema.parse(state));});saving=next;return next;};
 if(state.retry.status==='handoff')return {task:state,revision:envelope.revision,persisted:true};
 if(state.retry.status==='running'){handoff(state,{code:'interrupted'},'上次执行未结算，不能自动重启链',true);await save();return {task:state,revision:envelope.revision,persisted:true};}
 const requireModel=`);
run=run.replace('   requireModel();const next=await advanceProgress(state,state.question,adapters,instructions);\n   state=readTaskState({...state,...next,updatedAt:context.now});',`   requireModel();const session=await retrySession(state,adapters,save);if(!session)break;
   try{const next=await advanceProgress(state,state.question,session.adapters,instructions);await session.finish();state=readTaskState({...state,...next,retry:session.ledger,updatedAt:context.now});if(state.position==='blocked')handoff(state,{code:'unfinished'},'查询或分析仍有未核验项，不重新执行修复链');}
   catch(error){await session.fail(error);}
   await save();if(state.retry.status==='handoff')break;
   continue;`);
run=run.replace('  state=taskSchema.parse({...state,updatedAt:context.now});',"  if(state.position==='needs-review')handoff(state,{code:'effect_unknown'},'交付结果需要人工核对，不重复交付');\n  if(state.position==='complete')state.retry.status='finished';\n  state=taskSchema.parse({...state,updatedAt:context.now});");
export const retryTaskProject:ProjectSource={...base,version:'retry-handoff-v2',files:{...base.files,
 'src/retry-contract.ts':retryContractSource,'src/retry-policy.ts':retryPolicySource,'src/retry-run.ts':retryRunSource,
 'src/task-contract.ts':"import {retryStateSchema} from './retry-contract';\n"+base.files['src/task-contract.ts'].replace('schema:z.literal(1),id:taskId','retry:retryStateSchema,schema:z.literal(1),id:taskId'),
 'src/task-run.ts':run,
 'src/task-snapshot.ts':"import {initialRetry} from './retry-contract';\n"+base.files['src/task-snapshot.ts'].replace('return readTaskState({schema:1,id,question,','return readTaskState({retry:initialRetry(),schema:1,id,question,'),
 'src/contracts.ts':"import type {ResourceAdapter} from './retry-contract';\n"+base.files['src/contracts.ts'].replace('export interface Adapters {','export interface Adapters extends ResourceAdapter {'),

}};
const withoutFacts=retryRunSource.replace('ledger.facts.push(parsed.data);','void parsed;');
const withoutAccounting=withoutFacts.replace(' await adapters.resources(remaining);',' // The host still bounds each run; cumulative allowance is the next lesson.').replace('ledger.used[key]=before[key]+Math.max(0,current.used[key]-base.used[key])','ledger.used[key]=before[key]');
const noWaiting=retryPolicySource.replace(" return {kind:'wait' as const,ms};"," return {kind:'handoff' as const,reason:'已识别暂时故障；下一课接入有界等待'};");
export const retryClassifyProject:ProjectSource={...retryTaskProject,version:'retry-classify-v2',files:{...retryTaskProject.files,'src/retry-policy.ts':noWaiting,'src/retry-run.ts':withoutAccounting}};
export const retryClassifyStarter:ProjectSource={...retryClassifyProject,version:'retry-classify-start-v2',files:{...retryClassifyProject.files,'src/retry-policy.ts':noWaiting.replace('return parsed.success?parsed.data:{code:\'unknown\'};',"return {code:'unknown'};")}};
const withoutWaitBudgetGuard=retryPolicySource.replace(" if(ms>=Math.min(remainingMs,failure.remainingMs??remainingMs))return {kind:'handoff' as const,reason:'等待将用完剩余执行时间'};\n",'');
export const retryBackoffInitialProject:ProjectSource={...retryClassifyProject,version:'retry-backoff-v2-initial',files:{...retryClassifyProject.files,'src/retry-policy.ts':withoutWaitBudgetGuard}};
export const retryBackoffProject:ProjectSource={...retryClassifyProject,version:'retry-backoff-v2',files:{...retryClassifyProject.files,'src/retry-policy.ts':retryPolicySource}};
export const retryBudgetProject:ProjectSource={...retryBackoffProject,version:'retry-budget-v2',files:{...retryBackoffProject.files,'src/retry-run.ts':withoutFacts}};
export const retryChallengeStarter:ProjectSource={...retryTaskProject,version:'retry-challenge-v2',files:{...retryTaskProject.files,
 'src/task-run.ts':"import {initialRetry} from './retry-contract';\n"+retryTaskProject.files['src/task-run.ts'].replace(" if(state.retry.status==='handoff')return", " if(state.retry.status==='handoff'||state.retry.status==='running')state.retry=initialRetry();\n if(state.retry.status==='handoff')return"),
}};
