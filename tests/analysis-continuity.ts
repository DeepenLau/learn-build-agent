import { withAnalysisContext } from '../src/lib/project-course/analysis-context-source';
import type { ProjectSource } from '../src/lib/execution/types';
import { analysisStarter, analysisProject } from '../src/lib/project-course/analysis-projects';
import { mcpHttpPersonalAfter } from './mcp-http-continuity';

export const analysisPersonalBefore=structuredClone(mcpHttpPersonalAfter);
const files={...analysisPersonalBefore.files};
for(const [path,source]of Object.entries(analysisStarter.files))if(!Object.hasOwn(files,path))files[path]=source;
files['src/agent.ts']=files['src/agent.ts'].replace("import { salesTools } from './tool-contract';","import { analysisTools as salesTools } from './analysis-contract';").replace("import { dispatch } from './tools';","import { dispatch } from './analysis-tool';");
files['src/queries.ts']="import { registerAnalysis } from './analysis-tool';\nimport { analysisTool } from './analysis-contract';\n"+files['src/queries.ts']
 .replace('  if (queryTransport','  registerAnalysis(adapters);\n  if (queryTransport')
 .replace('run(adapters, salesTools)','run(adapters, [...salesTools, analysisTool])').replace('run(adapters, tools)','run(adapters, [...tools, analysisTool])');
const validation=analysisProject.files['src/analysis-tool.ts'].split('\n').find(line=>line.includes('factKey(parsed.data) !== factKey(expected)'))!;
files['src/analysis-tool.ts']=files['src/analysis-tool.ts'].replace('    return { ok: true, fact:',validation+'\n    return { ok: true, fact:');
files['src/prompt.ts']=files['src/prompt.ts'].replace("';\n","分析并生成JSON产物时调用analyze_sales；执行后核对实际金额、条数、件数与来源。';\n");
export const analysisPersonalAfter:ProjectSource={...analysisPersonalBefore,files:withAnalysisContext(files)};
