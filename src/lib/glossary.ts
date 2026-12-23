import type { CourseId } from './lessons/types';

export type GlossaryCategoryId = 'core' | 'coding' | 'harness' | 'protocols';

export interface GlossaryLessonRef {
  courseId: CourseId;
  lessonId: string;
}

export interface GlossaryEntrySpec {
  id: string;
  category: GlossaryCategoryId;
  /** Canonical English technical term used for cross-locale entity matching. */
  canonicalTerm: string;
  /** Optional alternative names or abbreviations for Schema.org DefinedTerm.alternateName. */
  alternateNames?: string[];
  /** Interactive Agent Lab lessons where learners implement or test this concept. */
  lessons: GlossaryLessonRef[];
}

export const GLOSSARY_CATEGORIES: readonly GlossaryCategoryId[] = [
  'core',
  'coding',
  'harness',
  'protocols',
] as const;

/**
 * Canonical catalog of AI Agent engineering concepts taught across Agent Lab courses.
 * Localized titles, Answer-First definitions, and engineering notes live in `src/i18n/glossary/<locale>.json`.
 */
export const GLOSSARY_ENTRIES: readonly GlossaryEntrySpec[] = [
  // Core Agent Architecture
  {
    id: 'agent-loop',
    category: 'core',
    canonicalTerm: 'Agent Loop',
    alternateNames: ['Tool-Use Loop', 'ReAct Loop'],
    lessons: [
      { courseId: 'build-agent', lessonId: 'loop' },
      { courseId: 'build-agent', lessonId: 'max-steps' },
      { courseId: 'coding-agent', lessonId: 'agent-loop' },
    ],
  },
  {
    id: 'tool-calling',
    category: 'core',
    canonicalTerm: 'Tool Calling',
    alternateNames: ['Function Calling'],
    lessons: [
      { courseId: 'build-agent', lessonId: 'tool-schema' },
      { courseId: 'build-agent', lessonId: 'tool-result' },
      { courseId: 'build-agent', lessonId: 'dispatch' },
    ],
  },
  {
    id: 'structured-output',
    category: 'core',
    canonicalTerm: 'Structured Output',
    alternateNames: ['JSON Schema Output'],
    lessons: [
      { courseId: 'build-agent', lessonId: 'json-schema-output' },
      { courseId: 'build-agent', lessonId: 'zod-validate' },
      { courseId: 'build-agent', lessonId: 'program-math' },
    ],
  },
  {
    id: 'execution-trace',
    category: 'core',
    canonicalTerm: 'Execution Trace',
    alternateNames: ['Agent Trajectory', 'Run Trace'],
    lessons: [
      { courseId: 'build-agent', lessonId: 'steps' },
      { courseId: 'build-agent', lessonId: 'trace-eval' },
    ],
  },
  {
    id: 'safety-boundaries',
    category: 'core',
    canonicalTerm: 'Safety Boundaries & Prompt Injection Defense',
    alternateNames: ['Prompt Injection Defense', 'Tool Allowlist'],
    lessons: [
      { courseId: 'build-agent', lessonId: 'tool-allowlist' },
      { courseId: 'build-agent', lessonId: 'prompt-injection' },
      { courseId: 'coding-agent', lessonId: 'protected-paths' },
      { courseId: 'agent-harness', lessonId: 'permission-rules' },
    ],
  },
  {
    id: 'agent-evals',
    category: 'core',
    canonicalTerm: 'Agent Evaluation (Evals)',
    alternateNames: ['Trajectory Evaluation', 'Behavioral Checks'],
    lessons: [
      { courseId: 'build-agent', lessonId: 'first-eval' },
      { courseId: 'build-agent', lessonId: 'trace-eval' },
      { courseId: 'agent-harness', lessonId: 'harness-eval' },
    ],
  },

  // Coding Agents & Context Engineering
  {
    id: 'coding-agent',
    category: 'coding',
    canonicalTerm: 'Coding Agent',
    alternateNames: ['Software Engineering Agent'],
    lessons: [
      { courseId: 'coding-agent', lessonId: 'read-tool' },
      { courseId: 'coding-agent', lessonId: 'edit-tool' },
      { courseId: 'coding-agent', lessonId: 'mini-pi' },
    ],
  },
  {
    id: 'context-compaction',
    category: 'coding',
    canonicalTerm: 'Context Compaction',
    alternateNames: ['History Summarization', 'Context Window Management'],
    lessons: [
      { courseId: 'build-agent', lessonId: 'summarize-history' },
      { courseId: 'coding-agent', lessonId: 'compaction' },
      { courseId: 'coding-agent', lessonId: 'compaction-files' },
      { courseId: 'agent-harness', lessonId: 'compaction-state' },
    ],
  },
  {
    id: 'agents-md',
    category: 'coding',
    canonicalTerm: 'Project Instructions (AGENTS.md)',
    alternateNames: ['AGENTS.md', 'Repository Context File'],
    lessons: [
      { courseId: 'coding-agent', lessonId: 'system-prompt' },
      { courseId: 'coding-agent', lessonId: 'agents-md' },
    ],
  },
  {
    id: 'session-tree',
    category: 'coding',
    canonicalTerm: 'JSONL Session & Branching Tree',
    alternateNames: ['Session Persistence', 'Session Tree'],
    lessons: [
      { courseId: 'coding-agent', lessonId: 'session-jsonl' },
      { courseId: 'coding-agent', lessonId: 'session-resume' },
      { courseId: 'coding-agent', lessonId: 'session-tree' },
    ],
  },

  // Agent Harness & Control Gates
  {
    id: 'agent-harness',
    category: 'harness',
    canonicalTerm: 'Agent Harness',
    alternateNames: ['Harness'],
    lessons: [
      { courseId: 'agent-harness', lessonId: 'hook-pipeline' },
      { courseId: 'agent-harness', lessonId: 'tail-reminder' },
      { courseId: 'agent-harness', lessonId: 'mini-harness' },
    ],
  },
  {
    id: 'plan-mode',
    category: 'harness',
    canonicalTerm: 'Plan Mode',
    alternateNames: ['Read-Only Planning Gate'],
    lessons: [
      { courseId: 'agent-harness', lessonId: 'plan-mode' },
      { courseId: 'agent-harness', lessonId: 'plan-approval' },
      { courseId: 'agent-harness', lessonId: 'plan-agent' },
    ],
  },
  {
    id: 'stop-gate',
    category: 'harness',
    canonicalTerm: 'Stop Gate',
    alternateNames: ['Verification Gate'],
    lessons: [
      { courseId: 'agent-harness', lessonId: 'module-tests' },
      { courseId: 'agent-harness', lessonId: 'stop-gate' },
      { courseId: 'agent-harness', lessonId: 'snapshot-rollback' },
    ],
  },
  {
    id: 'doom-loop-breaker',
    category: 'harness',
    canonicalTerm: 'Doom Loop Breaker',
    alternateNames: ['Repeated-Call Circuit Breaker'],
    lessons: [
      { courseId: 'agent-harness', lessonId: 'doom-loop' },
      { courseId: 'build-agent', lessonId: 'max-steps' },
    ],
  },
  {
    id: 'prompt-prefix-stability',
    category: 'harness',
    canonicalTerm: 'Prompt Prefix Stability',
    alternateNames: ['KV-Cache Friendly Prompting'],
    lessons: [
      { courseId: 'agent-harness', lessonId: 'stable-prefix' },
      { courseId: 'agent-harness', lessonId: 'tail-reminder' },
      { courseId: 'agent-harness', lessonId: 'batch-prune' },
    ],
  },
  {
    id: 'agent-skills',
    category: 'harness',
    canonicalTerm: 'On-Demand Skills',
    alternateNames: ['Agent Skills', 'Progressive Disclosure'],
    lessons: [
      { courseId: 'agent-harness', lessonId: 'skill-index' },
      { courseId: 'agent-harness', lessonId: 'load-skill' },
    ],
  },

  // Protocols & Multi-Agent Isolation
  {
    id: 'mcp',
    category: 'protocols',
    canonicalTerm: 'Model Context Protocol (MCP)',
    alternateNames: ['MCP'],
    lessons: [
      { courseId: 'build-agent', lessonId: 'mcp-sdk' },
      { courseId: 'build-agent', lessonId: 'mcp-server' },
    ],
  },
  {
    id: 'sub-agent-overlay-worktree',
    category: 'protocols',
    canonicalTerm: 'Sub-Agent & Overlay Worktree',
    alternateNames: ['Sub-Agent', 'Overlay Worktree', 'Isolated Multi-Agent Execution'],
    lessons: [
      { courseId: 'agent-harness', lessonId: 'spawn-agent' },
      { courseId: 'agent-harness', lessonId: 'overlay-worktree' },
      { courseId: 'agent-harness', lessonId: 'three-way-merge' },
      { courseId: 'agent-harness', lessonId: 'review-loop' },
    ],
  },
] as const;

export const GLOSSARY_ENTRY_IDS = GLOSSARY_ENTRIES.map((entry) => entry.id);
