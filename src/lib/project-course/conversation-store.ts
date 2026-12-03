import type { ProjectSource } from '../execution/types';
import { getSnapshotProject, type AssistantTurn, type SnapshotTarget } from './conversation';
import type { ConversationalProjectLesson, ProjectLesson } from './guide';
import {
  evaluateConversationPrompt,
  type ConversationPhase,
  type PromptEvaluationResult,
} from './intent-matcher';
import type { RecordStorage } from './record-storage';

export const lessonConversationsKey = 'agent-lab:lesson-conversations:v1';

export type ConversationTurnKind =
  | 'prompt'
  | 'feedback'
  | 'advance'
  | 'fast-forward'
  | 'intermediate'
  | 'diagnostic-round';

export interface ConversationTurnRecord {
  id: string;
  role: 'learner' | 'assistant';
  kind: ConversationTurnKind;
  text: string;
  createdAt: string;
  matchedIds?: string[];
  missingIds?: string[];
  showFallbackPrompt?: boolean;
  recommendedPrompt?: string;
  fastForwardNote?: string;
  snapshot?: SnapshotTarget;
  roundIndex?: number;
  assistantTurn?: AssistantTurn;
}

export interface LessonConversationRecord {
  lessonId: string;
  lessonVersion: string;
  phase: ConversationPhase;
  activeSnapshot: SnapshotTarget;
  roundIndex: number;
  failedAttempts: number;
  observedStarter: boolean;
  turns: ConversationTurnRecord[];
  updatedAt: string;
}

export interface LessonConversationsData {
  schema: 1;
  lessons: Record<string, LessonConversationRecord>;
}

export interface LessonConversationsState {
  status: 'loading' | 'saving' | 'saved' | 'failed';
  record: LessonConversationsData;
  loaded: boolean;
  error: string | null;
  originalRaw: string | null;
}

export interface SubmitPromptOutcome {
  evaluation: PromptEvaluationResult;
  record: LessonConversationRecord;
  saved: boolean;
}

const emptyData = (): LessonConversationsData => ({ schema: 1, lessons: {} });

function asText(value: unknown, label: string): string {
  if (typeof value !== 'string') throw new Error(`无效对话记录：${label}`);
  return value;
}

function asNonNegativeInt(value: unknown, label: string): number {
  if (!Number.isSafeInteger(value) || Number(value) < 0) throw new Error(`无效对话记录：${label}`);
  return Number(value);
}

function asObject(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`无效对话记录：${label}`);
  }
  return value as Record<string, unknown>;
}

function asPhase(value: unknown): ConversationPhase {
  if (value === 'unstarted' || value === 'round-1' || value === 'completed') return value;
  throw new Error('无效对话阶段');
}

function asSnapshot(value: unknown): SnapshotTarget {
  if (value === 'starter' || value === 'intermediate' || value === 'reference') return value;
  throw new Error('无效快照标记');
}

function asTurnKind(value: unknown): ConversationTurnKind {
  if (
    value === 'prompt' ||
    value === 'feedback' ||
    value === 'advance' ||
    value === 'fast-forward' ||
    value === 'intermediate' ||
    value === 'diagnostic-round'
  ) {
    return value;
  }
  throw new Error('无效对话轮次类型');
}

function readTurn(value: unknown): ConversationTurnRecord {
  const item = asObject(value, 'turn');
  const role = item.role === 'learner' || item.role === 'assistant' ? item.role : null;
  if (!role) throw new Error('无效对话角色');
  return {
    id: asText(item.id, 'turn.id'),
    role,
    kind: asTurnKind(item.kind),
    text: asText(item.text, 'turn.text'),
    createdAt: asText(item.createdAt, 'turn.createdAt'),
    ...(Array.isArray(item.matchedIds) ? { matchedIds: item.matchedIds.map(v => asText(v, 'matchedId')) } : {}),
    ...(Array.isArray(item.missingIds) ? { missingIds: item.missingIds.map(v => asText(v, 'missingId')) } : {}),
    ...(typeof item.showFallbackPrompt === 'boolean' ? { showFallbackPrompt: item.showFallbackPrompt } : {}),
    ...(typeof item.recommendedPrompt === 'string' ? { recommendedPrompt: item.recommendedPrompt } : {}),
    ...(typeof item.fastForwardNote === 'string' ? { fastForwardNote: item.fastForwardNote } : {}),
    ...(item.snapshot !== undefined ? { snapshot: asSnapshot(item.snapshot) } : {}),
    ...(item.roundIndex !== undefined ? { roundIndex: asNonNegativeInt(item.roundIndex, 'roundIndex') } : {}),
    ...(item.assistantTurn && typeof item.assistantTurn === 'object'
      ? { assistantTurn: structuredClone(item.assistantTurn as AssistantTurn) }
      : {}),
  };
}

