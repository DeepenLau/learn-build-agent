// 编辑器的代码折叠：按括号配对找出能折起来的区域，再在完整代码和折叠后看到的代码之间换算位置。
// 输入框里只放看得到的代码，所以每次修改都要换算回完整代码，折叠状态也跟着行号移动。

/** 一次修改：把 [from, to) 换成 insert。 */
export interface TextEdit { from: number; to: number; insert: string }

const TOKEN = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`)|([{[(])|([}\])])|\n/g;

const newlines = (s: string) => s.split('\n').length - 1;

/**
 * 能折叠的区域：键是开括号所在的行，值是最后一行被藏起来的行。
 * 收尾括号那一行保持可见，所以至少要隔一行才能折叠。跨多行的模板字符串也能折叠。
 */
export function foldRanges(source: string): Map<number, number> {
  const ranges = new Map<number, number>();
  const add = (open: number, close: number) => {
    if (close - open >= 2) ranges.set(open, Math.max(ranges.get(open) ?? 0, close - 1));
  };
  const stack: number[] = [];
  let line = 0;
  for (const m of source.matchAll(TOKEN)) {
    if (m[1] || m[2]) {
      const n = newlines(m[0]);
      if (m[2]) add(line, line + n);
      line += n;
    } else if (m[3]) stack.push(line);
    else if (m[4]) {
      const open = stack.pop();
      if (open != null) add(open, line);
    } else line++;
  }
  return ranges;
}

/** 某个位置在第几行（从 0 开始）。 */
export const lineAt = (source: string, offset: number) => newlines(source.slice(0, offset));

export interface FoldView {
  /** 看得到的每一行对应完整代码的第几行。 */
  rows: number[];
  /** 折起来的区域：起始行 → 最后一行被藏起来的行。 */
  folded: Map<number, number>;
  /** 全部能折叠的区域。 */
  ranges: Map<number, number>;
  /** 折叠后看得到的代码，也就是输入框里的内容。 */
  text: string;
  /** 看得到的代码里的位置 → 完整代码里的位置。 */
  toFull(offset: number): number;
  /** 完整代码里的位置 → 看得到的代码里的位置；位置被折起来时返回 null。 */
  toVisible(offset: number): number | null;
  /** 完整代码的某一行显示在第几行；被折起来时算作它所在区域的起始行。 */
  rowOf(line: number): number;
}

export function foldView(source: string, closed: ReadonlySet<number>): FoldView {
  const lines = source.split('\n');
  const ranges = foldRanges(source);
  const fullStart: number[] = [];
  let pos = 0;
  for (const l of lines) { fullStart.push(pos); pos += l.length + 1; }

  const rows: number[] = [];
  const folded = new Map<number, number>();
  for (let i = 0; i < lines.length; i++) {
    rows.push(i);
    const last = ranges.get(i);
    if (last != null && closed.has(i)) { folded.set(i, last); i = last; }
  }
  const visibleStart: number[] = [];
  pos = 0;
  for (const i of rows) { visibleStart.push(pos); pos += lines[i].length + 1; }
  const rowByLine = new Map(rows.map((line, row) => [line, row]));

  return {
    rows,
    folded,
    ranges,
    text: rows.map((i) => lines[i]).join('\n'),
    toFull(offset) {
      let row = 0;
      while (row + 1 < rows.length && visibleStart[row + 1] <= offset) row++;
      return fullStart[rows[row]] + offset - visibleStart[row];
    },
    toVisible(offset) {
      let line = 0;
      while (line + 1 < lines.length && fullStart[line + 1] <= offset) line++;
      const row = rowByLine.get(line);
      return row == null ? null : visibleStart[row] + offset - fullStart[line];
    },
    rowOf(line) {
      let row = 0;
      while (row + 1 < rows.length && rows[row + 1] <= line) row++;
      return row;
    },
  };
}

/**
 * 从修改前后的文本推出改了哪一段。caret 是修改后的光标位置，
 * 用来在连续相同字符里定位（比如在空行旁边再敲一个回车）。
 */
export function diffEdit(prev: string, next: string, caret?: number): TextEdit {
  const max = Math.min(prev.length, next.length);
  const tailLimit = caret == null ? max : Math.min(max, next.length - caret);
  let tail = 0;
  while (tail < tailLimit && prev[prev.length - 1 - tail] === next[next.length - 1 - tail]) tail++;
  let head = 0;
  while (head < max - tail && prev[head] === next[head]) head++;
  return { from: head, to: prev.length - tail, insert: next.slice(head, next.length - tail) };
}

/**
 * 把在看得到的代码里做的修改换算到完整代码上。
 * 选中一段跨过折叠区的代码再删除，藏起来的代码会一起删掉；
 * 只按一下退格或删除键删掉折叠区两侧的换行时，只删真正相邻的那个换行，藏起来的代码保留。
 */
export function toFullEdit(view: FoldView, edit: TextEdit, forward = false): TextEdit {
  let from = view.toFull(edit.from), to = view.toFull(edit.to);
  if (!edit.insert && edit.to === edit.from + 1 && to - from > 1) {
    if (forward) to = from + 1;
    else from = to - 1;
  }
  return { from, to, insert: edit.insert };
}

export const applyEdit = (source: string, edit: TextEdit) => source.slice(0, edit.from) + edit.insert + source.slice(edit.to);

/**
 * 修改以后让折叠状态跟着行走：修改在折叠区前面，起始行跟着移动；在后面，保持不变；
 * 只改了起始行本身、没有增删行，也保持折叠。其他情况（改到了藏起来的代码、在起始行敲回车）就展开。
 */
export function shiftFolds(source: string, closed: ReadonlySet<number>, edit: TextEdit): Set<number> {
  const ranges = foldRanges(source);
  const start = lineAt(source, edit.from), end = lineAt(source, edit.to);
  const delta = newlines(edit.insert) - (end - start);
  const lineStart = (line: number) => source.split('\n').slice(0, line).reduce((n, l) => n + l.length + 1, 0);
  const result = new Set<number>();
  for (const head of closed) {
    const last = ranges.get(head);
    if (last == null) continue;
    if (edit.to <= lineStart(head)) result.add(head + delta);
    else if (start > last) result.add(head);
    else if (start === head && end === head && delta === 0) result.add(head);
  }
  return result;
}

/** 展开所有把这一行藏起来的折叠区。没有变化时返回原来的集合。 */
export function revealLine(source: string, closed: ReadonlySet<number>, line: number): ReadonlySet<number> {
  const ranges = foldRanges(source);
  const hiding = [...closed].filter((head) => head < line && line <= (ranges.get(head) ?? -1));
  if (!hiding.length) return closed;
  const result = new Set(closed);
  hiding.forEach((head) => result.delete(head));
  return result;
}
