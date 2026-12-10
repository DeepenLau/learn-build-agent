import { escapeHtml } from '@/components/lessons/highlight';
import { lessons } from '@/lib/lessons/curriculum';
import { parsePractice } from '@/lib/lessons/practice';

// 展示页上的代码着色：和课时页编辑器同一套词法，类名换成套件 code 片段用的 k / f / n / c，再加字符串 s。
const KEYWORDS = new Set('async await function const let var return if else for of in while true false null undefined new type interface import export from as typeof throw try catch'.split(' '));
const TOKEN = /(\/\/[^\n]*)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)|([\s\S])/g;

export function tokenLine(line: string): string {
  let html = '';
  const re = new RegExp(TOKEN.source, 'g');
  let m: RegExpExecArray | null;
  while ((m = re.exec(line))) {
    if (m[1]) html += `<span class="c">${escapeHtml(m[1])}</span>`;
    else if (m[2]) html += `<span class="s">${escapeHtml(m[2])}</span>`;
    else if (m[3]) html += `<span class="n">${m[3]}</span>`;
    else if (m[4]) {
      const fn = /^\s*\(/.test(line.slice(re.lastIndex, re.lastIndex + 4));
      html += KEYWORDS.has(m[4]) ? `<span class="k">${m[4]}</span>` : fn ? `<span class="f">${m[4]}</span>` : m[4];
    } else html += escapeHtml(m[5]);
  }
  return html;
}

export interface CodeRow {
  n: number;
  text: string;
  /** 这一行是灰色占位（这一课要写的行）。 */
  pending: boolean;
}

/** 某一课练习代码的一段：from 是包含这段文字的第一行，to 是其后第一行等于 end 的行。 */
export function practiceRows(lessonId: string, from: string, end = '}'): CodeRow[] {
  const lesson = lessons[lessonId];
  const { pending } = parsePractice(lesson.practice);
  const source = lesson.practice.split('\n').map((line) => (line.startsWith('@@') ? line.slice(2) : line));
  const a = source.findIndex((l) => l.includes(from));
  const b = source.findIndex((l, i) => i > a && l === end);
  return source.slice(a, b + 1).map((text, i) => ({ n: a + i + 1, text, pending: !!pending[a + i] }));
}
