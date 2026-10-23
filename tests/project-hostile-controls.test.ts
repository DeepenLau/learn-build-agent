import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ProjectReportControls } from '../src/components/course/project-report-controls';
import { ProjectTasks } from '../src/components/course/project-tasks';

test('owner scope is opt-in and disabled with the existing report and task operations', () => {
  const reports = { list: async () => [], review: async () => undefined };
  const execute = async () => undefined;
  const report = (ownerScope?: boolean) => renderToStaticMarkup(createElement(ProjectReportControls, { question: '查询', disabled: true, io: reports, execute, ownerScope }));
  const task = (ownerScope?: boolean) => renderToStaticMarkup(createElement(ProjectTasks, { question: '查询', disabled: true, io: { list: async () => [], reports }, execute, ownerScope }));
  assert.doesNotMatch(report(), /明确限定本次报告查询/);
  assert.doesNotMatch(task(), /明确限定新任务查询/);
  for (const html of [report(true), task(true)]) {
    assert.match(html, /<fieldset[^>]*disabled=""/);
    assert.match(html, /type="checkbox"/);
    assert.doesNotMatch(html, /checked=""/);
    assert.match(html, /完整条件/);
  }
});
