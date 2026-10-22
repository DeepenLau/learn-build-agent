// Trusted module loader executed inside QuickJS, outside the learner source allowance.
export const mcpQueryEntry = `import { createMcpTools } from './src/mcp-service';
export async function run(action, adapters) {
  const tools = createMcpTools({ hasData: adapters.hasData, data: adapters.data });
  if (!Array.isArray(tools) || tools.length > 8) throw new Error('invalid_mcp_service');
  if (action.kind === 'describe') return tools.map(tool => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema }));
  const tool = tools.find(tool => tool.name === action.name);
  if (!tool || typeof tool.execute !== 'function') return { ok: false, code: 'unknown_tool' };
  try { return { ok: true, value: await tool.execute(action.arguments) }; }
  catch (error) { return { ok: false, code: error && error.name === 'ZodError' ? 'invalid_arguments' : 'data_unavailable' }; }
}
globalThis.__projectRun = run;`;
