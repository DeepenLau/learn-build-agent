import type { RecordStorage } from './record-storage';
import { sameValue, type CheckReport, type CheckRow } from '../execution/check';
import { traceEventKinds, type SourceLocation, type TraceEvent } from '../execution/types';
import type { ProjectBase, ProjectDraft } from './drafts';
import type { ProjectLesson } from './guide';
import { readProjectSource } from './source';

export const projectProgressKey = 'agent-lab:project-progress:v1';
export interface ReferenceUse { lessonId: string; stage: string; kind: 'starter' | 'reference'; version: string; revision: number; usedAt: string }
export interface ProjectProgress { schema: 1; readings: string[]; references: ReferenceUse[]; checks: Record<string, CheckReport> }
interface ProgressState { hasMigrationBackup:boolean; status:'loading'|'saving'|'saved'|'failed'; record: ProjectProgress; loaded: boolean; error: string | null; originalRaw: string | null }
const empty = (): ProjectProgress => ({ schema: 1, readings: [], references: [], checks: {} });
function text(value: unknown): string { if (typeof value !== 'string') throw new Error('无效学习记录'); return value; }
function integer(value: unknown): number { if (!Number.isSafeInteger(value) || Number(value) < 0) throw new Error('无效学习记录'); return Number(value); }
function object(value: unknown): Record<string, unknown> { if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('无效学习记录'); return value as Record<string, unknown>; }
function location(value: unknown): SourceLocation | undefined {
  if (value === undefined) return;
  const item = object(value), line = integer(item.line), column = integer(item.column);
  if (!line || !column) throw new Error('无效源码位置');
  return { ...(item.file === undefined ? {} : { file: text(item.file) }), line, column };
}
function event(value: unknown): TraceEvent {
  const item = object(value);
  if (!traceEventKinds.some(kind => kind === item.kind) || typeof item.elapsedMs !== 'number' || !Number.isFinite(item.elapsedMs)) throw new Error('无效检查事件');
  return { id: text(item.id), runId: text(item.runId), sequence: integer(item.sequence), kind: item.kind as TraceEvent['kind'], label: text(item.label), elapsedMs: item.elapsedMs,
    ...(item.callId === undefined ? {} : { callId: text(item.callId) }), ...(item.operationId === undefined ? {} : { operationId: text(item.operationId) }),
    ...(item.input === undefined ? {} : { input: item.input }), ...(item.output === undefined ? {} : { output: item.output }), ...(item.error === undefined ? {} : { error: text(item.error) }),
    ...(typeof item.durationMs === 'number' && Number.isFinite(item.durationMs) ? { durationMs: item.durationMs } : {}), source: location(item.source) };
}
function checkReport(value: unknown): CheckReport {
  const item = object(value), captured = object(item.snapshot);
  if (item.mode !== 'simulated' || !['passed','failed','stopped','error'].includes(String(item.status)) || !Array.isArray(item.rows) || !item.rows.length) throw new Error('检查记录未完成');
  const rows: CheckRow[] = item.rows.map(value => {
    const row = object(value);
    if (!['pending','passed','failed','stopped','error'].includes(String(row.state)) || typeof row.passed !== 'boolean' || row.passed !== (row.state === 'passed')) throw new Error('无效检查状态');
    if (row.resultStatus !== undefined && !['completed','failed','limited','stopped'].includes(String(row.resultStatus))) throw new Error('无效运行状态');
    if (row.events !== undefined && !Array.isArray(row.events)) throw new Error('无效检查事件');
    return { id: text(row.id), label: text(row.label), passed: row.passed, state: row.state as CheckRow['state'],
      ...(row.actual === undefined ? {} : { actual: row.actual }), ...(row.expected === undefined ? {} : { expected: row.expected }),
      ...(row.error === undefined ? {} : { error: text(row.error) }), ...(row.evidence === undefined ? {} : { evidence: text(row.evidence) }),
      ...(row.runId === undefined ? {} : { runId: text(row.runId) }), ...(row.resultStatus === undefined ? {} : { resultStatus: row.resultStatus as CheckRow['resultStatus'] }),
      source: location(row.source), ...(row.events ? { events: (row.events as unknown[]).map(event) } : {}) };
  });
  if (new Set(rows.map(row => row.id)).size !== rows.length || item.status === 'passed' && !rows.every(row => row.state === 'passed')) throw new Error('检查计划未全部通过');
  return { code: '', mode: 'simulated', status: item.status as CheckReport['status'], exerciseVersion: text(item.exerciseVersion), checksVersion: text(item.checksVersion), rows,
    snapshot: { id: text(captured.id), lessonId: text(captured.lessonId), lessonVersion: text(captured.lessonVersion), stage: text(captured.stage), revision: integer(captured.revision), project: readProjectSource(captured.project) },
    ...(item.message === undefined ? {} : { message: text(item.message) }) };
}
function readProgress(value: unknown): ProjectProgress {
  const item = object(value);
  if (item.schema !== 1 || !Array.isArray(item.readings) || !Array.isArray(item.references)) throw new Error('学习记录版本无效');
  const references = item.references.map((value): ReferenceUse => {
    const use = object(value);
    if (use.kind !== 'starter' && use.kind !== 'reference') throw new Error('无效参考记录');
    return { lessonId: text(use.lessonId), stage: text(use.stage), kind: use.kind, version: text(use.version), revision: integer(use.revision), usedAt: text(use.usedAt) };
  });
  const checks = Object.fromEntries(Object.entries(object(item.checks)).map(([id, value]) => {
    const report = checkReport(value);
    if (report.snapshot?.lessonId !== id) throw new Error('检查课时身份不匹配');
    return [id, report];
  }));
  return { schema: 1, readings: [...new Set(item.readings.map(text))], references, checks };
}

