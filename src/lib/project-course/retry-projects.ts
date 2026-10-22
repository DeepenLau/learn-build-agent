import type {ProjectSource} from '../execution/types';
import {durableTaskProject} from './task-projects';
import {analysisRepairProject} from './analysis-repair-projects';
import {retryContractSource,retryPolicySource,retryRunSource} from './retry-source';
const base=durableTaskProject;
const analysisFiles=Object.fromEntries(Object.entries(analysisRepairProject.files).filter(([file])=>file.startsWith('src/analysis-')));
let run=base.files['src/task-run.ts'];
run="import {retrySession,handoff} from './retry-run';\n"+run;
run=run.replace(' const requireModel=',` const save=async()=>{state.updatedAt=context.now;envelope=await io.save(command.id,envelope!.revision,taskSchema.parse(state));};
 if(state.retry.status==='handoff')return {task:state,revision:envelope.revision,persisted:true};
 if(state.retry.status==='running'){handoff(state,{code:'interrupted'},'上次执行未结算，不能自动重启链',true);await save();return {task:state,revision:envelope.revision,persisted:true};}
 const requireModel=`);
run=run.replace('   requireModel();const next=await advanceProgress(state,state.question,adapters,instructions);\n   state=readTaskState({...state,...next,updatedAt:context.now});',`   requireModel();const session=await retrySession(state,adapters,save);if(!session)break;
   try{const next=await advanceProgress(state,state.question,session.adapters,instructions);await session.finish();state=readTaskState({...state,...next,retry:session.ledger,updatedAt:context.now});if(state.position==='blocked')handoff(state,{code:'unfinished'},'查询或分析仍有未核验项，不重新执行修复链');}
   catch(error){await session.fail(error);}
   await save();if(state.retry.status==='handoff')break;
   continue;`);
run=run.replace('  state=taskSchema.parse({...state,updatedAt:context.now});',"  if(state.position==='needs-review')handoff(state,{code:'effect_unknown'},'交付结果需要人工核对，不重复交付');\n  if(state.position==='complete')state.retry.status='finished';\n  state=taskSchema.parse({...state,updatedAt:context.now});");
export const retryTaskProject:ProjectSource={...base,version:'retry-handoff-v1',files:{...base.files,...analysisFiles,
 'src/retry-contract.ts':retryContractSource,'src/retry-policy.ts':retryPolicySource,'src/retry-run.ts':retryRunSource,
 'src/task-contract.ts':"import {retryStateSchema} from './retry-contract';\n"+base.files['src/task-contract.ts'].replace('schema:z.literal(1),id:taskId','retry:retryStateSchema,schema:z.literal(1),id:taskId'),
 'src/task-run.ts':run,
 'src/task-snapshot.ts':"import {initialRetry} from './retry-contract';\n"+base.files['src/task-snapshot.ts'].replace('return readTaskState({schema:1,id,question,','return readTaskState({retry:initialRetry(),schema:1,id,question,'),
 'src/contracts.ts':"import type {ResourceAdapter} from './retry-contract';\n"+base.files['src/contracts.ts'].replace('export interface Adapters {','export interface Adapters extends ResourceAdapter {'),
 'src/main.ts':"import {registerAnalysis} from './analysis-repair-tool';\n"+base.files['src/main.ts'].replace('  registerSales(adapters);','  registerSales(adapters);\n  registerAnalysis(adapters);'),
 'src/agent.ts':analysisRepairProject.files['src/agent.ts'],
 'src/prompt.ts':analysisRepairProject.files['src/prompt.ts'],
}};
const withoutFacts=retryRunSource.replace('ledger.facts.push(parsed.data);await persist();','void parsed;');
const withoutAccounting=withoutFacts.replace(' await adapters.resources(remaining);',' // The host still bounds each run; cumulative allowance is the next lesson.').replace('ledger.used[key]=before[key]+Math.max(0,current.used[key]-base.used[key])','ledger.used[key]=before[key]');
const noWaiting=retryPolicySource.replace(" return {kind:'wait' as const,ms};"," return {kind:'handoff' as const,reason:'已识别暂时故障；下一课接入有界等待'};");
export const retryClassifyProject:ProjectSource={...retryTaskProject,version:'retry-classify-v1',files:{...retryTaskProject.files,'src/retry-policy.ts':noWaiting,'src/retry-run.ts':withoutAccounting}};
export const retryClassifyStarter:ProjectSource={...retryClassifyProject,version:'retry-classify-start-v1',files:{...retryClassifyProject.files,'src/retry-policy.ts':noWaiting.replace('return parsed.success?parsed.data:{code:\'unknown\'};',"return {code:'unknown'};")}};
export const retryBackoffProject:ProjectSource={...retryClassifyProject,version:'retry-backoff-v1',files:{...retryClassifyProject.files,'src/retry-policy.ts':retryPolicySource}};
export const retryBudgetProject:ProjectSource={...retryBackoffProject,version:'retry-budget-v1',files:{...retryBackoffProject.files,'src/retry-run.ts':withoutFacts}};
export const retryChallengeStarter:ProjectSource={...retryTaskProject,version:'retry-challenge-v1',files:{...retryTaskProject.files,
 'src/task-run.ts':"import {initialRetry} from './retry-contract';\n"+retryTaskProject.files['src/task-run.ts'].replace(" if(state.retry.status==='handoff')return", " if(state.retry.status==='handoff'||state.retry.status==='running')state.retry=initialRetry();\n if(state.retry.status==='handoff')return"),
}};
