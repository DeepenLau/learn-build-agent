import type { PendingLine } from './practice';

/** 每课保存在浏览器里的进度：代码草稿、所处阶段、待写标记、是否通过。 */
export interface SavedLesson {
  phase: 'observe' | 'write';
  code: string;
  pending: (PendingLine | null)[] | null;
  ran: boolean;
  submitted: boolean;
  passed: boolean;
  hints: number;
}

const PREFIX = 'agent-lab:lesson:';

export function loadLesson(id: string): SavedLesson | null {
  try {
    const raw = localStorage.getItem(PREFIX + id);
    return raw ? (JSON.parse(raw) as SavedLesson) : null;
  } catch {
    return null;
  }
}

export function saveLesson(id: string, saved: SavedLesson) {
  try { localStorage.setItem(PREFIX + id, JSON.stringify(saved)); } catch { /* 存储不可用时只保留在内存里 */ }
}

export function clearLesson(id: string) {
  try { localStorage.removeItem(PREFIX + id); } catch { /* 同上 */ }
}

export function passedLessons(ids: string[]): Set<string> {
  return new Set(ids.filter((id) => loadLesson(id)?.passed));
}
