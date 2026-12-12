import type { PendingLine } from './practice';
import type { CourseId } from './types';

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
  /** 草稿里 model: "…" 现在写的模型名，没有就是 LESSON_MODEL。开关真实模型时据此换回来。 */
  model?: string;
}

/** 练习代码的指纹：课程更新了某课的代码，指纹就变，浏览器里存的旧草稿随之作废。 */
export function practiceVersion(practice: string): string {
  let h = 5381;
  for (let i = 0; i < practice.length; i++) h = ((h << 5) + h + practice.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

const PREFIX = 'agent-lab:lesson:';
/** 存储键。第一门课沿用拆分课程之前的键，已有的进度不丢；其他课程的键带上课程 id。 */
const keyOf = (course: CourseId, id: string) => PREFIX + (course === 'build-agent' ? id : `${course}/${id}`);

export function loadLesson(course: CourseId, id: string): SavedLesson | null {
  try {
    const raw = localStorage.getItem(keyOf(course, id));
    return raw ? (JSON.parse(raw) as SavedLesson) : null;
  } catch {
    return null;
  }
}

// 页面被 <Activity> 隐藏后不会卸载，挂载时读一次的进度会过期，所以读进度的组件要订阅变化
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

/** 订阅进度变化：本页保存、清除，以及其他标签页改了 localStorage。 */
export function subscribeProgress(onChange: () => void) {
  listeners.add(onChange);
  window.addEventListener('storage', onChange);
  return () => { listeners.delete(onChange); window.removeEventListener('storage', onChange); };
}

export function saveLesson(course: CourseId, id: string, saved: SavedLesson) {
  try { localStorage.setItem(keyOf(course, id), JSON.stringify(saved)); } catch { /* 存储不可用时只保留在内存里 */ }
  notify();
}

export function clearLesson(course: CourseId, id: string) {
  try { localStorage.removeItem(keyOf(course, id)); } catch { /* 同上 */ }
  notify();
}

/** 已通过的课时 id，用空格连接；返回字符串，useSyncExternalStore 的快照才能稳定比较。 */
export function passedKey(course: CourseId, ids: string[]): string {
  return ids.filter((id) => loadLesson(course, id)?.passed).join(' ');
}
