import { emptyEvaluationEffects, executeEvaluationCase, type EvaluationEffects } from './evaluation-case';
import type { ProjectSource, SandboxResult, ExecutionOptions, SandboxRequest, ProjectScenario } from '../execution/types';
import { readProjectSource } from './source';
import { reportDigest,reportIdentity } from './report-store';
import { projectModelBudget } from '../models/project';
export interface EvaluationCandidate { label: string; project: ProjectSource }
export interface EvaluationRun { candidate: string; sampleId: string; state:'pending'|'finished'|'cancelled'|'skipped'|'infrastructure'; result: SandboxResult|null;steps:{id:string;input:unknown;result:SandboxResult}[];effects:EvaluationEffects;wallMs:number|null }
export interface EvaluationRow { candidate: string; sampleId: string; passed: boolean; outcome: string; issues: string[];metrics?:EvaluationMetrics;rating?:EvaluationRating }
export interface EvaluationMetrics {wallMs:number|null;modelMs:number|null;toolMs:number|null;waitMs:number|null;requests:number;usage:{source:'simulated';inputTokens:number|null;outputTokens:number|null;totalTokens:number|null};billedCost:null}
export interface EvaluationRating {source:'course-record';rubricVersion:string;matched:boolean;modelScore:number|null;humanScore:number|null;disagreement:boolean;reason:string}
export interface EvaluationSample { enabled?:boolean; expectedRefusal?:boolean;kind?:'preview'|'approved-delivery'|'pending-delivery'|'chat-followup'|'corrected-preference'|'task-delivery'; followup?:string; contextFacts?:unknown[]; expectedRegressions?:unknown[]; grant?:unknown; id:string;label:string;input:string;data:unknown;scenario:ProjectScenario;expectedFacts:unknown[] }
export interface EvaluationPlan { version:string;rulesVersion:string;samples:EvaluationSample[] }
const object=(value:unknown):Record<string,unknown>=>value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};
export const evaluationPlanMaxChars=24000;
export function readEvaluationPlan(value:unknown):EvaluationPlan {
 const plan=object(value);
 if(typeof plan.version!=='string'||typeof plan.rulesVersion!=='string'||!Array.isArray(plan.samples)||!plan.samples.length||plan.samples.length>6||JSON.stringify(plan).length>evaluationPlanMaxChars)throw new Error('evaluation_plan');
 const ids=new Set<string>();
 for(const raw of plan.samples){const sample=object(raw);if(typeof sample.id!=='string'||!/^[a-z0-9-]{1,50}$/.test(sample.id)||ids.has(sample.id)||typeof sample.label!=='string'||typeof sample.input!=='string'||sample.input.length>2000||!['normal','loop-reversed','loop-sequential','report-wrong-amount','report-missing-source'].includes(String(sample.scenario))||sample.enabled!==undefined&&typeof sample.enabled!=='boolean'||sample.kind!==undefined&&!['preview','approved-delivery','pending-delivery','chat-followup','corrected-preference','task-delivery'].includes(String(sample.kind))||!Array.isArray(sample.expectedFacts))throw new Error('evaluation_sample');
  if(sample.expectedRegressions!==undefined&&!Array.isArray(sample.expectedRegressions))throw new Error('evaluation_regressions');
  if(sample.contextFacts!==undefined&&(!Array.isArray(sample.contextFacts)||sample.kind!=='chat-followup'))throw new Error('evaluation_context');
  if(sample.kind==='chat-followup'?(typeof sample.followup!=='string'||!sample.followup.trim()||sample.followup.length>2000):sample.followup!==undefined)throw new Error('evaluation_followup');ids.add(sample.id);}
 return structuredClone(plan) as unknown as EvaluationPlan;
}
export function validEvaluationRow(value:unknown):value is EvaluationRow {
 const row=object(value),metric=object(row.metrics),usage=object(metric.usage),rating=object(row.rating),number=(value:unknown)=>typeof value==='number'&&Number.isFinite(value)&&value>=0,nullable=(value:unknown)=>value===null||number(value);
 if(typeof row.candidate!=='string'||typeof row.sampleId!=='string'||typeof row.passed!=='boolean'||!['pending','success','partial','failed','cancelled','skipped','infrastructure'].includes(String(row.outcome))||!Array.isArray(row.issues)||!row.issues.every(item=>typeof item==='string'))return false;
 if(row.metrics!==undefined&&(!nullable(metric.wallMs)||!['modelMs','toolMs','waitMs'].every(key=>nullable(metric[key]))||!number(metric.requests)||usage.source!=='simulated'||!['inputTokens','outputTokens','totalTokens'].every(key=>nullable(usage[key]))||metric.billedCost!==null))return false;
 if(row.rating!==undefined&&(rating.source!=='course-record'||typeof rating.rubricVersion!=='string'||typeof rating.matched!=='boolean'||typeof rating.disagreement!=='boolean'||!nullable(rating.modelScore)||!nullable(rating.humanScore)||typeof rating.reason!=='string'))return false;
 return true;
}
export interface ProjectEvaluation {
 id:string;mode:'simulated'; status:'running'|'complete'|'stopped'; plan:EvaluationPlan;planDigest:string;
 rules:{project:ProjectSource;sourceDigest:string}; sources:(EvaluationCandidate&{sourceDigest:string})[];
 runs:EvaluationRun[];rows:EvaluationRow[];textPreviewSamples?:string[];
}
export interface EvaluationOptions {
 execute?:(request:SandboxRequest,options?:ExecutionOptions)=>Promise<SandboxResult>;
 signal?:AbortSignal;onProgress?:(report:ProjectEvaluation)=>void;
}
export interface EvaluationReplay {plan:EvaluationPlan;rules:ProjectSource;source:ProjectSource;textPreviewSamples?:string[]}
export interface EvaluationInput {rules:ProjectSource;candidates:EvaluationCandidate[];frozenPlan?:EvaluationPlan;textPreviewSamples?:string[]}
export function readEvaluationTextPreviews(value:unknown,plan:EvaluationPlan):string[]{
 if(!Array.isArray(value)||value.length>plan.samples.length||new Set(value).size!==value.length||value.some(id=>!plan.samples.some(sample=>sample.id===id&&(sample.kind??'preview')==='preview'&&sample.grant===undefined)))throw new Error('evaluation_replay_input');
 return [...value];
}
export async function runProjectEvaluation(input:EvaluationInput,options:EvaluationOptions={}):Promise<ProjectEvaluation> {
 if(input.candidates.length!==2||input.candidates.some(candidate=>!candidate.label.trim()||candidate.label.length>100)||new Set(input.candidates.map(candidate=>candidate.label)).size!==2)throw new Error('evaluation_candidates');
 const rules=readProjectSource(input.rules),sources=input.candidates.map(candidate=>({label:candidate.label,project:readProjectSource(candidate.project)}));
 const execute=options.execute;if(!execute)throw new Error('缺少隔离执行器');
 let plan:EvaluationPlan;
 if(input.frozenPlan!==undefined)plan=readEvaluationPlan(input.frozenPlan);
 else{const planned=await execute({project:rules,input:{evaluation:'plan'},mode:'simulated',budget:projectModelBudget},{signal:options.signal,mcp:null});if(planned.status!=='completed')throw new Error('evaluation_plan_failed');plan=readEvaluationPlan(planned.value);}
 const textPreviews=readEvaluationTextPreviews(input.textPreviewSamples??[],plan);
 const runs:EvaluationRun[]=sources.flatMap(source=>plan.samples.map(sample=>({candidate:source.label,sampleId:sample.id,state:'pending',result:null,steps:[],effects:emptyEvaluationEffects(),wallMs:null})));
 const rows:EvaluationRow[]=runs.map(run=>({candidate:run.candidate,sampleId:run.sampleId,passed:false,outcome:'pending',issues:[]}));
 const report:ProjectEvaluation={id:crypto.randomUUID(),mode:'simulated',status:'running',plan,textPreviewSamples:textPreviews,planDigest:await reportDigest(plan),rules:{project:rules,...await reportIdentity(rules)},sources:await Promise.all(sources.map(async source=>({...source,...await reportIdentity(source.project)}))),runs,rows};
 const publish=()=>options.onProgress?.(structuredClone(report));
 publish();
 for(let index=0;index<runs.length;index++){
  const source=sources[Math.floor(index/plan.samples.length)],sample=plan.samples[index%plan.samples.length];
  if(options.signal?.aborted||sample.enabled===false){runs[index].state='skipped';rows[index]={...rows[index],outcome:'skipped',issues:[options.signal?.aborted?'batch_stopped':'sample_disabled']};publish();continue;}
  runs[index]=await executeEvaluationCase(source.label,source.project,sample,execute,options.signal,textPreviews.includes(sample.id));
  if(runs[index].state==='finished'){
   try{
    const assessed=await execute({project:rules,input:{evaluation:'review'},data:{runs:[runs[index]],samples:plan.samples},mode:'simulated',budget:projectModelBudget},{signal:options.signal,mcp:null});
    const row=Array.isArray(assessed.value)?assessed.value[0] as EvaluationRow:undefined;
    if(assessed.status==='stopped'||options.signal?.aborted){runs[index].state='cancelled';rows[index]={...rows[index],outcome:'cancelled',issues:['assessment_stopped']};}
    else if(assessed.status!=='completed'||!Array.isArray(assessed.value)||assessed.value.length!==1||!validEvaluationRow(row)||row.candidate!==runs[index].candidate||row.sampleId!==runs[index].sampleId||typeof row.passed!=='boolean'||!['success','partial','failed'].includes(row.outcome)||!Array.isArray(row.issues))throw new Error('evaluation_rules_result');
    else rows[index]=row;
   }catch(error){rows[index]={...rows[index],outcome:'infrastructure',issues:[error instanceof Error?error.message:'evaluation_rules_failed']};}
  }else rows[index]={...rows[index],outcome:runs[index].state,issues:[runs[index].result?.error??runs[index].state]};
  publish();
 }
 report.status=options.signal?.aborted?'stopped':'complete';publish();return report;
}

