import type { RecordStorage } from './record-storage';
import type { ProjectSource } from '../execution/types';
import { readProjectSource } from './source';

export const projectDraftKey = 'agent-lab:project-draft:v1:business-assistant';
export interface ProjectBase { lessonId: string; stage: string; kind: 'starter' | 'reference'; project: ProjectSource }
export interface ProjectDraft { project: ProjectSource; base: ProjectBase; revision: number; updatedAt: string; input?: string }
export interface ProjectCheckpoint { id: string; label: string; lessonId: string; reason: 'manual' | 'before-switch'; savedAt: string; draft: ProjectDraft }
export interface ProjectDraftRecord { schema: 1; current: ProjectDraft; checkpoints: ProjectCheckpoint[] }
interface DraftState { hasMigrationBackup:boolean; record: ProjectDraftRecord | null; status: 'loading' | 'saving' | 'saved' | 'failed'; error: string | null; originalRaw: string | null }
type StorageAccess = () => RecordStorage;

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
  const result = { project: readProjectSource(item.project), base: base(item.base), revision: item.revision, updatedAt: text(item.updatedAt), ...(item.input === undefined ? {} : { input: text(item.input) }) };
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

export { record as readProjectDraftRecord };

export class ProjectDraftStore {
  private readonly serverState: DraftState = { hasMigrationBackup:false, record: null, status: 'loading', error: null, originalRaw: null };
  private state = this.serverState;
  private listeners = new Set<() => void>();
  private writable = false;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private loading?: Promise<void>;
  private writes: Promise<void> = Promise.resolve();
  private editRevision = 0;
  private writeRevision = 0;
  private pendingFlush?: Promise<boolean>;
  constructor(private storage: StorageAccess) {}
  getSnapshot = () => this.state;
  readMigrationBackup = async () => this.storage().getMigrationBackup?.(projectDraftKey) ?? null;
  getServerSnapshot = () => this.serverState;
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  private publish(state: DraftState) { this.state = state; for (const listener of this.listeners) listener(); }
  load(initial: ProjectBase) { return this.loading ??= this.loadRecord(initial); }
  private async loadRecord(initial: ProjectBase) {
    if (this.state.record) return;
    const fallback: ProjectDraftRecord = { schema: 1, current: { project: structuredClone(initial.project), base: structuredClone(initial), revision: 0, updatedAt: new Date().toISOString() }, checkpoints: [] };
    let raw: string | null = null, saved = fallback;
    try {
      const storage = this.storage();
      raw = await storage.getItem(projectDraftKey);
      saved = raw === null ? record(fallback) : record(JSON.parse(raw));
      await storage.commitMigration?.(projectDraftKey,JSON.stringify(saved));
      const hasMigrationBackup=(await storage.getMigrationBackup?.(projectDraftKey))!=null;
      this.writable = true;
      this.publish({ hasMigrationBackup, record: saved, status: raw === null ? 'saving' : 'saved', error: null, originalRaw: null });
      if (raw === null) await this.flush();
    } catch {
      let hasMigrationBackup=false;try{hasMigrationBackup=(await this.storage().getMigrationBackup?.(projectDraftKey))!=null;}catch{}
      this.publish({ hasMigrationBackup, record: saved, status: 'failed', error: '工程记录无法读取或迁移，原记录未被覆盖。可用内容与当前编辑仍在页面，请先导出备份；修复存储后刷新重试。', originalRaw: raw });
    }
  }
  edit(file: string, code: string) {
    const saved = this.state.record;
    if (!saved || !Object.hasOwn(saved.current.project.files, file) || saved.current.project.files[file] === code) return;
    this.editRevision++;
    const current = { ...saved.current, project: { ...saved.current.project, files: { ...saved.current.project.files, [file]: code } }, revision: saved.current.revision + 1, updatedAt: new Date().toISOString() };
    this.publish({ ...this.state, record: { ...saved, current }, status: this.writable ? 'saving' : 'failed' });
    clearTimeout(this.timer);
    if (this.writable) this.timer = setTimeout(() => this.flush(), 450);
  }
  editInput(input: string) {
    const saved = this.state.record;
    if (!saved || saved.current.input === input) return;
    this.editRevision++;
    const current = { ...saved.current, input, updatedAt: new Date().toISOString() };
    this.publish({ ...this.state, record: { ...saved, current }, status: this.writable ? 'saving' : 'failed' });
    clearTimeout(this.timer);
    if (this.writable) this.timer = setTimeout(() => this.flush(), 450);
  }
  private persist(change:(saved:ProjectDraftRecord)=>ProjectDraftRecord, mutation=true):Promise<boolean> {
    clearTimeout(this.timer);
    if (!this.writable || !this.state.record) return Promise.resolve(false);
    const requestedEdit = this.editRevision, writeRevision = ++this.writeRevision;
    this.publish({...this.state,status:'saving'});
    const promise = this.writes.then(async()=>{
      let apply = !mutation || requestedEdit === this.editRevision;
      for (;;) {
        const saved=this.state.record;
        if(!saved)return false;
        const editing=this.editRevision;
        try {
          const clean=record(apply?change(saved):saved);
          await this.storage().setItem(projectDraftKey,JSON.stringify(clean));
          if(editing!==this.editRevision){apply=false;continue;}
          this.publish({...this.state,record:clean,status:writeRevision===this.writeRevision?'saved':'saving',error:null});
          return mutation?apply:true;
        } catch {
          this.publish({...this.state,status:'failed',error:'工程保存失败，当前编辑仍在页面，请导出备份后重试。'});
          return false;
        }
      }
    });
    this.writes=promise.then(()=>undefined);
    return promise;
  }

