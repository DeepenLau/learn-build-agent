import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import Home from '../src/app/page';
import { ModelProvider } from '../src/components/course/model-settings';
import ProjectLayout from '../src/app/project/layout';
import { CourseShell } from '../src/components/course/course-shell';
import { ProjectWorkspace } from '../src/components/course/project-workspace';
import { chapters } from '../src/lib/course/catalog';
import { projectLessons } from '../src/lib/project-course/lessons';
import ExperiencePage from '../src/app/experience/page';
import { finalProject, stageReferences } from '../src/lib/project-course/final-project';

test('the course entrance leads to the shared final experience and the first project lesson', () => {
  const html = renderToStaticMarkup(createElement(ModelProvider, null, createElement(Home)));
  assert.match(html, /href="\/experience"/);
  assert.match(html, /href="\/project\/first-model-request"/);
  assert.doesNotMatch(html, /从可独立开始的练习起点出发/);
});

test('returning to an early lesson keeps the personal project operations visible and read-only before desktop hydration', () => {
  const lesson = projectLessons.find(item => item.id === 'first-model-request')!;
  const shellProps = { chapters, currentId: 'project-' + lesson.id, resizable: true, children: createElement(ProjectWorkspace, { lesson }) };
  const workspace = createElement(CourseShell, shellProps);
  const html = renderToStaticMarkup(createElement(ModelProvider, null, createElement(ProjectLayout, null, workspace)));
  assert.match(html, /href="\/experience">目标预览：最终业务助理/);
  assert.doesNotMatch(html, /目标预览：旧版预置示例/);
  for (const name of ['项目会话', '跨会话偏好', '业务任务检查点', '报告预览与审批', '工程评测']) assert.ok(html.includes(`aria-label="${name}"`), `missing ${name}`);
  assert.match(html, /明确限定本次报告查询/);
  assert.match(html, /明确限定新任务查询/);
  assert.match(html, /<button[^>]*disabled=""[^>]*>生成报告预览<\/button>/);
  assert.match(html, /<button[^>]*disabled=""[^>]*>固定模拟评测<\/button>/);
});

test('the experience route selects the last published reference and offers actual stage sources without rewriting them', () => {
  const mainLessons = projectLessons.filter(lesson => !lesson.optional);
  assert.equal(finalProject, mainLessons.at(-1)!.reference);
  assert.deepEqual(stageReferences.map(stage => stage.stage), [...new Set(mainLessons.map(lesson => lesson.stage))]);
  for (const stage of stageReferences) {
    const lesson = mainLessons.find(lesson => lesson.id === stage.id)!;
    assert.equal(stage.project, lesson.reference);
    assert.equal(stage.input, lesson.input);
  }
  const html = renderToStaticMarkup(createElement(ModelProvider, null, createElement(ExperiencePage)));
  assert.match(html, /value="final" selected=""/);
  assert.ok(html.includes(finalProject.version));
  for (const stage of stageReferences) assert.ok(html.includes(`value="stage:${stage.id}"`));
  assert.doesNotMatch(html, /查看我的工程快照/);
  assert.match(html, /:experience/);
  assert.match(html, /工程透视/);
});
