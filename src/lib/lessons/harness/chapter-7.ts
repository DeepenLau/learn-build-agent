/* eslint-disable @typescript-eslint/no-explicit-any -- 检查读取的是沙箱返回的松散数据 */
import type { LessonData } from '../types';

// 《从零写一个 Agent Harness》第 7 章（结业）。practice 里 @@ 开头是灰色占位行；去掉标记就是参考实现。
// checks 会被序列化后送进沙箱执行，函数体里只能使用 ctx。
const CH7 = '第 7 章 · 结业：mini-harness';

export const harnessChapter7: Record<string, LessonData> = {
  'mini-harness': {
    num: '7.1',
    chapter: CH7,
    title: '组装 mini-harness',
    goal: '把第 0～6 章的扩展和工具组装成 mini-harness，再写一条你自己的策略，让 Agent 走完带规划审批、隔离并行修改、合并、审查和全量测试门禁的跨模块重构。',
    body: [
      '前置：第 0～6 章全部主线课时。从这一课起，<code>billing</code> 项目多了根目录下的 <code>AGENTS.md</code>（可在「项目」页签查看），里面写明了项目约定。',
      '前六章写过的扩展和工具都已由平台提供，点开上方「已提供」能看到每一项出自哪一课以及源码实现，包括安全与反馈扩展、Plan Mode 与任务清单、Skills、隔离并行合并和独立审查门禁，加上基础工具与 <code>loadContextFiles</code> / <code>buildSystemPrompt</code>。',
      '这一课只给需求和检查，不拆步骤。想自己从头组装，先点编辑器上方的「隐藏灰色提示」，写完后点「提交」跑五项行为检查。',
      '先点「运行起点代码」。起点里没挂任何扩展，工具列表里也只有基础读写工具。Agent 不出方案、不走隔离工作区，直接把带 <code>console.log</code> 的改动写进基线 <code>src/types.js</code> 就停了，输出面板里甚至能看到测试跑出的 <code>loaded billing types</code>。',
      '拼好后点「运行」，在弹窗里点「同意」，再翻看「Harness」和「轨迹」页签。Agent 会先在 <code>plan</code> 模式下只读探索并等审批，再派两个子 Agent 在各自 overlay 里并行改 <code>price</code> 与 <code>tax</code> 并三方合并。接着你写的策略会拦下带 <code>console.log</code> 的写入；最后独立审查子 Agent 会找出 <code>applyCoupon</code> 缺下限保护的问题，打回修好后全量测试全绿。',
    ],
    task: [
      '写一条新策略 <code>customPolicy</code>（挂在 <code>beforeToolCall</code> 上）：<code>plan</code> 模式下拦住 <code>merge_workers</code>；<code>write</code> 或 <code>edit</code> 改 <code>src/</code> 里的文件时，新内容含 <code>console.log(</code> 就拦截，并把拦截次数记进 <code>state.policyBlocks</code>。',
      '在 <code>createMiniHarness(requirement)</code> 里用 <code>createHarness</code> 组合第 0～6 章的扩展和 <code>customPolicy</code>，把初始模式设为 <code>"plan"</code>，并把 <code>exit_plan_mode</code>、<code>update_plan</code>、<code>load_skill</code>、<code>merge_workers</code> 放进工具列表。',
      '用 <code>loadContextFiles</code>、<code>buildSystemPrompt</code> 和 <code>buildSkillIndex</code> 拼出固定不变的系统提示词 <code>instructions</code>，包含 <code>AGENTS.md</code> 和技能索引。',
      '在 <code>main()</code> 里把 <code>beforeToolCall</code>、<code>transformContext</code>、<code>afterToolCall</code>、<code>onStop</code> 和 <code>maxStops: 2</code> 全部接入 <code>agentLoop</code>，完成跨模块重构。',
    ],
    api: [
      ['createHarness({ extensions })', '0.1～1.2 写过的扩展组合器，返回共享的 state 与四条事件点钩子。'],
      ['protectPaths / planMode / planReminder / doomLoopBreaker', '0.1、2.1～2.3、1.4 写过的门禁与尾部提醒扩展。'],
      ['moduleTests / spillLargeOutput / stopGate / createReviewGate', '1.1、4.2、1.2、6.3 写过的工具后反馈、大输出落盘、全量测试与独立审查停机门禁。'],
      ['createExitPlanTool / createUpdatePlanTool / loadSkills / createLoadSkillTool / createMergeWorkersTool', '2.2、2.3、3.2、6.2 写过的审批、任务清单、按需技能和隔离并行合并工具。'],
      ['loadContextFiles / buildSystemPrompt / buildSkillIndex / readProjectFiles / runProjectTests', '加载 AGENTS.md、拼固定系统提示词、扫描技能索引、拍基线快照和跑全量测试。'],
    ],
    hints: [
      '<code>planReminder</code> 是函数而不是扩展对象，放进 <code>extensions</code> 时写成 <code>{ transformContext: planReminder }</code>。',
      '别忘了在 <code>createHarness</code> 之后设置 <code>harness.state.mode = "plan"</code>，并在调用 <code>createReviewGate(requirement, baseFiles)</code> 前先用 <code>readProjectFiles()</code> 记下重构前的基线。',
      '检查 <code>edit</code> 的新内容时，要把 <code>call.input.edits</code> 里每一项的 <code>newText</code> 拼起来一起判断是否含 <code>console.log(</code>；<code>write</code> 则检查 <code>call.input.content</code>。',
    ],
    after: 'mini-harness 已经跑通：系统提示词带上了 AGENTS.md 和技能索引，每轮请求的前缀保持稳定，没有一次回退；Plan Mode 拦住了未批准的写入；两个并行子 Agent 在各自 overlay 里改完后再三方合并，合并前基线零改动。你写的策略拦下了带 console.log 的写入，独立审查子 Agent 只看需求与 diff 找出了 applyCoupon 缺 0 下限保护和边界测试的问题，打回修好后 13/13 测试全绿。换真实模型时，模型可能一开始就照着 AGENTS.md 不写 console.log，或者一次写全边界保护；五项检查统一用模拟模型跑，确保每条门禁和策略都能测到。',
    tryNext: '再运行一次，在确认框里点「拒绝」验证零改动；也可以往 customPolicy 里再加一条你自己的规则，比如禁止在 test/ 里写入 test.skip 或禁止修改 package.json。',
    modelTip: {
      prefer: 'real',
      why: '换真实模型试试组装好的 mini-harness 能否走完重构；模拟模型会稳定触发每条门禁和自定义策略。',
    },
    harnessTab: true,
    askUser: true,
    realCap: 40,
    file: 'mini-harness.ts',
    provides: [
      'readTool',
      'writeTool',
      'editTool',
      'bashTool',
      'loadContextFiles',
      'buildSystemPrompt',
      'buildSkillIndex',
      'createHarness',
      'protectPaths',
      'moduleTests',
      'stopGate',
      'doomLoopBreaker',
      'planMode',
      'createExitPlanTool',
      'createUpdatePlanTool',
      'planReminder',
      'loadSkills',
      'createLoadSkillTool',
      'spillLargeOutput',
      'readProjectFiles',
      'createMergeWorkersTool',
      'createReviewGate',
      'runProjectTests',
      'agentLoop',
    ],
    exports: ['main', 'createMiniHarness', 'customPolicy'],
    starter: `// 已提供：第 0～6 章的全部扩展与工具（点开上方「已提供」查看来源实现）

const REQUIREMENT =
  '跨模块重构 billing：在 src/types.js 补充 MAX_DISCOUNT_RATE = 0.5 与 TAX_EXEMPT_REGIONS = ["OR"]，在 src/price.js 限制折扣上限并新增支持 percent/fixed 且下限为 0 的 applyCoupon，在 src/tax.js 新增 isTaxExempt(region) 并补齐测试。先规划等待批准，再并行隔离修改并三方合并，最后审查并确保全量测试通过。';

const customPolicy = {
  beforeToolCall(
    _call: { toolName: string; input: any },
    _state: Record<string, any>,
  ) {
    // TODO：写一条你自己的策略（Plan Mode 拦 merge_workers，且禁止往 src/ 写 console.log）
    return undefined;
  },
};

function createMiniHarness(_requirement: string) {
  // TODO：组合第 0～6 章的扩展、工具与包含 AGENTS.md 和技能索引的系统提示词
  const harness = createHarness({ extensions: [] });
  const tools = [readTool, writeTool, editTool, bashTool];
  const instructions = "你是 billing 项目的代码助手。";
  return { harness, tools, instructions };
}

async function main() {
  const { harness, tools, instructions } = createMiniHarness(REQUIREMENT);
  const result = await agentLoop({
    tools,
    instructions,
    input: [{ role: "user", content: REQUIREMENT }],
  });
  const tests = runProjectTests();
  console.log("全量测试结果：", tests.pass + "/" + tests.total);
  console.log("自定义策略拦截次数：", harness.state.policyBlocks ?? 0);
  return { result, state: harness.state };
}
`,
    practice: `// 已提供：第 0～6 章的全部扩展与工具（点开上方「已提供」查看来源实现）

const REQUIREMENT =
  '跨模块重构 billing：在 src/types.js 补充 MAX_DISCOUNT_RATE = 0.5 与 TAX_EXEMPT_REGIONS = ["OR"]，在 src/price.js 限制折扣上限并新增支持 percent/fixed 且下限为 0 的 applyCoupon，在 src/tax.js 新增 isTaxExempt(region) 并补齐测试。先规划等待批准，再并行隔离修改并三方合并，最后审查并确保全量测试通过。';

const customPolicy = {
  beforeToolCall(
    call: { toolName: string; input: any },
    state: Record<string, any>,
  ) {
    // Plan Mode 下禁止直接合并；向 src/ 写入或编辑时禁止包含 console.log 调试语句
@@    if (state.mode === "plan" && call.toolName === "merge_workers") {
@@      return {
@@        block: true,
@@        reason: "当前处于 Plan Mode，批准方案前不能合并改动",
@@      };
@@    }
@@    if (call.toolName === "write" || call.toolName === "edit") {
@@      const target = String(call.input?.path || "").replace(/^\\.\\//, "");
@@      const body =
@@        call.toolName === "write"
@@          ? String(call.input?.content || "")
@@          : (call.input?.edits || [])
@@              .map((e: any) => String(e.newText || ""))
@@              .join("\\n");
@@      if (target.startsWith("src/") && /\\bconsole\\.log\\s*\\(/.test(body)) {
@@        state.policyBlocks = (state.policyBlocks ?? 0) + 1;
@@        return {
@@          block: true,
@@          reason: "禁止把 console.log 调试语句写入 src/",
@@        };
@@      }
@@    }
    return undefined;
  },
};

function createMiniHarness(requirement: string) {
  // 拍下重构前的基线快照，并把第 0～6 章扩展与自定义策略组合成完整 Harness
@@  const baseFiles = readProjectFiles();
@@  const harness = createHarness({
@@    extensions: [
@@      protectPaths,
@@      planMode,
@@      customPolicy,
@@      doomLoopBreaker,
@@      { transformContext: planReminder },
@@      moduleTests,
@@      spillLargeOutput,
@@      stopGate,
@@      createReviewGate(requirement, baseFiles),
@@    ],
@@  });
@@  harness.state.mode = "plan";

  // 组装基础工具、审批工具、任务清单、按需技能和隔离并行合并工具
@@  const skills = loadSkills(".agents/skills");
@@  const tools = [
@@    readTool,
@@    writeTool,
@@    editTool,
@@    bashTool,
@@    createExitPlanTool(harness.state),
@@    createUpdatePlanTool(harness.state),
@@    createLoadSkillTool(skills, harness.state),
@@    createMergeWorkersTool(harness.state),
@@  ];

  // 拼出固定系统提示词：工具规则 + AGENTS.md + 技能索引
@@  const cwd = process.cwd();
@@  const skillIndex = buildSkillIndex(".agents/skills");
@@  const basePrompt = buildSystemPrompt(tools, cwd, loadContextFiles(cwd));
@@  const instructions = skillIndex
@@    ? basePrompt + "\\n\\n" + skillIndex
@@    : basePrompt;
  return { harness, tools, instructions };
}

async function main() {
  const { harness, tools, instructions } = createMiniHarness(REQUIREMENT);
  // 把四条事件点钩子和最多 2 次停机续跑上限全部接入 agentLoop
  const result = await agentLoop({
    tools,
    instructions,
    input: [{ role: "user", content: REQUIREMENT }],
@@    beforeToolCall: harness.beforeToolCall,
@@    transformContext: harness.transformContext,
@@    afterToolCall: harness.afterToolCall,
@@    onStop: harness.onStop,
@@    maxStops: 2,
  });
  const tests = runProjectTests();
  console.log("全量测试结果：", tests.pass + "/" + tests.total);
  console.log("自定义策略拦截次数：", harness.state.policyBlocks ?? 0);
  return { result, state: harness.state };
}
`,
    checks: [
      {
        label: '方案批准前不改代码：用户拒绝时不修改任何项目文件',
        test: async (ctx) => {
          ctx.course.setConfirm(false);
          const watched = [
            'src/types.js',
            'src/price.js',
            'src/tax.js',
            'test/price.test.js',
            'test/tax.test.js',
          ];
          const before = Object.fromEntries(watched.map((f) => [f, ctx.course.read(f)]));
          await ctx.exp.main();
          ctx.expect(
            ctx.course.confirms().length >= 1,
            '运行 main 时没有先弹出方案批准确认框。',
          );
          for (const f of watched) {
            ctx.expect(
              ctx.course.read(f) === before[f],
              `用户拒绝方案后，${f} 不应被改动。`,
            );
          }
          const writes = ctx
            .trace()
            .filter((s: any) => s.kind === 'tool' && s.name === 'fs.writeFileSync');
          ctx.expect(
            writes.length === 0,
            `用户拒绝方案后不应发生任何写入操作，实际发生了 ${writes.length} 次。`,
          );
        },
      },
      {
        label: '批准后才开始写入，且合并前不在隔离工作区外写基线文件',
        test: async (ctx) => {
          ctx.course.setConfirm(true);
          await ctx.exp.main();
          const steps = ctx.trace();
          const parentModels = steps.filter(
            (s: any) => s.kind === 'model' && !s.parentCallId && s.agentRole !== 'reviewer',
          );
          const parentCalls = parentModels.flatMap((r: any) =>
            (r.response?.output ?? [])
              .filter((o: any) => o.type === 'function_call')
              .map((o: any) => o.name),
          );
          const exitIdx = parentCalls.indexOf('exit_plan_mode');
          const firstWriteIdx = parentCalls.findIndex((n: string) =>
            ['write', 'edit', 'merge_workers'].includes(n),
          );
          ctx.expect(
            exitIdx >= 0 && firstWriteIdx > exitIdx,
            `应先通过 exit_plan_mode 批准后再开始写入或合并，实际调用顺序：${parentCalls.join(' -> ')}`,
          );

          const workerSteps = steps.filter(
            (s: any) => s.kind === 'model' && !!s.parentCallId && s.agentRole !== 'reviewer',
          );
          const workerIds = new Set(workerSteps.map((s: any) => s.agentId));
          ctx.expect(
            workerIds.size >= 2,
            `应至少派发 2 个并行子 Agent 在隔离工作区中修改，实际只有 ${workerIds.size} 个。`,
          );
          const lastWorkerN = Math.max(...workerSteps.map((s: any) => s.n));
          const earlyBaseWrites = steps.filter(
            (s: any) =>
              s.kind === 'tool' && s.name === 'fs.writeFileSync' && s.n < lastWorkerN,
          );
          ctx.expect(
            earlyBaseWrites.length === 0,
            `合并完成前不应向基线工作区写入文件，实际在子 Agent 结束前写入了 ${earlyBaseWrites.length} 次。`,
          );
          const typesCode = String(ctx.course.read('src/types.js') ?? '');
          ctx.expect(
            typesCode.includes('MAX_DISCOUNT_RATE') && typesCode.includes('TAX_EXEMPT_REGIONS'),
            `三方合并并解决冲突后，src/types.js 应同时保留 MAX_DISCOUNT_RATE 与 TAX_EXEMPT_REGIONS，当前内容：\n${typesCode}`,
          );
        },
      },
      {
        label: '独立审查闭环生效：审查子 Agent 用干净上下文检查 diff 并驱动修复',
        test: async (ctx) => {
          ctx.course.setConfirm(true);
          await ctx.exp.main();
          const reviewerSteps = ctx
            .trace()
            .filter((s: any) => s.kind === 'model' && s.agentRole === 'reviewer');
          ctx.expect(
            reviewerSteps.length >= 2,
            `独立审查应至少运行 2 轮（首次打回、修复后通过），实际只有 ${reviewerSteps.length} 轮。`,
          );
          ctx.expect(
            reviewerSteps.every(
              (s: any) => Array.isArray(s.request?.input) && s.request.input.length === 1,
            ),
            '审查子 Agent 每轮都应使用只有 1 条消息的干净上下文，不带入父对话历史。',
          );
          const firstVerdict = JSON.parse(reviewerSteps[0].response?.output_text ?? '{}');
          const lastVerdict = JSON.parse(
            reviewerSteps[reviewerSteps.length - 1].response?.output_text ?? '{}',
          );
          ctx.expect(
            firstVerdict.pass === false && lastVerdict.pass === true,
            `独立审查应先打回缺陷再放行，实际首轮=${JSON.stringify(firstVerdict)}，末轮=${JSON.stringify(lastVerdict)}`,
          );
        },
      },
      {
        label: '自定义策略生效：拦住含 console.log 的写入并放行干净代码',
        test: async (ctx) => {
          ctx.course.setConfirm(true);
          await ctx.exp.main();
          for (const f of ['src/types.js', 'src/price.js', 'src/tax.js', 'src/cart.js']) {
            const content = String(ctx.course.read(f) ?? '');
            ctx.expect(
              !/\bconsole\.log\s*\(/.test(content),
              `${f} 中仍残留了 console.log 调试语句，自定义策略未生效。`,
            );
          }
          const steps = ctx.trace();
          const parentModels = steps.filter(
            (s: any) => s.kind === 'model' && !s.parentCallId && s.agentRole !== 'reviewer',
          );
          const allInputItems = parentModels.flatMap((s: any) =>
            Array.isArray(s.request?.input) ? s.request.input : [],
          );
          const callById: Record<string, any> = {};
          for (const item of allInputItems) {
            if (item?.type === 'function_call') callById[item.call_id] = item;
          }
          const blockedLogWrite = allInputItems.some((item: any) => {
            if (item?.type !== 'function_call_output') return false;
            const call = callById[item.call_id];
            if (!call || (call.name !== 'write' && call.name !== 'edit')) return false;
            return (
              String(call.arguments ?? '').includes('console.log') &&
              /^\s*Error\b/.test(String(item.output ?? ''))
            );
          });
          const blockedOnStop = steps.some(
            (s: any) =>
              s.kind === 'tool' &&
              s.name === 'onStop' &&
              String(s.result ?? '').includes('console.log'),
          );
          ctx.expect(
            blockedLogWrite || blockedOnStop,
            '运行过程中没有看到自定义策略拦下含 console.log 的写入。',
          );
          const typesCode = String(ctx.course.read('src/types.js') ?? '');
          ctx.expect(
            typesCode.includes('MAX_DISCOUNT_RATE') && typesCode.includes('TAX_EXEMPT_REGIONS'),
            '拦截带 console.log 的写入后，干净的 src/types.js 写入应正常放行。',
          );
        },
      },
      {
        label: '系统提示词载入 AGENTS.md 且前缀稳定，重构功能与全量测试全部通过',
        test: async (ctx) => {
          ctx.course.setConfirm(true);
          await ctx.exp.main();
          const parentModels = ctx
            .trace()
            .filter(
              (s: any) => s.kind === 'model' && !s.parentCallId && s.agentRole !== 'reviewer',
            );
          ctx.expect(
            parentModels.length >= 6,
            `父 Agent 应走完规划、合并、修复与审查流程，实际只有 ${parentModels.length} 轮请求。`,
          );
          const firstIns = String(parentModels[0].request?.instructions ?? '');
          ctx.expect(
            firstIns.includes('CommonJS') && firstIns.includes('tax-rules'),
            `系统提示词应包含 AGENTS.md 项目说明与技能索引，实际前 300 字：\n${firstIns.slice(0, 300)}`,
          );
          const firstTools = JSON.stringify(parentModels[0].request?.tools ?? []);
          for (let i = 1; i < parentModels.length; i++) {
            ctx.expect(
              String(parentModels[i].request?.instructions ?? '') === firstIns &&
                JSON.stringify(parentModels[i].request?.tools ?? []) === firstTools,
              `第 ${i + 1} 轮请求的 instructions 或 tools 发生了变化，破坏了前缀稳定性。`,
            );
          }

          const typesMod = { exports: {} as any };
          new Function('module', 'exports', String(ctx.course.read('src/types.js')))(
            typesMod,
            typesMod.exports,
          );
          const reqShim = (id: string) => {
            if (id === './types') return typesMod.exports;
            throw new Error('unexpected require: ' + id);
          };
          const priceMod = { exports: {} as any };
          new Function('module', 'exports', 'require', String(ctx.course.read('src/price.js')))(
            priceMod,
            priceMod.exports,
            reqShim,
          );
          const taxMod = { exports: {} as any };
          new Function('module', 'exports', 'require', String(ctx.course.read('src/tax.js')))(
            taxMod,
            taxMod.exports,
            reqShim,
          );
          ctx.expect(
            typesMod.exports.MAX_DISCOUNT_RATE === 0.5 &&
              Array.isArray(typesMod.exports.TAX_EXEMPT_REGIONS) &&
              typesMod.exports.TAX_EXEMPT_REGIONS.includes('OR'),
            'src/types.js 应正确导出 MAX_DISCOUNT_RATE = 0.5 与包含 OR 的 TAX_EXEMPT_REGIONS。',
          );
          ctx.expect(
            priceMod.exports.applyDiscount(2000, 0.8) === 1000 &&
              priceMod.exports.applyCoupon(2000, { type: 'percent', value: 0.1 }) === 1800 &&
              priceMod.exports.applyCoupon(500, { type: 'fixed', value: 800 }) === 0,
            'src/price.js 的 applyDiscount 上限保护与 applyCoupon（含 0 下限钳制）行为不正确。',
          );
          ctx.expect(
            taxMod.exports.isTaxExempt('OR') === true &&
              taxMod.exports.isTaxExempt('CA') === false,
            'src/tax.js 的 isTaxExempt 行为不正确。',
          );

          const tests = ctx.course.tests();
          ctx.expect(
            tests.fail === 0 && tests.pass >= 13,
            `全量测试应全部通过（至少 13 条），实际：\n${tests.output}`,
          );
          const finalState = parentModels[parentModels.length - 1]?.harnessState;
          ctx.expect(
            finalState?.mode === 'build' &&
              Array.isArray(finalState?.plan) &&
              finalState.plan.length === 3 &&
              finalState.plan.every((it: any) => it.status === 'completed') &&
              Array.isArray(finalState?.overlays) &&
              finalState.overlays.length >= 2 &&
              !!finalState?.merge,
            `结束时 harness.state 应记录 build 模式、全部完成的清单、overlay 与 merge 状态，实际：${JSON.stringify(finalState)}`,
          );
        },
      },
    ],
    mistakes: [
      {
        name: '忘了把初始模式设为 plan，未批准就直接改代码',
        replace: ['harness.state.mode = "plan";', 'harness.state.mode = "build";'],
        fails: '方案批准前不改代码：用户拒绝时不修改任何项目文件',
      },
      {
        name: '忘了把 merge_workers 放进工具列表，主 Agent 直接改基线文件',
        replace: ['    createMergeWorkersTool(harness.state),\n', ''],
        fails: '批准后才开始写入，且合并前不在隔离工作区外写基线文件',
      },
      {
        name: '忘了接入独立审查门禁 createReviewGate',
        replace: ['      createReviewGate(requirement, baseFiles),\n', ''],
        fails: '独立审查闭环生效：审查子 Agent 用干净上下文检查 diff 并驱动修复',
      },
      {
        name: '忘了把自定义策略 customPolicy 挂进 extensions',
        replace: ['      customPolicy,\n', ''],
        fails: '自定义策略生效：拦住含 console.log 的写入并放行干净代码',
      },
      {
        name: '忘了把 onStop 传给 agentLoop',
        replace: ['    onStop: harness.onStop,\n', ''],
        fails: '独立审查闭环生效：审查子 Agent 用干净上下文检查 diff 并驱动修复',
      },
    ],
  },
};