export { checkReport as readProjectCheckReport, readProgress as readProjectProgress };

export function projectCheckIsCurrent(report: CheckReport | undefined, lesson: ProjectLesson, draft: Pick<ProjectDraft, 'project' | 'revision'>) {
  const snapshot = report?.snapshot;
  return !!report && !!snapshot && report.mode === 'simulated' && snapshot.lessonId === lesson.id && snapshot.lessonVersion === lesson.version && report.checksVersion === lesson.checksVersion && snapshot.revision === draft.revision && sameValue(snapshot.project, draft.project);
}

export class ProjectProgressStore {
  private readonly serverState: ProgressState = { hasMigrationBackup:false, status:'loading', record: empty(), loaded: false, error: null, originalRaw: null };
  private state = this.serverState;
  private writable = false;
  private listeners = new Set<() => void>();
  private loading?: Promise<void>;
  private revision = 0;
  private writes: Promise<void> = Promise.resolve();
  private pending?: { revision:number; promise:Promise<boolean> };
  constructor(private storage: () => RecordStorage) {}
  getSnapshot = () => this.state;
  readMigrationBackup = async () => this.storage().getMigrationBackup?.(projectProgressKey) ?? null;
  getServerSnapshot = () => this.serverState;
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  private publish(state: ProgressState) { this.state = state; for (const listener of this.listeners) listener(); }
  load() { return this.loading ??= this.loadRecord(); }
  private async loadRecord() {
    if (this.state.loaded) return;
    let raw: string | null = null, record = this.state.record;
    try {
      const storage = this.storage();
      raw = await storage.getItem(projectProgressKey);
      record = raw === null ? empty() : readProgress(JSON.parse(raw));
      await storage.commitMigration?.(projectProgressKey,JSON.stringify(record));
      const hasMigrationBackup=(await storage.getMigrationBackup?.(projectProgressKey))!=null;
      this.writable = true;
      this.publish({ hasMigrationBackup, record, loaded: true, status:'saved', error: null, originalRaw: null });
    } catch {
      let hasMigrationBackup=false;try{hasMigrationBackup=(await this.storage().getMigrationBackup?.(projectProgressKey))!=null;}catch{}
      this.publish({ ...this.state, hasMigrationBackup, record, loaded: true, status:'failed', error: '新版学习记录无法读取或迁移，原记录未被覆盖。当前操作只保留在页面，请导出备份。', originalRaw: raw });
    }
  }

  private update(record: ProjectProgress) {
    if (!this.state.loaded) return Promise.resolve(false);
    this.revision++;
    this.publish({ ...this.state, record: structuredClone(record), status:this.writable?'saving':'failed' });
    return this.retry();
  }
  retry = (): Promise<boolean> => {
    if (!this.state.loaded || !this.writable) return Promise.resolve(false);
    const revision = this.revision;
    if (this.pending?.revision === revision) return this.pending.promise;
    this.publish({ ...this.state, status:'saving' });
    const captured = structuredClone(this.state.record);
    const promise = this.writes.then(async () => {
      const record = readProgress(captured);
      await this.storage().setItem(projectProgressKey, JSON.stringify(record));
      if (revision === this.revision) this.publish({ ...this.state, record, status:'saved', error:null });
      return true;
    }).catch(() => {
      if (revision === this.revision) this.publish({ ...this.state, status:'failed', error:'新版学习记录保存失败，当前阅读标记和检查报告仍在页面，请导出备份。' });
      return false;
    }).finally(() => { if (this.pending?.promise === promise) this.pending = undefined; });
    this.pending = { revision, promise };
    this.writes = promise.then(() => undefined);
    return promise;
  };

  markRead(id: string, read: boolean) {
    const current = this.state.record;
    return this.update({ ...current, readings: read ? [...new Set([...current.readings, id])] : current.readings.filter(value => value !== id) });
  }
  recordReference(base: ProjectBase, revision: number) {
    const use: ReferenceUse = { lessonId: base.lessonId, stage: base.stage, kind: base.kind, version: base.project.version, revision, usedAt: new Date().toISOString() };
    const references = this.state.record.references.filter(previous => previous.lessonId !== use.lessonId || previous.kind !== use.kind || previous.version !== use.version);
    return this.update({ ...this.state.record, references: [...references, use] });
  }
  recordCheck(report: CheckReport) {
    if (!report.snapshot || report.status === 'checking') return Promise.resolve(false);
    return this.update({ ...this.state.record, checks: { ...this.state.record.checks, [report.snapshot.lessonId]: report } });
  }
}
