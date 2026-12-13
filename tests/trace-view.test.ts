import assert from 'node:assert/strict';
import test from 'node:test';
import { countSubAgents, groupTrace, roundCalls, sharedPrefixBytes, splitInput, type TraceRound } from '../src/lib/lessons/trace-view';
import { harnessSnapshots, harnessTabBadge } from '../src/lib/lessons/harness-view';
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

const scopedModel = (
  n: number,
  meta: { agentId: string; parentCallId?: string; agentRole?: string },
  input: unknown,
  out: unknown[] = [],
  error?: string,
): TraceStep => ({
  ...model(n, input, out, error),
  ...meta,
});

const scopedTool = (
  n: number,
  meta: { agentId: string; parentCallId?: string; agentRole?: string; callId?: string },
  name: string,
): TraceStep => ({
  ...op(n, name),
  ...meta,
});

test('子 Agent 的轮次挂在对应的 spawn_agent 调用下面，父 Agent 编号连续不中断', () => {
  const q = user('梳理价格和税费模块');
  const subQ = user('读取 src/price.js 并总结导出');
  const spawn = { type: 'function_call', call_id: 'sp1', name: 'spawn_agent', arguments: '{"task":"读取 src/price.js"}' };
  const readCall = { type: 'function_call', call_id: 'r1', name: 'read', arguments: '{"path":"src/price.js"}' };
  const readOut = { type: 'function_call_output', call_id: 'r1', output: 'module.exports = { formatMoney };' };
  const spawnOut = { type: 'function_call_output', call_id: 'sp1', output: 'src/price.js 导出 formatMoney' };

  const entries = groupTrace([
    scopedModel(1, { agentId: 'agent-1' }, [q], [spawn]),
    scopedModel(2, { agentId: 'agent-2', parentCallId: 'sp1', agentRole: 'explorer' }, [subQ], [readCall]),
    scopedTool(3, { agentId: 'agent-2', parentCallId: 'sp1', agentRole: 'explorer', callId: 'r1' }, 'fs.readFileSync'),
    scopedModel(4, { agentId: 'agent-2', parentCallId: 'sp1', agentRole: 'explorer' }, [subQ, readCall, readOut]),
    scopedModel(5, { agentId: 'agent-1' }, [q, spawn, spawnOut]),
  ]);

  // 顶层只有父 Agent 的 2 轮，编号连续 1 -> 2，子 Agent 步骤不混在顶层
  assert.equal(entries.length, 2);
  const [p1, p2] = entries as TraceRound[];
  assert.deepEqual([p1.n, p1.fresh, p2.n, p2.fresh], [1, true, 2, false]);

  const g1 = roundCalls(entries, 0);
  assert.equal(g1.loose.length, 0);
  assert.equal(g1.calls.length, 1);
  assert.equal(g1.calls[0].name, 'spawn_agent');
  assert.equal(g1.calls[0].ops.length, 0);
  assert.equal(g1.calls[0].status, 'ok');
  assert.equal(g1.calls[0].seenIn, 2);

  const children = g1.calls[0].children;
  assert.equal(children?.length, 1);
  const child = children![0];
  assert.equal(child.agentId, 'agent-2');
  assert.equal(child.parentCallId, 'sp1');
  assert.equal(child.role, 'explorer');
  assert.equal(child.entries.length, 2);
  const [c1, c2] = child.entries as TraceRound[];
  assert.deepEqual([c1.n, c1.fresh, c2.n, c2.fresh], [1, true, 2, false]);
  assert.equal(child.groups[0]?.calls[0].name, 'read');
  assert.equal(child.groups[0]?.calls[0].ops.length, 1);
  assert.equal(child.groups[0]?.calls[0].status, 'ok');
});

