import assert from 'node:assert/strict';
import test from 'node:test';
import { groupTrace, roundCalls, splitInput, type TraceRound } from '../src/lib/lessons/trace-view';
import { harnessSnapshots } from '../src/lib/lessons/harness-view';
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

const op = (n: number, name: string, extra: Record<string, unknown> = {}): TraceStep => ({ kind: 'tool', n, name, args: { path: 'src/price.js' }, ...extra });

test('工具调用对上交回模型的结果和执行步骤，出错的标出来', () => {
  const q = user('修一下价格');
  const editCall = { type: 'function_call', call_id: 'e1', name: 'edit', arguments: '{"path":"src/price.js"}' };
  const entries = groupTrace([
    model(1, [q], [editCall]),
    op(2, 'fs.readFileSync'), op(3, 'fs.writeFileSync'),
    model(4, [q, editCall, { type: 'function_call_output', call_id: 'e1', output: 'Error: 找不到 oldText' }]),
  ]);
  const { calls, loose } = roundCalls(entries, 0);
  assert.equal(calls.length, 1);
  assert.deepEqual([calls[0].name, calls[0].status, calls[0].seenIn, calls[0].ops.length, loose.length], ['edit', 'error', 2, 2, 0]);
  assert.deepEqual(calls[0].args, { path: 'src/price.js' });
});

test('几次调用的步骤：有 callId 按它归，分不清就放进 loose，没交回的标 missing', () => {
  const q = user('看看两个文件');
  const a = { type: 'function_call', call_id: 'a', name: 'read', arguments: '{}' };
  const b = { type: 'function_call', call_id: 'b', name: 'read', arguments: '{}' };
  const tagged = groupTrace([model(1, [q], [a, b]), op(2, 'fs.readFileSync', { callId: 'b' }), op(3, 'fs.readFileSync', { callId: 'a' }), op(4, 'fs.statSync', { callId: 'a' })]);
  const g1 = roundCalls(tagged, 0);
  assert.deepEqual(g1.calls.map((c) => [c.ops.length, c.status]), [[2, 'missing'], [1, 'missing']]);
  const untagged = groupTrace([model(1, [q], [a, b]), op(2, 'fs.readFileSync'), op(3, 'fs.readFileSync'), op(4, 'fs.statSync')]);
  const g2 = roundCalls(untagged, 0);
  assert.deepEqual([g2.calls[0].ops.length, g2.calls[1].ops.length, g2.loose.length], [0, 0, 3]);
  const ok = groupTrace([model(1, [q], [call('get_weather', 'c1')]), model(2, [q, call('get_weather', 'c1'), output('c1')])]);
  assert.equal(roundCalls(ok, 0).calls[0].status, 'ok');
  const jsonError = groupTrace([model(1, [q], [call('get_weather', 'c1')]), model(2, [q, call('get_weather', 'c1'), { type: 'function_call_output', call_id: 'c1', output: '{"error":"城市不存在"}' }])]);
  assert.equal(roundCalls(jsonError, 0).calls[0].status, 'error');
});

test('平台循环记下的、不在工具调用里的步骤（outside）单独成行，后面同一轮的调用步骤照样挂回这一轮', () => {
  const q = user('杭州天气');
  const outside = (n: number): TraceStep => ({ ...tool(n, 'fs.appendFileSync'), outside: true });
  const tagged = (n: number, id: string): TraceStep => ({ ...tool(n, 'getWeather'), callId: id });
  const entries = groupTrace([
    model(1, [q], [call('get_weather', 'c1'), call('get_weather', 'c2')]),
    tagged(2, 'c1'), outside(3), outside(4),
    tagged(5, 'c2'), outside(6), outside(7),
    model(8, [q, call('get_weather', 'c1'), output('c1'), call('get_weather', 'c2'), output('c2')]),
  ]);
  assert.deepEqual(entries.map((e) => e.kind), ['round', 'tool', 'tool', 'tool', 'tool', 'round']);
  const group = roundCalls(entries, 0);
  assert.deepEqual(group.calls.map((c) => c.ops.map((o) => o.n)), [[2], [5]]);
  assert.equal(group.loose.length, 0);
});

test('新开的一轮：末尾连着的用户消息单独画，前面带进来的对话（系统消息除外）算之前的对话', () => {
  const q = user('我们刚才改了什么？');
  const old = [user('修一下 formatPrice'), call('read', 'c1'), output('c1'), { type: 'message', role: 'assistant', content: [{ type: 'output_text', text: '改好了' }] }];
  const [r1] = rounds([model(1, [{ role: 'system', content: '你是助手' }, ...old, q])]);
  const { history, users } = splitInput(r1);
  assert.deepEqual(history, old);
  assert.deepEqual(users, [q]);
  const [plain] = rounds([model(1, [user('你好'), user('在吗')])]);
  assert.deepEqual(splitInput(plain), { history: [], users: [user('你好'), user('在吗')] });
});

test('harnessSnapshots 只提取学员代码写进 harness.state 的字段，不伪造未写入的内容', () => {
  assert.deepEqual(harnessSnapshots([model(1, [user('你好')])]), []);

  const emptyStep: TraceStep = { ...model(1, [user('你好')]), harnessState: {} };
  const [emptySnap] = harnessSnapshots([emptyStep]);
  assert.equal(emptySnap.round, 1);
  assert.equal(emptySnap.mode, undefined);
  assert.equal(emptySnap.plan, undefined);
  assert.equal(emptySnap.skills, undefined);
  assert.equal(emptySnap.overlays, undefined);
  assert.equal(emptySnap.merge, undefined);
  assert.equal(emptySnap.sharedPrefixBytes, undefined);
  assert.equal(emptySnap.hasContent, false);

  const steps: TraceStep[] = [
    { ...model(1, [user('先出方案')]), harnessState: { mode: 'plan' } },
    tool(2, 'read'),
    {
      ...model(3, [user('先出方案')]),
      harnessState: {
        mode: 'build',
        plan: [
          { step: '修改 price.js', status: 'completed' },
          { step: '补测试', status: 'in_progress' },
        ],
        loadedSkills: ['billing-tax'],
        overlays: [{ id: 'worker-1', files: ['src/price.js'], status: 'active' }],
        merge: { applied: ['src/price.js'], conflicts: ['src/types.js'] },
      },
      sharedPrefixBytes: 512,
    },
  ];
  const snaps = harnessSnapshots(steps);
  assert.equal(snaps.length, 2);
  assert.deepEqual([snaps[0].round, snaps[0].mode, snaps[0].plan, snaps[0].hasContent], [1, 'plan', undefined, true]);
  assert.equal(snaps[1].round, 2);
  assert.equal(snaps[1].mode, 'build');
  assert.deepEqual(snaps[1].plan, [
    { step: '修改 price.js', status: 'completed' },
    { step: '补测试', status: 'in_progress' },
  ]);
  assert.deepEqual(snaps[1].skills, ['billing-tax']);
  assert.deepEqual(snaps[1].overlays, [{ id: 'worker-1', files: ['src/price.js'], status: 'active' }]);
  assert.deepEqual(snaps[1].merge, { applied: ['src/price.js'], conflicts: ['src/types.js'] });
  assert.equal(snaps[1].sharedPrefixBytes, 512);
  assert.equal(snaps[1].hasContent, true);
});
