import type { ProjectSource } from '../execution/types';
import type { LessonConversation } from './conversation';

export * from './conversation';

export type ProjectLessonCheck =
  | 'graduation-contract' | 'graduation-data' | 'graduation-faults' | 'graduation-delivery' | 'graduation-replay' | 'graduation-complete'
  | 'circuit-open' | 'circuit-probe' | 'circuit-fallback' | 'circuit-partial' | 'circuit-challenge'
  | 'evaluation-trace' | 'evaluation-samples' | 'evaluation-rules' | 'evaluation-replay' | 'evaluation-regression' | 'evaluation-rating' | 'evaluation-comparison'
  | 'retry-classify' | 'retry-backoff' | 'retry-budget' | 'retry-handoff' | 'retry-challenge'
  | 'hostile-data' | 'hostile-scope' | 'hostile-partial' | 'hostile-fact' | 'hostile-analysis' | 'hostile-challenge'
  | 'task-order' | 'task-json' | 'task-checkpoint' | 'task-resume' | 'task-approval' | 'task-challenge'
  | 'repair-evidence' | 'repair-patch' | 'repair-review' | 'repair-boundaries' | 'repair-challenge'
  | 'analysis-contract' | 'analysis-artifact' | 'analysis-errors' | 'analysis-resources' | 'analysis-stop' | 'analysis-challenge'
  | 'cache-key' | 'cache-ttl' | 'cache-version' | 'cache-pool' | 'cache-singleflight' | 'cache-cancel' | 'cache-challenge'
  | 'mcp-http-lifecycle' | 'mcp-http-errors' | 'mcp-http-connection' | 'mcp-http-scope' | 'mcp-http-challenge'
  | 'preference-write' | 'preference-source' | 'preference-recall' | 'preference-context' | 'preference-correction' | 'preference-challenge'
  | 'report-contract' | 'report-facts' | 'report-request' | 'report-review' | 'report-delivery'
  | 'context-fixed' | 'context-window' | 'context-compact' | 'context-summary' | 'context-summary-validation' | 'context-summary-challenge'
  | 'mcp-initialize' | 'mcp-discovery' | 'mcp-query' | 'mcp-result' | 'mcp-challenge'
  | 'sales-filter' | 'sales-regions' | 'sales-comparison' | 'sales-tool-challenge' | 'sales-debug'
  | 'context-lifecycle' | 'context-output' | 'context-pairing' | 'context-followups'
  | 'loop-decision' | 'loop-batch' | 'loop-bounds' | 'loop-partial' | 'loop-challenge'
  | 'request' | 'instructions' | 'streaming' | 'stream-errors' | 'budget' | 'json' | 'fields'
  | 'tool-description' | 'tool-validation' | 'tool-execution' | 'tool-feedback' | 'model-errors';

export interface SuggestedInput {
  label: string;
  input: string | Record<string, unknown>;
  note?: string;
  /** True when this follow-up relies on an earlier turn in the same session. */
  requiresHistory?: boolean;
}

export interface ProjectLesson {
  id: string;
  title: string;
  order: number;
  stage: string;
  version: string;
  checksVersion: string;
  status: 'published';
  prerequisites: string[];
  legacyTopics: string[];
  starter: ProjectSource;
  reference: ProjectSource;
  input: string;
  suggestedInputs?: SuggestedInput[];
  sampleOutput: string | Record<string, unknown>;
  streaming?: boolean;
  optional?: boolean;
  modelErrors?: boolean;
  queryCache?: boolean;
  sampleInput?: unknown;
  sampleResult?: unknown;
  mcp?: boolean;
  mcpHttp?: boolean;
  evalPlanPreset?: 'two-month-replay';
  mirrorControl?: boolean;
  check: ProjectLessonCheck;
  conversation: LessonConversation;
}
