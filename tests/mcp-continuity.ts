import type {ProjectSource} from '../src/lib/execution/types';
import {salesComparisonProject} from '../src/lib/project-course/sales-query-projects';
import {mcpStarter,mcpValidatedProject} from '../src/lib/project-course/mcp-projects';
export const mcpPersonalBefore:ProjectSource={...salesComparisonProject,id:'my-business-assistant',version:'my-mcp-continuity-v1',files:{...salesComparisonProject.files,
  'src/main.ts':salesComparisonProject.files['src/main.ts'].replace('  registerSales(adapters);',"  input = input.trim();\n  if (!input) throw new Error('my_input_required');\n  registerSales(adapters);"),
  'src/prompt.ts':salesComparisonProject.files['src/prompt.ts']+"\n// 我的助理保留原输入守卫和业务指令。\n",
  'src/sales-query.ts':salesComparisonProject.files['src/sales-query.ts']+'\n// 我的查询仍由这份模块计算。\n',
  'src/sales-data.ts':salesComparisonProject.files['src/sales-data.ts'].replace('course-sales-v1','my-mcp-sales').replace('120000','125000'),
}};
const files:Record<string,string>={...mcpPersonalBefore.files};
for(const [path,code] of Object.entries(mcpStarter.files))if(!Object.hasOwn(files,path))files[path]=code;
export const mcpPersonalSupplied:ProjectSource={...mcpPersonalBefore,files:{...files}};
files['src/contracts.ts']=files['src/contracts.ts'].replace('export interface Adapters {','export interface Adapters {\n  mcp(request: unknown): Promise<unknown>;');
files['src/tools.ts']=files['src/tools.ts']
  .replace('export function registerSales(adapters: Adapters)','export function registerSales(adapters: Adapters, queryExecutor?: (args: unknown) => Promise<unknown>)')
  .replace('adapters.registerTool(queryTool.name, args => {','adapters.registerTool(queryTool.name, async args => {')
  .replace('queryFactSchema.parse(querySales(data, querySchema.parse(args)))','queryFactSchema.parse(queryExecutor ? await queryExecutor(querySchema.parse(args)) : querySales(data, querySchema.parse(args)))')
  .replace("error instanceof Error && error.message === 'comparison_scope'","error instanceof Error && error.message.startsWith('invalid_result：') ? 'invalid_result' : error instanceof Error && error.message === 'comparison_scope'")+'\nexport { querySales, querySchema, queryTool, queryFactSchema, salesTools };\n';
files['src/agent.ts']=files['src/agent.ts'].replace('instructions: string)','instructions: string, context?: { tools?: unknown[] })').replace('instructions, salesTools','instructions, context?.tools ?? salesTools');
files['src/mcp-result.ts']=mcpValidatedProject.files['src/mcp-result.ts'];
files['src/mcp-service.ts']=files['src/mcp-service.ts'].replace('description: queryTool.description,',"description: queryTool.description + ' 我的 MCP 查询说明。',");
files['src/main.ts']=files['src/main.ts'].replace("import { registerSales }", "import { initializeMcp, discoverMcp, queryMcp, closeMcp } from './mcp-client';\nimport { queryTransport } from './mcp-mode';\nimport { registerSales, salesTools }")
  .replace('  registerSales(adapters);\n  return runAgent(input, adapters, instructions);',`  if (queryTransport === 'local') {
    registerSales(adapters);
    return runAgent(input, adapters, instructions);
  }
  try {
    await initializeMcp(adapters);
    const discovered = await discoverMcp(adapters);
    const tools = [...salesTools.filter(tool => tool.name !== 'query_sales'), ...discovered];
    registerSales(adapters, args => queryMcp(adapters, args));
    return await runAgent(input, adapters, instructions, { tools });
  } finally { await closeMcp(adapters); }`);
export const mcpPersonalAfter:ProjectSource={...mcpPersonalBefore,files};
