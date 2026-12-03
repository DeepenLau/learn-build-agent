import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import Home from '../src/app/page';
import CurriculumPage from '../src/app/curriculum/page';
import ArchivePage from '../src/app/archive/page';
import ProjectPage from '../src/app/project/page';
import { KnowledgeMapContent } from '../src/components/course/knowledge-map-content';
import { ModelProvider } from '../src/components/course/model-settings';
import { ProjectLessonNavigation } from '../src/components/course/project-lesson-navigation';
import { futureCourses } from '../src/lib/project-course/future-courses';
import { knowledgeMap } from '../src/lib/project-course/knowledge-map';
import { projectLessons } from '../src/lib/project-course/lessons';
import { searchProjectNavigation } from '../src/lib/project-course/navigation';
import { projectNavigation } from '../src/lib/project-course/navigation-data';

test('the home page mounts the unified single-rail header, 3-beat workbench, and keeps old completion outside the new course', () => {
  const html = renderToStaticMarkup(createElement(ModelProvider, null, createElement(Home)));
  assert.match(html, /aria-label="全站主导航"/);
  assert.doesNotMatch(html, /aria-label="工程主线目录"/);
  assert.ok(html.includes(`已通过 0/${projectLessons.filter(lesson => !lesson.optional).length}`));
  assert.ok(html.includes('/project/first-model-request'));
  assert.ok(html.includes('/experience'));
  assert.match(html, /href="\/archive"/);
  assert.match(html, /模拟编码助手/);
  assert.match(html, /业务助理 Agent/);
  assert.match(html, /127\.0\.0\.1:4102/);
  assert.doesNotMatch(html, /基础篇进度|href="\/lessons\/0\.2"|17 章 · 208/);
});

test('directory search resolves exact old topic IDs and preserves free access to published lessons', () => {
  assert.deepEqual(
    searchProjectNavigation(projectNavigation, '0.8').map(item => item.id),
    ['stream-text', 'stream-interruption'],
  );
  assert.equal(searchProjectNavigation(projectNavigation, 'not-a-course').length, 0);
  assert.ok(searchProjectNavigation(projectNavigation, 'mcp').length > 0);
  assert.equal(
    searchProjectNavigation(projectNavigation, 'E0').length,
    projectNavigation.filter(item => item.optional).length,
  );
  const first = projectNavigation.find(item => item.id === 'first-model-request')!;
  const html = renderToStaticMarkup(
    createElement(ProjectLessonNavigation, { items: projectNavigation, currentId: first.id }),
  );
  assert.ok((html.match(/href=/g) ?? []).length <= 4);
  assert.match(html, /全部阶段与课时/);
  assert.doesNotMatch(html, /disabled/);
});

test('planned electives and independent courses explain prerequisites without fabricated run links', () => {
  const html = renderToStaticMarkup(createElement(ModelProvider, null, createElement(CurriculumPage)));
  assert.match(html, /aria-label="全站主导航"/);
  assert.doesNotMatch(html, /aria-label="工程主线目录"/);
  for (const course of futureCourses) {
    assert.ok(html.includes(`id="${course.id}"`), `missing ${course.id}`);
    assert.ok(html.includes(course.goal), `missing goal for ${course.id}`);
    assert.ok(html.includes(course.prerequisite), `missing prerequisite for ${course.id}`);
    assert.ok(!html.includes(`href="/project/${course.id}"`), `unexpected run link for ${course.id}`);
  }
  assert.match(html, /可跳过的真实模型配置/);
  assert.match(html, /待上线/);

  const archive = renderToStaticMarkup(createElement(ModelProvider, null, createElement(ArchivePage)));
  assert.match(archive, /旧版课时与草稿归档/);
  assert.match(archive, /返回新版 108 课目录/);
  assert.match(archive, /查找知识点在新版的位置/);
  assert.doesNotMatch(archive, /标记本节完成<\/button>/);
});

test('the knowledge map page tracks all 208 rows and exact search exposes all actual new locations', async () => {
  const render = async (q: string) =>
    renderToStaticMarkup(
      createElement(
        ModelProvider,
        null,
        await KnowledgeMapContent({ searchParams: Promise.resolve({ q }) }),
      ),
    );
  const all = await render('');
  assert.match(all, new RegExp(`共匹配 ${knowledgeMap.length} 个对应项`));
  assert.match(all, /在当前筛选下展开其余 180 条原课号（共 208 条）/);

  const found = await render('0.8');
  assert.match(found, /共匹配 1 个对应项/);
  assert.ok(found.includes('/project/stream-text#project-block-'));
  assert.ok(found.includes('/project/stream-interruption#project-checks'));
  assert.ok(found.includes('/lessons/0.8'));
  assert.ok(!found.includes('id="topic-0.9"'));
});

test('the /project root route provides deterministic redirect entry without mounting an isolated minimal workspace', () => {
  const html = renderToStaticMarkup(createElement(ModelProvider, null, createElement(ProjectPage)));
  assert.ok(html.includes('/project/first-model-request'));
  assert.ok(html.includes('/curriculum'));
  assert.doesNotMatch(html, /project-minimal|代码编辑器/);
});
