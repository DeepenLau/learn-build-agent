import assert from 'node:assert/strict';
import test from 'node:test';
import { applyEdit, diffEdit, foldRanges, foldView, revealLine, shiftFolds, toFullEdit } from '../src/lib/lessons/fold';

const source = [
  'const a = 1;', // 0
  'function f() {', // 1
  '  if (a) {', // 2
  '    log("{");', // 3
  '    log(1);', // 4
  '  }', // 5
  '  return a;', // 6
  '}', // 7
  'const b = [1, 2];', // 8
].join('\n');

/** 模拟在输入框里改一次：看得到的代码 → 完整代码，同时移动折叠状态。 */
function type(code: string, closed: Set<number>, from: number, to: number, insert: string, forward = false) {
  const view = foldView(code, closed);
  const edit = toFullEdit(view, { from, to, insert }, forward);
  return { code: applyEdit(code, edit), closed: shiftFolds(code, closed, edit) };
}

test('按括号配对找出能折叠的区域，忽略字符串和注释里的括号', () => {
  assert.deepEqual([...foldRanges(source)].sort(), [[1, 6], [2, 4]]);
  assert.deepEqual([...foldRanges('call({\n  a: 1,\n});')], [[0, 1]]);
  assert.deepEqual([...foldRanges('const p = `\nline\nline\n`;')], [[0, 2]]);
  assert.deepEqual([...foldRanges('if (a) {\n}\n// {\n')], []);
});

test('折叠后只显示起始行和收尾行，位置能互相换算', () => {
  const view = foldView(source, new Set([2]));
  assert.deepEqual(view.rows, [0, 1, 2, 5, 6, 7, 8]);
  assert.equal(view.text.split('\n')[3], '  }');
  const closing = view.text.indexOf('  }');
  assert.equal(view.toFull(closing), source.indexOf('  }'));
  assert.equal(view.toVisible(source.indexOf('log(1)')), null);
  assert.equal(view.rowOf(4), 2);
  assert.equal(view.rowOf(6), 4);
});

test('外层折起来时，里面记住的折叠不影响显示', () => {
  const view = foldView(source, new Set([1, 2]));
  assert.deepEqual(view.rows, [0, 1, 7, 8]);
  assert.deepEqual([...view.folded], [[1, 6]]);
});

test('在折叠区前面增删行，折叠跟着移动', () => {
  const closed = new Set([2]);
  const view = foldView(source, closed);
  const end = view.text.indexOf('\n');
  const next = type(source, closed, end, end, '\n// 注释');
  assert.equal(next.code.split('\n')[1], '// 注释');
  assert.deepEqual([...next.closed], [3]);
  assert.deepEqual(foldView(next.code, next.closed).rows, [0, 1, 2, 3, 6, 7, 8, 9]);
});

test('改折叠区的起始行：同一行里改字保持折叠，敲回车就展开', () => {
  const closed = new Set([2]);
  const view = foldView(source, closed);
  const at = view.text.indexOf('(a)') + 2;
  assert.deepEqual([...type(source, closed, at, at, 'b').closed], [2]);
  const end = view.text.indexOf('{', at) + 1;
  assert.deepEqual([...type(source, closed, end, end, '\n    ').closed], []);
});

test('在收尾行开头按退格，只删真正相邻的换行，藏起来的代码不丢', () => {
  const closed = new Set([2]);
  const view = foldView(source, closed);
  const at = view.text.indexOf('  }');
  const next = type(source, closed, at - 1, at, '');
  assert.equal(next.code, source.replace('log(1);\n  }', 'log(1);  }'));
  assert.deepEqual([...next.closed], []);
  const forward = type(source, closed, at - 1, at, '', true);
  assert.equal(forward.code, source.replace('if (a) {\n', 'if (a) {'));
});

test('选中跨过折叠区的一段再删除，藏起来的代码一起删掉', () => {
  const closed = new Set([2]);
  const view = foldView(source, closed);
  const from = view.text.indexOf('  if'), to = view.text.indexOf('  return');
  const next = type(source, closed, from, to, '');
  assert.equal(next.code, source.split('\n').filter((_, i) => i < 2 || i > 5).join('\n'));
  assert.deepEqual([...next.closed], []);
});

test('从前后文本推出修改位置，用光标区分连续相同的字符', () => {
  assert.deepEqual(diffEdit('a\n\nb', 'a\n\n\nb', 2), { from: 1, to: 1, insert: '\n' });
  assert.deepEqual(diffEdit('a\n\nb', 'a\n\n\nb', 4), { from: 3, to: 3, insert: '\n' });
  assert.deepEqual(diffEdit('abc', 'ac'), { from: 1, to: 2, insert: '' });
});

test('展开藏住某一行的折叠区', () => {
  const closed = new Set([1, 2]);
  assert.deepEqual([...revealLine(source, closed, 4)], []);
  assert.deepEqual([...revealLine(source, closed, 6)], [2]);
  assert.equal(revealLine(source, closed, 8), closed);
});
