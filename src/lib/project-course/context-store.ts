import type { ConversationSnapshot } from '../execution/types';
import { readConversationSnapshot } from './context-snapshot';

export const contextStorageKey = 'agent-lab:project-conversations:v1:business-assistant';
export interface ConversationRecord { schema: 1; selected: string; sessions: (ConversationSnapshot & { label: string })[] }
interface ContextState { record: ConversationRecord | null; status: 'loading' | 'saved' | 'memory'; error: string | null; originalRaw: string | null }
type StorageAccess = () => Pick<Storage, 'getItem' | 'setItem'>;
function readRecord(value: unknown): ConversationRecord {
  if (!value || typeof value !== 'object') throw new Error('会话记录无效');
  const record = value as ConversationRecord;
  if (record.schema !== 1 || !Array.isArray(record.sessions) || !record.sessions.length || record.sessions.length > 8) throw new Error('会话记录版本或数量无效');
  const sessions = record.sessions.map(item => {
    const snapshot = readConversationSnapshot(item);
    if (typeof item.label !== 'string' || !item.label.trim() || item.label.length > 80) throw new Error('会话名称无效');
    return { ...snapshot, label: item.label };
  });
  if (new Set(sessions.map(item => item.id)).size !== sessions.length || !sessions.some(item => item.id === record.selected)) throw new Error('会话选择无效');
  return { schema: 1, selected: record.selected, sessions };
}
function fresh(label: string) { return { id: crypto.randomUUID(), revision: 0, state: null, label }; }
export class ContextStore {
  private readonly serverState: ContextState = { record: null, status: 'loading', error: null, originalRaw: null };
  private state = this.serverState;
  private writable = true;
  private listeners = new Set<() => void>();
  constructor(private storage: StorageAccess) {}
  getSnapshot = () => this.state;
  getServerSnapshot = () => this.serverState;
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  private publish(state: ContextState) { this.state = state; for (const listener of this.listeners) listener(); }
  load() {
    if (this.state.record) return;
    const first = fresh('会话 1');
    const fallback: ConversationRecord = { schema: 1, selected: first.id, sessions: [first] };
    let raw: string | null = null;
    try {
      raw = this.storage().getItem(contextStorageKey);
      if (raw !== null && raw.length > 150000) throw new Error('会话记录过大');
      const record = raw === null ? fallback : readRecord(JSON.parse(raw));
      this.publish({ record, status: 'saved', error: null, originalRaw: null });
      if (raw === null) this.persist(record);
    } catch {
      this.writable = false;
      this.publish({ record: fallback, status: 'memory', error: '会话记录无法读取，原记录未覆盖。新对话暂存在本页，请导出备份。', originalRaw: raw });
    }
  }
  private persist(record: ConversationRecord) {
    try {
      const clean = readRecord(record);
      if (!this.writable) throw new Error('原记录尚未修复');
      this.storage().setItem(contextStorageKey, JSON.stringify(clean));
      this.publish({ record: clean, status: 'saved', error: null, originalRaw: null });
    } catch {
      this.publish({ ...this.state, record, status: 'memory', error: '会话保存失败；当前对话仅保留在本页。请导出备份，恢复存储后重试保存。' });
    }
  }
  create() {
    const record = this.state.record;
    if (!record) return false;
    if (record.sessions.length >= 8) { this.publish({ ...this.state, error: '最多保留 8 个会话。可选择已有会话继续，或先导出备份。' }); return false; }
    const next = fresh(`会话 ${record.sessions.length + 1}`);
    this.persist({ ...record, selected: next.id, sessions: [...record.sessions, next] }); return true;
  }
  select(id: string) {
    const record = this.state.record;
    if (!record?.sessions.some(item => item.id === id)) return false;
    this.persist({ ...record, selected: id }); return true;
  }
  capture(): ConversationSnapshot {
    const record = this.state.record;
    if (!record) throw new Error('会话尚未读取');
    return readConversationSnapshot(record.sessions.find(item => item.id === record.selected));
  }
  commit(value: ConversationSnapshot) {
    const record = this.state.record;
    const next = readConversationSnapshot(value);
    const previous = record?.sessions.find(item => item.id === next.id);
    if (!record || !previous || record.selected !== next.id || previous.revision !== next.revision) return false;
    this.persist({ ...record, sessions: record.sessions.map(item => item.id === next.id ? { ...next, revision: next.revision + 1, label: item.label } : item) });
    return true;
  }
  retry = () => {
    if (!this.state.record) return;
    if (!this.writable) {
      try {
        if (this.storage().getItem(contextStorageKey) !== null) { this.publish({ ...this.state, error: '原会话记录未覆盖。请先导出当前备份，修复原记录后刷新。' }); return; }
        this.writable = true;
      } catch { return; }
    }
    this.persist(this.state.record);
  };
}
