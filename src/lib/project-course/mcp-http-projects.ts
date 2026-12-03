import type {ProjectSource} from '../execution/types';
import {mcpValidatedProject} from './mcp-projects';
const transport="export const mcpTransport: 'stdio' | 'http' = 'stdio';\n";
export const mcpHttpStarter:ProjectSource={...mcpValidatedProject,version:'mcp-http-start-v2',files:{...mcpValidatedProject.files,'src/mcp-transport.ts':transport}};
const httpClient="import { mcpTransport } from './mcp-transport';\n"+mcpValidatedProject.files['src/mcp-client.ts']
 .replace("z.enum(['memory', 'stdio'])","z.enum(['memory', 'stdio', 'http'])")
 .replace("{ method: 'initialize' }","{ method: 'initialize', transport: mcpTransport }")
 .replace("  await adapters.mcp({ method: 'close' });", "  try {\n    if (mcpTransport === 'http') await adapters.mcp({ method: 'terminate' });\n  } finally { await adapters.mcp({ method: 'close' }); }");
export const mcpHttpProject:ProjectSource={...mcpHttpStarter,version:'mcp-http-v2',files:{...mcpHttpStarter.files,'src/mcp-transport.ts':transport.replace("= 'stdio'", "= 'http'"),'src/mcp-client.ts':httpClient}};
const protocolErrors = `const known = ['invalid_result', 'comparison_scope', 'mcp_protocol', 'mcp_permission', 'mcp_denied', 'mcp_request', 'mcp_target', 'mcp_termination'];
export function classifyToolError(error: unknown): string {
  if (!(error instanceof Error)) return 'data_unavailable';
  return known.find(code => error.message === code || error.message.startsWith(code + '：')) ?? 'data_unavailable';
}
`;
const classifiedTools = "import { classifyToolError } from './mcp-errors';\n" + mcpHttpProject.files['src/tools.ts'].replace("error instanceof Error && error.message.startsWith('invalid_result：') ? 'invalid_result' : error instanceof Error && error.message === 'comparison_scope' ? 'comparison_scope' : 'data_unavailable'", "classifyToolError(error)");
export const mcpProtocolStarter:ProjectSource={...mcpHttpProject,version:'mcp-errors-start-v2',files:{...mcpHttpProject.files,'src/mcp-errors.ts':protocolErrors}};
export const mcpProtocolProject:ProjectSource={...mcpProtocolStarter,version:'mcp-errors-v2',files:{...mcpProtocolStarter.files,'src/tools.ts':classifiedTools}};
const connectionErrors=protocolErrors.replace("'mcp_termination'", "'mcp_termination', 'mcp_connection', 'mcp_timeout', 'mcp_stopped', 'mcp_closed'");
const connectionInitialClient=httpClient
 .replace('const discoveredTool', 'let available = false;\n\nconst discoveredTool')
 .replace("  return connection.parse(await adapters.mcp({ method: 'initialize', transport: mcpTransport }));", "  const result = connection.parse(await adapters.mcp({ method: 'initialize', transport: mcpTransport }));\n  available = true;\n  return result;")
 .replace("if (mcpTransport === 'http')", "if (mcpTransport === 'http' && available)")
 .replace("finally { await adapters.mcp", "finally { available = false; await adapters.mcp");
export const mcpConnectionInitialProject:ProjectSource={...mcpProtocolProject,version:'mcp-connection-v2-initial',files:{...mcpProtocolProject.files,'src/mcp-errors.ts':connectionErrors,'src/mcp-client.ts':connectionInitialClient}};
const connectionClient="import { classifyToolError } from './mcp-errors';\n"+connectionInitialClient
 .replace("  const value = await adapters.mcp({ method: 'tools/call', params: { name: 'query_sales', arguments: args } });\n  return parseMcpResult(value);", "  try {\n    const value = await adapters.mcp({ method: 'tools/call', params: { name: 'query_sales', arguments: args } });\n    return parseMcpResult(value);\n  } catch (error) {\n    if (['mcp_connection', 'mcp_closed'].includes(classifyToolError(error))) available = false;\n    throw error;\n  }");
export const mcpConnectionProject:ProjectSource={...mcpProtocolProject,version:'mcp-connection-v2',files:{...mcpProtocolProject.files,'src/mcp-errors.ts':connectionErrors,'src/mcp-client.ts':connectionClient}};
const scope = `import { z } from 'zod';
import { querySchema, queryFactSchema } from './tools';

export function verifyMcpFact(fact: z.infer<typeof queryFactSchema>, query: z.infer<typeof querySchema>, data: unknown) {
  const source = z.object({ dataset: z.string().min(1) }).passthrough().safeParse(data);
  if (!source.success || fact.dataset !== source.data.dataset) throw new Error('invalid_result：返回数据集不是本次数据集');
  if (JSON.stringify(fact.filters) !== JSON.stringify(query)) throw new Error('invalid_result：返回范围与实际请求不符');
  return fact;
}
`;
const scopeInitialClient = "import { querySchema } from './tools';\n" + connectionClient
 .replace("    const value = await adapters.mcp({ method: 'tools/call', params: { name: 'query_sales', arguments: args } });", "    const parsed = querySchema.safeParse(args);\n    if (!parsed.success) throw new Error('invalid_arguments：查询参数不符合约定');\n    const query = parsed.data;\n    const value = await adapters.mcp({ method: 'tools/call', params: { name: 'query_sales', arguments: query } });");
const scopeClient = "import { querySchema } from './tools';\nimport { salesFixture } from './sales-data';\nimport { verifyMcpFact } from './mcp-scope';\n" + connectionClient
 .replace("    const value = await adapters.mcp({ method: 'tools/call', params: { name: 'query_sales', arguments: args } });", "    const parsed = querySchema.safeParse(args);\n    if (!parsed.success) throw new Error('invalid_arguments：查询参数不符合约定');\n    const query = parsed.data;\n    const value = await adapters.mcp({ method: 'tools/call', params: { name: 'query_sales', arguments: query } });")
 .replace('    return parseMcpResult(value);', '    return verifyMcpFact(parseMcpResult(value), query, adapters.hasData ? adapters.data : salesFixture);');
export const mcpScopeStarter:ProjectSource={...mcpConnectionProject,version:'mcp-scope-start-v2',files:{...mcpConnectionProject.files,'src/mcp-scope.ts':scope}};
export const mcpScopeInitialProject:ProjectSource={...mcpScopeStarter,version:'mcp-scope-v2-initial',files:{...mcpScopeStarter.files,'src/mcp-client.ts':scopeInitialClient,'src/mcp-errors.ts':connectionErrors.replace("'invalid_result'", "'invalid_result', 'invalid_arguments'")}};
export const mcpScopeProject:ProjectSource={...mcpScopeStarter,version:'mcp-scope-v2',files:{...mcpScopeStarter.files,'src/mcp-client.ts':scopeClient,'src/mcp-errors.ts':connectionErrors.replace("'invalid_result'", "'invalid_result', 'invalid_arguments'")}};
export const mcpHttpChallengeStarter:ProjectSource={...mcpScopeProject,version:'mcp-http-challenge-start-v2',files:{...mcpScopeProject.files,'src/mcp-scope.ts':scope.replace("  if (JSON.stringify(fact.filters) !== JSON.stringify(query)) throw new Error('invalid_result：返回范围与实际请求不符');", "  // Teaching fault: only the result schema was checked; the query scope is skipped.")}};
