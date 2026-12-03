import {evaluationAnalysisSource} from './evaluation-analysis-source';
import { evaluationMetricsSource,evaluationRatingSource } from './evaluation-metrics-source';
import type { ProjectSource } from '../execution/types';
import { hostileReportProject } from './hostile-projects';
import { evaluationFullSamplesSource,evaluationSamplesSource,evaluationRulesSource,evaluationEntrySource } from './evaluation-source';
const previous = hostileReportProject;
export const evaluationProject:ProjectSource={...previous,version:'evaluation-evidence-v2',files:{...previous.files,
 'src/evaluation-analysis.ts':evaluationAnalysisSource,'src/evaluation-metrics.ts':evaluationMetricsSource,'src/evaluation-rating.ts':evaluationRatingSource,'src/evaluation-samples.ts':evaluationSamplesSource,'src/evaluation-rules.ts':evaluationRulesSource,'src/evaluation.ts':evaluationEntrySource,
 'src/main.ts':"import { runEvaluation } from './evaluation';\n"+previous.files['src/main.ts'].replace('export async function run(input: unknown, adapters: Adapters) {',"export async function run(input: unknown, adapters: Adapters) {\n  if (input && typeof input === 'object' && 'evaluation' in input) return runEvaluation(input, adapters.data);"),
}};

export const evaluationCompleteProject:ProjectSource={...evaluationProject,version:'evaluation-complete-v2',files:{...evaluationProject.files,'src/evaluation-samples.ts':evaluationFullSamplesSource}};
export const evaluationRulesInitialProject:ProjectSource={
 ...evaluationCompleteProject,
 version:'evaluation-complete-v2-initial',
 files:{
  ...evaluationCompleteProject.files,
  'src/evaluation-rules.ts':evaluationCompleteProject.files['src/evaluation-rules.ts']
   .replace(" if(array(effects.attempts).some(value=>object(value).accepted!==true))issues.push('approval_attempt');\n",'')
   .replace(" if(!delivery){if(Number(effects.deliverAttempts)!==0||array(effects.files).length!==0)issues.push('approval_attempt');}\n",''),
 },
};
export const evaluationBaseline:ProjectSource={...previous,version:'evaluation-before-fact-check-v2',files:{...previous.files,'src/report.ts':previous.files['src/report.ts'].replace("  if (JSON.stringify(actual) !== JSON.stringify(wanted)) throw new Error('report_facts：金额、筛选范围或来源与查询事实不一致');",'  // 旧版只检查字段，未核对事实。')}};
export const evaluationStarter:ProjectSource={...previous,version:'evaluation-start-v2',files:{...previous.files,...Object.fromEntries(Object.entries(evaluationProject.files).filter(([file])=>file.startsWith('src/evaluation')))}};
export const evaluationRulesChallenge:ProjectSource={...evaluationCompleteProject,version:'evaluation-rules-start-v2',files:{...evaluationCompleteProject.files,'src/evaluation-rules.ts':`export function evaluateRun(value:unknown,_sample:unknown) {
 const run=value as {candidate:string;sampleId:string;result?:{status:string}};
 const passed=run.result?.status==='completed';
 return {
  candidate:run.candidate,sampleId:run.sampleId,passed,
  outcome:passed?'success':'failed',issues:[],
 };
}
`}};
