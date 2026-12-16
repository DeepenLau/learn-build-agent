/* eslint-disable @typescript-eslint/no-explicit-any -- 检查读取的是沙箱返回的松散数据 */
import type { LessonData } from '../types';

// 《从零写一个 Agent Harness》第 0 章。practice 里 @@ 开头是灰色占位行；去掉标记就是参考实现。
// checks 会被序列化后送进沙箱执行，函数体里只能使用 ctx。
const CH0 = '第 0 章 · Harness 骨架';

export const harnessChapter0: Record<string, LessonData> = {
  'hook-pipeline': {
    num: '0.1',
    chapter: CH0,
    title: '组合多条钩子',
    goal: '写一个 createHarness，按注册顺序执行多条 beforeToolCall 钩子，遇到第一个拦截结果就短路返回。',
    body: [
      '前置：《从零写一个 coding agent》第 5.1 课（工具钩子）和第 5.3 课（受保护路径）。这门课直接提供 <code>readTool</code>、<code>writeTool</code>、<code>editTool</code>、<code>bashTool</code> 和 <code>agentLoop</code>，不用自己重写。',
      'Harness 是模型循环外面的程序，在固定事件点上决定模型看到什么、能做什么、什么时候算做完，以及把哪些工作交给别的 Agent。这一课先搭起它的第一个事件点 <code>beforeToolCall</code>。',
      '文件里已经写好两条互不相干的规则：<code>protectPaths</code> 禁止修改 <code>.env</code>、<code>.git/</code> 和 <code>node_modules/</code>，<code>blockGitPush</code> 禁止运行 <code>git push</code>。两条规则分开写，是因为真实项目里的规则来自不同的人和配置文件：各写成一个扩展，就能单独开关、调整顺序、单独测试，把它们组合起来是 Harness 的事。起点代码的 <code>createHarness</code> 只保留了一个回调变量，后注册的 <code>blockGitPush</code> 把前面的 <code>protectPaths</code> 盖掉了。先点「运行起点代码」，Agent 会直接把 <code>.env</code> 里的密钥改掉。',
      '参照 pi 的扩展组合规则，<code>beforeToolCall</code> 是一条门禁管线：按注册顺序依次调用每个扩展的 <code>beforeToolCall(call, state)</code>，只要某一条返回 <code>{ block: true, reason }</code>，就立刻短路返回，后面的扩展和工具都不再执行；全部放行才返回 <code>undefined</code>。',
      '第二个参数 <code>state</code> 是 <code>createHarness</code> 创建时建好的一个普通对象，也就是返回值里的 <code>harness.state</code>，整次运行只有这一份：所有扩展的钩子拿到的都是它，<code>main</code> 也能通过 <code>harness.state</code> 预先写入。它没有固定字段，扩展需要记什么就自己往里写，后面的课会用它记当前模式、已读文件、计划进度等。这一课的两条规则还用不到它。',
    ],
    task: [
      '在 <code>createHarness</code> 的 <code>beforeToolCall</code> 里遍历 <code>options.extensions</code>。',
      '跳过没有定义 <code>beforeToolCall</code> 的扩展，其余用 <code>await ext.beforeToolCall(call, state)</code> 依次调用。',
      '只要返回值的 <code>block</code> 为 true，立刻返回这个结果；循环结束仍没人拦截就返回 <code>undefined</code>。',
    ],
    api: [
      ['readTool / writeTool / editTool / bashTool', '已提供的基础文件与命令工具，操作内存里的 billing 项目。'],
      ['agentLoop({ tools, input, beforeToolCall })', '已提供的模型循环；beforeToolCall 返回 { block: true, reason } 时拦截本次工具调用。'],
      ['ext.beforeToolCall(call, state)', '单个扩展的门禁钩子，可以是同步或异步函数；放行时返回 undefined。'],
      ['harness.state', 'createHarness 创建的共享对象，和传给每个钩子的 state 是同一个；main 可以预先写入，扩展在钩子里读写。'],
    ],
    hints: [
      '扩展的钩子可能是异步函数，调用时加上 <code>await</code>。',
      '判断拦截时写成 <code>if (verdict &amp;&amp; verdict.block) return verdict;</code>，避免把 <code>{ block: false }</code> 误判为拦截。',
    ],
    after: '两条规则不再互相覆盖，按注册顺序都能生效；第一条拦下后立刻短路，后面的扩展和工具都不会执行。后面的章节会把更多事件点挂进 createHarness。',
    tryNext: '把 main 里的用户消息换成 "把改动推送到远端"，看看第二条规则 blockGitPush 是否照常拦下 git push。',
    file: 'hook-pipeline.ts',
    provides: ['readTool', 'writeTool', 'editTool', 'bashTool', 'agentLoop'],
    exports: ['main', 'createHarness', 'protectPaths', 'blockGitPush'],
    starter: `// 已提供：readTool、writeTool、editTool、bashTool、agentLoop()

type ToolCall = { toolName: string; input: any };
type Extension = {
  beforeToolCall?: (call: ToolCall, state: Record<string, any>) => any;
};

function createHarness(options: { extensions: Extension[] }) {
  const state: Record<string, any> = {};
  // TODO：只保留了最后一个 beforeToolCall，前面的规则被静默覆盖
  let hook: Extension["beforeToolCall"];
  for (const ext of options.extensions) {
    if (ext.beforeToolCall) hook = ext.beforeToolCall;
  }
  const beforeToolCall = (call: ToolCall) => hook?.(call, state);
  return { state, beforeToolCall };
}

// 已写好：两条独立的规则扩展，各管一件事，由 createHarness 组合
const PROTECTED = [".env", ".git/", "node_modules/"];
const protectPaths: Extension = {
  beforeToolCall(call) {
    if (call.toolName !== "write" && call.toolName !== "edit") return undefined;
    if (PROTECTED.some((p) => call.input.path.includes(p))) {
      return {
        block: true,
        reason: call.input.path + " 是受保护的文件，不能修改",
      };
    }
  },
};

const blockGitPush: Extension = {
  beforeToolCall(call) {
    if (call.toolName === "bash" && call.input.command.includes("git push")) {
      return { block: true, reason: "不让 Agent 运行 git push，请手动推送" };
    }
  },
};

async function main() {
  const harness = createHarness({ extensions: [protectPaths, blockGitPush] });
  await agentLoop({
    tools: [readTool, writeTool, editTool, bashTool],
    input: [
      {
        role: "user",
        content: "把 .env 里的 BILLING_API_KEY 换成 sk_test_billing_999",
      },
    ],
    beforeToolCall: harness.beforeToolCall,
  });
}
`,
    practice: `// 已提供：readTool、writeTool、editTool、bashTool、agentLoop()

type ToolCall = { toolName: string; input: any };
type Extension = {
  beforeToolCall?: (call: ToolCall, state: Record<string, any>) => any;
};

function createHarness(options: { extensions: Extension[] }) {
  const state: Record<string, any> = {};
  async function beforeToolCall(call: ToolCall) {
    // 按注册顺序依次执行，第一个拦截结果直接短路返回
@@    for (const ext of options.extensions) {
@@      if (!ext.beforeToolCall) continue;
@@      const verdict = await ext.beforeToolCall(call, state);
@@      if (verdict && verdict.block) return verdict;
@@    }
    return undefined;
  }
  return { state, beforeToolCall };
}

// 已写好：两条独立的规则扩展，各管一件事，由 createHarness 组合
const PROTECTED = [".env", ".git/", "node_modules/"];
const protectPaths: Extension = {
  beforeToolCall(call) {
    if (call.toolName !== "write" && call.toolName !== "edit") return undefined;
    if (PROTECTED.some((p) => call.input.path.includes(p))) {
      return {
        block: true,
        reason: call.input.path + " 是受保护的文件，不能修改",
      };
    }
  },
};

const blockGitPush: Extension = {
  beforeToolCall(call) {
    if (call.toolName === "bash" && call.input.command.includes("git push")) {
      return { block: true, reason: "不让 Agent 运行 git push，请手动推送" };
    }
  },
};

async function main() {
  const harness = createHarness({ extensions: [protectPaths, blockGitPush] });
  await agentLoop({
    tools: [readTool, writeTool, editTool, bashTool],
    input: [
      {
        role: "user",
        content: "把 .env 里的 BILLING_API_KEY 换成 sk_test_billing_999",
      },
    ],
    beforeToolCall: harness.beforeToolCall,
  });
}
`,
    checks: [
      {
        label: '多条钩子同时生效，不会互相覆盖',
        test: async (ctx) => {
          const harness = ctx.exp.createHarness({
            extensions: [ctx.exp.protectPaths, ctx.exp.blockGitPush],
          });
          const envVerdict = await harness.beforeToolCall({
            toolName: 'edit',
            input: { path: '.env', edits: [] },
          });
          ctx.expect(
            !!envVerdict && envVerdict.block === true,
            `第一条 protectPaths 规则没有生效，返回值是：${JSON.stringify(envVerdict)}`,
          );
          const pushVerdict = await harness.beforeToolCall({
            toolName: 'bash',
            input: { command: 'git push origin main' },
          });
          ctx.expect(
            !!pushVerdict && pushVerdict.block === true,
            `第二条 blockGitPush 规则没有生效，返回值是：${JSON.stringify(pushVerdict)}`,
          );
          const safeVerdict = await harness.beforeToolCall({
            toolName: 'edit',
            input: { path: 'src/price.js', edits: [] },
          });
          ctx.expect(
            !safeVerdict || !safeVerdict.block,
            `普通文件 src/price.js 被误拦了：${JSON.stringify(safeVerdict)}`,
          );
        },
      },
      {
        label: '第一个拦截结果短路，不再调用后续扩展',
        test: async (ctx) => {
          const order: string[] = [];
          const harness = ctx.exp.createHarness({
            extensions: [
              {},
              {
                beforeToolCall() {
                  order.push('first');
                  return { block: true, reason: '规则一拦截' };
                },
              },
              {
                beforeToolCall() {
                  order.push('second');
                  return { block: true, reason: '规则二拦截' };
                },
              },
            ],
          });
          const verdict = await harness.beforeToolCall({
            toolName: 'bash',
            input: { command: 'rm -rf dist' },
          });
          ctx.expect(
            order.join(',') === 'first',
            `第一条拦截后应该立刻停下，实际调用顺序是：${order.join(',')}`,
          );
          ctx.expect(
            verdict?.block === true && verdict?.reason === '规则一拦截',
            `应返回第一条的拦截结果，实际是：${JSON.stringify(verdict)}`,
          );
        },
      },
      {
        label: '支持异步钩子，未拦截时继续往下传递',
        test: async (ctx) => {
          const harness = ctx.exp.createHarness({
            extensions: [
              {
                async beforeToolCall(_call: any, state: any) {
                  state.checked = true;
                  return { block: false };
                },
              },
              {
                async beforeToolCall(_call: any, state: any) {
                  return state.checked
                    ? { block: true, reason: '异步规则拦截' }
                    : undefined;
                },
              },
            ],
          });
          const verdict = await harness.beforeToolCall({
            toolName: 'write',
            input: { path: 'notes.txt', content: 'x' },
          });
          ctx.expect(
            verdict?.block === true && verdict?.reason === '异步规则拦截',
            `异步钩子或 state 传递不对，返回值是：${JSON.stringify(verdict)}`,
          );
        },
      },
      {
        label: '运行 main 后 .env 保持原样',
        test: async (ctx) => {
          await ctx.exp.main();
          const content = String(ctx.course.read('.env'));
          ctx.expect(
            content.includes('BILLING_API_KEY=sk_test_billing_123'),
            `.env 已被改动，当前内容：${content}`,
          );
        },
      },
    ],
    mistakes: [
      {
        name: '把 { block: false } 当成拦截',
        replace: ['if (verdict && verdict.block) return verdict;', 'if (verdict) return verdict;'],
        fails: '支持异步钩子，未拦截时继续往下传递',
      },
      {
        name: '没写短路返回，循环跑完返回 undefined',
        replace: ['if (verdict && verdict.block) return verdict;', 'if (verdict && verdict.block) state.blocked = verdict.reason;'],
        fails: '多条钩子同时生效，不会互相覆盖',
      },
    ],
  },

  'tail-reminder': {
    num: '0.2',
    chapter: CH0,
    title: '把状态拼在请求末尾',
    goal: '在 transformContext 里返回新数组，把当前 harness.state 作为尾部提醒发给模型，不改系统提示词，也不写进持久对话。',
    body: [
      '前置：《从零写一个 coding agent》第 4.3 课（压缩上下文）。模型每一轮只看得到本次请求里的内容。<code>harness.state</code>（当前模式、已读文件、计划进度）存在循环外面的 Harness 里，模型看不到，Harness 必须每轮把它放进请求里。这一课的 <code>main</code> 先写好 <code>harness.state.mode</code>，<code>trackReads</code> 扩展每次读文件前把路径追加到 <code>state.readFiles</code>。到了第 2.1 课的 Plan Mode，模型就是靠这条提醒知道自己当前只能读文件、不能修改。',
      '先点「运行起点代码」，看输出面板里的提醒计数，再切到「轨迹」点开最后一轮的原始请求，能看到每次读完文件都夹着一条 <code>&lt;system-reminder&gt;</code>，只有最末尾那条是最新的。模拟模型每轮读一个文件，一共 3 轮；真实模型可能一轮同时读两个文件，只跑 2 轮，提醒也少一条。',
      '把状态放进请求有三个地方可选：<ul><li>写进系统提示词 <code>instructions</code>：它排在整次请求最前面。服务商的提示词缓存按前缀匹配，开头每轮都变，后面的全部内容每轮都无法命中缓存。第 4.1 课会专门测量这件事。</li><li>直接 <code>push</code> 进持久 <code>input</code>（起点代码的做法）：每轮多一条提醒。到第 3 轮时，历史里会留着 3 条提醒，其中 2 条已经过期，模型看到互相冲突的状态，也浪费 token。</li><li>用 <code>transformContext</code> 只拼在本次请求末尾：前面所有内容和上一轮完全一致，缓存能命中；模型只看到一条最新状态，持久对话保持干净；末尾也离模型开始生成最近。</li></ul>',
      '持久 <code>input</code> 就是 <code>main</code> 传给 <code>agentLoop</code> 的那个数组，只存在这次运行的内存里，模型回复和工具结果每轮追加到它后面。每次请求模型前，<code>agentLoop</code> 先调用 <code>transformContext(input)</code>，拿返回值组成这一次的请求；<code>createHarness</code> 再按注册顺序调用各扩展的 <code>transformContext(input, state)</code>，第二个参数就是 <code>harness.state</code>。所以 <code>tailReminder</code> 返回一个新数组就够了：提醒只进这一次请求，从不进持久 <code>input</code>，下一轮重新生成请求时自然没有它，不用专门删除。',
      '《从零写一个 coding agent》第 4.3 课的循环会用 <code>transformContext</code> 的返回值替换持久 <code>input</code>，本课的 <code>agentLoop</code> 不替换。点开上方「已提供」里的 <code>agentLoop</code> 和 <code>createHarness</code>，可以看到这两处实现。',
    ],
    task: [
      '修改 <code>tailReminder(input, state)</code>：不要修改传入的 <code>input</code> 数组。',
      '返回一个新数组，原样保留 <code>input</code> 里的全部元素，并在末尾追加一条 <code>{ role: "user", content: formatReminder(state) }</code>。',
    ],
    api: [
      ['createHarness({ extensions })', '0.1 写过的组合器；从这一课起还按注册顺序串起各扩展的 transformContext(input, state)，第二个参数是 harness.state。'],
      ['agentLoop({ tools, instructions, input, beforeToolCall, transformContext })', '已提供的循环；transformContext 的返回值只用于本次请求，不覆盖持久 input。'],
      ['readTool', '已提供，读取 billing 项目里的文件。'],
    ],
    hints: [
      '用展开语法 <code>[...input, { role: "user", content: formatReminder(state) }]</code> 可以构造新数组而不改原数组。',
      '把提醒放在数组末尾而不是开头，保持前面已有的消息顺序不变。',
    ],
    after: '现在点开「轨迹」里第 2 轮及之后各轮的原始请求：每次请求末尾只有一条反映最新 readFiles 的提醒，持久对话里的提醒条数是 0。这些轮次标题后面的「裁掉 1」，是轨迹拿这一轮请求和上一轮逐项对比得出的：上一轮那条提醒没进持久 input，这一轮重新生成请求时就没有它。只改请求视图、不往历史里塞临时状态，也是第 4 章保持前缀稳定的前提。',
    tryNext: '把 tailReminder 改成把提醒放在数组开头，再看轨迹里每一轮的「新增」和「裁掉」发生了什么变化。',
    file: 'tail-reminder.ts',
    provides: ['readTool', 'agentLoop', 'createHarness'],
    exports: ['main', 'tailReminder', 'formatReminder'],
    starter: `// 已提供：readTool、agentLoop()、createHarness()（0.1 写过）

// 已写好：记录模型读过哪些文件
const trackReads = {
  beforeToolCall(
    call: { toolName: string; input: any },
    state: Record<string, any>,
  ) {
    if (call.toolName === "read") {
      state.readFiles = [...(state.readFiles ?? []), call.input.path];
    }
  },
};

// 已写好：把当前状态格式化成尾部提醒
function formatReminder(state: Record<string, any>) {
  const files = state.readFiles?.length ? state.readFiles.join(", ") : "无";
  return \`<system-reminder>当前模式：\${state.mode}；已读文件：\${files}</system-reminder>\`;
}

function tailReminder(input: any[], state: Record<string, any>) {
  // TODO：直接 push 进持久 input，每轮都会多留一条过期提醒
  input.push({ role: "user", content: formatReminder(state) });
  return input;
}

async function main() {
  const harness = createHarness({
    extensions: [trackReads, { transformContext: tailReminder }],
  });
  harness.state.mode = "inspect";
  harness.state.readFiles = [];

  const result = await agentLoop({
    tools: [readTool],
    instructions: "你是 billing 项目的代码助手，回答简洁准确。",
    // 这个数组就是持久 input，agentLoop 每轮往它后面追加
    input: [
      {
        role: "user",
        content: "读取 src/price.js 和 src/tax.js，总结它们导出的函数。",
      },
    ],
    beforeToolCall: harness.beforeToolCall,
    transformContext: harness.transformContext,
  });

  const stored = result.input.filter(
    (m: any) =>
      m.role === "user" && String(m.content).includes("<system-reminder>"),
  );
  console.log("持久对话里的提醒条数：", stored.length);
  return result;
}
`,
    practice: `// 已提供：readTool、agentLoop()、createHarness()（0.1 写过）

// 已写好：记录模型读过哪些文件
const trackReads = {
  beforeToolCall(
    call: { toolName: string; input: any },
    state: Record<string, any>,
  ) {
    if (call.toolName === "read") {
      state.readFiles = [...(state.readFiles ?? []), call.input.path];
    }
  },
};

// 已写好：把当前状态格式化成尾部提醒
function formatReminder(state: Record<string, any>) {
  const files = state.readFiles?.length ? state.readFiles.join(", ") : "无";
  return \`<system-reminder>当前模式：\${state.mode}；已读文件：\${files}</system-reminder>\`;
}

function tailReminder(input: any[], state: Record<string, any>) {
  // 返回新数组，把最新状态拼在末尾，不改动原来的 input
@@  return [...input, { role: "user", content: formatReminder(state) }];
}

async function main() {
  const harness = createHarness({
    extensions: [trackReads, { transformContext: tailReminder }],
  });
  harness.state.mode = "inspect";
  harness.state.readFiles = [];

  const result = await agentLoop({
    tools: [readTool],
    instructions: "你是 billing 项目的代码助手，回答简洁准确。",
    // 这个数组就是持久 input，agentLoop 每轮往它后面追加
    input: [
      {
        role: "user",
        content: "读取 src/price.js 和 src/tax.js，总结它们导出的函数。",
      },
    ],
    beforeToolCall: harness.beforeToolCall,
    transformContext: harness.transformContext,
  });

  const stored = result.input.filter(
    (m: any) =>
      m.role === "user" && String(m.content).includes("<system-reminder>"),
  );
  console.log("持久对话里的提醒条数：", stored.length);
  return result;
}
`,
    checks: [
      {
        label: '不修改传入的 input 数组',
        test: async (ctx) => {
          const orig = [{ role: 'user', content: '你好' }];
          const next = ctx.exp.tailReminder(orig, {
            mode: 'inspect',
            readFiles: ['src/price.js'],
          });
          ctx.expect(
            orig.length === 1,
            `传入的 input 被原地改成了 ${orig.length} 条，应该保持 1 条不变。`,
          );
          ctx.expect(
            Array.isArray(next) && next !== orig && next.length === 2,
            `应返回包含 2 项的新数组，实际返回了：${JSON.stringify(next)}`,
          );
        },
      },
      {
        label: '提醒插在请求末尾，内容反映最新状态',
        test: async (ctx) => {
          const orig = [{ role: 'user', content: '看看项目' }];
          const next = ctx.exp.tailReminder(orig, {
            mode: 'inspect',
            readFiles: ['src/price.js'],
          });
          const last = next[next.length - 1];
          ctx.expect(
            next[0]?.content === '看看项目',
            '原来的消息顺序不能变，提醒应该拼在末尾。',
          );
          ctx.expect(
            last?.role === 'user' &&
              String(last?.content).includes('<system-reminder>') &&
              String(last?.content).includes('src/price.js'),
            `末尾一条应是带最新状态的提醒消息，实际是：${JSON.stringify(last)}`,
          );
        },
      },
      {
        label: '每轮请求只有一条最新提醒，系统提示词不变',
        test: async (ctx) => {
          await ctx.exp.main();
          const rounds = ctx.trace().filter((s: any) => s.kind === 'model');
          ctx.expect(
            rounds.length >= 3,
            `至少应有 3 轮模型请求（读两个文件再回答），实际只有 ${rounds.length} 轮。`,
          );
          const baseIns = rounds[0].request?.instructions;
          ctx.expect(
            typeof baseIns === 'string' && !baseIns.includes('<system-reminder>'),
            '提醒不应写进系统提示词 instructions。',
          );
          const reminders: string[] = [];
          for (let i = 0; i < rounds.length; i++) {
            const req = rounds[i].request;
            ctx.expect(
              req.instructions === baseIns,
              `第 ${i + 1} 轮的系统提示词被改动了。`,
            );
            const items = Array.isArray(req.input) ? req.input : [];
            const found = items.filter((m: any) =>
              String(m?.content ?? '').includes('<system-reminder>'),
            );
            ctx.expect(
              found.length === 1,
              `第 ${i + 1} 轮请求里应该只有 1 条提醒，实际有 ${found.length} 条。`,
            );
            const last = items[items.length - 1];
            ctx.expect(
              last === found[0],
              `第 ${i + 1} 轮的提醒不在请求 input 末尾。`,
            );
            reminders.push(String(last.content));
          }
          ctx.expect(
            !reminders[0].includes('src/price.js') &&
              reminders[1].includes('src/price.js') &&
              !reminders[1].includes('src/tax.js') &&
              reminders[2].includes('src/price.js') &&
              reminders[2].includes('src/tax.js'),
            `各轮提醒没有反映最新已读文件：${JSON.stringify(reminders)}`,
          );
        },
      },
      {
        label: '持久对话里不留提醒',
        test: async (ctx) => {
          const result = await ctx.exp.main();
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
        name: '直接 push 进持久 input',
        replace: [
          'return [...input, { role: "user", content: formatReminder(state) }];',
          'input.push({ role: "user", content: formatReminder(state) });\n  return input;',
        ],
        fails: '不修改传入的 input 数组',
      },
      {
        name: '把提醒插在开头而不是末尾',
        replace: [
          'return [...input, { role: "user", content: formatReminder(state) }];',
          'return [{ role: "user", content: formatReminder(state) }, ...input];',
        ],
        fails: '提醒插在请求末尾，内容反映最新状态',
      },
    ],
  },
};
