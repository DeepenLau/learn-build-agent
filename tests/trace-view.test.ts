import assert from 'node:assert/strict';
import test from 'node:test';
import { groupTrace, type TraceRound } from '../src/lib/lessons/trace-view';
import type { TraceStep } from '../src/lib/lessons/types';

const user = (content: string) => ({ role: 'user', content });
const call = (name: string, id: string) => ({ type: 'function_call', call_id: id, name, arguments: '{"city":"杭州"}' });
const output = (id: string) => ({ type: 'function_call_output', call_id: id, output: '{"temp":18}' });
const model = (n: number, input: unknown, out: unknown[] = [], error?: string): TraceStep =>
  ({ kind: 'model', n, request: { input }, ...(error ? { error } : { response: { output: out, output_text: '' } }) });
const tool = (n: number, name: string): TraceStep => ({ kind: 'tool', n, name, args: { city: '杭州' }, result: { temp: 18 } });
const rounds = (steps: TraceStep[]) => groupTrace(steps).filter((e): e is TraceRound => e.kind === 'round');

test('工具调用挂在请求它的那一轮下面，下一轮标出新增的 input', () => {
  const q = user('杭州适合跑步吗？');
  const entries = groupTrace([
    model(1, [q], [call('get_weather', 'c1')]),
    tool(2, 'getWeather'),
    model(3, [q, call('get_weather', 'c1'), output('c1')]),
  ]);
  assert.equal(entries.length, 2);
  const [r1, r2] = entries as TraceRound[];
  assert.deepEqual([r1.n, r1.fresh, r1.tools.length], [1, true, 1]);
  assert.deepEqual([r2.n, r2.fresh, r2.added, r2.removed], [2, false, [false, true, true], 0]);
});

test('失败后原样重发的请求并进同一轮', () => {
  const [r] = rounds([model(1, '你好', [], '503 模型服务暂时不可用'), model(2, '你好')]);
  assert.equal(r.attempts.length, 2);
  assert.deepEqual(r.items, [{ role: 'user', content: '你好' }]);
});

test('裁剪掉的项数记在下一轮上', () => {
  const a = user('第一句'), b = user('第二句'), c = user('第三句');
  const [, r2] = rounds([model(1, [a, b]), model(2, [b, c])]);
  assert.deepEqual([r2.n, r2.added, r2.removed], [2, [false, true], 1]);
});

test('程序直接调用的工具、没被请求的工具单独成行', () => {
  const entries = groupTrace([tool(1, 'addTodo'), model(2, [user('看看待办')]), tool(3, 'listTodos')]);
  assert.deepEqual(entries.map((e) => e.kind), ['tool', 'round', 'tool']);
});

test('插进来的子对话不打断主对话的编号', () => {
  const q = user('杭州天气和我的待办');
  const [, sub, main2] = rounds([
    model(1, [q], [call('ask_weather_agent', 'c1')]),
    model(2, [user('杭州今天天气怎么样？')]),
    model(3, [q, call('ask_weather_agent', 'c1'), output('c1')]),
  ]);
  assert.deepEqual([sub.n, sub.fresh], [1, true]);
  assert.deepEqual([main2.n, main2.fresh], [2, false]);
});
