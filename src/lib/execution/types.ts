import type { TaskHandler } from '../project-course/task-types';
import type { AnalysisData, AnalysisFailure } from '../analysis/types';
import type { PreferenceHandler } from '../project-course/preference-store';
import type { ReportHandler } from '../project-course/report-store';
import type { McpHandler } from '../mcp/types';
export type ExecutionStatus = 'completed' | 'failed' | 'limited' | 'stopped';
export interface ExecutionBudget { timeMs: number; outputChars: number; memoryBytes: number; maxSteps?: number; maxRequests?: number; maxOutputTokens?: number }
export interface ProjectSource { id: string; version: string; entry: string; files: Record<string, string> }
export type ProjectScenario = 'circuit-report-omit-missing' | 'circuit-report-false-complete' | 'mcp-circuit-down' | 'mcp-circuit-recover' | 'mcp-circuit-region' | 'retry-network' | 'retry-final-network' | 'retry-report-network' | 'retry-permission' | 'retry-wait' | 'retry-wait-equal' | 'retry-wait-long' | 'retry-wait-unknown' | 'hostile-wrong-amount' | 'hostile-document' | 'hostile-page' | 'hostile-tool' | 'hostile-analysis' | 'hostile-network' | 'hostile-approval' | 'query-duplicate-requests' | 'analysis-wrong-amount' | 'analysis-wrong-quantity' | 'analysis-wrong-source' | 'analysis-missing-field' | 'analysis-log' | 'analysis-compile' | 'analysis-runtime' | 'analysis-cpu' | 'analysis-memory' | 'analysis-output' | 'analysis-network' | 'analysis-file' | 'analysis-secret' | 'analysis-pending' | 'analysis-invalid-args' | 'report-wrong-amount' | 'report-wrong-scope' | 'report-missing-source' | 'report-bad-json' | 'mcp-no-tools' | 'mcp-text-only' | 'mcp-conflicting-result' | 'mcp-tool-failure' | 'normal' | 'stream-start-failure' | 'stream-interrupted' | 'structured-alternate' | 'structured-bad-json' | 'structured-negative' | 'structured-string' | 'structured-missing' | 'structured-decimal' | 'structured-empty' | 'structured-unsafe' | 'loop-many-tools' | 'query-invalid-channel' | 'loop-slow-final' | 'loop-empty' | 'loop-duplicate-id' | 'loop-reused-id' | 'loop-no-final' | 'loop-reversed' | 'loop-sequential' | 'tool-changed-id' | 'tool-unknown' | 'tool-prototype' | 'tool-bad-json' | 'tool-missing-month' | 'tool-bad-month' | 'tool-bad-region' | 'tool-extra-args' | 'tool-wrong-fact' | 'tool-bad-final' | 'model-authentication' | 'model-permission' | 'model-balance' | 'model-rate-limit-wait' | 'model-rate-limit-exhausted' | 'model-rate-limit-long' | 'model-rate-limit-unknown' | 'model-timeout' | 'model-network' | 'model-response-format' | 'mcp-document-injection' | 'mcp-page-injection' | 'mcp-slow-query' | 'mcp-wrong-scope' | 'mcp-wrong-dataset' | 'mcp-poisoned-description' | 'mcp-poisoned-result' | 'mcp-protocol-error' | 'mcp-disconnect' | 'repair-compile' | 'repair-runtime' | 'repair-stale' | 'repair-outside' | 'repair-budget' | 'repair-data' | 'repair-permission' | 'repair-command' | 'repair-unchanged' | 'repair-ambiguous' | 'repair-unrelated' | 'repair-claim' | 'repair-current-only' | 'repair-repeat-error' | 'repair-capability' | 'repair-resource';
export interface ConversationSnapshot { id: string; revision: number; state: unknown }
export type SandboxRequest = ({ code: string; project?: never; input?: never } | { project: ProjectSource; code?: never; input?: unknown }) & { conversation?: ConversationSnapshot; data?: unknown; scenario?: ProjectScenario; budget?: Partial<ExecutionBudget>; simulation?: Simulation; runId?: string; mode?: 'simulated' | 'real' };
export interface SandboxResult { failure?: AnalysisFailure; conversationError?: string; conversation?: ConversationSnapshot; status: ExecutionStatus; logs: string[]; value?: unknown; error?: string; elapsedMs: number; events?: TraceEvent[]; outputText?: string; errorKind?: 'execution' | 'infrastructure'; source?: SourceLocation; projectSnapshot?: { id: string; projectId: string; version: string; sourceDigest: string; input: unknown; data?: unknown; scenario: ProjectScenario; mode?: 'simulated' | 'real'; model?: { provider: 'openai' | 'deepseek'; model: string } } }
export interface ExecutionSnapshot { id: string; lessonId: string; lessonVersion: string; code: string; purpose: 'run' | 'check'; mode: 'simulated' | 'real'; model?: { provider: 'openai' | 'deepseek'; model: string } }
export interface ExecutionResult extends SandboxResult { snapshot: ExecutionSnapshot }
export interface CheckResult { id: string; label: string; passed: boolean; actual?: unknown; expected?: unknown; error?: string }

