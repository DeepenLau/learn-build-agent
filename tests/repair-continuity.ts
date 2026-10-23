import type { ProjectSource } from '../src/lib/execution/types';
import { analysisPersonalAfter } from './analysis-continuity';
import { analysisRepairStarter, analysisRepairProject } from '../src/lib/project-course/analysis-repair-projects';
export const repairPersonalBefore=structuredClone(analysisPersonalAfter);
const files={...repairPersonalBefore.files};
for(const [path,source]of Object.entries(analysisRepairStarter.files))if(!Object.hasOwn(files,path))files[path]=source;
files['src/queries.ts']="import { repairTool } from './analysis-repair-contract';\n"+files['src/queries.ts'].replace("from './analysis-tool'","from './analysis-repair-tool'").replace('[...salesTools, analysisTool]','[...salesTools, analysisTool, repairTool]').replace('[...tools, analysisTool]','[...tools, analysisTool, repairTool]');
files['src/agent.ts']=files['src/agent.ts'].replace("import { analysisTools as salesTools } from './analysis-contract';","import { repairTools as salesTools } from './analysis-repair-contract';").replace("import { dispatch } from './analysis-tool';","import { dispatch } from './analysis-repair-tool';");
files['src/analysis-patch.ts']=analysisRepairProject.files['src/analysis-patch.ts'];
files['src/analysis-review.ts']=analysisRepairProject.files['src/analysis-review.ts'];
files['src/report.ts']="import { querySucceeded } from './query-outcome';\n"+files['src/report.ts']
 .replace('  const result = await answerQuestion(question, adapters, instructions, options);','  let completed:unknown[]=[];\n  const result = await answerQuestion(question, adapters, instructions, {...options,onTurn:items=>{completed=items;options?.onTurn?.(items);}});')
 .replace("!('facts' in result) || !result.facts.length || result.errors.length || result.facts.some(fact => 'kind' in fact && fact.kind === 'comparison' && fact.status === 'incomplete')",'!querySucceeded(result,completed)');
files['src/task-progress.ts']="import { querySucceeded } from './query-outcome';\n"+files['src/task-progress.ts']
 .replace('  const result=await answerQuestion(question,scoped,instructions);','  let completed:unknown[]=[];\n  const result=await answerQuestion(question,scoped,instructions,{onTurn:items=>{completed=items;}});')
 .replace("'facts' in result&&result.facts.length>0&&result.errors.length===0&&!result.facts.some(fact=>'kind' in fact&&fact.kind==='comparison'&&fact.status==='incomplete')",'querySucceeded(result,completed)');
files['src/prompt.ts']=files['src/prompt.ts'].replace("';\n","修复只能绑定原analysisId和baseDigest；首次错误保留，是否成功以实际重跑和独立核对为准。';\n");
export const repairPersonalAfter:ProjectSource={...repairPersonalBefore,files};
