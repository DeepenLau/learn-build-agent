import type { ExecutionOptions, ProjectSource, SandboxRequest, SandboxResult } from '../execution/types';
import { readProjectSource } from '../project-course/source';
import type { McpScenario } from './types';
import { McpBoundaryError } from './types';
export interface McpSnapshot {
    project: ProjectSource;
    hasData: boolean;
    data?: unknown;
    scenario?: McpScenario;
}
export type McpQueryRunner = (action: {
    kind: 'describe';
} | {
    kind: 'call';
    name: string;
    arguments: unknown;
}, signal: AbortSignal) => Promise<unknown>;
export type ScopedExecutor = (request: SandboxRequest, options?: ExecutionOptions) => Promise<SandboxResult>;
const entry = '__mcp_bridge__/entry.ts';
// This entry imports learner code only inside QuickJS. It is never imported by Node.
const bridge = `import { createMcpTools } from '../src/mcp-service';
export async function run(action, adapters) {
  const tools = createMcpTools({ hasData: adapters.hasData, data: adapters.data });
  if (!Array.isArray(tools) || tools.length > 8) throw new Error('invalid_mcp_service');
  if (action.kind === 'describe') return tools.map(tool => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema }));
  const tool = tools.find(tool => tool.name === action.name);
  if (!tool || typeof tool.execute !== 'function') return { ok: false, code: 'unknown_tool' };
  try { return { ok: true, value: await tool.execute(action.arguments) }; }
  catch (error) { return { ok: false, code: error && error.name === 'ZodError' ? 'invalid_arguments' : 'data_unavailable' }; }
}`;
export function createQueryRunner(snapshot: McpSnapshot, execute: ScopedExecutor): McpQueryRunner {
    const source = readProjectSource(snapshot.project);
    if (Object.hasOwn(source.files, entry) || !Object.hasOwn(source.files, 'src/mcp-service.ts'))
        throw new McpBoundaryError('mcp_query');
    const project = { ...source, entry, files: { ...source.files, [entry]: bridge } };
    return async (action, signal) => {
        const result = await execute({ project, input: action, ...(snapshot.hasData ? { data: structuredClone(snapshot.data) } : {}), budget: { timeMs: 5000, outputChars: 16000 } }, { signal, mcp: null });
        if (result.status !== 'completed')
            throw new McpBoundaryError(signal.aborted ? 'mcp_stopped' : result.status === 'limited' ? 'mcp_timeout' : 'mcp_query');
        return result.value;
    };
}
