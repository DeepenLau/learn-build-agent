import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LegacyLessonArchive } from '../src/components/course/legacy-lesson-archive';
import { getLesson } from '../src/lib/course/catalog';

test('archived lessons show original learning material and new locations without mounting an editor, runner or completion action', () => {
  const lesson = getLesson('0.2')!;
  const html = renderToStaticMarkup(createElement(LegacyLessonArchive, {
    lesson,
    locations: createElement('a', { href: '/project/first-model-request' }, '新的最小请求'),
  }));
  assert.match(html, /旧版课时只读归档/);
  assert.match(html, /旧版个人草稿归档/);
  assert.match(html, /新的最小请求/);
  for (const text of ['练习起点', '参考实现', '故障示例', '原验收规则', '参考示例结果（未执行）']) assert.ok(html.includes(text));
  assert.doesNotMatch(html, /<textarea|contenteditable|运行代码<\/button>|检查练习<\/button>|标记本节完成<\/button>|恢复起点/);
});

test('unpublished old lessons keep their original planning status without pretending an exercise exists', () => {
  const html = renderToStaticMarkup(createElement(LegacyLessonArchive, { lesson: getLesson('16.13')! }));
  assert.match(html, /原规划课时，正文未发布/);
  assert.doesNotMatch(html, /aria-label="旧版练习资料"/);
});