  private checkpoint(label: string, lessonId: string, reason: ProjectCheckpoint['reason']): ProjectCheckpoint {
    return { id: crypto.randomUUID(), label, lessonId, reason, savedAt: new Date().toISOString(), draft: structuredClone(this.state.record!.current) };
  }
  async saveCheckpoint(label: string, lessonId: string) {
    return this.persist(saved=>({...saved,checkpoints:[...saved.checkpoints,this.checkpoint(label,lessonId,'manual')]}));
  }
  private async replace(next: ProjectDraft) {
    const replacement=structuredClone(next);
    return this.persist(saved=>{
      const point=this.checkpoint(`切换前：${saved.current.project.version}`,saved.current.base.lessonId,'before-switch');
      return {...saved,current:{...replacement,revision:saved.current.revision+1,updatedAt:new Date().toISOString()},checkpoints:[...saved.checkpoints,point]};
    });
  }

  useReference(selected: ProjectBase) {
    return this.replace({ project: selected.project, base: selected, revision: 0, updatedAt: '' });
  }
  async restoreCheckpoint(id: string) {
    const point = this.state.record?.checkpoints.find(point => point.id === id);
    return !!point && this.replace(point.draft);
  }
  async addProvidedFiles(provided: ProjectSource) {
    const saved=this.state.record;
    if(!saved || provided.id!==saved.current.project.id)return false;
    const files=structuredClone(provided.files);
    if(Object.keys(files).every(path=>Object.hasOwn(saved.current.project.files,path)))return true;
    return this.persist(current=>{
      const missing=Object.entries(files).filter(([path])=>!Object.hasOwn(current.current.project.files,path));
      const draft={...current.current,project:{...current.current.project,files:{...current.current.project.files,...Object.fromEntries(missing)}},revision:current.current.revision+1,updatedAt:new Date().toISOString()};
      return {...current,current:draft};
    });
  }

  flush = ():Promise<boolean> => {
    clearTimeout(this.timer);
    if(!this.state.record || !this.writable)return Promise.resolve(false);
    if(this.pendingFlush)return this.pendingFlush;
    if(this.state.status==='saved')return Promise.resolve(true);
    const promise=this.persist(saved=>saved,false);
    this.pendingFlush=promise;
    void promise.finally(()=>{if(this.pendingFlush===promise)this.pendingFlush=undefined;});
    return promise;
  };
}
