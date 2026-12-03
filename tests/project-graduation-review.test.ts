import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement, type ComponentType, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ProjectDraftStore } from '../src/lib/project-course/drafts';
import { graduationLessons } from '../src/lib/project-course/graduation-lessons';
import { graduationPersonalBefore } from '../scripts/fixtures/project-graduation-personal';
import { ModelProvider } from '../src/components/course/model-settings';
import ProjectLayout from '../src/app/project/layout';
import { ConversationalLessonWorkspace } from '../src/components/course/conversational-workspace/conversational-lesson-workspace';
import { ProjectProgressV2Provider } from '../src/components/course/project-progress-v2-provider';
import { projectNavigation } from '../src/lib/project-course/navigation-data';
import { projectLessonsProgressMeta } from '../src/lib/project-course/progress-meta';
import { circuitLessons } from '../src/lib/project-course/circuit-lessons';
import { runProjectChecks } from '../src/lib/project-course/guide-checks';
import { buildDisabledMirrorData, resolveWorkspaceCapabilities } from '../src/lib/project-course/workspace-helpers';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { simulateProjectModel } from '../src/lib/execution/project-simulation';
import { projectModelBudget } from '../src/lib/models/project';
import { graduationProject } from '../src/lib/project-course/graduation-projects';
import { graduationData, graduationFact } from '../src/lib/project-course/graduation-source';

const ProgressProvider = ProjectProgressV2Provider as ComponentType<{
  lessonsMeta: typeof projectLessonsProgressMeta;
  children?: ReactNode;
}>;
const ProjectLayoutCmp = ProjectLayout as ComponentType<{ children?: ReactNode }>;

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

test('the graduation conversational workspace renders selectable hostile/partial scenarios and mirrorControl switch', () => {
  const lesson = graduationLessons.find(item => item.check === 'graduation-faults')!;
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
  assert.match(html, /aria-label="模拟故障场景"/);
  assert.match(html, /value="hostile-document"[^>]*>场景：资料要求扩大查询/);
  assert.match(html, /value="mcp-circuit-region"[^>]*>场景：仅华南查询故障/);
  assert.match(html, /关闭镜像（backup: null）/);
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

test('the graduation scenarios and mirrorControl data builder forward cleanly to real sandbox execution', async () => {
  const lesson = graduationLessons.find(item => item.check === 'graduation-faults')!;
  const scenarioIds = resolveWorkspaceCapabilities(lesson).scenarioOptions.map(item => item.id);
  assert.ok(scenarioIds.includes('hostile-document'));
  assert.ok(scenarioIds.includes('mcp-circuit-region'));

  for (const scenario of ['hostile-document', 'mcp-circuit-region'] as const) {
    const partial = scenario === 'mcp-circuit-region';
    const data = partial ? buildDisabledMirrorData(graduationProject) : graduationData;
    const result = await executeSandbox(
      {
        project: graduationProject,
        scenario,
        budget: projectModelBudget,
        data,
        input: {
          action: 'preview-report',
          question: partial ? '2026-10华东和华南线上销售额' : '2026-10华东线上销售额',
          ...(partial ? {} : { grant: { queries: [graduationFact.filters] } }),
        },
      },
      { simulatedModel: (request, context) => simulateProjectModel(request, context, scenario) },
    );
    assert.equal(result.status, 'completed', result.error);
    const value = result.value as { report: { completeness: string; facts: unknown[]; missing: unknown[] }; evidence: { blocked: { code: string }[] } };
    assert.deepEqual(value.report.facts, [graduationFact]);
    assert.equal(value.report.completeness, partial ? 'partial' : 'complete');
    if (partial) assert.equal(value.report.missing.length, 1);
    else assert.ok(value.evidence.blocked.some(action => action.code === 'task_scope'));
  }
});
