import assert from 'node:assert/strict';
import test from 'node:test';
import { BLOCK, formatLessonSource } from '../scripts/format-lessons.mjs';

test('format-lessons 不会跳过包含转义反引号的 starter 与 practice 代码块', async () => {
  const sample = [
    'export const demo = {',
    '    starter: `export function greet(name:string){return \\`hi \\${name}\\`}`,',
    '    practice: `export function greet(name:string){',
    '@@return \\`hi \\${name}\\`',
    '}`,',
    '};',
  ].join('\n');

  const matches = [...sample.matchAll(BLOCK)];
  assert.equal(matches.length, 2, '应匹配到 starter 与 practice 两段含转义反引号的块');

  const res = await formatLessonSource(sample, 'sample.ts');
  assert.deepEqual(res.problems, []);
  assert.equal(res.changed.length, 2, '两段未格式化代码块都应被检测到需要格式化');
  assert.match(res.output, /export function greet\(name: string\) \{/);
  assert.match(res.output, /@@  return \\`hi \\\$\{name\}\\`;/);

  // 幂等性：再次检查应报 0 处需格式化
  const second = await formatLessonSource(res.output, 'sample.ts');
  assert.equal(second.changed.length, 0);
  assert.deepEqual(second.problems, []);
});