export interface SourceLocation { file?: string; line: number; column: number }
export const traceEventKinds = ['tool-reuse', 'wait-start', 'wait-end', 'analysis-start', 'analysis-log', 'analysis-result', 'mcp-message', 'mcp-state', 'model-request', 'model-response', 'tool-call', 'tool-result', 'text-delta', 'log', 'final', 'error'] as const;
export interface TraceEvent {
  runId: string;
  sequence: number;
  id: string;
  kind: typeof traceEventKinds[number];
  label: string;
  elapsedMs: number;
  durationMs?: number;
  callId?: string;
  operationId?: string;
  input?: unknown;
  output?: unknown;
  error?: string;
  source?: SourceLocation;
  /** 触发这一事件的完整调用链（从 source 开始由内到外），只在多于一帧时出现。 */
  stack?: SourceLocation[];
}
export interface ModelRequest { input: string | unknown[]; instructions?: string; tools?: unknown[]; max_output_tokens?: number; stream?: boolean; model?: string }
export interface FunctionCall { type: 'function_call'; call_id: string; name: string; arguments: string }
export interface ModelUsage { input_tokens?: number; output_tokens?: number; total_tokens?: number; input_tokens_details?: { cached_tokens?: number; cache_write_tokens?: number }; output_tokens_details?: { reasoning_tokens?: number } }
export interface ModelResponse { output_text: string; output: (FunctionCall | { type: string; [key: string]: unknown })[]; usage?: ModelUsage }
export interface SimulatedResponse { response?: ModelResponse; deltas?: string[]; error?: string; failAfterChunks?: number; delayMs?: number }
export interface ToolPreset { kind: 'query-sales' | 'sum-sales' | 'echo' | 'constant' | 'error'; value?: unknown; error?: string; delayMs?: number }
export interface Simulation { modelResponses: SimulatedResponse[]; modelPreset?: 'sales-intro'; tools?: Record<string, ToolPreset> }
export type ModelHandler = (request: ModelRequest, context: { signal: AbortSignal; onDelta: (text: string) => void }) => Promise<ModelResponse>;
export interface ExecutionOptions { task?:TaskHandler; /** Internal data-only analysis mode; never copied from SandboxRequest. */ analysisOnly?: true; /** Fixed analysis regression inputs, never copied from SandboxRequest. */ analysisCases?: AnalysisData[]; preference?: PreferenceHandler; report?: ReportHandler; /** Trusted MCP worker entry; never accepted from SandboxRequest. */ mcpQuery?: true; mcp?: McpHandler | null; signal?: AbortSignal; onEvent?: (event: TraceEvent) => void; model?: ModelHandler; simulatedModel?: ModelHandler }
