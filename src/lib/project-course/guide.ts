import type { ProjectSource, SourceLocation } from '../execution/types';
import {
  getSnapshotProject,
  type LessonConversation,
  type SnapshotTarget,
} from './conversation';
import type { ProjectDraft } from './drafts';

export * from './conversation';

export type GuideBlock =
  | { kind: 'text' | 'observe' | 'task'; text: string }
  | { kind: 'code'; version: 'starter' | 'reference'; file: string; startLine: number; endLine: number }
  | { kind: 'diff'; file: string }
  | { kind: 'details'; title: string; text: string }
  | { kind: 'check' };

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

interface ProjectLessonBase {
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
}

export type ConversationalProjectLesson = ProjectLessonBase & {
  conversation: LessonConversation;
  blocks?: never;
};

export type LegacyProjectLesson = ProjectLessonBase & {
  blocks: GuideBlock[];
  conversation?: never;
};

export type ProjectLesson = ConversationalProjectLesson | LegacyProjectLesson;

export function isConversationalLesson(lesson: ProjectLesson): lesson is ConversationalProjectLesson {
  return 'conversation' in lesson && lesson.conversation !== undefined;
}

export function projectRunInput(draft: ProjectDraft, lessons: readonly ProjectLesson[]): string {
  return draft.input ?? lessons.find(lesson => lesson.id === draft.base.lessonId)?.input ?? '学习者';
}

export function referenceCode(
  lesson: ProjectLesson,
  block: { version: SnapshotTarget; file: string; startLine: number; endLine: number },
): string {
  const project = getSnapshotProject(lesson, block.version);
  const code = project?.files[block.file];
  const lines = code?.split('\n');
  if (!lines || block.startLine < 1 || block.endLine < block.startLine || block.endLine > lines.length) {
    throw new Error(`失效的课程代码引用：${lesson.id}/${block.file}`);
  }
  return lines.slice(block.startLine - 1, block.endLine).join('\n');
}

export function locateReference(project: ProjectSource, file: string, snippet: string): SourceLocation | undefined {
  const code = project.files[file];
  if (!code || !snippet) return;
  const offset = code.indexOf(snippet);
  if (offset < 0 || code.indexOf(snippet, offset + 1) >= 0) return;
  const before = code.slice(0, offset);
  return { file, line: before.split('\n').length, column: offset - before.lastIndexOf('\n') };
}
