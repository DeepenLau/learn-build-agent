// 用 Prettier 格式化课时里的 starter 和 practice 代码，选项和编辑器的「格式化」按钮一致。
// practice 里的 @@ / @? 标记按字符对齐跟到新行上：拆开的灰色行每一行都还是灰色行。
// 用法：pnpm format:lessons（只检查：pnpm format:lessons --check）
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { format } from 'prettier';

// 和 src/lib/lessons/format.ts 里的 PRETTIER_OPTIONS 保持一致
const PRETTIER_OPTIONS = { parser: 'typescript', printWidth: 80 };
// 三门课的课时文件：第一门在 chapters/，coding agent 在 coding/，agent harness 在 harness/
const DIRS = ['src/lib/lessons/chapters', 'src/lib/lessons/coding', 'src/lib/lessons/harness'];
// 匹配整段 starter / practice 模板字面量，允许内部包含转义反引号 \` 与反斜杠
export const BLOCK = /^( {4}(starter|practice): `)((?:\\.|[^`\\])*)(`,)$/gm;
const MARK = /^@[@?]/;

/** 模板字符串的源码转成它的值（课时文件是我们自己写的，可以直接求值）。 */
const cook = (raw) => new Function(`return \`${raw}\`;`)();
/** 值转回模板字符串源码。 */
const uncook = (value) => value.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');

/** 两个字符数组的最长公共子序列，返回配对的下标。 */
function lcsPairs(a, b) {
  const n = a.length, m = b.length, w = m + 1;
  const t = new Uint16Array((n + 1) * w);
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      t[i * w + j] = a[i] === b[j] ? t[(i + 1) * w + j + 1] + 1 : Math.max(t[(i + 1) * w + j], t[i * w + j + 1]);
  const pairs = [];
  for (let i = 0, j = 0; i < n && j < m;) {
    if (a[i] === b[j]) pairs.push([i++, j++]);
    else if (t[(i + 1) * w + j] >= t[i * w + j + 1]) i++;
    else j++;
  }
  return pairs;
}

/** 每个非空白字符记下它所在的行号。 */
function squash(lines) {
  const chars = [], owner = [];
  lines.forEach((line, i) => { for (const c of line) if (!/\s/.test(c)) { chars.push(c); owner.push(i); } });
  return { chars, owner };
}

async function formatPractice(source, where) {
  const marks = [], plain = [];
  for (const line of source.split('\n')) {
    const m = line.match(MARK);
    marks.push(m ? m[0] : null);
    plain.push(m ? line.slice(2) : line);
  }
  const out = (await format(plain.join('\n'), PRETTIER_OPTIONS)).split('\n');
  const before = squash(plain), after = squash(out);
  const kinds = out.map(() => new Set());
  for (const [i, j] of lcsPairs(before.chars, after.chars)) kinds[after.owner[j]].add(marks[before.owner[i]] ?? 'plain');

  const problems = [];
  let prev = null;
  const lines = out.map((line, k) => {
    if (line.trim() === '') return line;
    const set = kinds[k];
    let mark;
    if (set.size === 0) mark = prev; // 整行都是 Prettier 新加的符号，跟上一行走
    else if (set.has('plain') && set.size > 1) { problems.push(`${where} 第 ${k + 1} 行把灰色行和已提供的代码排到了一起：${line.trim()}`); mark = '@@'; }
    else if (set.has('plain')) mark = null;
    else mark = set.has('@@') ? '@@' : '@?';
    prev = mark;
    return (mark ?? '') + line;
  });
  return { text: lines.join('\n'), problems };
}

export async function formatLessonSource(source, file) {
  const parts = [];
  const changed = [];
  const problems = [];
  let last = 0;
  for (const m of source.matchAll(BLOCK)) {
    const [, open, kind, code, close] = m;
    const where = `${file}:${source.slice(0, m.index).split('\n').length} ${kind}`;
    let value;
    if (kind === 'starter') value = await format(cook(code), PRETTIER_OPTIONS);
    else { const r = await formatPractice(cook(code), where); value = r.text; problems.push(...r.problems); }
    const next = uncook(value);
    if (next !== code) changed.push(where);
    parts.push(source.slice(last, m.index), open, next, close);
    last = m.index + m[0].length;
  }
  parts.push(source.slice(last));
  return { output: parts.join(''), changed, problems };
}

async function main() {
  const check = process.argv.includes('--check');
  const problems = [], changed = [];
  for (const path of DIRS.flatMap((dir) => readdirSync(dir).filter((f) => f.startsWith('chapter-') && f.endsWith('.ts')).sort().map((f) => join(dir, f)))) {
    const source = readFileSync(path, 'utf8');
    const r = await formatLessonSource(source, path);
    changed.push(...r.changed);
    problems.push(...r.problems);
    if (!check) writeFileSync(path, r.output);
  }

  for (const p of problems) console.error(p);
  console.log(`${check ? '需要格式化' : '已格式化'}：${changed.length} 段代码`);
  if (check && changed.length) { for (const c of changed) console.log('  ' + c); process.exitCode = 1; }
  if (problems.length) process.exitCode = 1;
}

const isCli = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) void main();
