import { queryOutcomeSource } from './query-outcome-source';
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
 'src/query-outcome.ts':queryOutcomeSource,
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
const report="import { querySucceeded } from './query-outcome';\n"+base.files['src/report.ts']
 .replace('  const result = await answerQuestion(question, adapters, instructions, options);', '  let completed:unknown[]=[];\n  const result = await answerQuestion(question, adapters, instructions, {...options,onTurn:items=>{completed=items;options?.onTurn?.(items);}});')
 .replace("!('facts' in result) || !result.facts.length || result.errors.length || result.facts.some(fact => 'kind' in fact && fact.kind === 'comparison' && fact.status === 'incomplete')", '!querySucceeded(result,completed)');
const progress="import { querySucceeded } from './query-outcome';\n"+base.files['src/task-progress.ts']
 .replace('  const result=await answerQuestion(question,scoped,instructions);', '  let completed:unknown[]=[];\n  const result=await answerQuestion(question,scoped,instructions,{onTurn:items=>{completed=items;}});')
 .replace("'facts' in result&&result.facts.length>0&&result.errors.length===0&&!result.facts.some(fact=>'kind' in fact&&fact.kind==='comparison'&&fact.status==='incomplete')", 'querySucceeded(result,completed)');
export const analysisRepairStarter:ProjectSource={...base,version:'analysis-repair-start-v2',files:{...base.files,...initialProvided}};
export const analysisEvidenceProject:ProjectSource={...base,version:'analysis-evidence-v2',files:{...base.files,...initialProvided,'src/report.ts':report,'src/task-progress.ts':progress,
 'src/queries.ts':"import { repairTool } from './analysis-repair-contract';\n"+base.files['src/queries.ts'].replace("from './analysis-tool'","from './analysis-repair-tool'").replace('[...salesTools, analysisTool]','[...salesTools, analysisTool, repairTool]').replace('[...tools, analysisTool]','[...tools, analysisTool, repairTool]'),
 'src/agent.ts':base.files['src/agent.ts'].replace("import { analysisTools as salesTools } from './analysis-contract';","import { repairTools as salesTools } from './analysis-repair-contract';").replace("import { dispatch } from './analysis-tool';","import { dispatch } from './analysis-repair-tool';"),
 'src/prompt.ts':base.files['src/prompt.ts'].replace("';\n","收到可修复分析错误后，用原analysisId/baseDigest请求repair_analysis，只改失败表达式；原错误仍保留在最终errors，不因修复而抹去。只有新工具回执确认事实才能加入facts。';\n"),
}};
const ambiguousPatch = analysisPatchSource.replace(
  "if (offset < 0 || original.code.indexOf(patch.find, offset + 1) >= 0) throw new Error('repair_ambiguous_target');",
  "if (offset < 0) throw new Error('repair_ambiguous_target');",
);
export const analysisPatchInitialProject:ProjectSource={...analysisEvidenceProject,version:'analysis-patch-v2-initial',files:{...analysisEvidenceProject.files,'src/analysis-patch.ts':ambiguousPatch}};
export const analysisPatchProject:ProjectSource={...analysisEvidenceProject,version:'analysis-patch-v2',files:{...analysisEvidenceProject.files,'src/analysis-patch.ts':analysisPatchSource}};
export const analysisRepairProject:ProjectSource={...analysisPatchProject,version:'analysis-repair-v2',files:{...analysisPatchProject.files,'src/analysis-review.ts':analysisReviewSource}};
export const analysisRepairChallengeStarter:ProjectSource={...analysisPatchProject,version:'analysis-repair-challenge-start-v2'};
