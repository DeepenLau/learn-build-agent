import type { ProjectSource } from '../execution/types';

export type SnapshotTarget = 'starter' | 'intermediate' | 'reference';

/** 唯一代码片段寻址：禁止手写行号，审计与加载时在目标快照文件内强制唯一精确匹配 */
export interface CodeAnchor {
  target: SnapshotTarget;
  file: string;
  snippet: string;
  endSnippet?: string;
}

export type VerificationAction =
  | { kind: 'run-sandbox'; label: string; input?: string; scenarioId?: string; disableMirror?: boolean }
  | { kind: 'switch-scenario'; label: string; scenarioId: string; disableMirror?: boolean }
  | { kind: 'run-checks'; label: string }
  | { kind: 'open-ledger'; label: string; tab: 'reports' | 'tasks' | 'sessions' | 'preferences' }
  | { kind: 'run-eval'; label: string; baseline?: 'evaluation-baseline' | 'starter' | 'stage-reference'; planPreset?: 'default' | 'two-month-replay' };

export interface LessonIntro {
  summary: string;
  scaffoldNotice: {
    text: string;
    anchors?: CodeAnchor[];
  };
  observe: {
    prompt: string;
    expectedPhenomenon: string;
    presetScenarioId?: string;
    disableMirror?: boolean;
    anchor?: CodeAnchor;
  };
  notes?: { title: string; body: string }[];
}

export interface IntentCriterion {
  id: string;
  label: string;
  hint: string;
  /** 小写与标点归一化后的同义词或轻量顺序共现模式（如 "input.*trim"）；紧邻否定前缀默认不计命中 */
  anyOf: string[];
  allowNegated?: boolean;
}

export interface AssistantCallout {
  anchor: CodeAnchor;
  text: string;
  simulationNote?: string;
}

export interface AssistantTurn {
  intentSummary: string;
  callouts: AssistantCallout[];
  nextAction: VerificationAction;
}

interface ConversationBase {
  intro: LessonIntro;
  relatedFiles?: string[];
  promptScaffold: 'guided' | 'challenge';
}

export interface SingleRoundConversation extends ConversationBase {
  mode: 'single-round';
  criteria: [IntentCriterion, IntentCriterion, ...IntentCriterion[]];
  referencePrompt: string;
  assistant: AssistantTurn;
}

export interface TwoRoundConversation extends ConversationBase {
  mode: 'two-round';
  intermediate: ProjectSource;
  round1: {
    baseCriteria: [IntentCriterion, ...IntentCriterion[]];
    partialPrompt: string;
    intermediateAssistant: AssistantTurn;
  };
  round2: {
    boundaryCriteria: [IntentCriterion, ...IntentCriterion[]];
    referencePrompt: string;
    fullReferencePrompt: string;
    finalAssistant: AssistantTurn;
    fastForwardNote: string;
  };
}

export interface DiagnosticRound {
  question: string;
  criteria: [IntentCriterion, IntentCriterion, ...IntentCriterion[]];
  referencePrompt: string;
  assistant: AssistantTurn;
}

export interface DiagnosticConversation extends ConversationBase {
  mode: 'diagnostic';
  rounds: [DiagnosticRound, ...DiagnosticRound[]];
  localDeliveryChecklist?: string[];
}

export type LessonConversation =
  | SingleRoundConversation
  | TwoRoundConversation
  | DiagnosticConversation;

export type ResolvedCodeAnchor =
  | {
      ok: true;
      target: SnapshotTarget;
      file: string;
      startLine: number;
      endLine: number;
      startColumn: number;
      endColumn: number;
      code: string;
      anchor: CodeAnchor;
    }
  | {
      ok: false;
      target: SnapshotTarget;
      file: string;
      reason: string;
      anchor: CodeAnchor;
    };

function findUniqueOffset(source: string, needle: string): { ok: true; offset: number } | { ok: false; reason: string } {
  if (!needle) return { ok: false, reason: '锚点代码片段不能为空' };
  const first = source.indexOf(needle);
  if (first < 0) return { ok: false, reason: `目标文件中未找到唯一片段：${JSON.stringify(needle)}` };
  if (source.indexOf(needle, first + 1) >= 0) {
    return { ok: false, reason: `目标文件中存在多处匹配，片段不唯一：${JSON.stringify(needle)}` };
  }
  return { ok: true, offset: first };
}

