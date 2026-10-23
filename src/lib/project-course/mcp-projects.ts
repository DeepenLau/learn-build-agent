import type { ProjectSource } from '../execution/types';
import { durableTaskProject } from './task-projects';

const service = `import { querySales, querySchema, queryTool, queryFactSchema } from './tools';
import { salesFixture } from './sales-data';

export function createMcpTools(context: { hasData: boolean; data: unknown }) {
  const data = context.hasData ? context.data : salesFixture;
  return [{
    name: queryTool.name,
    description: queryTool.description,
    inputSchema: queryTool.parameters,
    execute: (args: unknown) => queryFactSchema.parse(querySales(data, querySchema.parse(args))),
  }];
}
`;
const result = `import { z } from 'zod';
import { queryFactSchema } from './tools';

const envelope = z.object({
  isError: z.boolean().optional(),
  content: z.array(z.object({ type: z.string(), text: z.string().optional() }).passthrough()),
  structuredContent: z.unknown().optional(),
}).passthrough();

export function parseMcpResult(value: unknown) {
  let response: z.infer<typeof envelope>;
  try { response = envelope.parse(value); } catch { throw new Error('invalid_result：MCP 返回结构无效'); }
  if (response.isError) throw new Error('data_unavailable：MCP 工具执行失败');
  if (response.structuredContent === undefined) throw new Error('invalid_result：缺少结构化事实');
  const checked = queryFactSchema.safeParse(response.structuredContent);
  if (!checked.success) throw new Error('invalid_result：结构化事实不符合约定');
  return checked.data;
}
`;
const validatedResult = result.slice(0, result.indexOf("  if (response.structuredContent === undefined)")) + `  const texts = response.content.filter(item => item.type === 'text');
  if (texts.length !== 1 || typeof texts[0].text !== 'string') throw new Error('invalid_result：需要一段 JSON 事实文本');
  let decoded: unknown;
  try { decoded = JSON.parse(texts[0].text); } catch { throw new Error('invalid_result：事实文本不是 JSON'); }
  const text = queryFactSchema.safeParse(decoded);
  if (!text.success) throw new Error('invalid_result：事实文本不符合约定');
  if (response.structuredContent === undefined) return text.data;
  const structured = queryFactSchema.safeParse(response.structuredContent);
  if (!structured.success) throw new Error('invalid_result：结构化事实不符合约定');
  if (JSON.stringify(structured.data) !== JSON.stringify(text.data)) throw new Error('invalid_result：文本与结构化事实矛盾');
  return structured.data;
}
`;
const client = `import { z } from 'zod';
import type { Adapters } from './contracts';
import { parseMcpResult } from './mcp-result';

const discoveredTool = z.object({
  name: z.literal('query_sales'), description: z.string().min(1),
  inputSchema: z.object({ type: z.literal('object') }).passthrough(),
}).passthrough();

export async function initializeMcp(adapters: Adapters) {
  const connection = z.object({ transport: z.enum(['memory', 'stdio']), capabilities: z.object({ tools: z.object({}).passthrough() }) }).passthrough();
  return connection.parse(await adapters.mcp({ method: 'initialize' }));
}
export async function discoverMcp(adapters: Adapters) {
  const response = z.object({ tools: z.array(z.unknown()) }).parse(await adapters.mcp({ method: 'tools/list' }));
  const allowed = response.tools.map(item => discoveredTool.safeParse(item)).filter(item => item.success).map(item => item.data!);
  if (allowed.length !== 1) throw new Error('mcp_not_discovered：没有唯一的 query_sales');
  return allowed.map(tool => ({ type: 'function', name: tool.name, description: tool.description, parameters: tool.inputSchema, strict: false }));
}
export async function queryMcp(adapters: Adapters, args: unknown) {
  const value = await adapters.mcp({ method: 'tools/call', params: { name: 'query_sales', arguments: args } });
  return parseMcpResult(value);
}
export async function closeMcp(adapters: Adapters) {
  await adapters.mcp({ method: 'close' });
}
`;
const base = durableTaskProject;
const toolExports = '\nexport { querySales, querySchema, queryTool, queryFactSchema, salesTools };\n';
const tools = base.files['src/tools.ts']
  .replace('export function registerSales(adapters: Adapters)', 'export function registerSales(adapters: Adapters, queryExecutor?: (args: unknown) => Promise<unknown>)')
  .replace('adapters.registerTool(queryTool.name, args => {', 'adapters.registerTool(queryTool.name, async args => {')
  .replace('queryFactSchema.parse(querySales(data, querySchema.parse(args)))', 'queryFactSchema.parse(queryExecutor ? await queryExecutor(querySchema.parse(args)) : querySales(data, querySchema.parse(args)))')
  .replace("error instanceof Error && error.message === 'comparison_scope'", "error instanceof Error && error.message.startsWith('invalid_result：') ? 'invalid_result' : error instanceof Error && error.message === 'comparison_scope'")
  + toolExports;
