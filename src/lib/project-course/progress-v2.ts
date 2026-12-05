import type { CheckReport } from '../execution/check';
import type { LessonConversation } from './conversation';
import type { ProjectLesson } from './guide';
import {
  projectProgressKey,
  readProjectCheckReport,
  readProjectProgress,
} from './progress';
import type { RecordStorage } from './record-storage';
import { isCoreLesson } from './tracks';

export const projectProgressV2Key = 'agent-lab:project-progress:v2';

export interface ProjectLessonProgressMeta {
  id: string;
  stage: string;
  version: string;
  checksVersion: string;
  optional?: boolean;
  conversationMode?: LessonConversation['mode'];
  conversation?: Pick<LessonConversation, 'mode'>;
}

export function toLessonProgressMeta(lesson: ProjectLesson): ProjectLessonProgressMeta {
  return {
    id: lesson.id,
    stage: lesson.stage,
    version: lesson.version,
    checksVersion: lesson.checksVersion,
    ...(lesson.optional ? { optional: true } : {}),
    ...(lesson.conversation ? { conversationMode: lesson.conversation.mode } : {}),
  };
}

export type LessonProgressStatus = 'unstarted' | 'dialog-completed' | 'passed';

export type CompletedDialogMode = 'single-round' | 'two-round' | 'diagnostic' | 'manual-read';

export interface CompletedDialogRecord {
  lessonVersion: string;
  completedAt: string;
  mode: CompletedDialogMode;
  /** True when imported from v1 readings or marked read manually rather than completing a dialog. */
  manualRead?: boolean;
}

export interface ProjectProgressV2 {
  schema: 2;
  lastLessonId: string | null;
  completedDialogs: Record<string, CompletedDialogRecord>;
  checks: Record<string, CheckReport>;
}

export interface ProjectProgressV2State {
  status: 'loading' | 'saving' | 'saved' | 'failed';
  record: ProjectProgressV2;
  loaded: boolean;
  importedFromV1: boolean;
  error: string | null;
  originalRaw: string | null;
}

export interface StageProgressSummary {
  stage: string;
  total: number;
  passed: number;
  dialogCompleted: number;
  unstarted: number;
  optional: boolean;
}

export interface ProjectProgressSummary {
  /** Required main-track lesson count (108 across S1-S10; excludes E0 optional lessons). */
  requiredTotal: number;
  passedCount: number;
  dialogCompletedCount: number;
  unstartedCount: number;
  optionalTotal: number;
  optionalPassedCount: number;
  optionalDialogCompletedCount: number;
  /** 核心路径课时数与进度；主进度以它为准。 */
  coreTotal: number;
  corePassedCount: number;
  coreDialogCompletedCount: number;
  coreUnstartedCount: number;
  /** 主线中不在核心路径上的进阶课，单独计数。 */
  advancedTotal: number;
  advancedPassedCount: number;
  lastLessonId: string | null;
  statusByLessonId: Record<string, LessonProgressStatus>;
  byStage: Record<string, StageProgressSummary>;
}

const emptyV2 = (): ProjectProgressV2 => ({
  schema: 2,
  lastLessonId: null,
  completedDialogs: {},
  checks: {},
});

function asText(value: unknown): string {
  if (typeof value !== 'string') throw new Error('无效学习记录');
  return value;
}

function asObject(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('无效学习记录');
  }
  return value as Record<string, unknown>;
}

function asDialogMode(value: unknown): CompletedDialogMode {
  if (
    value === 'single-round' ||
    value === 'two-round' ||
    value === 'diagnostic' ||
    value === 'manual-read'
  ) {
    return value;
  }
  throw new Error('无效对话完成模式');
}

export function readProjectProgressV2(value: unknown): ProjectProgressV2 {
  const item = asObject(value);
  if (item.schema !== 2) throw new Error('学习记录版本无效');
  const lastLessonId =
    item.lastLessonId === null || item.lastLessonId === undefined
      ? null
      : asText(item.lastLessonId);

  const rawDialogs = asObject(item.completedDialogs ?? {});
  const completedDialogs: Record<string, CompletedDialogRecord> = {};
  for (const [id, entry] of Object.entries(rawDialogs)) {
    const dialog = asObject(entry);
    completedDialogs[id] = {
      lessonVersion: asText(dialog.lessonVersion),
      completedAt: asText(dialog.completedAt),
      mode: asDialogMode(dialog.mode),
      ...(dialog.manualRead === true ? { manualRead: true } : {}),
    };
  }

  const rawChecks = asObject(item.checks ?? {});
  const checks: Record<string, CheckReport> = {};
  for (const [id, entry] of Object.entries(rawChecks)) {
    const report = readProjectCheckReport(entry);
    if (report.snapshot?.lessonId !== id) throw new Error('检查课时身份不匹配');
    checks[id] = report;
  }

  return {
    schema: 2,
    lastLessonId,
    completedDialogs,
    checks,
  };
}

