import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement, type ComponentType, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import Home from '../src/app/page';
import { ModelProvider } from '../src/components/course/model-settings';
import ProjectLayout from '../src/app/project/layout';
import { ConversationalLessonWorkspace } from '../src/components/course/conversational-workspace/conversational-lesson-workspace';
import { ProjectProgressV2Provider } from '../src/components/course/project-progress-v2-provider';
import { projectLessons } from '../src/lib/project-course/lessons';
import { projectNavigation } from '../src/lib/project-course/navigation-data';
import { projectLessonsProgressMeta } from '../src/lib/project-course/progress-meta';
import ExperiencePage from '../src/app/experience/page';
import { finalProject, stageReferences } from '../src/lib/project-course/final-project';

const ProgressProvider = ProjectProgressV2Provider as ComponentType<{
  lessonsMeta: typeof projectLessonsProgressMeta;
  children?: ReactNode;
}>;
const ProjectLayoutCmp = ProjectLayout as ComponentType<{ children?: ReactNode }>;

test('the course entrance leads to the shared final experience and the first project lesson', () => {
  const html = renderToStaticMarkup(createElement(ModelProvider, null, createElement(Home)));
  assert.match(html, /href="\/experience"/);
  assert.match(html, /href="\/project\/first-model-request"/);
  assert.doesNotMatch(html, /从可独立开始的练习起点出发/);
});

test('early conversational lesson renders single-rail workspace with progressive tabs and no legacy double-workspace controls', () => {
  const lesson = projectLessons.find(item => item.id === 'first-model-request')!;
  const html = renderToStaticMarkup(
    createElement(
      ProgressProvider,
      { lessonsMeta: projectLessonsProgressMeta },
      createElement(
        ModelProvider,
        null,
        createElement(
          ProjectLayoutCmp,
          null,
          createElement(ConversationalLessonWorkspace, {
            lesson,
            navigation: projectNavigation,
          }),
        ),
      ),
    ),
  );
  assert.match(html, /href="\/experience\?stage=S1"/);
  assert.match(html, /成品体验/);
  assert.match(html, /运行与轨迹/);
  assert.match(html, /验收套件/);
  assert.doesNotMatch(html, /我的工程|本课示例|工程检查点|目标预览：旧版预置示例/);
  assert.doesNotMatch(html, /业务账本|工程评测/);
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