export function createEvaluationReplay(report:ProjectEvaluation,index:number):EvaluationReplay {
 const run=report.runs[index],source=run&&report.sources.find(source=>source.label===run.candidate);
 if(!source||!report.rows[index]||report.rows[index].passed)throw new Error('请选择一条未通过的原样本');
 const plan=readEvaluationPlan(report.plan),textPreviewSamples:string[]=[],recorded=report.textPreviewSamples===undefined?undefined:readEvaluationTextPreviews(report.textPreviewSamples,plan);
 for(const sample of plan.samples){
  if((sample.kind??'preview')!=='preview')continue;
  const step=report.runs.find(item=>item.candidate===source.label&&item.sampleId===sample.id)?.steps.find(item=>item.id==='preview');
  if(!step){if(recorded===undefined&&sample.enabled!==false)throw new Error('evaluation_replay_input_missing');continue;}
  if(recorded!==undefined&&recorded.includes(sample.id)!==(typeof step.input==='string'))throw new Error('evaluation_replay_input');
  if(typeof step.input==='string'){
   if(step.input!==sample.input||sample.grant!==undefined)throw new Error('evaluation_replay_input');
   textPreviewSamples.push(sample.id);
  }else{
   const input=object(step.input);
   if(input.action!=='preview-report'||input.question!==sample.input||JSON.stringify(input.grant)!==JSON.stringify(sample.grant))throw new Error('evaluation_replay_input');
  }
 }
 return{rules:report.rules.project,source:source.project,plan,textPreviewSamples:recorded??textPreviewSamples};
}

export function replayProjectEvaluation(report:ProjectEvaluation,index:number,current:ProjectSource,options:EvaluationOptions={}) {
 const replay=createEvaluationReplay(report,index);
 return runProjectEvaluation({rules:replay.rules,frozenPlan:replay.plan,textPreviewSamples:replay.textPreviewSamples,candidates:[{label:'原失败版本',project:replay.source},{label:'当前修复版本',project:current}]},options);
}
