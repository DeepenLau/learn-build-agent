import type {ProjectSource} from '../src/lib/execution/types';
import {continuedTaskProject} from './fixtures/task-continuation';
const preceding=continuedTaskProject();
import {mcpStarter,mcpValidatedProject} from '../src/lib/project-course/mcp-projects';
export const mcpPersonalBefore:ProjectSource={...preceding,id:'my-business-assistant',version:'my-mcp-continuity-v2',files:{...preceding.files,
  'src/main.ts':preceding.files['src/main.ts'].replace('input=input.trim();','input=input.trim();if(!input)throw new Error("my_input_required");'),
  'src/sales-data.ts':preceding.files['src/sales-data.ts'].replace('course-sales-v1','my-mcp-sales').replace('120000','125000'),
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
files['src/agent.ts']=files['src/agent.ts'].replace('context?: { items?', 'context?: { tools?: unknown[]; items?').replace('instructions, salesTools','instructions, context?.tools ?? salesTools');
files['src/mcp-result.ts']=mcpValidatedProject.files['src/mcp-result.ts'];
files['src/mcp-service.ts']=files['src/mcp-service.ts'].replace('description: queryTool.description,',"description: queryTool.description + ' 我的 MCP 查询说明。',");
files['src/queries.ts']=mcpValidatedProject.files['src/queries.ts'];
files['src/memory-observation.ts']="import { withQueries } from './queries';\n"+files['src/memory-observation.ts'].replace('await runAgent(value.question,adapters,instructions)','await withQueries(adapters,(active,tools)=>runAgent(value.question,active,instructions,{tools}))');
// Keep personal main's original S3 assembly. Wrap that one query path and the
// shared report/task question path, rather than replacing main with a reference.
files['src/conversation.ts']="import { withQueries } from './queries';\n"+files['src/conversation.ts']
  .replace('  const session =','  return withQueries(adapters, async (adapters, tools) => {\n  const session =')
  .replace('    ...options,','    ...options, tools: options.tools ?? tools,')
  .replace('  return answer;\n}', '  return answer;\n  });\n}');
files['src/main.ts']="import { withQueries } from './queries';\n"+files['src/main.ts']
  .replace("import { registerSales } from './tools';\n",'').replaceAll('registerSales(adapters);','')
  .replace('  input=personalQuestion(input);','  const question=personalQuestion(input);')
  .replace('  const session =','  return withQueries(adapters, async (adapters, tools) => {\n  const session =')
  .replace('runAgent(input, adapters','runAgent(question, adapters').replace('query:input','query:question')
  .replace('{items:', '{tools,items:').replace('{ items:', '{ tools, items:')
  .replace('  return answer;\n}', '  return answer;\n  });\n}');
export const mcpPersonalAfter:ProjectSource={...mcpPersonalBefore,files};
