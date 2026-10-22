import type { ProjectSource } from '../execution/types';
import { salesComparisonProject } from './sales-query-projects';
import { analysisContractSource, analysisToolSource } from './analysis-source';

const base = salesComparisonProject;
export const analysisStarter: ProjectSource = { ...base, version: 'analysis-start-v1', files: { ...base.files,
  'src/analysis-contract.ts': analysisContractSource, 'src/analysis-tool.ts': analysisToolSource.split('\n').filter(line => !line.includes('factKey(parsed.data) !== factKey(expected)')).join('\n'),
} };
export const analysisWiredProject: ProjectSource = { ...analysisStarter, version: 'analysis-wired-v1', files: { ...analysisStarter.files,
  'src/agent.ts': base.files['src/agent.ts'].replace("import { salesTools } from './tool-contract';", "import { analysisTools as salesTools } from './analysis-contract';").replace("import { dispatch } from './tools';", "import { dispatch } from './analysis-tool';"),
  'src/main.ts': "import { registerAnalysis } from './analysis-tool';\n" + base.files['src/main.ts'].replace('  registerSales(adapters);', '  registerSales(adapters);\n  registerAnalysis(adapters);'),
  'src/prompt.ts': base.files['src/prompt.ts'].replace("';\n", "分析并生成JSON产物时调用 analyze_sales，由你生成独立 TS 片段 export function analyze(data)，读取冻结的已授权记录，按地区汇总金额、条数、件数并返回完整地区事实。分析失败按原 call_id 说明错误，产物生成不代表字段已核对；只用工具确认后的事实。';\n"),
} };

export const analysisProject: ProjectSource = { ...analysisWiredProject, version: 'analysis-checked-v1', files: { ...analysisWiredProject.files, 'src/analysis-tool.ts': analysisToolSource } };
