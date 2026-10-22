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
export function createQueryRunner(snapshot: McpSnapshot, execute: ScopedExecutor): McpQueryRunner {
    const source = readProjectSource(snapshot.project);
    if (!Object.hasOwn(source.files, 'src/mcp-service.ts'))
        throw new McpBoundaryError('mcp_query');

    return async (action, signal) => {
        const result = await execute({ project: source, input: action, ...(snapshot.hasData ? { data: structuredClone(snapshot.data) } : {}), budget: { timeMs: 5000, outputChars: 16000 } }, { signal, mcp: null, mcpQuery: true });
        if (result.status !== 'completed')
            throw new McpBoundaryError(signal.aborted ? 'mcp_stopped' : result.status === 'limited' ? 'mcp_timeout' : 'mcp_query');
        return result.value;
    };
}