test('孙子 Agent 嵌套两层：父 -> 子 -> 孙各自按自己的轮次编号', () => {
  const rootQ = user('排查计费模块');
  const childQ = user('协调排查价格模块');
  const grandQ = user('读取 src/price.js');
  const sp1 = { type: 'function_call', call_id: 'sp1', name: 'spawn_agent', arguments: '{"role":"coordinator","task":"协调"}' };
  const sp2 = { type: 'function_call', call_id: 'sp2', name: 'spawn_agent', arguments: '{"role":"explorer","task":"读文件"}' };
  const rd = { type: 'function_call', call_id: 'rd1', name: 'read', arguments: '{"path":"src/price.js"}' };
  const rdOut = { type: 'function_call_output', call_id: 'rd1', output: 'formatMoney' };
  const sp2Out = { type: 'function_call_output', call_id: 'sp2', output: '已读 price.js' };
  const sp1Out = { type: 'function_call_output', call_id: 'sp1', output: '协调完成' };

  const entries = groupTrace([
    scopedModel(1, { agentId: 'root' }, [rootQ], [sp1]),
    scopedModel(2, { agentId: 'child', parentCallId: 'sp1', agentRole: 'coordinator' }, [childQ], [sp2]),
    scopedModel(3, { agentId: 'grand', parentCallId: 'sp2', agentRole: 'explorer' }, [grandQ], [rd]),
    scopedTool(4, { agentId: 'grand', parentCallId: 'sp2', agentRole: 'explorer', callId: 'rd1' }, 'fs.readFileSync'),
    scopedModel(5, { agentId: 'grand', parentCallId: 'sp2', agentRole: 'explorer' }, [grandQ, rd, rdOut]),
    scopedModel(6, { agentId: 'child', parentCallId: 'sp1', agentRole: 'coordinator' }, [childQ, sp2, sp2Out]),
    scopedModel(7, { agentId: 'root' }, [rootQ, sp1, sp1Out]),
  ]);

  assert.equal(entries.length, 2);
  const rootRounds = entries as TraceRound[];
  assert.deepEqual(rootRounds.map((r) => r.n), [1, 2]);
  const rootGroups = entries.map((e, i) => (e.kind === 'round' ? roundCalls(entries, i) : null));
  assert.equal(countSubAgents(rootGroups), 2);

  const child = rootGroups[0]!.calls[0].children![0];
  assert.equal(child.agentId, 'child');
  assert.equal(child.role, 'coordinator');
  assert.deepEqual((child.entries as TraceRound[]).map((r) => r.n), [1, 2]);

  const grand = child.groups[0]!.calls[0].children![0];
  assert.equal(grand.agentId, 'grand');
  assert.equal(grand.parentCallId, 'sp2');
  assert.equal(grand.role, 'explorer');
  assert.deepEqual((grand.entries as TraceRound[]).map((r) => r.n), [1, 2]);
  assert.equal(grand.groups[0]!.calls[0].ops.length, 1);
});

