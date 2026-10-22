import { contextProject } from '../src/lib/project-course/context-project';
import { mcpValidatedProject } from '../src/lib/project-course/mcp-projects';

// Apply the MCP lesson's connection edits to the existing context core, retaining
// its history and completion callback alongside the discovered tool descriptions.
export const contextMcpProject = structuredClone(contextProject);
const files = contextMcpProject.files;
for (const [path, source] of Object.entries(mcpValidatedProject.files)) {
  if (!Object.hasOwn(files, path)) files[path] = source;
}
files['src/tools.ts'] = mcpValidatedProject.files['src/tools.ts'];
files['src/contracts.ts'] = files['src/contracts.ts'].replace('export interface Adapters {', 'export interface Adapters {\n  mcp(request: unknown): Promise<unknown>;');
files['src/agent.ts'] = files['src/agent.ts'].replace('context?: { items?', 'context?: { tools?: unknown[]; items?').replace('instructions, salesTools', 'instructions, context?.tools ?? salesTools');
files['src/mcp-service.ts'] = files['src/mcp-service.ts'].replace('description: queryTool.description,', "description: queryTool.description + ' 当前会话发现的查询描述。',");
files['src/main.ts'] = files['src/main.ts']
  .replace("import { registerSales }", "import { initializeMcp, discoverMcp, queryMcp, closeMcp } from './mcp-client';\nimport { registerSales, salesTools }")
  .replace('  registerSales(adapters);', `  try {
  await initializeMcp(adapters);
  const discovered = await discoverMcp(adapters);
  const tools = [...salesTools.filter(tool => tool.name !== 'query_sales'), ...discovered];
  registerSales(adapters, args => queryMcp(adapters, args));`)
  .replace('{ items: historyFor(session)', '{ tools, items: historyFor(session)')
  .replace('  return answer;', '  return answer;\n  } finally { await closeMcp(adapters); }');
