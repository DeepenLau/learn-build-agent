import type { ProjectSource } from '../execution/types';
import { analysisProject } from './analysis-projects';
import { analysisRepairContractSource, analysisPatchSource, analysisRepairToolSource, analysisRegressionsSource, analysisReviewSource } from './analysis-repair-source';
const base=analysisProject;
const existing=base.files['src/analysis-tool.ts'];
const handlerStart=existing.indexOf('    if (!context?.analyze)');
const handlerEnd=existing.indexOf('\n  });',handlerStart);
const run="import { salesByRegion } from './sales-query';\nimport { analysisArgsSchema, type AnalysisData } from './analysis-contract';\nimport type { RepairContext } from './analysis-repair-contract';\nimport { reviewAnalysis } from './analysis-review';\n\nexport async function runAnalysis(source:unknown,args:unknown,context?:RepairContext,regressions?:AnalysisData[]) {\n"+existing.slice(handlerStart,handlerEnd)
 .replace("name: 'sales-analysis.json' });", "name: 'sales-analysis.json', ...(regressions ? {regressions} : {}) });")
 .replace("    const parsed = regionFactSchema.safeParse(value);\n    if (!parsed.success) return invalid('产物字段不符合地区汇总契约', parsed.error.issues.map(issue => issue.path.join('.')));\n    if (factKey(parsed.data) !== factKey(expected)) return invalid('产物的条件、金额或来源与允许记录不一致', ['filters','amountCents','rowCount','quantity','groups','unit','rowIds','dataset','status']);", "    const parsed = reviewAnalysis(value, expected, regressions);\n    if (!parsed.ok) return invalid('当前产物或已有正确样例未通过独立核对', parsed.fields);")
 .replace('fact: parsed.data, artifact:', 'fact: parsed.fact, artifact:')+"\n}\n";
const provided={
 'src/analysis-run.ts':run,
 'src/analysis-regressions.ts':analysisRegressionsSource,
 'src/analysis-review.ts':analysisReviewSource,
 'src/analysis-repair-contract.ts':analysisRepairContractSource,
 'src/analysis-patch.ts':analysisPatchSource,
 'src/analysis-repair-tool.ts':analysisRepairToolSource,
};
const unfinishedPatch=analysisPatchSource.slice(0,analysisPatchSource.indexOf('  const patch:'))+"  throw new Error('repair_not_ready');\n}\n";
const uncheckedReview=analysisReviewSource.slice(0,analysisReviewSource.indexOf('  if(regressions){'))+analysisReviewSource.slice(analysisReviewSource.indexOf('  return{ok:true'));
const initialProvided={...provided,'src/analysis-patch.ts':unfinishedPatch,'src/analysis-review.ts':uncheckedReview};
export const analysisRepairStarter:ProjectSource={...base,version:'analysis-repair-start-v1',files:{...base.files,...initialProvided}};
export const analysisEvidenceProject:ProjectSource={...base,version:'analysis-evidence-v1',files:{...base.files,...initialProvided,
 'src/main.ts':base.files['src/main.ts'].replace("from './analysis-tool'","from './analysis-repair-tool'"),
 'src/agent.ts':base.files['src/agent.ts'].replace("import { analysisTools as salesTools } from './analysis-contract';","import { repairTools as salesTools } from './analysis-repair-contract';").replace("import { dispatch } from './analysis-tool';","import { dispatch } from './analysis-repair-tool';"),
 'src/prompt.ts':base.files['src/prompt.ts'].replace("';\n","收到可修复分析错误后，用原analysisId/baseDigest请求repair_analysis，只改失败表达式；原错误仍保留在最终errors，不因修复而抹去。只有新工具回执确认事实才能加入facts。';\n"),
}};
export const analysisPatchProject:ProjectSource={...analysisEvidenceProject,version:'analysis-patch-v1',files:{...analysisEvidenceProject.files,'src/analysis-patch.ts':analysisPatchSource}};
export const analysisRepairProject:ProjectSource={...analysisPatchProject,version:'analysis-repair-v1',files:{...analysisPatchProject.files,'src/analysis-review.ts':analysisReviewSource}};
export const analysisRepairChallengeStarter:ProjectSource={...analysisPatchProject,version:'analysis-repair-challenge-start-v1'};
