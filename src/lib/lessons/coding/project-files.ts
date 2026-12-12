import { courseData } from '../catalog';
import type { Lesson } from '../types';
import { displayPath } from './project';

/**
 * 《从 0 写一个 coding agent》的 shop 项目随课程进度长出新文件：路径 → 从哪一课起出现。
 * 不在表里的文件第一课就有。只增不减，只看当前打开的是哪一课，和学员学到哪里无关：
 * 回到前面的课，看到的就是那一课时的项目。
 * AGENTS.md 放到 4.2 才出现：里面写着"改完代码以后运行 npm test"，真实模型读到就会照做，前几章还没有 bash，演示会被打乱。
 */
const FILES_SINCE: Record<string, string> = {
  '/workspace/shop/logs/build.log': 'read-range',
  '/workspace/shop/.env': 'grep-tool',
  '/workspace/shop/dist/bundle.js': 'bash-tool',
  '/workspace/shop/server.js': 'bash-timeout',
  '/workspace/AGENTS.md': 'agents-md',
  '/workspace/shop/AGENTS.md': 'agents-md',
  '/home/me/notes.txt': 'session-resume',
  '/home/me/.mini-pi/sessions/last.jsonl': 'session-resume',
  '/home/me/.mini-pi/sessions/tree.jsonl': 'session-resume',
};

const position = (lesson: Lesson, id: string) => courseData[lesson.course].order.indexOf(id);

/** 这一课时还不存在的文件，运行和检查前从项目里拿掉。 */
export function hiddenFiles(lesson: Lesson): string[] {
  if (lesson.course !== 'coding-agent') return [];
  const here = position(lesson, lesson.id);
  return Object.entries(FILES_SINCE).filter(([, since]) => position(lesson, since) > here).map(([file]) => file);
}

/** 这一课新加进项目的文件（绝对路径）。 */
export function addedPaths(lesson: Lesson): string[] {
  if (lesson.course !== 'coding-agent') return [];
  return Object.entries(FILES_SINCE).filter(([, since]) => since === lesson.id).map(([file]) => file);
}

/** 同 addedPaths，写成相对 /workspace/shop 的路径（项目外的保留完整路径）。 */
export const addedFiles = (lesson: Lesson): string[] => addedPaths(lesson).map(displayPath);

/** 测试用：表里每一课都要真实存在。 */
export const filesSince = (): Readonly<Record<string, string>> => FILES_SINCE;
