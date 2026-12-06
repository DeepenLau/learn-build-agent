import type { Lesson } from './types';

const GHOST = '@@', FREE = '@?';

/** 练习代码里一行待写的代码。free 为 true 时不显示灰色提示，由学习者按注释自己写。 */
export interface PendingLine { text: string; free: boolean }

/** 解析练习代码：返回编辑器初始文本（待写的行只保留缩进）和逐行对齐的待写标记。 */
export function parsePractice(source: string): { text: string; pending: (PendingLine | null)[] } {
  const text: string[] = [];
  const pending: (PendingLine | null)[] = [];
  for (const line of source.split('\n')) {
    if (line.startsWith(GHOST) || line.startsWith(FREE)) {
      const content = line.slice(2);
      pending.push({ text: content, free: line.startsWith(FREE) });
      text.push(content.match(/^\s*/)![0]);
    } else {
      pending.push(null);
      text.push(line);
    }
  }
  return { text: text.join('\n'), pending };
}

/** 参考实现：练习代码去掉标记。 */
export const referenceOf = (lesson: Pick<Lesson, 'practice'>): string =>
  lesson.practice.split('\n').map((line) => (line.startsWith(GHOST) || line.startsWith(FREE) ? line.slice(2) : line)).join('\n');

/** 这一行写完了吗：灰色占位要逐字一致，自己写的行只要不是空的。 */
export const isLineDone = (line: string, mark: PendingLine): boolean => (mark.free ? line.trim() !== '' : line === mark.text);

/**
 * 编辑后让待写标记跟着行走：前后相同的行原样对齐，中间改动的行按位置继承，新增的行没有标记。
 */
export function realign<T>(oldLines: string[], newLines: string[], marks: (T | null)[]): (T | null)[] {
  let head = 0;
  while (head < oldLines.length && head < newLines.length && oldLines[head] === newLines[head]) head++;
  let tail = 0;
  while (tail < oldLines.length - head && tail < newLines.length - head && oldLines[oldLines.length - 1 - tail] === newLines[newLines.length - 1 - tail]) tail++;
  const oldMiddle = oldLines.length - head - tail;
  const newMiddle = newLines.length - head - tail;
  const result = marks.slice(0, head);
  for (let i = 0; i < newMiddle; i++) result.push(i < oldMiddle ? marks[head + i] : null);
  return result.concat(marks.slice(oldLines.length - tail));
}

export function progressOf(code: string, pending: (PendingLine | null)[]) {
  const lines = code.split('\n');
  let total = 0, done = 0, free = 0;
  pending.forEach((mark, i) => {
    if (!mark) return;
    total++;
    if (mark.free) free++;
    if (isLineDone(lines[i] ?? '', mark)) done++;
  });
  return { total, done, allFree: total > 0 && free === total, someFree: free > 0 };
}