/**
 * Derives the three-state learning status (`unstarted` | `dialog-completed` | `passed`)
 * for a lesson.
 *
 * Diagnostic lessons require BOTH all conversation rounds completed (non-manualRead)
 * AND a passed simulated check matching current `checksVersion`.
 */
export function deriveLessonProgressStatus(
  lesson: Pick<ProjectLessonProgressMeta, 'id' | 'checksVersion' | 'conversation' | 'conversationMode'>,
  progress: ProjectProgressV2,
): LessonProgressStatus {
  const report = progress.checks[lesson.id];
  const checkPassed =
    Boolean(report) &&
    report.status === 'passed' &&
    report.mode === 'simulated' &&
    report.checksVersion === lesson.checksVersion;

  const dialog = progress.completedDialogs[lesson.id];
  const hasDialogOrRead = Boolean(dialog);
  const completedFullDialog = Boolean(dialog && !dialog.manualRead);
  const mode = lesson.conversationMode ?? lesson.conversation?.mode;

  if (mode === 'diagnostic') {
    if (completedFullDialog && checkPassed) return 'passed';
    if (hasDialogOrRead) return 'dialog-completed';
    return 'unstarted';
  }

  if (checkPassed) return 'passed';
  if (hasDialogOrRead) return 'dialog-completed';
  return 'unstarted';
}

/**
 * Summarizes global and per-stage progress.
 * Optional E0 lessons are tracked separately and never included in the 108 required denominator.
 */
export function summarizeProjectProgress(
  lessons: readonly ProjectLessonProgressMeta[],
  progress: ProjectProgressV2,
): ProjectProgressSummary {
  let requiredTotal = 0;
  let passedCount = 0;
  let dialogCompletedCount = 0;
  let unstartedCount = 0;
  let optionalTotal = 0;
  let optionalPassedCount = 0;
  let optionalDialogCompletedCount = 0;
  let coreTotal = 0;
  let corePassedCount = 0;
  let coreDialogCompletedCount = 0;
  let advancedTotal = 0;
  let advancedPassedCount = 0;

  const statusByLessonId: Record<string, LessonProgressStatus> = {};
  const byStage: Record<string, StageProgressSummary> = {};

  for (const lesson of lessons) {
    const status = deriveLessonProgressStatus(lesson, progress);
    statusByLessonId[lesson.id] = status;

    const stageKey = lesson.optional ? 'E0' : lesson.stage;
    const stageBucket = (byStage[stageKey] ??= {
      stage: stageKey,
      total: 0,
      passed: 0,
      dialogCompleted: 0,
      unstarted: 0,
      optional: Boolean(lesson.optional),
    });
    stageBucket.total += 1;
    if (status === 'passed') stageBucket.passed += 1;
    else if (status === 'dialog-completed') stageBucket.dialogCompleted += 1;
    else stageBucket.unstarted += 1;

    if (lesson.optional) {
      optionalTotal += 1;
      if (status === 'passed') optionalPassedCount += 1;
      else if (status === 'dialog-completed') optionalDialogCompletedCount += 1;
    } else {
      requiredTotal += 1;
      if (status === 'passed') passedCount += 1;
      else if (status === 'dialog-completed') dialogCompletedCount += 1;
      else unstartedCount += 1;
      if (isCoreLesson(lesson.id)) {
        coreTotal += 1;
        if (status === 'passed') corePassedCount += 1;
        else if (status === 'dialog-completed') coreDialogCompletedCount += 1;
      } else {
        advancedTotal += 1;
        if (status === 'passed') advancedPassedCount += 1;
      }
    }
  }

  return {
    requiredTotal,
    passedCount,
    dialogCompletedCount,
    unstartedCount,
    optionalTotal,
    optionalPassedCount,
    optionalDialogCompletedCount,
    coreTotal,
    corePassedCount,
    coreDialogCompletedCount,
    coreUnstartedCount: coreTotal - corePassedCount - coreDialogCompletedCount,
    advancedTotal,
    advancedPassedCount,
    lastLessonId: progress.lastLessonId,
    statusByLessonId,
    byStage,
  };
}

/**
 * Performs a strictly read-only initial import from v1 progress records into a v2 shape.
 * Never mutates or deletes v1 storage.
 */