const files = { ...base.files, 'src/tools.ts': base.files['src/tools.ts'] + toolExports,
  'src/contracts.ts': base.files['src/contracts.ts'].replace('export interface Adapters {','export interface Adapters {\n  mcp(request: unknown): Promise<unknown>;'),
  'src/mcp-service.ts': service, 'src/mcp-client.ts': client, 'src/mcp-result.ts': result,
  'src/mcp-mode.ts': "export const queryTransport: 'local' | 'mcp' = 'mcp';\n",
};
const initializedQueries = `import type { Adapters } from './contracts';
import { registerSales, salesTools } from './tools';
import { initializeMcp, closeMcp } from './mcp-client';

export async function withQueries<T>(adapters: Adapters, run: (active: Adapters, tools: unknown[]) => Promise<T>): Promise<T> {
  try {
    await initializeMcp(adapters);
    registerSales(adapters);
    return await run(adapters, salesTools);
  } finally { await closeMcp(adapters); }
}
`;
// Every actual question, including a resumed task, shares this preparation seam.
const conversation = "import { withQueries } from './queries';\n" + base.files['src/conversation.ts']
 .replace("  const session =", "  return withQueries(adapters, async (adapters, tools) => {\n  const session =")
 .replace('    ...options,', '    ...options, tools: options.tools ?? tools,')
 .replace('  return answer;\n}', '  return answer;\n  });\n}');
const observation = "import { withQueries } from './queries';\n" + base.files['src/memory-observation.ts']
 .replace('await runAgent(value.question,adapters,instructions)', 'await withQueries(adapters,(active,tools)=>runAgent(value.question,active,instructions,{tools}))');
const main = base.files['src/main.ts'].replace("import { registerSales } from './tools';\n", '').replaceAll('registerSales(adapters);', '');
const discoveredQueries = initializedQueries.replace('initializeMcp, closeMcp', 'initializeMcp, discoverMcp, closeMcp')
 .replace('    registerSales(adapters);', "    const discovered = await discoverMcp(adapters);\n    const tools = [...salesTools.filter(tool => tool.name !== 'query_sales'), ...discovered];\n    registerSales(adapters);")
 .replace('run(adapters, salesTools)', 'run(adapters, tools)');
const queryQueries = `import type { Adapters } from './contracts';
import { registerSales, salesTools } from './tools';
import { initializeMcp, discoverMcp, queryMcp, closeMcp } from './mcp-client';
import { queryTransport } from './mcp-mode';

export async function withQueries<T>(adapters: Adapters, run: (active: Adapters, tools: unknown[]) => Promise<T>): Promise<T> {
  if (queryTransport === 'local') {
    registerSales(adapters);
    return run(adapters, salesTools);
  }
  try {
    await initializeMcp(adapters);
    const discovered = await discoverMcp(adapters);
    const tools = [...salesTools.filter(tool => tool.name !== 'query_sales'), ...discovered];
    registerSales(adapters, args => queryMcp(adapters, args));
    return await run(adapters, tools);
  } finally { await closeMcp(adapters); }
}
`;
export const mcpStarter: ProjectSource = { ...base, version:'mcp-provided-v2', files:{...files,'src/queries.ts':initializedQueries} };
export const mcpInitializeProject: ProjectSource = {...base,version:'mcp-initialize-v2',files:{...files,'src/queries.ts':initializedQueries,'src/main.ts':main,'src/conversation.ts':conversation,'src/memory-observation.ts':observation}};
export const mcpDiscoveryProject: ProjectSource = {...mcpInitializeProject,version:'mcp-discover-v2',files:{...mcpInitializeProject.files,'src/queries.ts':discoveredQueries}};
export const mcpQueryProject: ProjectSource = {...mcpDiscoveryProject,version:'mcp-query-v2',files:{...mcpDiscoveryProject.files,'src/tools.ts':tools,'src/queries.ts':queryQueries}};
export const mcpValidatedProject: ProjectSource = {...mcpQueryProject,version:'mcp-result-v2',files:{...mcpQueryProject.files,'src/mcp-result.ts':validatedResult}};
export const mcpChallengeStarter: ProjectSource = {...mcpValidatedProject,version:'mcp-challenge-start-v2',files:{...mcpValidatedProject.files,'src/mcp-service.ts':service.replace('querySchema.parse(args)',"querySchema.parse({ month: querySchema.parse(args).month })")}};