test('并行子 Agent 的步骤按时间交错时，仍然各自成组挂在对应调用下（按启动顺序）', () => {
  const rootQ = user('并行检查 price 和 tax');
  const qA = user('检查 price');
  const qB = user('检查 tax');
  const spA = { type: 'function_call', call_id: 'spA', name: 'spawn_agent', arguments: '{"task":"检查 price"}' };
  const spB = { type: 'function_call', call_id: 'spB', name: 'spawn_agent', arguments: '{"task":"检查 tax"}' };
  const rdA = { type: 'function_call', call_id: 'rdA', name: 'read', arguments: '{"path":"src/price.js"}' };
  const rdB = { type: 'function_call', call_id: 'rdB', name: 'read', arguments: '{"path":"src/tax.js"}' };

  // 两个独立 spawn_agent 调用，步骤按时间完全交错
  const entries = groupTrace([
    scopedModel(1, { agentId: 'root' }, [rootQ], [spA, spB]),
    scopedModel(2, { agentId: 'sub-a', parentCallId: 'spA', agentRole: 'explorer' }, [qA], [rdA]),
    scopedModel(3, { agentId: 'sub-b', parentCallId: 'spB', agentRole: 'explorer' }, [qB], [rdB]),
    scopedTool(4, { agentId: 'sub-b', parentCallId: 'spB', callId: 'rdB' }, 'fs.readFileSync'),
    scopedTool(5, { agentId: 'sub-a', parentCallId: 'spA', callId: 'rdA' }, 'fs.readFileSync'),
    scopedModel(6, { agentId: 'sub-b', parentCallId: 'spB' }, [qB, rdB, { type: 'function_call_output', call_id: 'rdB', output: 'tax' }]),
    scopedModel(7, { agentId: 'sub-a', parentCallId: 'spA' }, [qA, rdA, { type: 'function_call_output', call_id: 'rdA', output: 'price' }]),
    scopedModel(8, { agentId: 'root' }, [
      rootQ, spA, spB,
      { type: 'function_call_output', call_id: 'spA', output: 'price ok' },
      { type: 'function_call_output', call_id: 'spB', output: 'tax ok' },
    ]),
  ]);

  assert.equal(entries.length, 2);
  const g1 = roundCalls(entries, 0);
  assert.equal(g1.calls.length, 2);
  assert.equal(g1.calls[0].children?.length, 1);
  assert.equal(g1.calls[0].children![0].agentId, 'sub-a');
  assert.equal(g1.calls[0].children![0].groups[0]!.calls[0].ops[0].n, 5);
  assert.equal(g1.calls[1].children?.length, 1);
  assert.equal(g1.calls[1].children![0].agentId, 'sub-b');
  assert.equal(g1.calls[1].children![0].groups[0]!.calls[0].ops[0].n, 4);

  // 同一个工具调用派生的两个并行子 Agent，按启动顺序排成两个独立分组
  const batch = { type: 'function_call', call_id: 'batch1', name: 'spawn_parallel', arguments: '{}' };
  const batchEntries = groupTrace([
    scopedModel(1, { agentId: 'root' }, [rootQ], [batch]),
    scopedModel(2, { agentId: 'worker-1', parentCallId: 'batch1' }, [qA], [rdA]),
    scopedModel(3, { agentId: 'worker-2', parentCallId: 'batch1' }, [qB], [rdB]),
    scopedModel(4, { agentId: 'worker-2', parentCallId: 'batch1' }, [qB, rdB, { type: 'function_call_output', call_id: 'rdB', output: 'tax' }]),
    scopedModel(5, { agentId: 'worker-1', parentCallId: 'batch1' }, [qA, rdA, { type: 'function_call_output', call_id: 'rdA', output: 'price' }]),
    scopedModel(6, { agentId: 'root' }, [rootQ, batch, { type: 'function_call_output', call_id: 'batch1', output: 'all ok' }]),
  ]);
  const bg = roundCalls(batchEntries, 0);
  assert.deepEqual(bg.calls[0].children?.map((c) => c.agentId), ['worker-1', 'worker-2']);
  assert.deepEqual((bg.calls[0].children![0].entries as TraceRound[]).map((r) => r.n), [1, 2]);
  assert.deepEqual((bg.calls[0].children![1].entries as TraceRound[]).map((r) => r.n), [1, 2]);
});