export function readLessonConversationsData(value: unknown): LessonConversationsData {
  const root = asObject(value, 'root');
  if (root.schema !== 1) throw new Error('对话记录版本无效');
  const rawLessons = asObject(root.lessons, 'lessons');
  const lessons: Record<string, LessonConversationRecord> = {};

  for (const [id, entry] of Object.entries(rawLessons)) {
    const item = asObject(entry, `lessons.${id}`);
    const lessonId = asText(item.lessonId, 'lessonId');
    if (lessonId !== id) throw new Error('对话课时标识不匹配');
    if (!Array.isArray(item.turns)) throw new Error('无效对话消息列表');
    lessons[id] = {
      lessonId,
      lessonVersion: asText(item.lessonVersion, 'lessonVersion'),
      phase: asPhase(item.phase),
      activeSnapshot: asSnapshot(item.activeSnapshot),
      roundIndex: item.roundIndex === undefined ? 0 : asNonNegativeInt(item.roundIndex, 'roundIndex'),
      failedAttempts: asNonNegativeInt(item.failedAttempts, 'failedAttempts'),
      observedStarter: Boolean(item.observedStarter),
      turns: item.turns.map(readTurn),
      updatedAt: asText(item.updatedAt, 'updatedAt'),
    };
  }

  return { schema: 1, lessons };
}

export function createInitialLessonConversationRecord(
  lesson: Pick<ProjectLesson, 'id' | 'version'>,
): LessonConversationRecord {
  return {
    lessonId: lesson.id,
    lessonVersion: lesson.version,
    phase: 'unstarted',
    activeSnapshot: 'starter',
    roundIndex: 0,
    failedAttempts: 0,
    observedStarter: false,
    turns: [],
    updatedAt: '',
  };
}

/**
 * Resolves the concrete ProjectSource mounted in the sandbox for a lesson's
 * persisted conversation state, keeping S5 task checkpoint sourceDigest stable across reloads.
 */
export function resolveMountedSnapshot(
  lesson: Pick<ProjectLesson, 'starter' | 'reference' | 'conversation'>,
  record?: Pick<LessonConversationRecord, 'activeSnapshot'>,
): ProjectSource {
  const target: SnapshotTarget = record?.activeSnapshot ?? 'starter';
  return getSnapshotProject(lesson, target) ?? lesson.starter;
}

