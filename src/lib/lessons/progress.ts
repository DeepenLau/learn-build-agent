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
  /** 写完后点过格式化：行已经重排，不再按行对照灰色占位。 */
  formatted?: boolean;
  /** 草稿对应的练习代码版本（见 practiceVersion）。课时代码改过之后，旧草稿不再恢复。 */
  version?: string;
}

/** 练习代码的指纹：课程更新了某课的代码，指纹就变，浏览器里存的旧草稿随之作废。 */
export function practiceVersion(practice: string): string {
  let h = 5381;
  for (let i = 0; i < practice.length; i++) h = ((h << 5) + h + practice.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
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
