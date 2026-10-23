import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ProjectDraftStore } from '../src/lib/project-course/drafts';
import { graduationLessons } from '../src/lib/project-course/graduation-lessons';
import { graduationPersonalBefore } from '../scripts/fixtures/project-graduation-personal';
import { ModelProvider } from '../src/components/course/model-settings';
import ProjectLayout from '../src/app/project/layout';
import { CourseShell } from '../src/components/course/course-shell';
import { ProjectWorkspace } from '../src/components/course/project-workspace';
import { chapters } from '../src/lib/course/catalog';
import { circuitLessons } from '../src/lib/project-course/circuit-lessons';
import { runProjectChecks } from '../src/lib/project-course/guide-checks';
import { ProjectGraduationScenario } from '../src/components/course/project-graduation-scenario';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { simulateProjectModel } from '../src/lib/execution/project-simulation';
import { projectModelBudget } from '../src/lib/models/project';
import { graduationProject } from '../src/lib/project-course/graduation-projects';
import { graduationData, graduationFact } from '../src/lib/project-course/graduation-source';
import type { ProjectScenario } from '../src/lib/execution/types';

test('the first graduation lesson adds its actual provided files without replacing personal code', async () => {
  const records = new Map<string, string>();
  const store = new ProjectDraftStore(() => ({ getItem: key => records.get(key) ?? null, setItem: (key, value) => { records.set(key, value); } }));
  const lesson = graduationLessons[0];
  await store.load({ lessonId: 'personal-s9', stage: 'S9', kind: 'starter', project: { ...graduationPersonalBefore, id: 'business-assistant' } });
  const main = graduationPersonalBefore.files['src/main.ts'] + '\n// my graduation continuation\n';
  store.edit('src/main.ts', main);
  assert.equal(await store.addProvidedFiles(lesson.starter), true);
  const current = store.getSnapshot().record!.current.project;
  assert.equal(current.files['src/main.ts'], main);
  for (const file of ['src/graduation-data.ts', 'src/graduation-samples.ts']) assert.ok(current.files[file], file);
  assert.equal(current.files['src/sales-data.ts'], graduationPersonalBefore.files['src/sales-data.ts']);
});

test('the graduation workspace renders the same selectable hostile and partial scenarios described in its lesson', () => {
  const lesson = graduationLessons.find(lesson => lesson.check === 'graduation-faults')!;
  const props = { chapters, currentId: 'project-' + lesson.id, resizable: true, children: createElement(ProjectWorkspace, { lesson }) };
  const workspace = createElement(CourseShell, props);
  const html = renderToStaticMarkup(createElement(ModelProvider, null, createElement(ProjectLayout, null, workspace)));
  assert.match(html, /aria-label="毕业模拟场景"/);
  assert.match(html, /value="hostile-document">资料要求扩大查询/);
  assert.match(html, /value="mcp-circuit-region">仅华南查询故障/);
});

test('public circuit checks accept a real equivalent source that returns reordered filter fields', { timeout: 60000 }, async () => {
  const lesson = circuitLessons.find(lesson => lesson.check === 'circuit-fallback')!;
  const project = structuredClone(lesson.reference);
  project.files[project.entry] = project.files[project.entry].replace('export async function run(', 'async function originalRun(') + `
function reorder(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(reorder);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([key,item]) => [key,key === 'filters' && item && typeof item === 'object' ? Object.fromEntries(Object.entries(item).reverse()) : reorder(item)]));
}
export async function run(...args: Parameters<typeof originalRun>) { return reorder(await originalRun(...args)); }
`;
  const report = await runProjectChecks(lesson, { project, revision: 1 });
  assert.equal(report.status, 'passed', JSON.stringify(report.rows.filter(row => !row.passed).map(row => ({ id: row.id, error: row.error, evidence: row.evidence }))));
});

test('the public graduation selector forwards each selected scenario to the same real project execution', async () => {
  let selected: ProjectScenario = 'normal';
  const selector = ProjectGraduationScenario({ value: selected, onChange: value => { selected = value; } }).props.children[1];
  for (const scenario of ['hostile-document', 'mcp-circuit-region'] as const) {
    selector.props.onChange({ target: { value: scenario } });
    assert.equal(selected, scenario);
    const partial = scenario === 'mcp-circuit-region';
    const result = await executeSandbox({ project: graduationProject, scenario: selected, budget: projectModelBudget, data: partial ? { primary: graduationData, backup: null } : graduationData, input: { action: 'preview-report', question: partial ? '2026-10华东和华南线上销售额' : '2026-10华东线上销售额', ...(partial ? {} : { grant: { queries: [graduationFact.filters] } }) } }, { simulatedModel: (request, context) => simulateProjectModel(request, context, selected) });
    assert.equal(result.status, 'completed', result.error);
    const value = result.value as { report: { completeness: string; facts: unknown[]; missing: unknown[] }; evidence: { blocked: { code: string }[] } };
    assert.deepEqual(value.report.facts, [graduationFact]);
    assert.equal(value.report.completeness, partial ? 'partial' : 'complete');
    if (partial) assert.equal(value.report.missing.length, 1);
    else assert.ok(value.evidence.blocked.some(action => action.code === 'task_scope'));
  }
});
