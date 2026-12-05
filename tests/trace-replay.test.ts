import assert from 'node:assert/strict';
import test from 'node:test';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { simulateProjectModel } from '../src/lib/execution/project-simulation';
import { getProjectLesson } from '../src/lib/project-course/lessons';
import { buildReplayFrames, chooseFocus, readLoopLimits, replayFocusFiles } from '../src/lib/project-course/trace-replay';
import type { ProjectScenario, ProjectSource } from '../src/lib/execution/types';

const lesson = getProjectLesson('bounded-agent-loop')!;
const input = String(lesson.input);
const focusFiles = replayFocusFiles(lesson.starter.files, lesson.reference.files, lesson.conversation?.relatedFiles);

async function replay(project: ProjectSource, scenario: ProjectScenario) {
  const result = await executeSandbox({ project: structuredClone(project), input, scenario, mode: 'simulated' }, { simulatedModel: (request, context) => simulateProjectModel(request, context, scenario) });
  return { result, frames: buildReplayFrames({ input, events: result.events ?? [], status: result.status, error: result.error, errorSource: result.source, focusFiles }) };
}

test('trace events carry the full call stack so the replay can see past adapter wrappers', async () => {
  const { result } = await replay(lesson.reference, 'normal');
  const request = result.events?.find(event => event.kind === 'model-request');
  assert.equal(request?.source?.file, 'src/model.ts');
  assert.deepEqual(request?.stack?.map(frame => frame.file), ['src/model.ts', 'src/agent.ts', 'src/main.ts']);
});

test('a loop run highlights lines inside runAgent, not the one-line entry that calls it', async () => {
  const { frames } = await replay(lesson.reference, 'loop-sequential');
  const requests = frames.filter(frame => frame.kind === 'model-request');
  assert.equal(requests.length, 3);
  assert.ok(requests.every(frame => frame.focus?.file === 'src/agent.ts'));
  assert.ok(frames.filter(frame => frame.kind === 'tool-call').every(frame => frame.focus?.file === 'src/agent.ts'));
  assert.deepEqual(frames.at(-1)?.used, { modelRequests: 3, toolCalls: 2 });
  assert.equal(frames[0].kind, 'ask');
  assert.equal(frames.at(-1)?.kind, 'final');
});

test('the fixed two-round starter highlights each call in main.ts and ends on its own error line', async () => {
  const { frames } = await replay(lesson.starter, 'loop-sequential');
  const requests = frames.filter(frame => frame.kind === 'model-request');
  assert.equal(requests.length, 2);
  assert.ok(requests.every(frame => frame.focus?.file === 'src/main.ts'));
  assert.notEqual(requests[0].focus?.line, requests[1].focus?.line);
  const last = frames.at(-1)!;
  assert.equal(last.kind, 'stopped');
  assert.equal(last.error, true);
  assert.match(last.label, /call_limit/);
  assert.equal(last.focus?.file, 'src/main.ts');
});

test('streaming fragments collapse into one frame per model reply', async () => {
  const { result, frames } = await replay(lesson.reference, 'normal');
  const deltas = result.events?.filter(event => event.kind === 'text-delta').length ?? 0;
  assert.ok(deltas > 2);
  assert.equal(frames.filter(frame => frame.kind === 'stream').length, frames.filter(frame => frame.kind === 'model-request').length);
});

test('the focus skips adapter wrappers and lands on the first frame in this lesson\'s files', () => {
  assert.deepEqual(focusFiles.sort(), ['src/agent.ts', 'src/decision.ts', 'src/limits.ts', 'src/main.ts']);
  const wrapper = { file: 'src/model.ts', line: 8, column: 1 };
  const loop = { file: 'src/agent.ts', line: 27, column: 1 };
  assert.deepEqual(chooseFocus([wrapper, loop, { file: 'src/main.ts', line: 8, column: 1 }], focusFiles), loop);
  assert.deepEqual(chooseFocus([wrapper], focusFiles), wrapper);
  assert.equal(chooseFocus([], focusFiles), undefined);
});

test('readLoopLimits reads the lesson budget and ignores projects without one', () => {
  assert.deepEqual(readLoopLimits(lesson.reference.files), { modelRequests: 3, toolCalls: 4, steps: 7 });
  assert.equal(readLoopLimits({ 'src/main.ts': '' }), null);
});