test('并行子 Agent 的模型与工具步骤按时间交错且中途被取消时，仍按启动顺序拆成两个独立分组', () => {
  const rootQ = user('并行检查 src/price.js 和 src/tax.js');
  const q1 = user('核对 src/price.js 和 test/price.test.js');
  const q2 = user('核对 src/tax.js 和 test/tax.test.js');
  const batch = { type: 'function_call', call_id: 'sp_par', name: 'spawn_parallel', arguments: '{"tasks":["price","tax"]}' };
  const rd1 = { type: 'function_call', call_id: 'rd1', name: 'read', arguments: '{"path":"src/price.js"}' };
  const rd2 = { type: 'function_call', call_id: 'rd2', name: 'read', arguments: '{"path":"src/tax.js"}' };
  const rd1Out = { type: 'function_call_output', call_id: 'rd1', output: 'formatMoney' };
  const rd2Out = { type: 'function_call_output', call_id: 'rd2', output: 'calcTax' };

  // child-1 先启动，但 child-2 的工具步骤和取消步骤先发生；父 Agent 因取消没有第 2 轮
  const entries = groupTrace([
    scopedModel(1, { agentId: 'parent' }, [rootQ], [batch]),
    scopedModel(2, { agentId: 'child-1', parentCallId: 'sp_par', agentRole: 'explorer' }, [q1], [rd1]),
    scopedModel(3, { agentId: 'child-2', parentCallId: 'sp_par', agentRole: 'explorer' }, [q2], [rd2]),
    scopedTool(4, { agentId: 'child-2', parentCallId: 'sp_par', agentRole: 'explorer', callId: 'rd2' }, 'fs.readFileSync'),
    scopedModel(5, { agentId: 'child-2', parentCallId: 'sp_par', agentRole: 'explorer' }, [q2, rd2, rd2Out], [], '请求被取消（AbortError）'),
    scopedTool(6, { agentId: 'child-1', parentCallId: 'sp_par', agentRole: 'explorer', callId: 'rd1' }, 'fs.readFileSync'),
    scopedModel(7, { agentId: 'child-1', parentCallId: 'sp_par', agentRole: 'explorer' }, [q1, rd1, rd1Out], [], '请求被取消（AbortError）'),
  ]);

  assert.equal(entries.length, 1);
  const parentGroup = roundCalls(entries, 0);
  assert.equal(parentGroup.loose.length, 0);
  assert.equal(countSubAgents([parentGroup]), 2);

  const children = parentGroup.calls[0].children;
  assert.equal(children?.length, 2);
  // 保持启动顺序（child-1 在前，child-2 在后），不按完成/取消时间重排
  assert.deepEqual(children!.map((c) => c.agentId), ['child-1', 'child-2']);

  const [c1, c2] = children!;
  assert.deepEqual((c1.entries as TraceRound[]).map((r) => r.n), [1, 2]);
  assert.deepEqual((c2.entries as TraceRound[]).map((r) => r.n), [1, 2]);
  assert.deepEqual(c1.groups[0]!.calls[0].ops.map((o) => o.n), [6]);
  assert.deepEqual(c2.groups[0]!.calls[0].ops.map((o) => o.n), [4]);
  assert.equal((c1.entries[1] as TraceRound).attempts[0].error, '请求被取消（AbortError）');
  assert.equal((c2.entries[1] as TraceRound).attempts[0].error, '请求被取消（AbortError）');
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

test('harnessSnapshots 在包含并行子 Agent 步骤时保持父轮次连续，并兼容对象形式的冲突与映射形式的 overlays', () => {
  const sp = { type: 'function_call', call_id: 'sp1', name: 'merge_workers', arguments: '{}' };
  const steps: TraceStep[] = [
    {
      ...scopedModel(1, { agentId: 'parent' }, [user('并行修改并合并')], [sp]),
      harnessState: {
        overlays: {
          price: { files: ['src/price.js', 'src/types.js'], status: 'passed' },
          tax: { files: ['src/tax.js'], status: 'passed' },
        },
        merge: {
          applied: ['src/price.js', 'src/tax.js'],
          conflicts: [{ path: 'src/types.js', base: 'a', ours: 'b', theirs: 'c' }],
          status: 'conflict',
        },
      },
    },
    scopedModel(2, { agentId: 'child-1', parentCallId: 'sp1', agentRole: 'price' }, [user('改 price')]),
    scopedModel(3, { agentId: 'child-2', parentCallId: 'sp1', agentRole: 'tax' }, [user('改 tax')]),
    {
      ...scopedModel(4, { agentId: 'parent' }, [user('并行修改并合并'), sp, { type: 'function_call_output', call_id: 'sp1', output: 'conflict' }]),
      harnessState: {
        overlays: [
          { id: 'price', files: ['src/price.js', 'src/types.js'], status: 'passed' },
          { id: 'tax', files: ['src/tax.js'], status: 'passed' },
        ],
        merge: {
          applied: ['src/price.js', 'src/tax.js'],
          conflicts: ['src/types.js'],
          status: 'conflict',
        },
      },
    },
  ];

  const snaps = harnessSnapshots(steps);
  assert.equal(snaps.length, 2);
  assert.deepEqual(snaps.map((s) => s.round), [1, 2]);
  assert.deepEqual(snaps[0].overlays, [
    { id: 'price', files: ['src/price.js', 'src/types.js'], status: 'passed' },
    { id: 'tax', files: ['src/tax.js'], status: 'passed' },
  ]);
  assert.deepEqual(snaps[0].merge, {
    applied: ['src/price.js', 'src/tax.js'],
    conflicts: ['src/types.js'],
    status: 'conflict',
  });
  assert.deepEqual(harnessTabBadge(snaps), { text: 'conflict', tone: 'bad' });

  const cleanSnaps = harnessSnapshots([
    {
      ...scopedModel(1, { agentId: 'parent' }, [user('并行修改')]),
      harnessState: {
        overlays: [
          { id: 'price', files: ['src/price.js'], status: 'passed' },
          { id: 'tax', files: ['src/tax.js'], status: 'passed' },
        ],
      },
    },
  ]);
  assert.deepEqual(harnessTabBadge(cleanSnaps), { text: '2', tone: 'good' });
});

test('sharedPrefixBytes 按 instructions -> tools -> input 规范序列化并计算 UTF-8 最长公共前缀字节数', () => {
  const readSchema = {
    type: 'function',
    name: 'read',
    description: '读取文件内容',
    parameters: { type: 'object', properties: { path: { type: 'string' } }, required: ['path'] },
  };
  const writeSchema = {
    type: 'function',
    name: 'write',
    description: '写入文件内容',
    parameters: { type: 'object', properties: { path: { type: 'string' }, content: { type: 'string' } }, required: ['path', 'content'] },
  };
  const u1 = user('读取 src/price.js');
  const c1 = { type: 'function_call', call_id: 'c1', name: 'read', arguments: '{"path":"src/price.js"}' };
  const o1 = { type: 'function_call_output', call_id: 'c1', output: 'module.exports = { formatMoney };' };
  const c2 = { type: 'function_call', call_id: 'c2', name: 'read', arguments: '{"path":"src/tax.js"}' };
  const o2 = { type: 'function_call_output', call_id: 'c2', output: 'module.exports = { calcTax };' };

  const baseReq = {
    instructions: '你是 billing 助手。',
    tools: [readSchema, writeSchema],
    input: [u1],
  };

  // 1. 完全相同的请求（含不同属性顺序）：共享全部字节，且按 UTF-8 字节计数（非 UTF-16 字符长度）
  const reorderedSameReq = {
    input: [{ content: '读取 src/price.js', role: 'user' }],
    tools: [
      { parameters: { required: ['path'], properties: { path: { type: 'string' } }, type: 'object' }, description: '读取文件内容', name: 'read', type: 'function' },
      { name: 'write', type: 'function', description: '写入文件内容', parameters: { required: ['path', 'content'], type: 'object', properties: { content: { type: 'string' }, path: { type: 'string' } } } },
    ],
    instructions: '你是 billing 助手。',
  };
  const identical = sharedPrefixBytes(baseReq, reorderedSameReq);
  assert.ok(identical > Buffer.byteLength(baseReq.instructions, 'utf8'), '相同请求的共享前缀应包含完整 instructions、tools 和 input');
  assert.equal(
    sharedPrefixBytes({ instructions: '你好🚀', tools: [], input: [] }, { instructions: '你好🚀', tools: [], input: [] }),
    Buffer.byteLength('你好🚀\0\0', 'utf8'),
  );

  // 2. 改动系统提示词：前缀在 instructions 内断开，不复用 tools 和 input
  const changedIns = { ...baseReq, instructions: '你是 billing 助手。时间：10:01' };
  const changedInsNext = { ...baseReq, instructions: '你是 billing 助手。时间：10:02' };
  const prefixChangedIns = sharedPrefixBytes(changedIns, changedInsNext);
  assert.equal(prefixChangedIns, Buffer.byteLength('你是 billing 助手。时间：10:0', 'utf8'));
  assert.equal(
    sharedPrefixBytes({ ...baseReq, instructions: 'Alpha' }, { ...baseReq, instructions: 'Beta' }),
    0,
  );

  // 3. 改动工具列表：前缀在 tools 处断开，不复用后面的 input
  const droppedTool = { ...baseReq, tools: [readSchema] };
  const prefixDroppedTool = sharedPrefixBytes(baseReq, droppedTool);
  assert.ok(prefixDroppedTool > Buffer.byteLength(baseReq.instructions, 'utf8'));
  assert.ok(prefixDroppedTool < identical, '删掉工具后前缀不能包含 input');
  const appendedInput = { ...baseReq, input: [u1, c1, o1] };
  assert.ok(prefixDroppedTool < sharedPrefixBytes(baseReq, appendedInput));

  // 4. 在 input 末尾追加新消息：相邻请求的共享前缀逐轮增长
  const turn1 = { instructions: baseReq.instructions, tools: baseReq.tools, input: [u1] };
  const turn2 = { instructions: baseReq.instructions, tools: baseReq.tools, input: [u1, c1, o1] };
  const turn3 = { instructions: baseReq.instructions, tools: baseReq.tools, input: [u1, c1, o1, c2, o2] };
  const p12 = sharedPrefixBytes(turn1, turn2);
  const p23 = sharedPrefixBytes(turn2, turn3);
  assert.equal(p12, identical);
  assert.ok(p23 > p12, `追加 input 项后相同前缀应增长：${p12} -> ${p23}`);

  // 5. 改写较早的 input 项：前缀在被改写处断开，远小于纯追加
  const rewrittenEarlier = {
    instructions: baseReq.instructions,
    tools: baseReq.tools,
    input: [u1, c1, { type: 'function_call_output', call_id: 'c1', output: '[cleared]' }, c2, o2],
  };
  const pRewritten = sharedPrefixBytes(turn2, rewrittenEarlier);
  assert.ok(pRewritten < p23, `改写早期 input 项应让相同前缀塌陷：rewritten=${pRewritten}, appended=${p23}`);
});

test('groupTrace 和 harnessSnapshots 按同一 agentId 连续比较相同前缀，不同 Agent 互不比较', () => {
  const insA = '你是父 Agent 助手。';
  const insB = '你是子 Agent 探索员。';
  const readSchema = { type: 'function', name: 'read', description: 'read', parameters: { type: 'object', properties: { path: { type: 'string' } } } };
  const qA = user('梳理模块');
  const qB = user('读取 src/price.js');
  const sp = { type: 'function_call', call_id: 'sp1', name: 'spawn_agent', arguments: '{"task":"读 price"}' };
  const spOut = { type: 'function_call_output', call_id: 'sp1', output: 'formatMoney' };
  const rd = { type: 'function_call', call_id: 'r1', name: 'read', arguments: '{"path":"src/price.js"}' };
  const rdOut = { type: 'function_call_output', call_id: 'r1', output: 'export formatMoney' };

  const reqA1 = { instructions: insA, tools: [readSchema], input: [qA] };
  const reqB1 = { instructions: insB, tools: [readSchema], input: [qB] };
  const reqB2 = { instructions: insB, tools: [readSchema], input: [qB, rd, rdOut] };
  const reqA2 = { instructions: insA, tools: [readSchema], input: [qA, sp, spOut] };

  const steps: TraceStep[] = [
    { kind: 'model', n: 1, agentId: 'parent', request: reqA1, response: { output: [sp], output_text: '' }, harnessState: { turn: 1 } },
    { kind: 'model', n: 2, agentId: 'child', parentCallId: 'sp1', agentRole: 'explorer', request: reqB1, response: { output: [rd], output_text: '' } },
    { kind: 'model', n: 3, agentId: 'child', parentCallId: 'sp1', agentRole: 'explorer', request: reqB2, response: { output: [], output_text: 'formatMoney' } },
    { kind: 'model', n: 4, agentId: 'parent', request: reqA2, response: { output: [], output_text: '完成' }, harnessState: { turn: 2 } },
  ];

  const entries = groupTrace(steps);
  assert.equal(entries.length, 2);
  const [p1, p2] = entries as TraceRound[];
  assert.equal(p1.sharedPrefixBytes, undefined, '父 Agent 第 1 轮没有上一条请求');
  assert.equal(p2.sharedPrefixBytes, sharedPrefixBytes(reqA1, reqA2), '父 Agent 第 2 轮应与父 Agent 第 1 轮比较，而不是与子 Agent 比较');

  const g1 = roundCalls(entries, 0);
  const child = g1.calls[0].children![0];
  const [c1, c2] = child.entries as TraceRound[];
  assert.equal(c1.sharedPrefixBytes, undefined, '子 Agent 第 1 轮没有上一条请求，不能和父 Agent 比较');
  assert.equal(c2.sharedPrefixBytes, sharedPrefixBytes(reqB1, reqB2), '子 Agent 第 2 轮应与子 Agent 第 1 轮比较');

  // harnessSnapshots 只跟踪主 Agent，且自动用同一纯函数补出 sharedPrefixBytes
  const snaps = harnessSnapshots(steps);
  assert.equal(snaps.length, 2);
  assert.equal(snaps[0].round, 1);
  assert.equal(snaps[0].sharedPrefixBytes, undefined);
  assert.equal(snaps[1].round, 2);
  assert.equal(snaps[1].sharedPrefixBytes, sharedPrefixBytes(reqA1, reqA2));
});

test('无 agentId 的轨迹（build-agent / coding-agent / summarize）不计算相同前缀，也互不交叉比较', () => {
  const q1 = user('杭州今天适合跑步吗？');
  const c1 = call('get_weather', 'c1');
  const o1 = output('c1');
  const unscopedEntries = groupTrace([
    { kind: 'model', n: 1, request: { instructions: '你是天气助手', tools: [], input: [q1] }, response: { output: [c1], output_text: '' } },
    { kind: 'model', n: 2, request: { instructions: '你是天气助手', tools: [], input: [q1, c1, o1] }, response: { output: [], output_text: '适合' } },
    { kind: 'model', n: 3, request: { instructions: '你是天气助手', tools: [], input: [user('另一段对话')] }, response: { output: [], output_text: '你好' } },
  ]);
  const unscopedRounds = unscopedEntries.filter((e): e is TraceRound => e.kind === 'round');
  assert.equal(unscopedRounds.length, 3);
  for (const r of unscopedRounds) {
    assert.equal(r.agentId, undefined);
    assert.equal(r.sharedPrefixBytes, undefined, `无 agentId 的第 ${r.n} 轮不应计算 sharedPrefixBytes`);
  }

  // 混合场景：主 Agent 带 agentId，两次独立 summarize() 无 agentId（或空字符串 agentId）
  const sumReq1 = { instructions: '把对话写成摘要', input: [user('旧对话 1')] };
  const sumReq2 = { instructions: '把对话写成摘要', input: [user('旧对话 2')] };
  const mainReq1 = { instructions: '你是 billing 助手', tools: [], input: [user('继续清单')] };
  const mainReq2 = { instructions: '你是 billing 助手', tools: [], input: [user('继续清单'), user('完成')] };
  const mixedEntries = groupTrace([
    { kind: 'model', n: 1, request: sumReq1, response: { output: [], output_text: '摘要 1' } },
    { kind: 'model', n: 2, agentId: 'agent-1', request: mainReq1, response: { output: [], output_text: '步骤 1' } },
    { kind: 'model', n: 3, agentId: '', request: sumReq2, response: { output: [], output_text: '摘要 2' } },
    { kind: 'model', n: 4, agentId: 'agent-1', request: mainReq2, response: { output: [], output_text: '步骤 2' } },
  ]);
  const mixedRounds = mixedEntries.filter((e): e is TraceRound => e.kind === 'round');
  assert.equal(mixedRounds.length, 4);
  const byN = (n: number) => mixedRounds.find((r) => r.attempts[0].n === n)!;
  assert.equal(byN(1).agentId, undefined);
  assert.equal(byN(1).sharedPrefixBytes, undefined, '第 1 次 summarize 不应有 sharedPrefixBytes');
  assert.equal(byN(3).agentId, undefined);
  assert.equal(byN(3).sharedPrefixBytes, undefined, '第 2 次 summarize 不应与第 1 次 summarize 比较');
  assert.equal(byN(2).agentId, 'agent-1');
  assert.equal(byN(2).sharedPrefixBytes, undefined, 'agent-1 第 1 轮没有上一条请求');
  assert.equal(byN(4).agentId, 'agent-1');
  assert.equal(byN(4).sharedPrefixBytes, sharedPrefixBytes(mainReq1, mainReq2), 'agent-1 第 2 轮应与 agent-1 第 1 轮比较');
});

test('harnessSnapshots 在 4.4（无 agentId 的 summarize）与 7.1（onStop reviewer 子 Agent）下保持主 Agent 轮次从 1 严格连续', () => {
  // 4.4 场景：首轮前触发一次无 agentId 的 summarize()，主 Agent 随后跑 3 轮
  const req1 = { instructions: 'billing', tools: [], input: [user('继续')] };
  const req2 = { instructions: 'billing', tools: [], input: [user('继续'), user('改完')] };
  const req3 = { instructions: 'billing', tools: [], input: [user('继续'), user('改完'), user('通过')] };
  const compactionTrace: TraceStep[] = [
    { kind: 'model', n: 1, request: { instructions: '摘要', input: [user('长历史')] }, response: { output: [], output_text: '## 目标' } },
    { kind: 'model', n: 2, agentId: 'agent-1', request: req1, response: { output: [], output_text: '' }, harnessState: { mode: 'build', loadedSkills: ['tax-rules'] } },
    { kind: 'model', n: 3, agentId: 'agent-1', request: req2, response: { output: [], output_text: '' }, harnessState: { mode: 'build', loadedSkills: ['tax-rules'] } },
    { kind: 'model', n: 4, agentId: 'agent-1', request: req3, response: { output: [], output_text: '完成' }, harnessState: { mode: 'build', loadedSkills: ['tax-rules'] } },
  ];
  const compSnaps = harnessSnapshots(compactionTrace);
  assert.deepEqual(compSnaps.map((s) => s.round), [1, 2, 3]);
  assert.equal(compSnaps[0].sharedPrefixBytes, undefined);
  assert.equal(compSnaps[1].sharedPrefixBytes, sharedPrefixBytes(req1, req2));
  assert.equal(compSnaps[2].sharedPrefixBytes, sharedPrefixBytes(req2, req3));

  // 7.1 场景：并行 worker（有 parentCallId）+ onStop 派生的 reviewer（无 parentCallId，分别测试带 parentAgentId 与仅带 agentRole）
  const mergeCall = { type: 'function_call', call_id: 'mc1', name: 'merge_workers', arguments: '{}' };
  const capstoneTrace: TraceStep[] = [
    { ...scopedModel(1, { agentId: 'agent-1' }, [user('规划')], [mergeCall]), harnessState: { mode: 'plan' } },
    scopedModel(2, { agentId: 'agent-2', parentCallId: 'mc1', agentRole: 'price' }, [user('改 price')]),
    scopedModel(3, { agentId: 'agent-3', parentCallId: 'mc1', agentRole: 'tax' }, [user('改 tax')]),
    { ...scopedModel(4, { agentId: 'agent-1' }, [user('规划'), mergeCall, output('mc1')]), harnessState: { mode: 'build' } },
    // 第一次 onStop reviewer（带有 parentAgentId，无 parentCallId）
    { ...scopedModel(5, { agentId: 'agent-4', agentRole: 'reviewer' }, [user('审查 1')]), parentAgentId: 'agent-1' },
    { ...scopedModel(6, { agentId: 'agent-1' }, [user('规划'), mergeCall, output('mc1'), user('修复')]), harnessState: { mode: 'build' } },
    // 第二次 onStop reviewer（模拟仅带 agentRole、无 parentCallId/parentAgentId 的轨迹）
    scopedModel(7, { agentId: 'agent-5', agentRole: 'reviewer' }, [user('审查 2')]),
    { ...scopedModel(8, { agentId: 'agent-1' }, [user('规划'), mergeCall, output('mc1'), user('修复'), user('完成')]), harnessState: { mode: 'build' } },
  ];
  const capSnaps = harnessSnapshots(capstoneTrace);
  assert.deepEqual(capSnaps.map((s) => s.round), [1, 2, 3, 4]);
  assert.deepEqual(capSnaps.map((s) => s.n), [1, 4, 6, 8]);
});