function nextTurnId(): string {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `turn-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function buildMissingFeedbackText(evaluation: Extract<PromptEvaluationResult, { outcome: 'needs-more-detail' }>): string {
  const missingLabels = evaluation.missingCriteria.map(item => `「${item.label}」`).join('、');
  const firstHint = evaluation.missingCriteria[0]?.hint;
  const prefix =
    evaluation.matchedIds.length > 0
      ? `已覆盖 ${evaluation.matchedIds.length} 项要求，还缺少${missingLabels}。`
      : `当前描述还缺少${missingLabels}。`;
  return firstHint ? `${prefix}${firstHint}` : prefix;
}

export class LessonConversationStore {
  private readonly serverState: LessonConversationsState = {
    status: 'loading',
    record: emptyData(),
    loaded: false,
    error: null,
    originalRaw: null,
  };
  private state: LessonConversationsState = this.serverState;
  private writable = false;
  private listeners = new Set<() => void>();
  private loading?: Promise<void>;
  private revision = 0;
  private writes: Promise<void> = Promise.resolve();
  private pending?: { revision: number; promise: Promise<boolean> };

  constructor(private storage: () => RecordStorage) {}

  getSnapshot = () => this.state;
  getServerSnapshot = () => this.serverState;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private publish(next: LessonConversationsState) {
    this.state = next;
    for (const listener of this.listeners) listener();
  }

  load() {
    return (this.loading ??= this.loadRecord());
  }

  private async loadRecord() {
    if (this.state.loaded) return;
    let raw: string | null = null;
    let record = this.state.record;
    try {
      const storage = this.storage();
      raw = await storage.getItem(lessonConversationsKey);
      record = raw === null ? emptyData() : readLessonConversationsData(JSON.parse(raw));
      this.writable = true;
      this.publish({ status: 'saved', record, loaded: true, error: null, originalRaw: null });
    } catch {
      this.publish({
        ...this.state,
        status: 'failed',
        record,
        loaded: true,
        error: '对话记录无法读取，原记录未被覆盖。当前操作仅保留在页面中。',
        originalRaw: raw,
      });
    }
  }

  private update(nextRecord: LessonConversationsData): Promise<boolean> {
    if (!this.state.loaded) return Promise.resolve(false);
    this.revision++;
    this.publish({
      ...this.state,
      record: structuredClone(nextRecord),
      status: this.writable ? 'saving' : 'failed',
    });
    return this.retry();
  }

  retry = (): Promise<boolean> => {
    if (!this.state.loaded || !this.writable) return Promise.resolve(false);
    const revision = this.revision;
    if (this.pending?.revision === revision) return this.pending.promise;
    this.publish({ ...this.state, status: 'saving' });
    const captured = structuredClone(this.state.record);
    const promise = this.writes
      .then(async () => {
        const clean = readLessonConversationsData(captured);
        await this.storage().setItem(lessonConversationsKey, JSON.stringify(clean));
        if (revision === this.revision) {
          this.publish({ ...this.state, record: clean, status: 'saved', error: null });
        }
        return true;
      })
      .catch(() => {
        if (revision === this.revision) {
          this.publish({
            ...this.state,
            status: 'failed',
            error: '对话记录保存失败，当前对话仍在页面中，请稍后重试。',
          });
        }
        return false;
      })
      .finally(() => {
        if (this.pending?.promise === promise) this.pending = undefined;
      });
    this.pending = { revision, promise };
    this.writes = promise.then(() => undefined);
    return promise;
  };

  /**
   * Returns the persisted conversation state for a lesson.
   * When lesson.version advances beyond the stored lessonVersion, returns a clean unstarted state.
   */
  getLessonState(lesson: Pick<ProjectLesson, 'id' | 'version'>): LessonConversationRecord {
    const saved = this.state.record.lessons[lesson.id];
    if (!saved || saved.lessonVersion !== lesson.version) {
      return createInitialLessonConversationRecord(lesson);
    }
    return saved;
  }

  async markObservedStarter(lesson: Pick<ProjectLesson, 'id' | 'version'>): Promise<boolean> {
    const current = this.getLessonState(lesson);
    if (current.observedStarter) return true;
    const nextEntry: LessonConversationRecord = {
      ...current,
      observedStarter: true,
      updatedAt: new Date().toISOString(),
    };
    return this.update({
      schema: 1,
      lessons: {
        ...this.state.record.lessons,
        [lesson.id]: nextEntry,
      },
    });
  }

  async submitPrompt(lesson: ConversationalProjectLesson, input: string): Promise<SubmitPromptOutcome> {
    const current = this.getLessonState(lesson);
    const trimmed = input.trim();
    const evaluation = evaluateConversationPrompt(
      lesson.conversation,
      {
        phase: current.phase,
        roundIndex: current.roundIndex,
        failedAttempts: current.failedAttempts,
      },
      trimmed,
    );

    const now = new Date().toISOString();
    const learnerTurn: ConversationTurnRecord = {
      id: nextTurnId(),
      role: 'learner',
      kind: 'prompt',
      text: trimmed,
      createdAt: now,
    };

    let assistantRecord: ConversationTurnRecord;
    if (evaluation.outcome === 'needs-more-detail') {
      assistantRecord = {
        id: nextTurnId(),
        role: 'assistant',
        kind: 'feedback',
        text: buildMissingFeedbackText(evaluation),
        createdAt: now,
        matchedIds: evaluation.matchedIds,
        missingIds: evaluation.missingIds,
        showFallbackPrompt: evaluation.showFallbackPrompt,
        recommendedPrompt: evaluation.recommendedPrompt,
        snapshot: evaluation.nextSnapshot,
        ...(evaluation.nextRoundIndex !== undefined ? { roundIndex: evaluation.nextRoundIndex } : {}),
      };
    } else {
      const kind: ConversationTurnKind =
        evaluation.outcome === 'fast-forward'
          ? 'fast-forward'
          : evaluation.outcome === 'advance-intermediate'
            ? 'intermediate'
            : evaluation.outcome === 'advance-diagnostic-round'
              ? 'diagnostic-round'
              : 'advance';
      assistantRecord = {
        id: nextTurnId(),
        role: 'assistant',
        kind,
        text: evaluation.assistant.intentSummary,
        createdAt: now,
        matchedIds: evaluation.matchedIds,
        missingIds: evaluation.missingIds,
        ...(evaluation.outcome === 'fast-forward' ? { fastForwardNote: evaluation.fastForwardNote } : {}),
        snapshot: evaluation.nextSnapshot,
        ...(evaluation.outcome === 'advance' || evaluation.outcome === 'advance-diagnostic-round'
          ? evaluation.nextRoundIndex !== undefined
            ? { roundIndex: evaluation.nextRoundIndex }
            : {}
          : {}),
        assistantTurn: structuredClone(evaluation.assistant),
      };
    }

    const nextRoundIndex =
      'nextRoundIndex' in evaluation && evaluation.nextRoundIndex !== undefined
        ? evaluation.nextRoundIndex
        : current.roundIndex;

    const nextEntry: LessonConversationRecord = {
      lessonId: lesson.id,
      lessonVersion: lesson.version,
      phase: evaluation.nextPhase,
      activeSnapshot: evaluation.nextSnapshot,
      roundIndex: nextRoundIndex,
      failedAttempts: evaluation.failedAttempts,
      observedStarter: current.observedStarter,
      turns: [...current.turns, learnerTurn, assistantRecord],
      updatedAt: now,
    };

    const saved = await this.update({
      schema: 1,
      lessons: {
        ...this.state.record.lessons,
        [lesson.id]: nextEntry,
      },
    });

    return { evaluation, record: nextEntry, saved };
  }

  /**
   * Resets only the specified lesson's conversation phase and history (`重走本课对话`),
   * leaving all other lessons and passed check records intact.
   */
  async resetLesson(lesson: Pick<ProjectLesson, 'id' | 'version'>): Promise<boolean> {
    const nextLessons = { ...this.state.record.lessons };
    delete nextLessons[lesson.id];
    return this.update({
      schema: 1,
      lessons: nextLessons,
    });
  }
}
