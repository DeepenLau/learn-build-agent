import { evaluationMetricsSource,evaluationRatingSource } from './evaluation-metrics-source';
import type { ProjectSource } from '../execution/types';
import { approvedReportProject } from './report-projects';
import { evaluationFullSamplesSource,evaluationSamplesSource,evaluationRulesSource,evaluationEntrySource } from './evaluation-source';
export const evaluationProject:ProjectSource={...approvedReportProject,version:'evaluation-evidence-v1',files:{...approvedReportProject.files,
 'src/evaluation-metrics.ts':evaluationMetricsSource,'src/evaluation-rating.ts':evaluationRatingSource,'src/evaluation-samples.ts':evaluationSamplesSource,'src/evaluation-rules.ts':evaluationRulesSource,'src/evaluation.ts':evaluationEntrySource,
 'src/main.ts':"import { runEvaluation } from './evaluation';\n"+approvedReportProject.files['src/main.ts'].replace('  registerSales(adapters);',"  if (input && typeof input === 'object' && 'evaluation' in input) return runEvaluation(input, adapters.data);\n  registerSales(adapters);"),
}};

export const evaluationCompleteProject:ProjectSource={...evaluationProject,version:'evaluation-complete-v1',files:{...evaluationProject.files,'src/evaluation-samples.ts':evaluationFullSamplesSource}};
export const evaluationBaseline:ProjectSource={...approvedReportProject,version:'evaluation-before-fact-check-v1',files:{...approvedReportProject.files,'src/report.ts':approvedReportProject.files['src/report.ts'].replace("  if (JSON.stringify(actual) !== JSON.stringify(wanted)) throw new Error('report_facts：金额、筛选范围或来源与查询事实不一致');",'  // 旧版只检查字段，未核对事实。')}};
export const evaluationStarter:ProjectSource={...approvedReportProject,version:'evaluation-start-v1',files:{...approvedReportProject.files,...Object.fromEntries(Object.entries(evaluationProject.files).filter(([file])=>file.startsWith('src/evaluation')))}};
export const evaluationRulesChallenge:ProjectSource={...evaluationCompleteProject,version:'evaluation-rules-start-v1',files:{...evaluationCompleteProject.files,'src/evaluation-rules.ts':`export function evaluateRun(value:unknown,_sample:unknown) {
 const run=value as {candidate:string;sampleId:string;result?:{status:string}};
 const passed=run.result?.status==='completed';
 return {
  candidate:run.candidate,sampleId:run.sampleId,passed,
  outcome:passed?'success':'failed',issues:[],
 };
}
`}};
