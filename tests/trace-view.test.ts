import assert from 'node:assert/strict';
import test from 'node:test';
import { countSubAgents, groupTrace, roundCalls, splitInput, type TraceRound } from '../src/lib/lessons/trace-view';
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
