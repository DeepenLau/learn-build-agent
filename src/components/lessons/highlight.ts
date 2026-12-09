// 课时代码只用到 TypeScript 的一小部分语法，按词法着色就够用。
const KEYWORDS = new Set('async await function const let var return if else for of in while true false null undefined new type interface import export from as typeof throw try catch finally break continue default class extends any string number boolean'.split(' '));
const TOKEN = /(\/\/[^\n]*)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)|([\s\S])/g;
const CLASS = {
  com: 'text-muted-foreground italic',
  str: 'text-role-agent',
  num: 'text-status-amber',
  kw: 'text-role-builder',
  fn: 'text-primary',
} as const;

export const escapeHtml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** 返回逐行的 HTML 片段。 */
export function highlightLines(source: string): string[] {
  const lines: string[][] = [[]];
  const push = (kind: keyof typeof CLASS | null, text: string) => text.split('\n').forEach((part, i) => {
    if (i > 0) lines.push([]);
    if (part) lines[lines.length - 1].push(kind ? `<span class="${CLASS[kind]}">${escapeHtml(part)}</span>` : escapeHtml(part));
  });
  const re = new RegExp(TOKEN.source, 'g');
  let m: RegExpExecArray | null;
  while ((m = re.exec(source))) {
    if (m[1]) push('com', m[1]);
    else if (m[2]) push('str', m[2]);
    else if (m[3]) push('num', m[3]);
    else if (m[4]) push(KEYWORDS.has(m[4]) ? 'kw' : /^\s*\(/.test(source.slice(re.lastIndex, re.lastIndex + 8)) ? 'fn' : null, m[4]);
    else push(null, m[5]);
  }
  return lines.map((l) => l.join(''));
}

const JSON_TOKEN = /("(?:[^"\\]|\\.)*")(\s*:)?|(-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b)|\b(true|false|null)\b/g;

/** 给 JSON.stringify 的结果着色：键、字符串值、数字、true/false/null 分开上色。 */
export function highlightJson(text: string): string {
  let html = '', last = 0;
  for (const m of text.matchAll(JSON_TOKEN)) {
    html += escapeHtml(text.slice(last, m.index));
    if (m[1]) html += `<span class="${m[2] ? 'text-primary' : CLASS.str}">${escapeHtml(m[1])}</span>${m[2] ? escapeHtml(m[2]) : ''}`;
    else if (m[3]) html += `<span class="${CLASS.num}">${m[3]}</span>`;
    else html += `<span class="${CLASS.kw}">${m[4]}</span>`;
    last = m.index + m[0].length;
  }
  return html + escapeHtml(text.slice(last));
}