function positionAt(source: string, offset: number): { line: number; column: number } {
  const before = source.slice(0, offset);
  return {
    line: before.split('\n').length,
    column: offset - before.lastIndexOf('\n'),
  };
}

export function resolveCodeAnchorInProject(project: ProjectSource, anchor: CodeAnchor): ResolvedCodeAnchor {
  const source = project.files[anchor.file];
  if (source === undefined) {
    return { ok: false, target: anchor.target, file: anchor.file, reason: `目标快照缺少文件：${anchor.file}`, anchor };
  }
  const startMatch = findUniqueOffset(source, anchor.snippet);
  if (!startMatch.ok) {
    return { ok: false, target: anchor.target, file: anchor.file, reason: startMatch.reason, anchor };
  }
  let endOffset = startMatch.offset + anchor.snippet.length;
  if (anchor.endSnippet !== undefined) {
    const endMatch = findUniqueOffset(source, anchor.endSnippet);
    if (!endMatch.ok) {
      return { ok: false, target: anchor.target, file: anchor.file, reason: `结束片段解析失败：${endMatch.reason}`, anchor };
    }
    const candidateEnd = endMatch.offset + anchor.endSnippet.length;
    if (endMatch.offset < startMatch.offset || candidateEnd < endOffset) {
      return { ok: false, target: anchor.target, file: anchor.file, reason: '结束片段位置早于起始片段', anchor };
    }
    endOffset = candidateEnd;
  }

  const effectiveEnd = endOffset > startMatch.offset && source[endOffset - 1] === '\n' ? endOffset - 1 : endOffset;
  const start = positionAt(source, startMatch.offset);
  const end = positionAt(source, effectiveEnd);
  const lines = source.split('\n');
  return {
    ok: true,
    target: anchor.target,
    file: anchor.file,
    startLine: start.line,
    endLine: end.line,
    startColumn: start.column,
    endColumn: end.column,
    code: lines.slice(start.line - 1, end.line).join('\n'),
    anchor,
  };
}

export interface SnapshotContainer {
  starter: ProjectSource;
  reference: ProjectSource;
  conversation?: LessonConversation;
}

export function getSnapshotProject(lesson: SnapshotContainer, target: SnapshotTarget): ProjectSource | undefined {
  if (target === 'starter') return lesson.starter;
  if (target === 'reference') return lesson.reference;
  return lesson.conversation?.mode === 'two-round' ? lesson.conversation.intermediate : undefined;
}

export function resolveCodeAnchor(lesson: SnapshotContainer, anchor: CodeAnchor): ResolvedCodeAnchor {
  const project = getSnapshotProject(lesson, anchor.target);
  if (!project) {
    return {
      ok: false,
      target: anchor.target,
      file: anchor.file,
      reason: `当前课时不包含 ${anchor.target} 快照`,
      anchor,
    };
  }
  return resolveCodeAnchorInProject(project, anchor);
}

export function collectLessonCodeAnchors(conversation: LessonConversation): CodeAnchor[] {
  const anchors: CodeAnchor[] = [];
  if (conversation.intro.scaffoldNotice.anchors) {
    anchors.push(...conversation.intro.scaffoldNotice.anchors);
  }
  if (conversation.intro.observe.anchor) {
    anchors.push(conversation.intro.observe.anchor);
  }
  if (conversation.mode === 'single-round') {
    for (const callout of conversation.assistant.callouts) anchors.push(callout.anchor);
  } else if (conversation.mode === 'two-round') {
    for (const callout of conversation.round1.intermediateAssistant.callouts) anchors.push(callout.anchor);
    for (const callout of conversation.round2.finalAssistant.callouts) anchors.push(callout.anchor);
  } else {
    for (const round of conversation.rounds) {
      for (const callout of round.assistant.callouts) anchors.push(callout.anchor);
    }
  }
  return anchors;
}
