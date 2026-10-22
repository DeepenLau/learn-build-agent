import type { ProjectSource } from '../execution/types';
import { readProjectSource } from './source';

export const projectDraftKey = 'agent-lab:project-draft:v1:business-assistant';
export interface ProjectBase { lessonId: string; stage: string; kind: 'starter' | 'reference'; project: ProjectSource }
export interface ProjectDraft { project: ProjectSource; base: ProjectBase; revision: number; updatedAt: string }
export interface ProjectCheckpoint { id: string; label: string; lessonId: string; reason: 'manual' | 'before-switch'; savedAt: string; draft: ProjectDraft }
export interface ProjectDraftRecord { schema: 1; current: ProjectDraft; checkpoints: ProjectCheckpoint[] }
interface DraftState { record: ProjectDraftRecord | null; status: 'loading' | 'saving' | 'saved' | 'failed'; error: string | null; originalRaw: string | null }
type StorageAccess = () => Pick<Storage, 'getItem' | 'setItem'>;

function text(value: unknown): string { if (typeof value !== 'string') throw new Error('无效工程记录'); return value; }
function base(value: unknown): ProjectBase {
  if (!value || typeof value !== 'object') throw new Error('无效工程基准');
  const item = value as ProjectBase;
  if (item.kind !== 'starter' && item.kind !== 'reference') throw new Error('无效工程基准');
  return { lessonId: text(item.lessonId), stage: text(item.stage), kind: item.kind, project: readProjectSource(item.project) };
}
function draft(value: unknown): ProjectDraft {
  if (!value || typeof value !== 'object') throw new Error('无效工程草稿');
  const item = value as ProjectDraft;
  if (!Number.isSafeInteger(item.revision) || item.revision < 0) throw new Error('无效工程修订');
  const result = { project: readProjectSource(item.project), base: base(item.base), revision: item.revision, updatedAt: text(item.updatedAt) };
  if (result.project.id !== 'business-assistant' || result.base.project.id !== result.project.id) throw new Error('工程身份不匹配');
  return result;
}
function record(value: unknown): ProjectDraftRecord {
  if (!value || typeof value !== 'object') throw new Error('无效工程记录');
  const item = value as ProjectDraftRecord;
  if (item.schema !== 1 || !Array.isArray(item.checkpoints)) throw new Error('工程记录版本不兼容');
  const checkpoints = item.checkpoints.map(point => {
    if (!point || (point.reason !== 'manual' && point.reason !== 'before-switch')) throw new Error('无效工程检查点');
    return { id: text(point.id), label: text(point.label), lessonId: text(point.lessonId), reason: point.reason, savedAt: text(point.savedAt), draft: draft(point.draft) };
  });
  if (new Set(checkpoints.map(point => point.id)).size !== checkpoints.length) throw new Error('重复工程检查点');
  return { schema: 1, current: draft(item.current), checkpoints };
}

export class ProjectDraftStore {
  private readonly serverState: DraftState = { record: null, status: 'loading', error: null, originalRaw: null };
  private state = this.serverState;
  private listeners = new Set<() => void>();
  private writable = false;
  private timer: ReturnType<typeof setTimeout> | undefined;
  constructor(private storage: StorageAccess) {}
  getSnapshot = () => this.state;
  getServerSnapshot = () => this.serverState;
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  private publish(state: DraftState) { this.state = state; for (const listener of this.listeners) listener(); }
  load(initial: ProjectBase) {
    if (this.state.record) return;
    const fallback: ProjectDraftRecord = { schema: 1, current: { project: structuredClone(initial.project), base: structuredClone(initial), revision: 0, updatedAt: new Date().toISOString() }, checkpoints: [] };
    let raw: string | null = null;
    try {
      raw = this.storage().getItem(projectDraftKey);
      const saved = raw === null ? fallback : record(JSON.parse(raw));
      this.writable = true;
      this.publish({ record: saved, status: raw === null ? 'saving' : 'saved', error: null, originalRaw: null });
      if (raw === null) this.flush();
    } catch {
      this.publish({ record: fallback, status: 'failed', error: '工程记录无法读取或已损坏，原记录未被覆盖。当前显示本课参考起点；编辑只保留在页面，请先导出备份，修复存储后刷新重试。', originalRaw: raw });
    }
  }
  edit(file: string, code: string) {
    const saved = this.state.record;
    if (!saved || !Object.hasOwn(saved.current.project.files, file) || saved.current.project.files[file] === code) return;
    const current = { ...saved.current, project: { ...saved.current.project, files: { ...saved.current.project.files, [file]: code } }, revision: saved.current.revision + 1, updatedAt: new Date().toISOString() };
    this.publish({ ...this.state, record: { ...saved, current }, status: this.writable ? 'saving' : 'failed' });
    clearTimeout(this.timer);
    if (this.writable) this.timer = setTimeout(() => this.flush(), 450);
  }
  private persist(next: ProjectDraftRecord) {
    clearTimeout(this.timer);
    if (!this.writable) return false;
    try {
      const clean = record(next);
      this.storage().setItem(projectDraftKey, JSON.stringify(clean));
      this.publish({ ...this.state, record: clean, status: 'saved', error: null }); return true;
    } catch {
      this.publish({ ...this.state, status: 'failed', error: '工程保存失败：存储不可用、容量不足，或工程超过 100 KB。当前编辑仍在页面，请导出备份。' }); return false;
    }
  }
  private checkpoint(label: string, lessonId: string, reason: ProjectCheckpoint['reason']): ProjectCheckpoint {
    return { id: crypto.randomUUID(), label, lessonId, reason, savedAt: new Date().toISOString(), draft: structuredClone(this.state.record!.current) };
  }
  saveCheckpoint(label: string, lessonId: string) {
    const saved = this.state.record;
    return !!saved && this.persist({ ...saved, checkpoints: [...saved.checkpoints, this.checkpoint(label, lessonId, 'manual')] });
  }
  private replace(next: ProjectDraft) {
    const saved = this.state.record;
    if (!saved) return false;
    const point = this.checkpoint(`切换前：${saved.current.project.version}`, saved.current.base.lessonId, 'before-switch');
    return this.persist({ ...saved, current: { ...structuredClone(next), revision: saved.current.revision + 1, updatedAt: new Date().toISOString() }, checkpoints: [...saved.checkpoints, point] });
  }
  useReference(selected: ProjectBase) {
    return this.replace({ project: selected.project, base: selected, revision: 0, updatedAt: '' });
  }
  restoreCheckpoint(id: string) {
    const point = this.state.record?.checkpoints.find(point => point.id === id);
    return !!point && this.replace(point.draft);
  }
  addProvidedFiles(provided: ProjectSource) {
    const saved = this.state.record;
    if (!saved || provided.id !== saved.current.project.id) return false;
    const missing = Object.entries(provided.files).filter(([path]) => !Object.hasOwn(saved.current.project.files, path));
    if (!missing.length) return true;
    const current = { ...saved.current, project: { ...saved.current.project, files: { ...saved.current.project.files, ...Object.fromEntries(missing) } }, revision: saved.current.revision + 1, updatedAt: new Date().toISOString() };
    return this.persist({ ...saved, current });
  }
  flush = () => {
    clearTimeout(this.timer);
    if (!this.state.record || !this.writable) return false;
    return this.state.status === 'saved' || this.persist(this.state.record);
  };
}
