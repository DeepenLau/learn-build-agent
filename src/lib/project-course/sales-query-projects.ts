import type { ProjectSource } from '../execution/types';
import { resilientAgentProject } from './agent-loop';
import { salesQueryContractSource, salesQuerySource, salesQueryToolsSource } from './sales-query-source';

const grounded = resilientAgentProject.files['src/grounded-answer.ts']
  .replace("import { factSchema, type Fact, type Receipt }", "import { factSchema, factKey, type Receipt }")
  .replace(/function factKey\(fact: Fact\) \{[\s\S]*?\n\}\n/, '');
const bridge = "export * from './sales-query-contract';\n";
const queryBridge = "export { querySales } from './sales-query';\n";
const agent = resilientAgentProject.files['src/agent.ts'].replace('import { queryTool }', 'import { salesTools }').replace('[queryTool]', 'salesTools');
function projectFiles(stage: 'channel' | 'regions' | 'comparison') {
  const comparison = stage === 'comparison', regions = stage !== 'channel';
  const query = comparison ? salesQuerySource : salesQuerySource.slice(0, salesQuerySource.indexOf(regions ? 'export function compareSales' : 'export function salesByRegion'));
  let tools = salesQueryToolsSource;
  if (!comparison) tools = tools.replace(', compareSales', '').replace('  const facts = new Map<string, QueryFact>();\n', '')
    .replace(/  adapters.registerTool\(queryTool.name, args => \{[\s\S]*?\n  \}\);/, '  adapters.registerTool(queryTool.name, args => querySales(data, querySchema.parse(args)));')
    .split('\n').filter(line => !line.includes('adapters.registerTool(comparisonTool.name')).join('\n');
  if (!regions) tools = tools.replace(', salesByRegion', '').split('\n').filter(line => !line.includes('adapters.registerTool(regionTool.name')).join('\n');
  const prompt = resilientAgentProject.files['src/prompt.ts'].replace('销售问题必须先调用 query_sales，保留工具筛选条件、单位和来源。', `查询使用 query_sales；${regions ? '地区排名使用 sales_by_region；' : ''}${comparison ? '两月比较先用 query_sales 取得两期同范围事实，再调用 compare_sales 由程序计算；' : ''}省略地区或渠道时不额外收窄。保留筛选条件、单位与来源，按实际工具事实组织说明。`);
  return { ...resilientAgentProject.files, 'src/prompt.ts': prompt,
    'src/sales-query-contract.ts': salesQueryContractSource.replace('export const salesTools = [queryTool, regionTool, comparisonTool];', `export const salesTools = [queryTool${regions ? ', regionTool' : ''}${comparison ? ', comparisonTool' : ''}];`),
    'src/tool-contract.ts': bridge, 'src/sales-query.ts': query, 'src/query-sales.ts': queryBridge,
    'src/tools.ts': tools, 'src/grounded-answer.ts': grounded, 'src/agent.ts': agent,
    ...(comparison ? { 'src/limits.ts': 'export const limits = { modelRequests: 4, toolCalls: 6, steps: 10 };\n' } : {}),
  };
}
export const channelQueryProject: ProjectSource = { ...resilientAgentProject, version: 'sales-channel-v1', files: projectFiles('channel') };
export const regionSummaryProject: ProjectSource = { ...channelQueryProject, version: 'sales-regions-v1', files: projectFiles('regions') };
export const salesComparisonProject: ProjectSource = { ...regionSummaryProject, version: 'sales-comparison-v1', files: projectFiles('comparison') };
export const channelQueryStarter: ProjectSource = { ...resilientAgentProject, version: 'sales-channel-start-v1', files: { ...resilientAgentProject.files,
  'src/sales-query-contract.ts': channelQueryProject.files['src/sales-query-contract.ts'],
  'src/sales-query.ts': channelQueryProject.files['src/sales-query.ts'].replace(' && (query.channel === undefined || row.channel === query.channel)', ''),
} };
export const salesRegionChallengeStarter: ProjectSource = { ...salesComparisonProject, version: 'sales-region-challenge-start-v1', files: { ...salesComparisonProject.files,
  'src/sales-query-contract.ts': salesComparisonProject.files['src/sales-query-contract.ts'].replace('export const salesTools = [queryTool, regionTool, comparisonTool];', 'export const salesTools = [queryTool, comparisonTool];'),
  'src/tools.ts': salesComparisonProject.files['src/tools.ts'].split('\n').filter(line => !line.includes('adapters.registerTool(regionTool.name')).join('\n'),
} };
export const salesComparisonInitialProject: ProjectSource = { ...salesComparisonProject, version: 'sales-comparison-v1-initial', files: { ...salesComparisonProject.files,
  'src/sales-query.ts': salesComparisonProject.files['src/sales-query.ts'].replace("  if (before.amountCents === 0) return { ...base, status: 'zero_base', deltaCents, growthRate: null, reason: 'zero_base' };\n", ''),
} };
export const salesQueryDebugInitialProject: ProjectSource = { ...salesComparisonProject, version: 'sales-comparison-v1-debug-initial', files: { ...salesComparisonProject.files,
  'src/sales-query.ts': salesComparisonProject.files['src/sales-query.ts'].replace(' && (query.channel === undefined || row.channel === query.channel)', ' || (query.channel === undefined || row.channel === query.channel)'),
} };
export const salesQueryDebugStarter: ProjectSource = { ...salesComparisonProject, version: 'sales-query-debug-start-v1', files: { ...salesComparisonProject.files,
  'src/sales-query-contract.ts': salesComparisonProject.files['src/sales-query-contract.ts'].replace('  const args = (call.name', "  // Teaching fault: the decoded month is overwritten before validation.\n  if (decoded && typeof decoded === 'object') decoded = { ...decoded, month: '2026-13' };\n  const args = (call.name"),
  'src/sales-query.ts': salesComparisonProject.files['src/sales-query.ts'].replace(' && (query.channel === undefined || row.channel === query.channel)', ' || (query.channel === undefined || row.channel === query.channel)'),
} };