export function importV1ProgressReadOnly(
  v1Raw: string,
  lessons: readonly ProjectLessonProgressMeta[],
): ProjectProgressV2 | null {
  try {
    const v1 = readProjectProgress(JSON.parse(v1Raw));
    const lessonById = new Map(lessons.map(lesson => [lesson.id, lesson]));
    const completedDialogs: Record<string, CompletedDialogRecord> = {};
    const checks: Record<string, CheckReport> = {};

    for (const lessonId of v1.readings) {
      const lesson = lessonById.get(lessonId);
      if (!lesson) continue;
      completedDialogs[lessonId] = {
        lessonVersion: lesson.version,
        completedAt: '',
        mode: 'manual-read',
        manualRead: true,
      };
    }

    for (const [lessonId, report] of Object.entries(v1.checks)) {
      const lesson = lessonById.get(lessonId);
      if (!lesson) continue;
      if (
        report.status === 'passed' &&
        report.mode === 'simulated' &&
        report.checksVersion === lesson.checksVersion
      ) {
        checks[lessonId] = structuredClone(report);
      }
    }

    return {
      schema: 2,
      lastLessonId: null,
      completedDialogs,
      checks,
    };
  } catch {
    return null;
  }
}

export class ProjectProgressV2Store {
  private readonly serverState: ProjectProgressV2State = {
    status: 'loading',
    record: emptyV2(),
    loaded: false,
    importedFromV1: false,
    error: null,
    originalRaw: null,
  };
  private state: ProjectProgressV2State = this.serverState;
  private writable = false;
  private listeners = new Set<() => void>();
  private loading?: Promise<void>;
  private revision = 0;
  private writes: Promise<void> = Promise.resolve();
  private pending?: { revision: number; promise: Promise<boolean> };

  constructor(
    private storage: () => RecordStorage,
    private lessons: readonly ProjectLessonProgressMeta[],
  ) {}

  getSnapshot = () => this.state;
  getServerSnapshot = () => this.serverState;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private publish(next: ProjectProgressV2State) {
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
      raw = await storage.getItem(projectProgressV2Key);
      let importedFromV1 = false;

      if (raw !== null) {
        record = readProjectProgressV2(JSON.parse(raw));
      } else {
        // Strictly read-only import from v1 when v2 is initially absent; never touch or delete v1.
        let v1Raw: string | null = null;
        try {
          v1Raw = await storage.getItem(projectProgressKey);
        } catch {
          v1Raw = null;
        }
        const imported = v1Raw !== null ? importV1ProgressReadOnly(v1Raw, this.lessons) : null;
        if (imported) {
          record = imported;
          importedFromV1 = true;
        } else {
          record = emptyV2();
        }
      }

      this.writable = true;
      this.publish({
        status: 'saved',
        record,
        loaded: true,
        importedFromV1,
        error: null,
        originalRaw: null,
      });
    } catch {
      this.publish({
        ...this.state,
        status: 'failed',
        record,
        loaded: true,
        error: '新版学习进度无法读取，原记录未被覆盖。当前操作仅保留在页面，请导出备份。',
        originalRaw: raw,
      });
    }
  }

  private update(nextRecord: ProjectProgressV2): Promise<boolean> {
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
        const clean = readProjectProgressV2(captured);
        await this.storage().setItem(projectProgressV2Key, JSON.stringify(clean));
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
            error: '学习进度保存失败，当前记录仍在页面中，请导出备份后重试。',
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

  setLastLesson(lessonId: string | null): Promise<boolean> {
    if (this.state.record.lastLessonId === lessonId) return Promise.resolve(true);
    return this.update({
      ...this.state.record,
      lastLessonId: lessonId,
    });
  }

  recordDialogCompleted(
    lessonId: string,
    lessonVersion: string,
    mode: CompletedDialogMode,
  ): Promise<boolean> {
    return this.update({
      ...this.state.record,
      completedDialogs: {
        ...this.state.record.completedDialogs,
        [lessonId]: {
          lessonVersion,
          completedAt: new Date().toISOString(),
          mode,
          ...(mode === 'manual-read' ? { manualRead: true } : {}),
        },
      },
    });
  }

  markManualRead(lessonId: string, lessonVersion: string, read: boolean): Promise<boolean> {
    const nextDialogs = { ...this.state.record.completedDialogs };
    if (read) {
      // Preserve an existing real dialog completion if already completed.
      if (nextDialogs[lessonId] && !nextDialogs[lessonId].manualRead) {
        return Promise.resolve(true);
      }
      nextDialogs[lessonId] = {
        lessonVersion,
        completedAt: new Date().toISOString(),
        mode: 'manual-read',
        manualRead: true,
      };
    } else if (nextDialogs[lessonId]?.manualRead) {
      delete nextDialogs[lessonId];
    }
    return this.update({
      ...this.state.record,
      completedDialogs: nextDialogs,
    });
  }

  recordCheck(report: CheckReport): Promise<boolean> {
    if (!report.snapshot || report.status === 'checking') return Promise.resolve(false);
    return this.update({
      ...this.state.record,
      checks: {
        ...this.state.record.checks,
        [report.snapshot.lessonId]: report,
      },
    });
  }

  getSummary(): ProjectProgressSummary {
    return summarizeProjectProgress(this.lessons, this.state.record);
  }
}
