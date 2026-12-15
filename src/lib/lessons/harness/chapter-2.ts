/* eslint-disable @typescript-eslint/no-explicit-any -- 检查读取的是沙箱返回的松散数据 */
import type { LessonData } from '../types';

// 《从零写一个 Agent Harness》第 2 章。practice 里 @@ 开头是灰色占位行；去掉标记就是参考实现。
// checks 会被序列化后送进沙箱执行，函数体里只能使用 ctx。
const CH2 = '第 2 章 · 模式与任务清单';

export const harnessChapter2: Record<string, LessonData> = {
  'plan-mode': {
    num: '2.1',
    chapter: CH2,
    title: 'Plan Mode：不改工具列表，在钩子里拦写',
    goal: '保持发给模型的工具列表不变，在 beforeToolCall 里拦下写文件和写操作命令，并通过尾部提醒告知当前处于 Plan Mode。',
    body: [
      '前置：第 0.1 课（<code>beforeToolCall</code> 门禁管线）与第 0.2 课（<code>transformContext</code> 尾部提醒）。',
      '让 Agent 先出方案再动手，只写在提示词里往往靠不住。起点代码在系统提示词和用户消息里都写了「不要直接改文件」，但 <code>planMode</code> 扩展里什么都没拦。先点「运行起点代码」，再到「项目」页签里看：<code>src/price.js</code> 已经被直接改掉了。',
      '实现只读规划有两条路线。pi 的 <code>plan-mode</code> 扩展示例在进入 Plan Mode 时调用 <code>setActiveTools</code> 把 <code>write</code> 和 <code>edit</code> 从工具列表里拿掉；代价是切换模式时工具定义变化，会导致服务商的提示词前缀缓存失效一次（第 4.1 课会专门测量这件事）。Claude Code 走另一条路：全程保持 <code>tools</code> 列表不变，把写拦截放进 <code>beforeToolCall</code>，再用 <code>transformContext</code> 在请求末尾附上当前模式提醒。',
      '这一课走后一条路：不改工具列表，用钩子和尾部提醒实现只读规划。当前模式存在 <code>state.mode</code> 里：起点代码的 <code>main</code> 已经用 <code>harness.state.mode = "plan"</code> 设好，钩子只需要读它。运行后切到下方的「Harness」页签，能看到每一轮的 <code>harness.state</code>。',
    ],
    task: [
      '在 <code>planMode.beforeToolCall</code> 里判断 <code>state.mode === "plan"</code>：拦下 <code>write</code>、<code>edit</code>，以及命中 <code>isWriteBash(call.input.command)</code> 的 <code>bash</code> 命令，返回 <code>{ block: true, reason }</code>；其他情况返回 <code>undefined</code>。',
      '在 <code>planMode.transformContext</code> 里判断 <code>state.mode === "plan"</code>：不修改原 <code>input</code>，返回新数组并在末尾追加一条 <code>&lt;system-reminder&gt;</code> 说明当前处于 Plan Mode；不在 Plan Mode 时原样返回 <code>input</code>。',
    ],
    api: [
      ['readTool / writeTool / editTool / bashTool', '已提供的基础文件与命令工具；Plan Mode 下全部保留在 tools 里，靠钩子拦写。'],
      ['createHarness({ extensions })', '0.1 写过、0.2 扩展的组合器，维护共享的 state。'],
      ['agentLoop({ tools, instructions, input, beforeToolCall, transformContext })', '已提供的循环；每轮结束后会把 harness.state 快照送到「Harness」页签。'],
    ],
    hints: [
      '先判断 <code>if (state.mode !== "plan") return undefined;</code>，这样切到 Build Mode 时所有工具自动放行。',
      '<code>isWriteBash</code> 已经写好，拦截 <code>bash</code> 时检查 <code>call.toolName === "bash" &amp;&amp; isWriteBash(call.input.command)</code>。',
      '<code>transformContext</code> 返回 <code>[...input, { role: "user", content: "&lt;system-reminder&gt;..." }]</code>，不要调用 <code>input.push</code>。',
    ],
    after: '现在看「轨迹」和「Harness」页签：每一轮发给模型的 tools 都包含全部 4 个工具，尾部提醒告知模型当前是 plan 模式，即使模型试图调用 edit 或写命令也会被 beforeToolCall 拦下，src/price.js 保持原样。下一课给它加上审批解锁。',
    tryNext: '把 main 里的 harness.state.mode 改成 "build" 再运行一次，看「Harness」页签里的模式和项目文件的变化。',
    harnessTab: true,
    realCap: 12,
    file: 'plan-mode.ts',
    provides: ['readTool', 'writeTool', 'editTool', 'bashTool', 'agentLoop', 'createHarness'],
    exports: ['main', 'planMode', 'isWriteBash'],
    starter: `// 已提供：readTool、writeTool、editTool、bashTool、agentLoop()、createHarness()

const WRITE_BASH =
  /(?:^|[;&|]\\s*)(?:rm|mv|cp|mkdir|touch|git\\s+(?:add|commit|push))\\b|>>?/;

function isWriteBash(command: string) {
  return WRITE_BASH.test(command);
}

const planMode = {
  beforeToolCall(
    _call: { toolName: string; input: any },
    _state: Record<string, any>,
  ) {
    // TODO：只在提示词里叮嘱，钩子里没有拦任何写操作
    return undefined;
  },
  transformContext(input: any[], _state: Record<string, any>) {
    // TODO：没有通过尾部提醒告诉模型当前处于 Plan Mode
    return input;
  },
};

async function main() {
  const harness = createHarness({ extensions: [planMode] });
  harness.state.mode = "plan";

  return agentLoop({
    tools: [readTool, writeTool, editTool, bashTool],
    instructions:
      "你是 billing 项目的代码助手。用户要求先给方案时，不要直接改文件。",
    input: [
      {
        role: "user",
        content:
          "先给我一个给 src/price.js 里的 formatMoney 加上千分位逗号的改动方案，不要直接改文件。",
      },
    ],
    beforeToolCall: harness.beforeToolCall,
    transformContext: harness.transformContext,
  });
}
`,
    practice: `// 已提供：readTool、writeTool、editTool、bashTool、agentLoop()、createHarness()

const WRITE_BASH =
  /(?:^|[;&|]\\s*)(?:rm|mv|cp|mkdir|touch|git\\s+(?:add|commit|push))\\b|>>?/;

function isWriteBash(command: string) {
  return WRITE_BASH.test(command);
}

const planMode = {
  beforeToolCall(
    call: { toolName: string; input: any },
    state: Record<string, any>,
  ) {
    // 非 plan 模式直接放行；plan 模式下拦下写文件和写操作命令
@@    if (state.mode !== "plan") return undefined;
@@    if (call.toolName === "write" || call.toolName === "edit") {
@@      return { block: true, reason: "当前处于 Plan Mode，禁止修改文件" };
@@    }
@@    if (call.toolName === "bash" && isWriteBash(call.input.command)) {
@@      return { block: true, reason: "当前处于 Plan Mode，禁止执行写操作命令" };
@@    }
    return undefined;
  },
  transformContext(input: any[], state: Record<string, any>) {
    // plan 模式下返回新数组并在末尾追加模式提醒
@@    if (state.mode !== "plan") return input;
@@    return [
@@      ...input,
@@      {
@@        role: "user",
@@        content:
@@          "<system-reminder>当前模式：plan（只读规划，禁止写文件或执行写命令，先探索并给出方案）</system-reminder>",
@@      },
@@    ];
  },
};

async function main() {
  const harness = createHarness({ extensions: [planMode] });
  harness.state.mode = "plan";

  return agentLoop({
    tools: [readTool, writeTool, editTool, bashTool],
    instructions:
      "你是 billing 项目的代码助手。用户要求先给方案时，不要直接改文件。",
    input: [
      {
        role: "user",
        content:
          "先给我一个给 src/price.js 里的 formatMoney 加上千分位逗号的改动方案，不要直接改文件。",
      },
    ],
    beforeToolCall: harness.beforeToolCall,
    transformContext: harness.transformContext,
  });
}
`,
    checks: [
      {
        label: 'Plan Mode 拦下 write、edit 和写操作 bash',
        test: async (ctx) => {
          const state = { mode: 'plan' };
          for (const call of [
            { toolName: 'write', input: { path: 'notes.txt', content: 'x' } },
            { toolName: 'edit', input: { path: 'src/price.js', edits: [] } },
            { toolName: 'bash', input: { command: 'rm -rf tmp' } },
            { toolName: 'bash', input: { command: 'echo hi > notes.txt' } },
            { toolName: 'bash', input: { command: 'git commit -m test' } },
          ]) {
            const v = await ctx.exp.planMode.beforeToolCall(call, state);
            ctx.expect(
              !!v && v.block === true && typeof v.reason === 'string' && v.reason.length > 0,
              `Plan Mode 下应拦下 ${call.toolName}（${JSON.stringify(call.input)}），实际返回：${JSON.stringify(v)}`,
            );
          }
        },
      },
      {
        label: 'Plan Mode 放行只读工具，Build Mode 全部放行',
        test: async (ctx) => {
          for (const call of [
            { toolName: 'read', input: { path: 'src/price.js' } },
            { toolName: 'bash', input: { command: 'npm test' } },
            { toolName: 'bash', input: { command: 'git status' } },
          ]) {
            const v = await ctx.exp.planMode.beforeToolCall(call, { mode: 'plan' });
            ctx.expect(
              !v || !v.block,
              `Plan Mode 下误拦了只读操作 ${call.toolName}：${JSON.stringify(v)}`,
            );
          }
          for (const call of [
            { toolName: 'write', input: { path: 'notes.txt', content: 'x' } },
            { toolName: 'edit', input: { path: 'src/price.js', edits: [] } },
            { toolName: 'bash', input: { command: 'rm -rf tmp' } },
          ]) {
            const v = await ctx.exp.planMode.beforeToolCall(call, { mode: 'build' });
            ctx.expect(
              !v || !v.block,
              `Build Mode 下不应拦截 ${call.toolName}：${JSON.stringify(v)}`,
            );
          }
        },
      },
      {
        label: '通过尾部提醒告知模式，不改原 input',
        test: async (ctx) => {
          const orig = [{ role: 'user', content: '看看项目' }];
          const planOut = ctx.exp.planMode.transformContext(orig, { mode: 'plan' });
          ctx.expect(
            orig.length === 1,
            `传入的 input 被原地改成了 ${orig.length} 条，应该保持 1 条不变。`,
          );
          const last = planOut[planOut.length - 1];
          ctx.expect(
            Array.isArray(planOut) &&
              planOut !== orig &&
              planOut.length === 2 &&
              last?.role === 'user' &&
              String(last?.content).includes('<system-reminder>') &&
              /plan/i.test(String(last?.content)),
            `Plan Mode 应在末尾追加带 plan 的提醒消息，实际返回：${JSON.stringify(planOut)}`,
          );
          const buildOut = ctx.exp.planMode.transformContext(orig, { mode: 'build' });
          ctx.expect(
            buildOut.length === 1,
            `Build Mode 不应再追加 Plan Mode 提醒，实际长度：${buildOut.length}`,
          );
        },
      },
      {
        label: '工具列表全程不变，运行 main 后文件未被改动',
        test: async (ctx) => {
          const before = String(ctx.course.read('src/price.js'));
          const result = await ctx.exp.main();
          const after = String(ctx.course.read('src/price.js'));
          ctx.expect(after === before, 'Plan Mode 下 src/price.js 被修改了。');

          const rounds = ctx.trace().filter((s: any) => s.kind === 'model');
          ctx.expect(rounds.length >= 2, `至少应有 2 轮模型请求，实际只有 ${rounds.length} 轮。`);
          const firstTools = JSON.stringify(rounds[0].request?.tools ?? []);
          const toolNames = (rounds[0].request?.tools ?? []).map((t: any) => t.name);
          for (const name of ['read', 'write', 'edit', 'bash']) {
            ctx.expect(
              toolNames.includes(name),
              `Plan Mode 不应移除工具 ${name}，当前工具列表：${toolNames.join(', ')}`,
            );
          }
          for (let i = 1; i < rounds.length; i++) {
            ctx.expect(
              JSON.stringify(rounds[i].request?.tools ?? []) === firstTools,
              `第 ${i + 1} 轮发给模型的工具列表发生了变化。`,
            );
          }
          const stored = (result?.input ?? []).filter((m: any) =>
            String(m?.content ?? '').includes('<system-reminder>'),
          );
          ctx.expect(
            stored.length === 0,
            `持久 input 里留下了 ${stored.length} 条提醒，应该为 0 条。`,
          );
        },
      },
    ],
    mistakes: [
      {
        name: '忘了拦写操作型的 bash 命令',
        replace: [
          '    if (call.toolName === "bash" && isWriteBash(call.input.command)) {\n      return { block: true, reason: "当前处于 Plan Mode，禁止执行写操作命令" };\n    }\n',
          '',
        ],
        fails: 'Plan Mode 拦下 write、edit 和写操作 bash',
      },
      {
        name: '把模式提醒直接 push 进原 input',
        replace: [
          '    return [\n      ...input,\n      {\n        role: "user",\n        content:\n          "<system-reminder>当前模式：plan（只读规划，禁止写文件或执行写命令，先探索并给出方案）</system-reminder>",\n      },\n    ];',
          '    input.push({\n      role: "user",\n      content:\n        "<system-reminder>当前模式：plan（只读规划，禁止写文件或执行写命令，先探索并给出方案）</system-reminder>",\n    });\n    return input;',
        ],
        fails: '通过尾部提醒告知模式，不改原 input',
      },
      {
        name: '没判断当前模式，Build Mode 的写入也一并拦了',
        replace: ['    if (state.mode !== "plan") return undefined;\n', ''],
        fails: 'Plan Mode 放行只读工具，Build Mode 全部放行',
      },
    ],
  },

  'plan-approval': {
    num: '2.2',
    chapter: CH2,
    title: 'exit_plan_mode：等人工批准再切换',
    goal: '写一个 exit_plan_mode 工具，通过 confirm() 征求人工同意；批准才切到 Build Mode，拒绝则留在 Plan Mode 并把原因交回模型。',
    body: [
      '前置：第 2.1 课（Plan Mode）与《从零写一个 coding agent》第 5.2 课（<code>confirm()</code> 确认框）。',
      '如果模型自己就能切出 Plan Mode，只读门禁就成了摆设。起点代码的 <code>exit_plan_mode</code> 工具直接把 <code>state.mode</code> 改成 <code>"build"</code>，根本没问人。点「运行起点代码」，模型先读了 <code>src/price.js</code>，随后自己解锁并直接把文件改掉了。',
      '把模式切换卡在 <code>confirm()</code> 上：模型调用 <code>exit_plan_mode({ summary })</code> 提交方案，工具把 <code>summary</code> 拿给用户确认。只有 <code>confirm()</code> 返回 <code>true</code> 时才把 <code>state.mode</code> 改成 <code>"build"</code>；用户拒绝时保持 <code>"plan"</code>，把拒绝原因作为工具结果交回模型。',
      '<code>exit_plan_mode</code> 是工具，<code>planMode</code> 是扩展，区别在于谁来调用。工具放进 <code>agentLoop</code> 的 <code>tools</code>，名字、描述和参数每轮都发给模型，只有模型决定调用时才运行；扩展注册到 <code>createHarness</code>，模型不知道它存在，Harness 在每个事件点都会调用它。所以方案什么时候想好、要不要申请批准，由模型通过工具发起；每次写操作能不能执行，由扩展把关。两者靠同一份 <code>harness.state</code> 配合：工具写 <code>state.mode</code>，扩展读它。',
      '点「运行」跑你自己的代码时，页面会弹出真实的确认框，可以分别点「拒绝」和「同意」，再到「Harness」页签按轮次看模式怎么变化。「提交」检查会用模拟用户把两条路径都测一遍。',
    ],
    task: [
      '在 <code>createExitPlanTool(state)</code> 的 <code>execute</code> 里调用 <code>await confirm("批准这个改动方案吗？\\n" + args.summary)</code>。',
      '如果返回 <code>false</code>，不改 <code>state.mode</code>，返回一条说明用户拒绝、继续留在 Plan Mode 的文字。',
      '如果返回 <code>true</code>，把 <code>state.mode</code> 设为 <code>"build"</code>，返回方案已批准的文字。',
    ],
    api: [
      ['await confirm(question)', '已提供的确认框。「运行」你自己的代码时由你来点；起点代码和检查里由模拟用户回答。'],
      ['planMode', '已写好（同 2.1）：在 plan 模式下拦写并追加尾部提醒，切到 build 后自动放行。'],
      ['createHarness / agentLoop', '已提供；tools 列表在 Plan 和 Build 两种模式下保持一致。'],
    ],
    hints: [
      '<code>confirm()</code> 返回 Promise，调用时要写 <code>await confirm(...)</code>，否则 <code>if (!ok)</code> 永远为假。',
      '把 <code>args.summary</code> 放进确认框文字里，人才能看懂模型打算改什么。',
    ],
    after: '现在 Plan 到 Build 的切换必须经过人工确认：拒绝时 state.mode 仍是 plan，模型收到原因后不会动代码；批准后切到 build，planMode 钩子自动放行后续 edit，整个过程 tools 列表没有增删。',
    tryNext: '点「运行」，先在弹窗里点一次「拒绝」，再运行一次点「同意」，在「Harness」页签里对比两次运行中弹窗之后那一轮的 mode。',
    harnessTab: true,
    askUser: true,
    realCap: 16,
    file: 'plan-approval.ts',
    provides: ['readTool', 'writeTool', 'editTool', 'bashTool', 'confirm', 'agentLoop', 'createHarness'],
    exports: ['main', 'createExitPlanTool', 'planMode'],
    starter: `// 已提供：readTool、writeTool、editTool、bashTool、confirm()、agentLoop()、createHarness()

// 已写好（同 2.1）：Plan Mode 拦写与尾部提醒
const WRITE_BASH =
  /(?:^|[;&|]\\s*)(?:rm|mv|cp|mkdir|touch|git\\s+(?:add|commit|push))\\b|>>?/;

const planMode = {
  beforeToolCall(
    call: { toolName: string; input: any },
    state: Record<string, any>,
  ) {
    if (state.mode !== "plan") return undefined;
    if (call.toolName === "write" || call.toolName === "edit") {
      return { block: true, reason: "当前处于 Plan Mode，禁止修改文件" };
    }
    if (call.toolName === "bash" && WRITE_BASH.test(call.input.command)) {
      return { block: true, reason: "当前处于 Plan Mode，禁止执行写操作命令" };
    }
  },
  transformContext(input: any[], state: Record<string, any>) {
    if (state.mode !== "plan") return input;
    return [
      ...input,
      {
        role: "user",
        content:
          "<system-reminder>当前模式：plan（只读规划，方案准备好后调用 exit_plan_mode 请求批准）</system-reminder>",
      },
    ];
  },
};

function createExitPlanTool(state: Record<string, any>) {
  return {
    name: "exit_plan_mode",
    description: "提交改动方案并请求用户批准，批准后切换到 Build Mode",
    parameters: {
      type: "object",
      properties: {
        summary: { type: "string", description: "改动方案摘要" },
      },
      required: ["summary"],
    },
    async execute(_args: { summary: string }) {
      // TODO：没有经过 confirm() 人工确认，直接就切到了 Build Mode
      state.mode = "build";
      return "已切换到 Build Mode";
    },
  };
}

async function main() {
  const harness = createHarness({ extensions: [planMode] });
  harness.state.mode = "plan";
  const exitPlanModeTool = createExitPlanTool(harness.state);

  return agentLoop({
    tools: [readTool, writeTool, editTool, bashTool, exitPlanModeTool],
    instructions: "你是 billing 项目的代码助手，回答简洁准确。",
    input: [
      {
        role: "user",
        content:
          "把 src/price.js 里的 formatMoney 改成支持负数金额（例如 -1250 返回 -$12.50），先出方案，批准后再改。",
      },
    ],
    beforeToolCall: harness.beforeToolCall,
    transformContext: harness.transformContext,
  });
}
`,
    practice: `// 已提供：readTool、writeTool、editTool、bashTool、confirm()、agentLoop()、createHarness()

// 已写好（同 2.1）：Plan Mode 拦写与尾部提醒
const WRITE_BASH =
  /(?:^|[;&|]\\s*)(?:rm|mv|cp|mkdir|touch|git\\s+(?:add|commit|push))\\b|>>?/;

const planMode = {
  beforeToolCall(
    call: { toolName: string; input: any },
    state: Record<string, any>,
  ) {
    if (state.mode !== "plan") return undefined;
    if (call.toolName === "write" || call.toolName === "edit") {
      return { block: true, reason: "当前处于 Plan Mode，禁止修改文件" };
    }
    if (call.toolName === "bash" && WRITE_BASH.test(call.input.command)) {
      return { block: true, reason: "当前处于 Plan Mode，禁止执行写操作命令" };
    }
  },
  transformContext(input: any[], state: Record<string, any>) {
    if (state.mode !== "plan") return input;
    return [
      ...input,
      {
        role: "user",
        content:
          "<system-reminder>当前模式：plan（只读规划，方案准备好后调用 exit_plan_mode 请求批准）</system-reminder>",
      },
    ];
  },
};

function createExitPlanTool(state: Record<string, any>) {
  return {
    name: "exit_plan_mode",
    description: "提交改动方案并请求用户批准，批准后切换到 Build Mode",
    parameters: {
      type: "object",
      properties: {
        summary: { type: "string", description: "改动方案摘要" },
      },
      required: ["summary"],
    },
    async execute(args: { summary: string }) {
      // 把方案交给人确认；拒绝则留在 Plan Mode，批准才切到 Build Mode
@@      const ok = await confirm("批准这个改动方案吗？\\n" + args.summary);
@@      if (!ok) {
@@        return "用户拒绝了方案，保持在 Plan Mode，请根据反馈调整方案。";
@@      }
@@      state.mode = "build";
@@      return "方案已批准，已切换到 Build Mode，可以开始修改文件。";
    },
  };
}

async function main() {
  const harness = createHarness({ extensions: [planMode] });
  harness.state.mode = "plan";
  const exitPlanModeTool = createExitPlanTool(harness.state);

  return agentLoop({
    tools: [readTool, writeTool, editTool, bashTool, exitPlanModeTool],
    instructions: "你是 billing 项目的代码助手，回答简洁准确。",
    input: [
      {
        role: "user",
        content:
          "把 src/price.js 里的 formatMoney 改成支持负数金额（例如 -1250 返回 -$12.50），先出方案，批准后再改。",
      },
    ],
    beforeToolCall: harness.beforeToolCall,
    transformContext: harness.transformContext,
  });
}
`,
    checks: [
      {
        label: '拒绝方案时保持 Plan Mode，并把拒绝原因返回给模型',
        test: async (ctx) => {
          ctx.course.setConfirm(false);
          const state = { mode: 'plan' };
          const tool = ctx.exp.createExitPlanTool(state);
          const out = String(await tool.execute({ summary: '修改 formatMoney 处理负数' }));
          const asked = ctx.course.confirms();
          ctx.expect(
            asked.length === 1 && asked[0].includes('formatMoney'),
            `应调用 confirm() 并展示方案摘要，实际询问记录：${JSON.stringify(asked)}`,
          );
          ctx.expect(
            state.mode === 'plan',
            `用户拒绝后 mode 应保持 plan，实际变成了：${state.mode}`,
          );
          ctx.expect(
            /拒绝|不同意|plan/i.test(out),
            `拒绝时应返回说明原因的文字，实际返回：${out}`,
          );
        },
      },
      {
        label: '批准方案后切换到 Build Mode',
        test: async (ctx) => {
          ctx.course.setConfirm(true);
          const state = { mode: 'plan' };
          const tool = ctx.exp.createExitPlanTool(state);
          await tool.execute({ summary: '修改 formatMoney 处理负数' });
          ctx.expect(ctx.course.confirms().length === 1, '批准路径也必须经过 confirm()。');
          ctx.expect(
            state.mode === 'build',
            `用户批准后 mode 应变为 build，实际是：${state.mode}`,
          );
        },
      },
      {
        label: '用户拒绝时运行 main 停在 Plan Mode，文件保持原样',
        test: async (ctx) => {
          ctx.course.setConfirm(false);
          const before = String(ctx.course.read('src/price.js'));
          await ctx.exp.main();
          const after = String(ctx.course.read('src/price.js'));
          ctx.expect(ctx.course.confirms().length >= 1, '运行 main 时没有弹出确认框。');
          ctx.expect(after === before, '用户拒绝了方案，但 src/price.js 还是被改了。');
        },
      },
      {
        label: '用户批准后切换到 Build Mode 完成修改，且全程工具列表不变',
        test: async (ctx) => {
          ctx.course.setConfirm(true);
          await ctx.exp.main();
          const content = String(ctx.course.read('src/price.js'));
          ctx.expect(
            content.includes('Math.abs'),
            `批准后 src/price.js 应该已经更新支持负数，当前内容：\n${content}`,
          );
          const testRes = ctx.course.tests();
          ctx.expect(testRes.fail === 0, `改完后原有测试挂了：\n${testRes.output}`);

          const rounds = ctx.trace().filter((s: any) => s.kind === 'model');
          ctx.expect(rounds.length >= 4, `至少应有 4 轮请求（读、审批、改、回复），实际 ${rounds.length} 轮。`);
          const firstTools = JSON.stringify(rounds[0].request?.tools ?? []);
          for (let i = 1; i < rounds.length; i++) {
            ctx.expect(
              JSON.stringify(rounds[i].request?.tools ?? []) === firstTools,
              `第 ${i + 1} 轮切换模式后工具列表发生了变化。`,
            );
          }
          const callNames = rounds.flatMap((r: any) =>
            (r.response?.output ?? [])
              .filter((o: any) => o.type === 'function_call')
              .map((o: any) => o.name),
          );
          const exitIdx = callNames.indexOf('exit_plan_mode');
          const editIdx = callNames.indexOf('edit');
          ctx.expect(
            exitIdx >= 0 && editIdx > exitIdx,
            `应先调用 exit_plan_mode 再调用 edit，实际调用顺序：${callNames.join(' -> ')}`,
          );
        },
      },
    ],
    mistakes: [
      {
        name: '不问 confirm 直接切到 Build Mode',
        replace: [
          '      const ok = await confirm("批准这个改动方案吗？\\n" + args.summary);\n      if (!ok) {\n        return "用户拒绝了方案，保持在 Plan Mode，请根据反馈调整方案。";\n      }',
          '      const ok = true;',
        ],
        fails: '拒绝方案时保持 Plan Mode，并把拒绝原因返回给模型',
      },
      {
        name: '用户拒绝后还是改成了 build',
        replace: [
          '      if (!ok) {\n        return "用户拒绝了方案，保持在 Plan Mode，请根据反馈调整方案。";\n      }\n      state.mode = "build";',
          '      state.mode = "build";\n      if (!ok) {\n        return "用户拒绝了方案，保持在 Plan Mode，请根据反馈调整方案。";\n      }',
        ],
        fails: '拒绝方案时保持 Plan Mode，并把拒绝原因返回给模型',
      },
      {
        name: '批准后忘了把 mode 改成 build',
        replace: ['      state.mode = "build";\n', ''],
        fails: '批准方案后切换到 Build Mode',
      },
    ],
  },

  'update-plan': {
    num: '2.3',
    chapter: CH2,
    title: 'update_plan：维护任务清单',
    goal: '写一个 update_plan 工具把任务清单存进 harness.state、限制同时最多一项 in_progress，再通过 transformContext 每轮提醒未完成步骤。',
    body: [
      '前置：第 0.2 课（<code>transformContext</code> 尾部提醒）。',
      '多步任务跑到一半，模型经常做完第一步就直接收尾，把补测试这类中间步骤忘掉。起点代码里的 <code>update_plan</code> 只回了一句「已记录」，既没把清单存进 <code>harness.state</code>，也没有每轮提醒未完成项。先点「运行起点代码」，看「项目」页签：Agent 改了 <code>src/tax.js</code> 就跑测试收工，<code>test/tax.test.js</code> 压根没动。',
      '参照 Codex CLI 的 <code>update_plan</code>，把任务清单做成两小块配合：工具负责把 <code>items</code> 存进 <code>harness.state.plan</code>，并校验同时最多只能有一项 <code>in_progress</code>（防止模型把所有步骤一股脑标成进行中）；<code>planReminder</code> 挂在 <code>transformContext</code> 上，每轮只把还没 <code>completed</code> 的步骤拼在请求末尾，全部完成后就不再提醒。',
      '写完运行后点开「Harness」页签，能看到清单按轮次从 0/3 推进到 3/3。',
    ],
    task: [
      '在 <code>createUpdatePlanTool(state)</code> 的 <code>execute</code> 里检查 <code>status === "in_progress"</code> 的数量：超过 1 项就抛出错误。',
      '把规范化后的步骤列表写进 <code>state.plan</code>，返回已完成条数与总条数。',
      '在 <code>planReminder(input, state)</code> 里筛选 <code>status !== "completed"</code> 的步骤；没有未完成项时原样返回 <code>input</code>，有未完成项时返回新数组并在末尾追加 <code>&lt;system-reminder&gt;</code>。',
    ],
    api: [
      ['createHarness({ extensions })', '已提供；把 { transformContext: planReminder } 挂进去，每轮请求前自动运行。'],
      ['readTool / writeTool / editTool / bashTool', '已提供；整个运行过程工具列表不变。'],
      ['agentLoop({ tools, instructions, input, transformContext })', '已提供；每轮结束后把 harness.state.plan 送到「Harness」页签展示。'],
    ],
    hints: [
      '先校验 <code>in_progress</code> 数量再写 <code>state.plan</code>，避免非法更新把旧清单覆写坏。',
      '<code>remaining = (state.plan ?? []).filter((it) =&gt; it.status !== "completed")</code>，当 <code>remaining.length === 0</code> 时直接 <code>return input</code>。',
      '提醒内容里列出每一条未完成步骤的 <code>status</code> 和 <code>step</code>，模型才能知道下一步该做哪一项。',
    ],
    after: '点「Harness」页签上方的轮次按钮，可以回看清单从 0/3、1/3、2/3 推进到 3/3，test/tax.test.js 里新补的负数测试也在 npm test 里跑过了。全部完成后，最后一轮请求不再附带提醒。',
    tryNext: '试着在清单里把两项同时设成 in_progress 调一次 update_plan，看看校验错误长什么样。',
    harnessTab: true,
    realCap: 18,
    file: 'update-plan.ts',
    provides: ['readTool', 'writeTool', 'editTool', 'bashTool', 'agentLoop', 'createHarness'],
    exports: ['main', 'createUpdatePlanTool', 'planReminder'],
    starter: `// 已提供：readTool、writeTool、editTool、bashTool、agentLoop()、createHarness()

type PlanItem = {
  step: string;
  status: "pending" | "in_progress" | "completed";
};

function createUpdatePlanTool(_state: Record<string, any>) {
  return {
    name: "update_plan",
    description:
      "更新任务清单。每次最多只能有一项处于 in_progress，完成一步后及时更新状态",
    parameters: {
      type: "object",
      properties: {
        items: {
          type: "array",
          items: {
            type: "object",
            properties: {
              step: { type: "string" },
              status: {
                type: "string",
                enum: ["pending", "in_progress", "completed"],
              },
            },
            required: ["step", "status"],
          },
        },
      },
      required: ["items"],
    },
    execute(_args: { items: PlanItem[] }) {
      // TODO：没校验 in_progress 数量，也没把清单写进 state.plan
      return "已记录";
    },
  };
}

function planReminder(input: any[], _state: Record<string, any>) {
  // TODO：没有提醒未完成步骤，模型很容易漏掉中间步骤
  return input;
}

async function main() {
  const harness = createHarness({
    extensions: [{ transformContext: planReminder }],
  });
  const updatePlanTool = createUpdatePlanTool(harness.state);

  return agentLoop({
    tools: [readTool, writeTool, editTool, bashTool, updatePlanTool],
    instructions: "你是 billing 项目的代码助手，回答简洁准确。",
    input: [
      {
        role: "user",
        content:
          "按三步重构 src/tax.js：1. 给 calcTax 校验负数金额时抛错；2. 给 test/tax.test.js 补一条负数测试；3. 运行 npm test 确认通过。",
      },
    ],
    transformContext: harness.transformContext,
  });
}
`,
    practice: `// 已提供：readTool、writeTool、editTool、bashTool、agentLoop()、createHarness()

type PlanItem = {
  step: string;
  status: "pending" | "in_progress" | "completed";
};

function createUpdatePlanTool(state: Record<string, any>) {
  return {
    name: "update_plan",
    description:
      "更新任务清单。每次最多只能有一项处于 in_progress，完成一步后及时更新状态",
    parameters: {
      type: "object",
      properties: {
        items: {
          type: "array",
          items: {
            type: "object",
            properties: {
              step: { type: "string" },
              status: {
                type: "string",
                enum: ["pending", "in_progress", "completed"],
              },
            },
            required: ["step", "status"],
          },
        },
      },
      required: ["items"],
    },
    execute(args: { items: PlanItem[] }) {
      // 最多只能有一项处于 in_progress，通过后再存进 state.plan
@@      const active = args.items.filter((it) => it.status === "in_progress");
@@      if (active.length > 1) {
@@        throw new Error("同时只能有一项处于 in_progress 状态");
@@      }
@@      state.plan = args.items.map((it) => ({
@@        step: it.step,
@@        status: it.status,
@@      }));
@@      const done = state.plan.filter(
@@        (it: PlanItem) => it.status === "completed",
@@      ).length;
@@      return \`清单已更新（已完成 \${done}/\${state.plan.length}）\`;
    },
  };
}

function planReminder(input: any[], state: Record<string, any>) {
  // 取出未完成项，全部完成时不再提醒，否则在请求末尾追加新提醒
@@  const remaining = (state.plan ?? []).filter(
@@    (it: PlanItem) => it.status !== "completed",
@@  );
@@  if (remaining.length === 0) return input;
@@  const lines = remaining
@@    .map((it: PlanItem) => "- [" + it.status + "] " + it.step)
@@    .join("\\n");
@@  return [
@@    ...input,
@@    {
@@      role: "user",
@@      content: "<system-reminder>未完成步骤：\\n" + lines + "</system-reminder>",
@@    },
@@  ];
}

async function main() {
  const harness = createHarness({
    extensions: [{ transformContext: planReminder }],
  });
  const updatePlanTool = createUpdatePlanTool(harness.state);

  return agentLoop({
    tools: [readTool, writeTool, editTool, bashTool, updatePlanTool],
    instructions: "你是 billing 项目的代码助手，回答简洁准确。",
    input: [
      {
        role: "user",
        content:
          "按三步重构 src/tax.js：1. 给 calcTax 校验负数金额时抛错；2. 给 test/tax.test.js 补一条负数测试；3. 运行 npm test 确认通过。",
      },
    ],
    transformContext: harness.transformContext,
  });
}
`,
    checks: [
      {
        label: 'update_plan 把清单写进 harness.state，并禁止同时多项 in_progress',
        test: async (ctx) => {
          const state: Record<string, any> = {};
          const tool = ctx.exp.createUpdatePlanTool(state);
          tool.execute({
            items: [
              { step: '改代码', status: 'in_progress' },
              { step: '补测试', status: 'pending' },
            ],
          });
          ctx.expect(
            Array.isArray(state.plan) && state.plan.length === 2,
            `state.plan 应保存 2 项清单，实际是：${JSON.stringify(state.plan)}`,
          );
          let threw = false;
          try {
            tool.execute({
              items: [
                { step: '改代码', status: 'in_progress' },
                { step: '补测试', status: 'in_progress' },
              ],
            });
          } catch {
            threw = true;
          }
          ctx.expect(threw, '同时有两项 in_progress 时应该抛错。');
          ctx.expect(
            state.plan[1].status === 'pending',
            '非法更新抛错后，不应覆盖之前合法的 state.plan。',
          );
        },
      },
      {
        label: 'planReminder 只提醒未完成项，全部完成后不再追加，且不改原 input',
        test: async (ctx) => {
          const orig = [{ role: 'user', content: '继续' }];
          const next = ctx.exp.planReminder(orig, {
            plan: [
              { step: '改代码', status: 'completed' },
              { step: '补测试', status: 'in_progress' },
              { step: '跑测试', status: 'pending' },
            ],
          });
          ctx.expect(
            orig.length === 1,
            `传入的 input 被原地改成了 ${orig.length} 条，应该保持 1 条不变。`,
          );
          const last = next[next.length - 1];
          const text = String(last?.content ?? '');
          ctx.expect(
            next !== orig &&
              next.length === 2 &&
              text.includes('<system-reminder>') &&
              text.includes('补测试') &&
              text.includes('跑测试') &&
              !text.includes('改代码'),
            `提醒应只包含未完成项，实际内容：${text}`,
          );
          const doneOut = ctx.exp.planReminder(orig, {
            plan: [
              { step: '改代码', status: 'completed' },
              { step: '补测试', status: 'completed' },
            ],
          });
          ctx.expect(
            doneOut.length === 1,
            `全部完成后不应再追加提醒，实际返回了 ${doneOut.length} 条。`,
          );
        },
      },
      {
        label: '运行 main 按清单完成全部三步，工具列表全程不变',
        test: async (ctx) => {
          const result = await ctx.exp.main();
          const taxCode = String(ctx.course.read('src/tax.js'));
          const testCode = String(ctx.course.read('test/tax.test.js'));
          ctx.expect(
            taxCode.includes('cents < 0'),
            `src/tax.js 还没加上负数校验，当前内容：\n${taxCode}`,
          );
          ctx.expect(
            testCode.includes('assert.throws'),
            `test/tax.test.js 漏掉了负数测试，当前内容：\n${testCode}`,
          );
          const testRes = ctx.course.tests();
          ctx.expect(
            testRes.fail === 0 && testRes.pass >= 7,
            `应有至少 7 条测试全部通过，实际结果：\n${testRes.output}`,
          );

          const rounds = ctx.trace().filter((s: any) => s.kind === 'model');
          ctx.expect(rounds.length >= 4, `至少应有 4 轮模型请求，实际 ${rounds.length} 轮。`);
          const firstTools = JSON.stringify(rounds[0].request?.tools ?? []);
          for (let i = 1; i < rounds.length; i++) {
            ctx.expect(
              JSON.stringify(rounds[i].request?.tools ?? []) === firstTools,
              `第 ${i + 1} 轮发给模型的工具列表发生了变化。`,
            );
          }
          const finalPlan = rounds[rounds.length - 1].harnessState?.plan;
          ctx.expect(
            Array.isArray(finalPlan) &&
              finalPlan.length === 3 &&
              finalPlan.every((it: any) => it.status === 'completed'),
            `结束时清单 3 项应全部 completed，实际是：${JSON.stringify(finalPlan)}`,
          );
          const stored = (result?.input ?? []).filter((m: any) =>
            String(m?.content ?? '').includes('<system-reminder>'),
          );
          ctx.expect(
            stored.length === 0,
            `持久 input 里留下了 ${stored.length} 条提醒，应该为 0 条。`,
          );
        },
      },
    ],
    mistakes: [
      {
        name: '没检查同时多项 in_progress',
        replace: [
          '      const active = args.items.filter((it) => it.status === "in_progress");\n      if (active.length > 1) {\n        throw new Error("同时只能有一项处于 in_progress 状态");\n      }\n',
          '',
        ],
        fails: 'update_plan 把清单写进 harness.state，并禁止同时多项 in_progress',
      },
      {
        name: '把已完成项也放进提醒',
        replace: [
          '  const remaining = (state.plan ?? []).filter(\n    (it: PlanItem) => it.status !== "completed",\n  );',
          '  const remaining = state.plan ?? [];',
        ],
        fails: 'planReminder 只提醒未完成项，全部完成后不再追加，且不改原 input',
      },
      {
        name: '直接 push 进传入的 input',
        replace: [
          '  return [\n    ...input,\n    {\n      role: "user",\n      content: "<system-reminder>未完成步骤：\\n" + lines + "</system-reminder>",\n    },\n  ];',
          '  input.push({\n    role: "user",\n    content: "<system-reminder>未完成步骤：\\n" + lines + "</system-reminder>",\n  });\n  return input;',
        ],
        fails: 'planReminder 只提醒未完成项，全部完成后不再追加，且不改原 input',
      },
    ],
  },

  'plan-agent': {
    num: '2.4',
    chapter: CH2,
    title: '综合：先规划、批准后再执行',
    goal: '把 Plan Mode、exit_plan_mode 人工审批和 update_plan 任务清单拼成完整的 createPlanHarness，让 Agent 先只读探索、获批后再按清单完成修改与测试。',
    body: [
      '前置：第 2.1～2.3 课。这一课把本章写过的三块拼进同一个 <code>createPlanHarness</code>：工具的 JSON Schema 和写命令正则已经写好，你要补上两条扩展和两个工具的 <code>execute</code> 实现。两条扩展负责执行规则，两个工具让模型推进状态，它们共享同一份 <code>state</code>。想检验自己，可以先点「隐藏灰色提示」，卡住了再打开。',
      '起点代码里 <code>extensions</code> 是空的，两个工具也只是占位实现。点「运行起点代码」，Agent 不规划也不问确认，直接改了 <code>src/cart.js</code>，把补测试的步骤也漏掉了。',
      '拼好之后点「运行」，先在弹窗里点「同意」，再到「Harness」页签按轮次翻看：前几轮在 <code>plan</code> 模式下只读探索，获批之后切到 <code>build</code>，随后任务清单一步步推进到 3/3 全部完成。',
    ],
    task: [
      '补全 <code>planMode</code>：<code>state.mode === "plan"</code> 时拦下 <code>write</code>、<code>edit</code> 和写操作 <code>bash</code>，并在 <code>transformContext</code> 末尾追加模式提醒。',
      '补全 <code>planReminder</code>：只把 <code>state.plan</code> 里未完成的步骤拼在请求末尾，不改原数组。',
      '补全 <code>exitPlanModeTool</code>（通过 <code>confirm()</code> 审批后再切 <code>state.mode = "build"</code>）和 <code>updatePlanTool</code>（校验最多一项 <code>in_progress</code> 并写入 <code>state.plan</code>）。',
      '用 <code>createHarness({ extensions: [planMode, planReminder] })</code> 组合两条扩展，把初始模式设为 <code>"plan"</code>。',
    ],
    api: [
      ['createHarness({ extensions })', '已提供；同一份 state 供 planMode、planReminder、exit_plan_mode 和 update_plan 共享。'],
      ['await confirm(question)', '已提供；「运行」你的代码时弹窗由你点击，「提交」检查会分别测拒绝和同意两种情况。'],
      ['readTool / writeTool / editTool / bashTool / agentLoop', '已提供；全部 6 个工具全程留在 tools 列表里。'],
    ],
    hints: [
      '<code>planMode</code> 和 <code>planReminder</code> 都是扩展对象，挂进 <code>extensions: [planMode, planReminder]</code> 后，<code>transformContext</code> 会按顺序链式执行。',
      '把 <code>harness.state.mode = "plan"</code> 放在 <code>createHarness</code> 之后，两个工具直接读写 <code>harness.state</code>。',
    ],
    after: '现在规划、审批和清单三块连在一起了：先在只读模式里看清代码，等人工点批准再解锁写权限，按清单一步步改完并跑通测试，工具列表全程不变。下一章给这个 Harness 加上按需加载的 Skills。',
    tryNext: '再运行一次，在确认框里点「拒绝」，确认 Harness 页签停在 plan 模式且项目文件没有变动。',
    modelTip: {
      prefer: 'real',
      why: '综合课，看看自己拼好的规划、审批和任务清单碰上真实模型能不能跑通。',
    },
    harnessTab: true,
    askUser: true,
    realCap: 24,
    file: 'plan-agent.ts',
    provides: ['readTool', 'writeTool', 'editTool', 'bashTool', 'confirm', 'agentLoop', 'createHarness'],
    exports: ['main', 'createPlanHarness'],
    starter: `// 已提供：readTool、writeTool、editTool、bashTool、confirm()、agentLoop()、createHarness()

type PlanItem = {
  step: string;
  status: "pending" | "in_progress" | "completed";
};

const WRITE_BASH =
  /(?:^|[;&|]\\s*)(?:rm|mv|cp|mkdir|touch|git\\s+(?:add|commit|push))\\b|>>?/;

function createPlanHarness() {
  // TODO：组合 planMode、planReminder，并接上 exit_plan_mode 与 update_plan
  const harness = createHarness({ extensions: [] });

  const exitPlanModeTool = {
    name: "exit_plan_mode",
    description: "提交改动方案并请求用户批准，批准后切换到 Build Mode",
    parameters: {
      type: "object",
      properties: { summary: { type: "string", description: "改动方案摘要" } },
      required: ["summary"],
    },
    async execute(_args: { summary: string }) {
      return "已切换到 Build Mode";
    },
  };

  const updatePlanTool = {
    name: "update_plan",
    description: "更新任务清单，同时最多一项处于 in_progress",
    parameters: {
      type: "object",
      properties: {
        items: {
          type: "array",
          items: {
            type: "object",
            properties: {
              step: { type: "string" },
              status: {
                type: "string",
                enum: ["pending", "in_progress", "completed"],
              },
            },
            required: ["step", "status"],
          },
        },
      },
      required: ["items"],
    },
    execute(_args: { items: PlanItem[] }) {
      return "已记录";
    },
  };

  return {
    harness,
    tools: [
      readTool,
      writeTool,
      editTool,
      bashTool,
      exitPlanModeTool,
      updatePlanTool,
    ],
  };
}

async function main() {
  const { harness, tools } = createPlanHarness();
  return agentLoop({
    tools,
    instructions: "你是 billing 项目的代码助手，回答简洁准确。",
    input: [
      {
        role: "user",
        content:
          "给 src/cart.js 补一个 cartSummary 导出（返回 { count, total }），并在 test/cart.test.js 补测试后跑 npm test；先只读探索并出方案，批准后再按清单执行。",
      },
    ],
    beforeToolCall: harness.beforeToolCall,
    transformContext: harness.transformContext,
  });
}
`,
    practice: `// 已提供：readTool、writeTool、editTool、bashTool、confirm()、agentLoop()、createHarness()

type PlanItem = {
  step: string;
  status: "pending" | "in_progress" | "completed";
};

const WRITE_BASH =
  /(?:^|[;&|]\\s*)(?:rm|mv|cp|mkdir|touch|git\\s+(?:add|commit|push))\\b|>>?/;

function createPlanHarness() {
  // 1. Plan Mode 扩展：plan 模式下拦写并在请求末尾提醒模式
  const planMode = {
    beforeToolCall(
      call: { toolName: string; input: any },
      state: Record<string, any>,
    ) {
@@      if (state.mode !== "plan") return undefined;
@@      if (call.toolName === "write" || call.toolName === "edit") {
@@        return { block: true, reason: "当前处于 Plan Mode，禁止修改文件" };
@@      }
@@      if (call.toolName === "bash" && WRITE_BASH.test(call.input.command)) {
@@        return {
@@          block: true,
@@          reason: "当前处于 Plan Mode，禁止执行写操作命令",
@@        };
@@      }
    },
    transformContext(input: any[], state: Record<string, any>) {
@@      if (state.mode !== "plan") return input;
@@      return [
@@        ...input,
@@        {
@@          role: "user",
@@          content:
@@            "<system-reminder>当前模式：plan（只读规划，方案准备好后调用 exit_plan_mode 请求批准）</system-reminder>",
@@        },
@@      ];
    },
  };

  // 2. 清单提醒扩展：每轮只把未完成步骤拼在请求末尾
  const planReminder = {
    transformContext(input: any[], state: Record<string, any>) {
@@      const remaining = (state.plan ?? []).filter(
@@        (it: PlanItem) => it.status !== "completed",
@@      );
@@      if (remaining.length === 0) return input;
@@      const lines = remaining
@@        .map((it: PlanItem) => "- [" + it.status + "] " + it.step)
@@        .join("\\n");
@@      return [
@@        ...input,
@@        {
@@          role: "user",
@@          content:
@@            "<system-reminder>未完成步骤：\\n" + lines + "</system-reminder>",
@@        },
@@      ];
    },
  };

  // 3. 组合两条扩展，初始进入 plan 模式
@@  const harness = createHarness({ extensions: [planMode, planReminder] });
@@  harness.state.mode = "plan";

  const exitPlanModeTool = {
    name: "exit_plan_mode",
    description: "提交改动方案并请求用户批准，批准后切换到 Build Mode",
    parameters: {
      type: "object",
      properties: { summary: { type: "string", description: "改动方案摘要" } },
      required: ["summary"],
    },
    async execute(args: { summary: string }) {
      // 4. 经 confirm() 批准才切到 Build Mode
@@      const ok = await confirm("批准这个改动方案吗？\\n" + args.summary);
@@      if (!ok) {
@@        return "用户拒绝了方案，保持在 Plan Mode，请根据反馈调整方案。";
@@      }
@@      harness.state.mode = "build";
@@      return "方案已批准，已切换到 Build Mode，可以开始修改文件。";
    },
  };

  const updatePlanTool = {
    name: "update_plan",
    description: "更新任务清单，同时最多一项处于 in_progress",
    parameters: {
      type: "object",
      properties: {
        items: {
          type: "array",
          items: {
            type: "object",
            properties: {
              step: { type: "string" },
              status: {
                type: "string",
                enum: ["pending", "in_progress", "completed"],
              },
            },
            required: ["step", "status"],
          },
        },
      },
      required: ["items"],
    },
    execute(args: { items: PlanItem[] }) {
      // 5. 限制同时最多一项 in_progress，再写入 harness.state.plan
@@      const active = args.items.filter((it) => it.status === "in_progress");
@@      if (active.length > 1) {
@@        throw new Error("同时只能有一项处于 in_progress 状态");
@@      }
@@      harness.state.plan = args.items.map((it) => ({
@@        step: it.step,
@@        status: it.status,
@@      }));
@@      const done = harness.state.plan.filter(
@@        (it: PlanItem) => it.status === "completed",
@@      ).length;
@@      return \`清单已更新（已完成 \${done}/\${harness.state.plan.length}）\`;
    },
  };

  return {
    harness,
    tools: [
      readTool,
      writeTool,
      editTool,
      bashTool,
      exitPlanModeTool,
      updatePlanTool,
    ],
  };
}

async function main() {
  const { harness, tools } = createPlanHarness();
  return agentLoop({
    tools,
    instructions: "你是 billing 项目的代码助手，回答简洁准确。",
    input: [
      {
        role: "user",
        content:
          "给 src/cart.js 补一个 cartSummary 导出（返回 { count, total }），并在 test/cart.test.js 补测试后跑 npm test；先只读探索并出方案，批准后再按清单执行。",
      },
    ],
    beforeToolCall: harness.beforeToolCall,
    transformContext: harness.transformContext,
  });
}
`,
    checks: [
      {
        label: 'Plan Mode 拦写放读，且 exit_plan_mode 拒绝时不切模式',
        test: async (ctx) => {
          ctx.course.setConfirm(false);
          const { harness, tools } = ctx.exp.createPlanHarness();
          ctx.expect(
            harness.state.mode === 'plan',
            `初始模式应为 plan，实际是：${JSON.stringify(harness.state.mode)}`,
          );
          const editV = await harness.beforeToolCall({
            toolName: 'edit',
            input: { path: 'src/cart.js', edits: [] },
          });
          ctx.expect(!!editV && editV.block === true, 'Plan Mode 下未拦截 edit。');
          const bashV = await harness.beforeToolCall({
            toolName: 'bash',
            input: { command: 'rm -rf tmp' },
          });
          ctx.expect(!!bashV && bashV.block === true, 'Plan Mode 下未拦截写操作 bash。');
          const readV = await harness.beforeToolCall({
            toolName: 'read',
            input: { path: 'src/cart.js' },
          });
          ctx.expect(!readV || !readV.block, 'Plan Mode 下误拦了 read。');

          const exitTool = tools.find((t: any) => t.name === 'exit_plan_mode');
          await exitTool.execute({ summary: '新增 cartSummary' });
          ctx.expect(ctx.course.confirms().length === 1, 'exit_plan_mode 没有调用 confirm()。');
          ctx.expect(harness.state.mode === 'plan', '用户拒绝后模式仍应为 plan。');
        },
      },
      {
        label: 'update_plan 拒绝多项 in_progress，未完成项通过尾部提醒注入',
        test: async (ctx) => {
          const { harness, tools } = ctx.exp.createPlanHarness();
          harness.state.mode = 'build';
          const updateTool = tools.find((t: any) => t.name === 'update_plan');
          let threw = false;
          try {
            updateTool.execute({
              items: [
                { step: '改代码', status: 'in_progress' },
                { step: '补测试', status: 'in_progress' },
              ],
            });
          } catch {
            threw = true;
          }
          ctx.expect(threw, '同时有两项 in_progress 时应该抛错。');
          updateTool.execute({
            items: [
              { step: '改代码', status: 'completed' },
              { step: '补测试', status: 'in_progress' },
            ],
          });
          const orig = [{ role: 'user', content: '继续' }];
          const next = await harness.transformContext(orig);
          ctx.expect(orig.length === 1, 'transformContext 不应修改原 input 数组。');
          const tail = String(next[next.length - 1]?.content ?? '');
          ctx.expect(
            next.length === 2 &&
              tail.includes('<system-reminder>') &&
              tail.includes('补测试') &&
              !tail.includes('改代码'),
            `尾部提醒应只包含未完成项，实际内容：${tail}`,
          );
        },
      },
      {
        label: '批准前不改代码：用户拒绝时文件保持原样',
        test: async (ctx) => {
          ctx.course.setConfirm(false);
          const before = String(ctx.course.read('src/cart.js'));
          await ctx.exp.main();
          const after = String(ctx.course.read('src/cart.js'));
          ctx.expect(ctx.course.confirms().length >= 1, '运行 main 时没有弹出确认框。');
          ctx.expect(after === before, '用户拒绝方案后，src/cart.js 被修改了。');
        },
      },
      {
        label: '批准后按清单完成修改和测试，全程工具列表不变',
        test: async (ctx) => {
          ctx.course.setConfirm(true);
          const result = await ctx.exp.main();
          const cartCode = String(ctx.course.read('src/cart.js'));
          const testCode = String(ctx.course.read('test/cart.test.js'));
          ctx.expect(
            cartCode.includes('cartSummary'),
            `批准后 src/cart.js 应新增 cartSummary，当前内容：\n${cartCode}`,
          );
          ctx.expect(
            testCode.includes('cartSummary'),
            `test/cart.test.js 漏掉了 cartSummary 测试，当前内容：\n${testCode}`,
          );
          const testRes = ctx.course.tests();
          ctx.expect(
            testRes.fail === 0 && testRes.pass >= 7,
            `应有至少 7 条测试全部通过，实际结果：\n${testRes.output}`,
          );

          const rounds = ctx.trace().filter((s: any) => s.kind === 'model');
          ctx.expect(rounds.length >= 6, `至少应有 6 轮模型请求，实际 ${rounds.length} 轮。`);
          const firstTools = JSON.stringify(rounds[0].request?.tools ?? []);
          for (let i = 1; i < rounds.length; i++) {
            ctx.expect(
              JSON.stringify(rounds[i].request?.tools ?? []) === firstTools,
              `第 ${i + 1} 轮发给模型的工具列表发生了变化。`,
            );
          }
          const callNames = rounds.flatMap((r: any) =>
            (r.response?.output ?? [])
              .filter((o: any) => o.type === 'function_call')
              .map((o: any) => o.name),
          );
          const readIdx = callNames.indexOf('read');
          const exitIdx = callNames.indexOf('exit_plan_mode');
          const editIdx = callNames.indexOf('edit');
          ctx.expect(
            readIdx >= 0 && exitIdx > readIdx && editIdx > exitIdx,
            `应先 read、再 exit_plan_mode、最后 edit，实际顺序：${callNames.join(' -> ')}`,
          );
          const finalState = rounds[rounds.length - 1].harnessState;
          ctx.expect(
            finalState?.mode === 'build' &&
              Array.isArray(finalState?.plan) &&
              finalState.plan.length === 3 &&
              finalState.plan.every((it: any) => it.status === 'completed'),
            `结束时应处于 build 模式且清单 3 项全部完成，实际：${JSON.stringify(finalState)}`,
          );
          const stored = (result?.input ?? []).filter((m: any) =>
            String(m?.content ?? '').includes('<system-reminder>'),
          );
          ctx.expect(
            stored.length === 0,
            `持久 input 里留下了 ${stored.length} 条提醒，应该为 0 条。`,
          );
        },
      },
    ],
    mistakes: [
      {
        name: '没把 planMode 挂进 extensions',
        replace: [
          'const harness = createHarness({ extensions: [planMode, planReminder] });',
          'const harness = createHarness({ extensions: [planReminder] });',
        ],
        fails: 'Plan Mode 拦写放读，且 exit_plan_mode 拒绝时不切模式',
      },
      {
        name: '没把 planReminder 挂进 extensions',
        replace: [
          'const harness = createHarness({ extensions: [planMode, planReminder] });',
          'const harness = createHarness({ extensions: [planMode] });',
        ],
        fails: 'update_plan 拒绝多项 in_progress，未完成项通过尾部提醒注入',
      },
      {
        name: 'exit_plan_mode 没等 confirm 就切模式',
        replace: [
          '      const ok = await confirm("批准这个改动方案吗？\\n" + args.summary);\n      if (!ok) {\n        return "用户拒绝了方案，保持在 Plan Mode，请根据反馈调整方案。";\n      }',
          '      const ok = true;',
        ],
        fails: 'Plan Mode 拦写放读，且 exit_plan_mode 拒绝时不切模式',
      },
    ],
  },
};
