import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ModelProvider } from '../src/components/course/model-settings';
import { ProjectExperience } from '../src/components/course/project-experience';
import { ProjectEvaluation } from '../src/components/course/project-evaluation';

const finalProject = {
  id: 'business-assistant',
  version: 'final-view-v1',
  entry: 'src/main.ts',
  files: {
    'src/main.ts': 'export function run(){ return "FINAL_ENTRY_MARKER"; }',
    'src/conversation.ts': 'export const session = true;',
    'src/memory.ts': 'export const memory = true;',
    'src/report-approval.ts': 'export const report = true;',
    'src/task-run.ts': 'export const task = true;',
    'src/evaluation.ts': 'export const evaluation = true;',
  },
};
const stage = {
  id: 's1',
  stage: 'S1',
  label: '最小参考',
  project: {
    id: 'business-assistant',
    version: 'stage-view-v1',
    entry: 'src/main.ts',
    files: { 'src/main.ts': 'export function run(){ return "STAGE_ENTRY_MARKER"; }' },
  },
};

test('first experience render selects exact final props without reading or initializing personal storage', () => {
  const names = ['window', 'localStorage'] as const;
  const previous = names.map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const);
  let accesses = 0;
  const forbidden = () => { accesses++; throw new Error('personal storage must not be touched during first render'); };
  const storage = { getItem: forbidden, setItem: forbidden, removeItem: forbidden };
  Object.defineProperty(globalThis, 'window', { value: { localStorage: storage, indexedDB: { open: forbidden } }, configurable: true });
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
  try {
    const before = structuredClone(finalProject);
    const html = renderToStaticMarkup(createElement(ModelProvider, null, createElement(ProjectExperience, { finalProject, stages: [stage] })));
    assert.match(html, /data-host="web"/);
    assert.match(html, /data-xray-open="true"/);
    assert.match(html, /value="final" selected=""/);
    assert.match(html, /value="stage:s1"/);
    assert.match(html, /final-view-v1/);
    assert.doesNotMatch(html, /查看我的工程快照/);
    assert.match(html, /下载所选工程/);
    assert.match(html, /工程透视/);
    assert.match(html, /:experience/);
    assert.match(html, /起草待审周报/);
    assert.match(html, /新建分阶段核查任务/);
    assert.match(html, /限定查询授权范围/);
    assert.match(html, /href="\/project\/first-model-request"/);
    assert.doesNotMatch(html, /标记本课已读|检查本课行为|保留当前工程并使用/);
    assert.equal(accesses, 0);
    assert.deepEqual(finalProject, before);
  } finally {
    for (const [name, descriptor] of previous) if (descriptor) Object.defineProperty(globalThis, name, descriptor); else Reflect.deleteProperty(globalThis, name);
  }
});

test('ProjectExperience supports initialStage deep-link selection (e.g. ?stage=S1)', () => {
  const html = renderToStaticMarkup(
    createElement(ModelProvider, null, createElement(ProjectExperience, { finalProject, stages: [stage], initialStage: 'S1' })),
  );
  assert.match(html, /value="stage:s1" selected=""/);
  assert.match(html, /stage-view-v1/);
  assert.match(html, /href="\/project\/s1"/);
  assert.match(html, /S3 解锁/);
});

test('shared evaluation controls remain reachable for an old-version personal snapshot and honor the outer busy state', () => {
  let storageCalls = 0;
  const oldVersion = { ...finalProject, version: 'first-model-start-v1' };
  const html = renderToStaticMarkup(createElement(ProjectEvaluation, {
    project: oldVersion,
    checkpoints: [{ id: 'personal', label: '我的工程快照 · 修订 42', draft: { project: oldVersion } }],
    disabled: true,
    onBusy: () => { throw new Error('SSR must not start evaluation'); },
    storage: () => { storageCalls++; throw new Error('SSR must not load evaluation records'); },
  }));
  assert.match(html, /value="personal"/);
  assert.match(html, /我的工程快照 · 修订 42/);
  assert.match(html, /<select[^>]*aria-label="评测基准"[^>]*disabled=""/);
  assert.match(html, /<button[^>]*disabled=""[^>]*>固定模拟评测<\/button>/);
  assert.match(html, /<button[^>]*disabled=""[^>]*>停止评测<\/button>/);
  assert.match(html, /固定模拟/);
  assert.match(html, /下载当前与基准工程/);
  assert.equal(storageCalls, 0);
});
