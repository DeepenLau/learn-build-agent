/* eslint-disable @typescript-eslint/no-explicit-any -- 检查读取的是沙箱返回的松散数据 */
import type { LessonData } from '../types';

// 《从零写一个 Agent Harness》第 4 章。practice 里 @@ 开头是灰色占位行；去掉标记就是参考实现。
// checks 会被序列化后送进沙箱执行，函数体里只能使用 ctx。
const CH4 = '第 4 章 · 上下文预算与前缀稳定';

export const harnessChapter4: Record<string, LessonData> = {
  'stable-prefix': {
    num: '4.1',
    chapter: CH4,
    title: '保持请求前缀稳定',
    goal: '把每轮变化的时间戳放到不改持久对话的尾部提醒里，保持 instructions 和 tools 列表不变，让相邻请求的相同前缀字节数逐轮增长。',
    body: [
      '前置：第 0.2 课（把状态拼在请求末尾）和第 2.1 课（Plan Mode：不改工具列表，在钩子里拦写）。',
      '模型服务商（如 OpenAI、Anthropic）的 Prompt Cache 按请求开头逐字节匹配：只要 <code>instructions</code>、<code>tools</code> 和前面已发过的 <code>input</code> 原封不动，前半段就能直接复用缓存。前面哪怕改了一个字节，它后面的内容都会重新计算。',
      '起点代码的 <code>runWithHarness</code> 里有三处问题：<ul><li>每轮把变化的时间戳拼进 <code>instructions</code>；</li><li>轮次之间用 <code>tools.pop()</code> 删掉工具，改动 <code>tools</code> 列表；</li><li>把提醒直接 <code>push</code> 进持久 <code>input</code>，让过期提醒留在对话历史里。</li></ul>先点「运行起点代码」，再切到「轨迹」或「Harness」页签看第 2 到 4 轮的相同前缀：每一轮都停在 94 字节（刚到系统提示词里时间戳之前），持久对话也被塞进了 4 条过期提醒。',
      '平台按固定顺序把每次请求的 <code>instructions</code>、<code>tools</code>、<code>input</code> 规范序列化，计算同一 Agent 相邻两次请求的 UTF-8 最长公共前缀字节数。这个数字只反映前缀稳不稳定，和真实服务商的缓存有三处不同：<ul><li>模拟模型没有真正的 KV Cache，这里算出的是确定性的字节对照结果；</li><li>教学小请求常低于服务商的起缓存门槛（例如 OpenAI 需要至少 1024 token 才触发自动缓存）；</li><li>不同服务商报告缓存命中的响应字段和计费规则各不相同，有的自动匹配，有的需要显式标记缓存断点。</li></ul>',
      '第 2.1 课的 Plan Mode 保持 <code>tools</code> 不变，靠钩子拦写；开源的 pi 在 <code>plan-mode</code> 扩展里走的是另一条路，切换模式时调用 <code>setActiveTools</code> 删掉写工具。因为 <code>tools</code> 排在 <code>input</code> 前面，每切换一次模式前缀就会断一次，切完后留在同一模式内再恢复稳定。像起点代码这样每轮删工具，前缀每轮都会断。',
    ],
    task: [
      '在 <code>stablePrefix.transformContext</code> 里调用 <code>nextTimestamp(state)</code>，不修改原 <code>input</code>，返回新数组并在末尾追加 <code>{ role: "user", content: buildReminder(ts, state.turn) }</code>。',
      '在 <code>runWithHarness</code> 里调用 <code>agentLoop</code>，把 <code>tools</code> 固定为 <code>[readTool, writeTool, editTool, bashTool]</code>，<code>instructions</code> 固定为 <code>BASE_INSTRUCTIONS</code>，并传入 <code>harness.transformContext</code>。',
    ],
    api: [
      ['readTool / writeTool / editTool / bashTool', '已提供的基础文件与命令工具；本课全程固定传入这四个，不在轮次之间增删。'],
      ['createHarness({ extensions })', '0.1 写过、0.2 扩展的组合器，维护 state 并链式运行 transformContext。'],
      ['agentLoop({ tools, instructions, input, transformContext })', '已提供的循环；transformContext 返回本次请求的 input 副本，不覆盖持久对话。'],
      ['nextTimestamp(state) / buildReminder(ts, turn)', '已写好：按轮次生成递增时间戳并格式化为 <system-reminder>。'],
    ],
    hints: [
      '用 <code>return [...input, { role: "user", content: buildReminder(ts, state.turn) }];</code> 返回新数组，不改持久 <code>input</code>，也不要把提醒插在开头。',
      '把 <code>BASE_INSTRUCTIONS</code> 直接传给 <code>instructions</code>，动态时间戳只放进尾部提醒。',
    ],
    after: '现在看「轨迹」和「Harness」页签：第 2、3、4 轮的相同前缀依次涨到 1803、2186、2940 字节，instructions 和 4 个工具全程不变，持久对话也缩回 8 条、没有残留提醒。下一课 4.2 处理把上下文撑爆的超大工具输出。',
    tryNext: '把 stablePrefix 改成每轮往第一条用户消息前面拼上时间戳，再运行看看相同前缀字节数会在哪一处停住不再增长。',
    harnessTab: true,
    realCap: 12,
    modelTip: {
      prefer: 'mock',
      why: '真实模型常在一轮里并行读完三个文件，只有两轮请求，不如模拟模型分四轮容易看出相同前缀逐轮增长。',
    },
    file: 'stable-prefix.ts',
    provides: [
      'readTool',
      'writeTool',
      'editTool',
      'bashTool',
      'agentLoop',
      'createHarness',
    ],
    exports: ['main', 'runWithHarness', 'buildReminder'],
    starter: `// 已提供：readTool、writeTool、editTool、bashTool、agentLoop()、createHarness()

const BASE_INSTRUCTIONS = "你是 billing 项目的代码助手，回答简洁准确。";

// 已写好：模拟每轮递增的时间戳，保证每次运行结果稳定
function nextTimestamp(state: Record<string, any>) {
  state.turn = (state.turn ?? 0) + 1;
  return "2026-12-14T10:00:" + String(state.turn).padStart(2, "0") + "Z";
}

function buildReminder(timestamp: string, turn: number) {
  return \`<system-reminder>当前时间：\${timestamp}；第 \${turn} 轮</system-reminder>\`;
}

async function runWithHarness(userPrompt: string) {
  const tools = [readTool, writeTool, editTool, bashTool];
  const loopOptions: any = {
    tools,
    instructions: BASE_INSTRUCTIONS,
    input: [{ role: "user", content: userPrompt }],
  };
  const unstablePrefix = {
    transformContext(input: any[], state: Record<string, any>) {
      const ts = nextTimestamp(state);
      // TODO：1. 每轮把时间戳写进 instructions，前缀从系统提示词就开始失效
      loopOptions.instructions = BASE_INSTRUCTIONS + "\\n当前时间：" + ts;
      // TODO：2. 轮次之间删掉工具，改动 tools 列表
      if (state.turn > 1 && loopOptions.tools.length > 1) {
        loopOptions.tools.pop();
      }
      // TODO：3. 直接 push 进持久 input，把旧提醒留在对话历史里
      input.push({ role: "user", content: buildReminder(ts, state.turn) });
      return input;
    },
  };
  const harness = createHarness({ extensions: [unstablePrefix] });
  loopOptions.transformContext = harness.transformContext;
  return agentLoop(loopOptions);
}

async function main() {
  const result = await runWithHarness(
    "依次读取 src/price.js、src/cart.js 和 src/tax.js，总结三个模块各自导出的函数。",
  );
  console.log("持久对话条数：", result.input.length);
  return result;
}
`,
    practice: `// 已提供：readTool、writeTool、editTool、bashTool、agentLoop()、createHarness()

const BASE_INSTRUCTIONS = "你是 billing 项目的代码助手，回答简洁准确。";

// 已写好：模拟每轮递增的时间戳，保证每次运行结果稳定
function nextTimestamp(state: Record<string, any>) {
  state.turn = (state.turn ?? 0) + 1;
  return "2026-12-14T10:00:" + String(state.turn).padStart(2, "0") + "Z";
}

function buildReminder(timestamp: string, turn: number) {
  return \`<system-reminder>当前时间：\${timestamp}；第 \${turn} 轮</system-reminder>\`;
}

const stablePrefix = {
  transformContext(input: any[], state: Record<string, any>) {
    // 把每轮变化的时间戳放进新数组末尾，不修改持久 input
@@    const ts = nextTimestamp(state);
@@    return [...input, { role: "user", content: buildReminder(ts, state.turn) }];
  },
};

async function runWithHarness(userPrompt: string) {
  const harness = createHarness({ extensions: [stablePrefix] });
  // 保持 instructions 和 tools 列表全程不变，再接入 transformContext
@@  return agentLoop({
@@    tools: [readTool, writeTool, editTool, bashTool],
@@    instructions: BASE_INSTRUCTIONS,
@@    input: [{ role: "user", content: userPrompt }],
@@    transformContext: harness.transformContext,
@@  });
}

async function main() {
  const result = await runWithHarness(
    "依次读取 src/price.js、src/cart.js 和 src/tax.js，总结三个模块各自导出的函数。",
  );
  console.log("持久对话条数：", result.input.length);
  return result;
}
`,
    checks: [
      {
        label: '系统提示词和工具列表在各轮之间保持不变',
        test: async (ctx) => {
          await ctx.exp.main();
          const rounds = ctx.trace().filter((s: any) => s.kind === 'model');
          ctx.expect(
            rounds.length >= 4,
            `至少应有 4 轮模型请求（依次读三个文件再总结），实际只有 ${rounds.length} 轮。`,
          );
          const baseIns = String(rounds[0].request?.instructions ?? '');
          ctx.expect(
            baseIns.length > 0 && !/\d{4}-\d{2}-\d{2}|\d{2}:\d{2}:\d{2}/.test(baseIns),
            `instructions 不应包含变化的时间戳，当前是：${baseIns}`,
          );
          const baseTools = JSON.stringify(rounds[0].request?.tools ?? []);
          const baseNames = (rounds[0].request?.tools ?? []).map((t: any) => t?.name);
          ctx.expect(
            ['read', 'write', 'edit', 'bash'].every((n) => baseNames.includes(n)),
            `工具列表应保留 read、write、edit、bash 四个工具，当前只有：${baseNames.join(', ')}`,
          );
          for (let i = 1; i < rounds.length; i++) {
            ctx.expect(
              String(rounds[i].request?.instructions ?? '') === baseIns,
              `第 ${i + 1} 轮的系统提示词被改动了。`,
            );
            ctx.expect(
              JSON.stringify(rounds[i].request?.tools ?? []) === baseTools,
              `第 ${i + 1} 轮的 tools 列表被改动了。`,
            );
          }
        },
      },
      {
        label: '动态时间戳放在每轮请求末尾，持久对话里不留提醒',
        test: async (ctx) => {
          const result = await ctx.exp.main();
          const rounds = ctx.trace().filter((s: any) => s.kind === 'model');
          ctx.expect(rounds.length >= 4, `至少应有 4 轮模型请求，实际只有 ${rounds.length} 轮。`);
          const seen = new Set<string>();
          for (let i = 0; i < rounds.length; i++) {
            const items = Array.isArray(rounds[i].request?.input) ? rounds[i].request.input : [];
            const reminders = items.filter((m: any) =>
              String(m?.content ?? '').includes('<system-reminder>'),
            );
            ctx.expect(
              reminders.length === 1,
              `第 ${i + 1} 轮请求里应该只有 1 条提醒，实际有 ${reminders.length} 条。`,
            );
            const last = items[items.length - 1];
            ctx.expect(
              last === reminders[0],
              `第 ${i + 1} 轮的提醒不在请求 input 末尾。`,
            );
            const text = String(last?.content ?? '');
            ctx.expect(
              /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z/.test(text),
              `第 ${i + 1} 轮尾部提醒里没有动态时间戳：${text}`,
            );
            seen.add(text);
          }
          ctx.expect(
            seen.size === rounds.length,
            `各轮尾部提醒的时间戳应该随轮次递增，实际只有 ${seen.size} 个不同值。`,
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
      {
        label: '相邻请求的相同前缀字节数逐轮增长',
        test: async (ctx) => {
          await ctx.exp.main();
          const rounds = ctx.trace().filter((s: any) => s.kind === 'model');
          ctx.expect(rounds.length >= 4, `至少应有 4 轮模型请求，实际只有 ${rounds.length} 轮。`);
          ctx.expect(
            rounds[0].sharedPrefixBytes === undefined,
            '第 1 轮没有上一条请求，sharedPrefixBytes 应为 undefined。',
          );
          const prefixes: number[] = [];
          for (let i = 1; i < rounds.length; i++) {
            const measured = rounds[i].sharedPrefixBytes;
            const recomputed = ctx.course.sharedPrefixBytes(
              rounds[i - 1].request,
              rounds[i].request,
            );
            ctx.expect(
              typeof measured === 'number' && measured === recomputed,
              `第 ${i + 1} 轮的 sharedPrefixBytes 异常：step=${measured}, recomputed=${recomputed}`,
            );
            prefixes.push(measured);
          }
          const insOnly = ctx.course.sharedPrefixBytes(
            { instructions: rounds[0].request?.instructions, tools: [], input: [] },
            { instructions: rounds[0].request?.instructions, tools: [], input: [] },
          );
          ctx.expect(
            prefixes[0] > insOnly,
            `第 2 轮的相同前缀只有 ${prefixes[0]} 字节，没有覆盖 tools 和已有对话。`,
          );
          for (let i = 1; i < prefixes.length; i++) {
            ctx.expect(
              prefixes[i] > prefixes[i - 1],
              `相同前缀字节数没有逐轮增长：${prefixes.join(' -> ')}`,
            );
          }
        },
      },
      {
        label: '换一个任务运行同样保持前缀逐轮增长',
        test: async (ctx) => {
          const result = await ctx.exp.runWithHarness(
            '读取 src/price.js 和 src/tax.js，总结它们导出的函数。',
          );
          const rounds = ctx.trace().filter((s: any) => s.kind === 'model');
          ctx.expect(
            rounds.length >= 3,
            `该任务至少应有 3 轮模型请求，实际只有 ${rounds.length} 轮。`,
          );
          const p2 = rounds[1].sharedPrefixBytes;
          const p3 = rounds[2].sharedPrefixBytes;
          ctx.expect(
            typeof p2 === 'number' && typeof p3 === 'number' && p3 > p2,
            `换一个任务后相同前缀没有增长：${p2} -> ${p3}`,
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
        name: '只传了 readTool，漏掉其余工具',
        replace: [
          'tools: [readTool, writeTool, editTool, bashTool],',
          'tools: [readTool],',
        ],
        fails: '系统提示词和工具列表在各轮之间保持不变',
      },
      {
        name: '把提醒插在 input 开头而不是末尾',
        replace: [
          'return [...input, { role: "user", content: buildReminder(ts, state.turn) }];',
          'return [{ role: "user", content: buildReminder(ts, state.turn) }, ...input];',
        ],
        fails: '动态时间戳放在每轮请求末尾，持久对话里不留提醒',
      },
      {
        name: '直接 push 进持久 input',
        replace: [
          'return [...input, { role: "user", content: buildReminder(ts, state.turn) }];',
          'input.push({ role: "user", content: buildReminder(ts, state.turn) });\n    return input;',
        ],
        fails: '动态时间戳放在每轮请求末尾，持久对话里不留提醒',
      },
      {
        name: '每轮改写第一条用户消息，破坏前面已发过的 input',
        replace: [
          'return [...input, { role: "user", content: buildReminder(ts, state.turn) }];',
          'const copy = input.map((m, i) =>\n      i === 0 ? { ...m, content: ts + " " + m.content } : m,\n    );\n    return [...copy, { role: "user", content: buildReminder(ts, state.turn) }];',
        ],
        fails: '相邻请求的相同前缀字节数逐轮增长',
      },
    ],
  },

  'spill-to-tmp': {
    num: '4.2',
    chapter: CH4,
    title: '超大工具输出落盘到 /tmp',
    goal: '在 afterToolCall 里统一拦截所有工具的超大输出：完整内容写入 /tmp 文件，只把结尾片段和文件路径交回模型。',
    body: [
      '前置：第 1.1 课（<code>afterToolCall</code> 改写工具输出）与第 4.1 课（保持请求前缀稳定）。从这一课起，<code>billing</code> 项目新增了一份 200 行的对账日志 <code>logs/billing.log</code>。',
      '起点代码里有一个模拟外部接口的 <code>export_logs</code> 工具，直接返回整份日志（超过 15,000 字符、约 3,900 token）。<code>spillLargeOutput.afterToolCall</code> 什么都没做，第 2 轮请求一发出去就超过了模拟模型 3,000 token 的上下文上限，直接报 400。点「运行起点代码」，在输出面板和「轨迹」里可以看到这次超限。',
      '用真实模型运行时，两百行日志不会触发 400，只是整段输出会原样占掉大量上下文，后面每一轮请求都要反复带着它。',
      '在《从零写一个 coding agent》第 3.2 课里，我们只在 <code>bash</code> 工具内部截断了命令输出。放到真实 Harness 里，除了 <code>bash</code>，还有 <code>grep</code>、业务工具和外部 MCP 工具，不能指望每个工具都自己截断。把规则放进 <code>afterToolCall</code>，所有工具的输出都会走同一道兜底：<ul><li>长度不超过 <code>MAX_CHARS</code>（1500）原样放行；</li><li>超过上限就把完整输出写入 <code>/tmp/&lt;toolName&gt;-&lt;n&gt;.log</code>，只把最后 <code>TAIL_CHARS</code>（600）个字符和文件路径返回给模型。</li></ul>报错和汇总大多在输出末尾，所以只留结尾；完整内容落盘到 <code>/tmp</code> 后，模型需要开头细节时还能用 <code>read</code> 按 <code>offset</code> 取回来。',
    ],
    task: [
      '在 <code>spillLargeOutput.afterToolCall</code> 里先判断 <code>event.output.length &lt;= MAX_CHARS</code>，没超限直接返回 <code>undefined</code>。',
      '超限时确保 <code>/tmp</code> 目录存在，递增 <code>state.spillCount</code>，把完整 <code>event.output</code> 写到 <code>/tmp/${event.toolName}-${state.spillCount}.log</code>。',
      '取出最后 <code>TAIL_CHARS</code> 个字符，在后面附上总字符数、文件路径和用 <code>read</code> 分段查看的提示，作为 <code>{ output }</code> 返回。',
    ],
    api: [
      ['fs.mkdirSync("/tmp", { recursive: true }) / fs.writeFileSync(p, data)', '确保临时目录存在并写入完整输出。'],
      ['readTool', '已提供的基础读文件工具，支持读取 /tmp/... 绝对路径和 offset / limit 分段。'],
      ['exportLogsTool', '已写好：读取整份 logs/billing.log 且自身不做截断，用来模拟外部或 MCP 工具。'],
      ['createHarness({ extensions }) / agentLoop({ ..., afterToolCall })', '已提供：afterToolCall 返回的 { output } 会替换写进对话的工具结果。'],
    ],
    hints: [
      '用 <code>event.output.slice(-TAIL_CHARS)</code> 取结尾片段，传入正数会切到开头。',
      '文件名带上递增的 <code>state.spillCount</code>，避免同一次运行里多次落盘互相覆盖。',
    ],
    after: '再看「轨迹」：第 1 轮 export_logs 返回的一万五千多字符被压成几百字结尾加路径，第 2 轮模型看到路径后调用 read 读取 /tmp/export_logs-1.log 的前 10 行，第 3 轮同时答出了结尾的重复扣款报错和开头的发票号与交易号。下一课 4.3 处理多轮累积下来的旧工具输出。',
    tryNext: '把 MAX_CHARS 调小到 300 再运行一次，看看 readTool 的输出超过阈值时是不是也会自动落盘。',
    realCap: 10,
    modelTip: {
      prefer: 'mock',
      why: '真实模型的上下文窗口更大，200 行日志不会报 400 超限；用模拟模型才能稳定看到超限和落盘回读。',
    },
    file: 'spill-to-tmp.ts',
    provides: ['fs', 'path', 'readTool', 'agentLoop', 'createHarness'],
    exports: ['main', 'spillLargeOutput'],
    starter: `import fs from "node:fs";
import path from "node:path";

// 已提供：readTool、agentLoop()、createHarness()

const MAX_CHARS = 1500;
const TAIL_CHARS = 600;

// 已写好：模拟未做截断的外部对账日志工具
const exportLogsTool = {
  name: "export_logs",
  description: "导出最近一次计费对账的完整日志",
  parameters: { type: "object", properties: {}, required: [] },
  execute() {
    return fs.readFileSync(path.resolve("logs/billing.log"), "utf8");
  },
};

const spillLargeOutput = {
  afterToolCall(
    _event: { toolName: string; output: string },
    _state: Record<string, any>,
  ) {
    // TODO：超大工具输出原样返回，一次调用就把上下文撑爆
    return undefined;
  },
};

async function main() {
  const harness = createHarness({ extensions: [spillLargeOutput] });
  const result = await agentLoop({
    tools: [readTool, exportLogsTool],
    instructions: "你是 billing 项目的代码助手，回答简洁准确。",
    input: [
      {
        role: "user",
        content:
          "导出最近一次对账日志，说明结尾的报错原因，并查出日志开头记录的重复扣款发票号和交易号。",
      },
    ],
    afterToolCall: harness.afterToolCall,
  });
  console.log("落盘次数：", harness.state.spillCount ?? 0);
  return { result, state: harness.state };
}
`,
    practice: `import fs from "node:fs";
import path from "node:path";

// 已提供：readTool、agentLoop()、createHarness()

const MAX_CHARS = 1500;
const TAIL_CHARS = 600;

// 已写好：模拟未做截断的外部对账日志工具
const exportLogsTool = {
  name: "export_logs",
  description: "导出最近一次计费对账的完整日志",
  parameters: { type: "object", properties: {}, required: [] },
  execute() {
    return fs.readFileSync(path.resolve("logs/billing.log"), "utf8");
  },
};

const spillLargeOutput = {
  afterToolCall(
    event: { toolName: string; output: string },
    state: Record<string, any>,
  ) {
    // 任意工具输出超过 MAX_CHARS 时落盘到 /tmp，只返回结尾片段和路径
@@    if (event.output.length <= MAX_CHARS) return undefined;
@@    fs.mkdirSync("/tmp", { recursive: true });
@@    state.spillCount = (state.spillCount ?? 0) + 1;
@@    const filePath = \`/tmp/\${event.toolName}-\${state.spillCount}.log\`;
@@    fs.writeFileSync(filePath, event.output);
@@    const tail = event.output.slice(-TAIL_CHARS);
@@    return {
@@      output:
@@        tail +
@@        "\\n\\n" +
@@        \`[输出过长，共 \${event.output.length} 字符，完整内容已保存到 \${filePath}，可用 read 工具分段查看]\`,
@@    };
  },
};

async function main() {
  const harness = createHarness({ extensions: [spillLargeOutput] });
  const result = await agentLoop({
    tools: [readTool, exportLogsTool],
    instructions: "你是 billing 项目的代码助手，回答简洁准确。",
    input: [
      {
        role: "user",
        content:
          "导出最近一次对账日志，说明结尾的报错原因，并查出日志开头记录的重复扣款发票号和交易号。",
      },
    ],
    afterToolCall: harness.afterToolCall,
  });
  console.log("落盘次数：", harness.state.spillCount ?? 0);
  return { result, state: harness.state };
}
`,
    checks: [
      {
        label: '短输出原样放行，不写入 /tmp',
        test: async (ctx) => {
          const state: Record<string, any> = {};
          const patch = await ctx.exp.spillLargeOutput.afterToolCall(
            { toolName: 'bash', output: 'all tests passed' },
            state,
          );
          ctx.expect(
            patch === undefined || patch.output === 'all tests passed',
            `短输出应该原样放行，实际返回：${JSON.stringify(patch)}`,
          );
          ctx.expect(
            !state.spillCount && !ctx.course.exists('/tmp/bash-1.log'),
            '短输出不应触发落盘写入 /tmp。',
          );
        },
      },
      {
        label: '任意工具的超大输出都落盘到 /tmp，只返回路径和结尾片段',
        test: async (ctx) => {
          const state: Record<string, any> = {};
          const big1 = 'HEAD-ALPHA\n' + 'a'.repeat(2200) + '\nTAIL-ALPHA';
          const big2 = 'HEAD-BETA\n' + 'b'.repeat(2200) + '\nTAIL-BETA';
          const p1 = await ctx.exp.spillLargeOutput.afterToolCall(
            { toolName: 'grep', output: big1 },
            state,
          );
          const p2 = await ctx.exp.spillLargeOutput.afterToolCall(
            { toolName: 'custom_mcp', output: big2 },
            state,
          );
          ctx.expect(
            p1 && typeof p1.output === 'string' && p2 && typeof p2.output === 'string',
            `对 grep 和 custom_mcp 的超长输出都应返回 { output }，实际：p1=${JSON.stringify(p1)}, p2=${JSON.stringify(p2)}`,
          );
          const m1 = p1.output.match(/\/tmp\/[A-Za-z0-9._-]*[A-Za-z0-9_-]/);
          const m2 = p2.output.match(/\/tmp\/[A-Za-z0-9._-]*[A-Za-z0-9_-]/);
          ctx.expect(
            !!m1 && !!m2 && m1[0] !== m2[0],
            `两次落盘应返回不同的 /tmp 文件路径，实际：p1=${p1.output.slice(-120)}, p2=${p2.output.slice(-120)}`,
          );
          ctx.expect(
            p1.output.length < 1500 && p1.output.includes('TAIL-ALPHA') && !p1.output.includes('HEAD-ALPHA'),
            `截断输出应保留结尾片段并去掉开头，实际长度 ${p1.output.length}：${p1.output.slice(0, 120)}`,
          );
          ctx.expect(
            ctx.course.read(m1[0]) === big1 && ctx.course.read(m2[0]) === big2,
            `落盘文件内容与原始完整输出不一致：${m1[0]} / ${m2[0]}`,
          );
        },
      },
      {
        label: '运行 main 不再超限，Agent 从 /tmp 文件读回开头记录并答出报错和发票号',
        test: async (ctx) => {
          const out = await ctx.exp.main();
          const rounds = ctx.trace().filter((s: any) => s.kind === 'model');
          ctx.expect(
            rounds.length >= 3,
            `至少应有 3 轮模型请求（导出日志、读 /tmp 开头、总结回答），实际只有 ${rounds.length} 轮。`,
          );
          const r2Input = Array.isArray(rounds[1].request?.input) ? rounds[1].request.input : [];
          const expOut = r2Input.find((it: any) => it?.type === 'function_call_output');
          const expText = String(expOut?.output ?? '');
          const tmpMatch = expText.match(/\/tmp\/[A-Za-z0-9._-]*[A-Za-z0-9_-]/);
          ctx.expect(
            expText.length < 1500 && !!tmpMatch,
            `传给模型的 export_logs 结果应已截断并带 /tmp 路径，实际长度 ${expText.length}`,
          );
          const readCalls = rounds
            .flatMap((r: any) => (r.response?.output ?? []).filter((o: any) => o.type === 'function_call' && o.name === 'read'))
            .map((c: any) => JSON.parse(c.arguments || '{}').path);
          ctx.expect(
            readCalls.includes(tmpMatch![0]),
            `Agent 没有用 read 读取落盘文件 ${tmpMatch![0]}，实际 read 路径：${JSON.stringify(readCalls)}`,
          );
          const reply = String(rounds[rounds.length - 1].response?.output_text ?? '');
          ctx.expect(
            reply.includes('INV-202612-0088') && reply.includes('tx_9941'),
            `最终回答缺少日志开头记录的发票号或交易号：${reply}`,
          );
          ctx.expect(
            Number(out?.state?.spillCount) >= 1,
            `state.spillCount 应至少为 1，实际是：${JSON.stringify(out?.state?.spillCount)}`,
          );
        },
      },
    ],
    mistakes: [
      {
        name: '只处理 bash 工具，漏掉其他工具',
        replace: [
          'if (event.output.length <= MAX_CHARS) return undefined;',
          'if (event.toolName !== "bash" || event.output.length <= MAX_CHARS)\n      return undefined;',
        ],
        fails: '任意工具的超大输出都落盘到 /tmp，只返回路径和结尾片段',
      },
      {
        name: '只截断返回，忘了把完整内容写入 /tmp',
        replace: ['fs.writeFileSync(filePath, event.output);', '// 忘了写入磁盘'],
        fails: '任意工具的超大输出都落盘到 /tmp，只返回路径和结尾片段',
      },
      {
        name: '保留了开头而不是结尾片段',
        replace: [
          'const tail = event.output.slice(-TAIL_CHARS);',
          'const tail = event.output.slice(0, TAIL_CHARS);',
        ],
        fails: '任意工具的超大输出都落盘到 /tmp，只返回路径和结尾片段',
      },
      {
        name: '每次落盘都写进同一个固定文件名，后一次覆盖前一次',
        replace: [
          'const filePath = `/tmp/${event.toolName}-${state.spillCount}.log`;',
          'const filePath = "/tmp/output.log";',
        ],
        fails: '任意工具的超大输出都落盘到 /tmp，只返回路径和结尾片段',
      },
    ],
  },

  'batch-prune': {
    num: '4.3',
    chapter: CH4,
    title: '攒到阈值再批量裁剪旧输出',
    goal: '把每轮都裁旧工具输出，改成攒到阈值再批量裁掉一批，用 harness.state 记住裁到了哪里，让请求前缀整次运行只断一次。',
    body: [
      '前置：第 4.1 课（保持请求前缀稳定）与第 4.2 课（超大工具输出落盘）。Agent 连续读完几段日志后，旧的工具输出会一直留在每轮请求里，越积越多。',
      '删掉旧输出能省 token，但删除就要改写已经发过的内容，第 4.1 课保住的缓存前缀会从改动处断开。每轮都删，就每轮都断。',
      '起点代码的 <code>batchPrune</code> 就是每轮都删：只留最新一条，其余换成占位文本。先点「运行起点代码」，输出面板显示裁剪了 5 次。再切到「Harness」页签看相同前缀字节数，也就是这一轮请求和上一轮开头完全相同的部分：每轮新增约 1400 字节日志，相同前缀却只涨 200 多字节，因为上一轮刚发出的日志这一轮就被换掉了。',
      '改法是攒到阈值再一次裁完。请求估算没超过 <code>PRUNE_THRESHOLD</code>（1550 token）时不动旧输出；超过时，一次把最新一条之前的旧输出全部换掉。前缀只在这一轮断一次，下一轮就能复用裁剪后的整段请求。OpenCode 的 <code>SessionCompaction.prune</code> 也会这样把旧的 <code>function_call_output</code> 换成占位文本。',
      '<code>transformContext</code> 不改持久 <code>input</code>，下一轮拿到的仍是原文，所以要把裁到的位置记在 <code>state.prunedUntil</code> 里，这个位置叫水位线：下标小于它的工具输出都换成占位文本。每轮先按水位线生成请求视图 <code>view</code>，再用 <code>view</code> 判断有没有超阈值。注意要估算 <code>view</code>，不能估算 <code>input</code>：<code>input</code> 从没被裁过，拿它估算会让每轮都超阈值，又回到每轮都断的老问题。',
      '裁剪的前提是模型已经用完了旧输出。本课的任务是找出出现 ERROR 的那一段，前面没报错的段落读完就用不上了；要是任务需要同时对照所有段落，裁掉之后模型只能反复重读，反而更费。',
      '裁剪只换掉工具输出，前面的工具调用（工具名和参数）还留在请求里。模型之后需要旧内容时，可以按原参数再调一次工具，新结果追加在末尾，不影响已经稳定的前缀。前提是被裁的输出能便宜地重新拿到，<code>read</code>、<code>grep</code> 这类只读工具都满足；外部接口这类不能重放的工具，应该排除在裁剪之外，或者像第 4.2 课那样先落盘，在占位文本里留下文件路径。',
    ],
    task: [
      '在 <code>batchPrune.transformContext</code> 里读取已有水位线 <code>let watermark = state.prunedUntil ?? 0</code>，用 <code>applyWatermark(input, watermark)</code> 构造当前请求视图 <code>view</code>。',
      '判断 <code>estimateTokens(view) &lt;= PRUNE_THRESHOLD</code>，没超限时直接返回 <code>view</code>，不改水位线。',
      '超过阈值时收集所有 <code>function_call_output</code> 的下标；不多于 <code>KEEP_RECENT</code> 条就直接返回 <code>view</code>，否则把水位线推进到倒数第 <code>KEEP_RECENT</code> 条的下标，写回 <code>state.prunedUntil</code>、把 <code>state.pruneCount</code> 加 1，再返回 <code>applyWatermark(input, watermark)</code>。',
    ],
    api: [
      ['estimateTokens(items)', '已写好：按 JSON 字符串长度除以 4 向上取整，粗略估算视图的 token 数。'],
      ['applyWatermark(input, prunedUntil)', '已写好：返回新数组，把下标小于 prunedUntil 的 function_call_output 替换成占位文本，不修改原 input。'],
      ['createHarness({ extensions }) / agentLoop({ ..., transformContext })', '已提供：transformContext 返回本次请求的视图，持久 input 保持完整；Harness 页签会展示每轮的相同前缀字节数。'],
    ],
    hints: [
      '倒数第 <code>KEEP_RECENT</code> 条工具输出的下标是 <code>outIndices[outIndices.length - KEEP_RECENT]</code>，把它设为新的 <code>watermark</code>，下标小于它的旧输出都会被替换，最后 <code>KEEP_RECENT</code> 条保持原样。',
      '一定要对 <code>view</code> 调用 <code>estimateTokens(view)</code>，不要写 <code>estimateTokens(input)</code>。',
    ],
    after: '打开「Harness」页签对照每轮相同前缀：第 2～5 轮从 690 涨到 5125 字节，第 6 轮达到阈值触发一次批量裁剪，相同前缀降到 856 字节；第 7 轮水位线不动，直接复用第 6 轮裁剪后的整段请求，相同前缀立刻回到 3071 字节。输出面板里的裁剪次数也从 5 次降到 1 次。下一课 4.4 看真正触发摘要压缩后怎么保住工作状态。',
    tryNext: '把 PRUNE_THRESHOLD 改小到 800 再运行一次，观察「Harness」页签里前缀中断的次数怎样随着阈值变小而增加。',
    harnessTab: true,
    realCap: 16,
    modelTip: {
      prefer: 'mock',
      why: '真实模型常在一轮里并行读完多段日志，轮次太少看不出逐轮裁剪与批量裁剪的前缀差异。',
    },
    file: 'batch-prune.ts',
    provides: ['readTool', 'agentLoop', 'createHarness'],
    exports: ['main', 'batchPrune', 'applyWatermark', 'estimateTokens'],
    starter: `// 已提供：readTool、agentLoop()、createHarness()

const PRUNE_THRESHOLD = 1550;
const KEEP_RECENT = 1;
const PRUNED_TEXT = "[旧工具输出已裁剪]";

// 已写好：粗略估算当前请求视图的 token 数
const estimateTokens = (items: any[]) =>
  Math.ceil(JSON.stringify(items).length / 4);

// 已写好：按水位线把更早的工具输出替换成占位文本，不修改原 input
function applyWatermark(input: any[], prunedUntil: number) {
  return input.map((item, idx) =>
    idx < prunedUntil && item?.type === "function_call_output"
      ? { ...item, output: PRUNED_TEXT }
      : item,
  );
}

const batchPrune = {
  transformContext(input: any[], state: Record<string, any>) {
    // TODO：每轮都立刻裁掉最新 KEEP_RECENT 条之外的旧输出，导致每轮前缀都中断
    const outIndices: number[] = [];
    input.forEach((item, idx) => {
      if (item?.type === "function_call_output") outIndices.push(idx);
    });
    if (outIndices.length <= KEEP_RECENT) return input;
    const cut = outIndices[outIndices.length - KEEP_RECENT];
    state.prunedUntil = cut;
    state.pruneCount = (state.pruneCount ?? 0) + 1;
    return applyWatermark(input, cut);
  },
};

async function main() {
  const harness = createHarness({ extensions: [batchPrune] });
  const result = await agentLoop({
    tools: [readTool],
    instructions: "你是 billing 项目的代码助手，回答简洁准确。",
    input: [
      {
        role: "user",
        content:
          "依次分段读取 logs/billing.log 的第 1、31、61、91、121、187 行开始的各 14 行，每次只读一段；读到出现 ERROR 的那一段就停下，报告它的批次号和失败数。",
      },
    ],
    transformContext: harness.transformContext,
  });
  console.log("批量裁剪次数：", harness.state.pruneCount ?? 0);
  console.log("最终水位线：", harness.state.prunedUntil ?? 0);
  return { result, state: harness.state };
}
`,
    practice: `// 已提供：readTool、agentLoop()、createHarness()

const PRUNE_THRESHOLD = 1550;
const KEEP_RECENT = 1;
const PRUNED_TEXT = "[旧工具输出已裁剪]";

// 已写好：粗略估算当前请求视图的 token 数
const estimateTokens = (items: any[]) =>
  Math.ceil(JSON.stringify(items).length / 4);

// 已写好：按水位线把更早的工具输出替换成占位文本，不修改原 input
function applyWatermark(input: any[], prunedUntil: number) {
  return input.map((item, idx) =>
    idx < prunedUntil && item?.type === "function_call_output"
      ? { ...item, output: PRUNED_TEXT }
      : item,
  );
}

const batchPrune = {
  transformContext(input: any[], state: Record<string, any>) {
    // 先按已有水位线生成视图；只有视图超过阈值时才批量推进水位线
@@    let watermark = state.prunedUntil ?? 0;
@@    const view = applyWatermark(input, watermark);
@@    if (estimateTokens(view) <= PRUNE_THRESHOLD) return view;
@@    const outIndices: number[] = [];
@@    input.forEach((item, idx) => {
@@      if (item?.type === "function_call_output") outIndices.push(idx);
@@    });
@@    if (outIndices.length <= KEEP_RECENT) return view;
@@    watermark = outIndices[outIndices.length - KEEP_RECENT];
@@    state.prunedUntil = watermark;
@@    state.pruneCount = (state.pruneCount ?? 0) + 1;
@@    return applyWatermark(input, watermark);
  },
};

async function main() {
  const harness = createHarness({ extensions: [batchPrune] });
  const result = await agentLoop({
    tools: [readTool],
    instructions: "你是 billing 项目的代码助手，回答简洁准确。",
    input: [
      {
        role: "user",
        content:
          "依次分段读取 logs/billing.log 的第 1、31、61、91、121、187 行开始的各 14 行，每次只读一段；读到出现 ERROR 的那一段就停下，报告它的批次号和失败数。",
      },
    ],
    transformContext: harness.transformContext,
  });
  console.log("批量裁剪次数：", harness.state.pruneCount ?? 0);
  console.log("最终水位线：", harness.state.prunedUntil ?? 0);
  return { result, state: harness.state };
}
`,
    checks: [
      {
        label: '未超阈值时不裁剪、不移动水位线；超阈值时批量裁剪并保留最新工具输出',
        test: async (ctx) => {
          const state: Record<string, any> = {};
          const shortInput = [
            { role: 'user', content: '查日志' },
            { type: 'function_call', call_id: 'c1', name: 'read', arguments: '{}' },
            { type: 'function_call_output', call_id: 'c1', output: 'line-1' },
            { type: 'function_call', call_id: 'c2', name: 'read', arguments: '{}' },
            { type: 'function_call_output', call_id: 'c2', output: 'line-2' },
          ];
          const v1 = ctx.exp.batchPrune.transformContext(shortInput, state);
          ctx.expect(
            v1[2].output === 'line-1' && v1[4].output === 'line-2' && !state.prunedUntil,
            `未超阈值不应裁剪旧输出或写入水位线，实际：out1=${v1[2]?.output}, prunedUntil=${state.prunedUntil}`,
          );
          const bigInput = [
            { role: 'user', content: '查日志' },
            { type: 'function_call', call_id: 'c1', name: 'read', arguments: '{}' },
            { type: 'function_call_output', call_id: 'c1', output: 'A'.repeat(3200) },
            { type: 'function_call', call_id: 'c2', name: 'read', arguments: '{}' },
            { type: 'function_call_output', call_id: 'c2', output: 'B'.repeat(3200) },
            { type: 'function_call', call_id: 'c3', name: 'read', arguments: '{}' },
            { type: 'function_call_output', call_id: 'c3', output: 'LATEST-KEEP' },
          ];
          const v2 = ctx.exp.batchPrune.transformContext(bigInput, state);
          ctx.expect(
            v2[2].output !== 'A'.repeat(3200) &&
              v2[4].output !== 'B'.repeat(3200) &&
              v2[6].output === 'LATEST-KEEP',
            `超阈值时应批量裁剪旧输出并保留最新一条，实际：out1Len=${String(v2[2]?.output).length}, out2Len=${String(v2[4]?.output).length}, out3=${v2[6]?.output}`,
          );
          ctx.expect(
            typeof state.prunedUntil === 'number' && state.prunedUntil === 6,
            `state.prunedUntil 应记录水位 6，实际是：${JSON.stringify(state.prunedUntil)}`,
          );
          ctx.expect(
            bigInput[2].output === 'A'.repeat(3200),
            'transformContext 不应原地修改持久 input 里的工具输出。',
          );
        },
      },
      {
        label: '水位线写入 harness.state 后，后续未超阈值的轮次复用同一水位不再重复裁剪',
        test: async (ctx) => {
          const state: Record<string, any> = {};
          const bigInput: any[] = [
            { role: 'user', content: '查日志' },
            { type: 'function_call', call_id: 'c1', name: 'read', arguments: '{}' },
            { type: 'function_call_output', call_id: 'c1', output: 'A'.repeat(3200) },
            { type: 'function_call', call_id: 'c2', name: 'read', arguments: '{}' },
            { type: 'function_call_output', call_id: 'c2', output: 'B'.repeat(3200) },
            { type: 'function_call', call_id: 'c3', name: 'read', arguments: '{}' },
            { type: 'function_call_output', call_id: 'c3', output: 'KEEP-3' },
          ];
          ctx.exp.batchPrune.transformContext(bigInput, state);
          const wm1 = state.prunedUntil;
          const nextInput = [
            ...bigInput,
            { type: 'function_call', call_id: 'c4', name: 'read', arguments: '{}' },
            { type: 'function_call_output', call_id: 'c4', output: 'KEEP-4' },
          ];
          const vNext = ctx.exp.batchPrune.transformContext(nextInput, state);
          ctx.expect(
            state.prunedUntil === wm1,
            `裁剪后的视图未超阈值，水位线不应继续推进：${wm1} -> ${state.prunedUntil}`,
          );
          ctx.expect(
            vNext[6].output === 'KEEP-3' && vNext[8].output === 'KEEP-4',
            `后续轮次未超阈值时应保留 c3 与 c4 的完整输出，实际：c3=${vNext[6]?.output}, c4=${vNext[8]?.output}`,
          );
        },
      },
      {
        label: '运行 main 时由裁剪导致的相同前缀中断恰好只发生一次，随后恢复逐轮增长',
        test: async (ctx) => {
          const out = await ctx.exp.main();
          const rounds = ctx.trace().filter((s: any) => s.kind === 'model');
          ctx.expect(
            rounds.length >= 7,
            `应有 7 轮模型请求（依次读 6 段日志再总结），实际只有 ${rounds.length} 轮。`,
          );
          const breakRounds: number[] = [];
          const prefixes: number[] = [];
          for (let i = 1; i < rounds.length; i++) {
            const prevBytes = ctx.course.sharedPrefixBytes(
              rounds[i - 1].request,
              rounds[i - 1].request,
            );
            const shared = rounds[i].sharedPrefixBytes;
            ctx.expect(
              typeof shared === 'number',
              `第 ${i + 1} 轮缺少 sharedPrefixBytes。`,
            );
            prefixes.push(shared);
            if (prevBytes - shared > 16) breakRounds.push(i + 1);
          }
          ctx.expect(
            breakRounds.length === 1,
            `由裁剪导致的前缀中断应恰好发生 1 次，实际发生在第 ${breakRounds.join(', ') || '无'} 轮（相同前缀序列：${prefixes.join(' -> ')}）。`,
          );
          const dropIdx = breakRounds[0] - 2;
          ctx.expect(
            dropIdx >= 1 && prefixes[dropIdx] < prefixes[dropIdx - 1],
            `批量裁剪当轮（第 ${breakRounds[0]} 轮）应出现明显的相同前缀下降，实际序列：${prefixes.join(' -> ')}`,
          );
          ctx.expect(
            dropIdx + 1 < prefixes.length && prefixes[dropIdx + 1] > prefixes[dropIdx],
            `批量裁剪后的下一轮相同前缀应立刻恢复增长，实际序列：${prefixes.join(' -> ')}`,
          );
          const storedOutputs = (out?.result?.input ?? []).filter(
            (it: any) => it?.type === 'function_call_output',
          );
          ctx.expect(
            storedOutputs.length === 6 &&
              storedOutputs.every((it: any) => String(it.output).includes('BATCH-202612-07')),
            '持久 input 里的原始工具输出不应被改写。',
          );
          const reply = String(rounds[rounds.length - 1].response?.output_text ?? '');
          ctx.expect(
            reply.includes('BATCH-202612-07') && reply.includes('failed=1'),
            `最终总结缺少最后一段的报错结论：${reply}`,
          );
        },
      },
    ],
    mistakes: [
      {
        name: '按原始持久 input 而不是按已裁剪视图估算 token',
        replace: [
          'if (estimateTokens(view) <= PRUNE_THRESHOLD) return view;',
          'if (estimateTokens(input) <= PRUNE_THRESHOLD) return view;',
        ],
        fails: '水位线写入 harness.state 后，后续未超阈值的轮次复用同一水位不再重复裁剪',
      },
      {
        name: '忘了把水位线保存进 state.prunedUntil',
        replace: ['state.prunedUntil = watermark;', '// 忘了保存水位线'],
        fails: '未超阈值时不裁剪、不移动水位线；超阈值时批量裁剪并保留最新工具输出',
      },
      {
        name: '没判断阈值，每轮都直接裁剪旧输出',
        replace: [
          'if (estimateTokens(view) <= PRUNE_THRESHOLD) return view;',
          '// 忘了检查阈值',
        ],
        fails: '未超阈值时不裁剪、不移动水位线；超阈值时批量裁剪并保留最新工具输出',
      },
      {
        name: '把最后一条工具输出也一起裁掉了',
        replace: [
          'watermark = outIndices[outIndices.length - KEEP_RECENT];',
          'watermark = input.length;',
        ],
        fails: '未超阈值时不裁剪、不移动水位线；超阈值时批量裁剪并保留最新工具输出',
      },
    ],
  },

  'compaction-state': {
    num: '4.4',
    chapter: CH4,
    title: '压缩后恢复工作状态',
    goal: '通过 agentLoop 的 compact 选项在超阈值时压缩持久对话，并把当前模式、任务清单和已加载技能重新注入摘要，让长任务压缩后接着做完剩余步骤，不重做已完成项。',
    body: [
      '前置：《从零写一个 coding agent》第 4.4 课（摘要里记下读过和改过的文件），以及本课第 2.3 课（任务清单）、第 3.2 课（<code>load_skill</code>）和第 4.3 课（批量裁剪）。',
      '大输出落盘和批量裁剪能延缓上下文膨胀，但长任务跑久了终究会碰到上限，需要把早期对话压成摘要。前面几课的 <code>transformContext</code> 只返回当次请求的视图，不改动持久 <code>input</code>。从这一课起，<code>agentLoop</code> 新增了 <code>compact</code> 选项：每轮请求前先调 <code>compact(input)</code>，返回数组就替换持久 <code>input</code>（点开上方「已提供」里的 <code>agentLoop</code> 能看到 4.4 新增的代码）。',
      '压掉旧对话后，模型写的文字摘要容易漏掉结构化状态。起点代码用 <code>buildLongHistory()</code> 准备了一段长对话：第 1 步（加载 <code>tax-rules</code>、确认 CA 税率 8.25%）已经完成，后面还翻过 80 行对账日志；<code>harness.state</code> 里记着 <code>mode: "build"</code>、<code>loadedSkills: ["tax-rules"]</code> 和三步清单。起点代码的 <code>compactWithState</code> 只返回了文字摘要，没有把 <code>harness.state</code> 拼进去。点「运行起点代码」，Agent 压缩后失忆：重新调了一遍 <code>load_skill("tax-rules")</code> 和读税率表，最后因为不知道模式和剩余步骤停了下来。',
      '和《从零写一个 coding agent》第 4.4 课用程序补文件清单一样，<code>harness.state</code> 里已有准确的当前模式、已加载技能和任务清单进度。压缩时把它们拼成 <code>&lt;working-state&gt;</code> 块接在摘要后面，模型就能看到自己处于 <code>build</code> 模式、<code>tax-rules</code> 已加载、第 1 步已完成，直接从第 2 步接着修改 <code>src/tax.js</code> 并补齐测试。',
    ],
    task: [
      '实现 <code>formatWorkingState(state)</code>：把 <code>state.mode</code>、<code>state.loadedSkills</code> 和 <code>state.plan</code>（每项写明 <code>[status] step</code>）按行整理，包在 <code>&lt;working-state&gt;...&lt;/working-state&gt;</code> 里返回。',
      '在 <code>compactWithState(input, state)</code> 里调用 <code>formatWorkingState(state)</code>，把结果拼在对话摘要后面，和 <code>...input.slice(cut)</code> 一起返回。',
      '在 <code>main</code> 里把 <code>compact: (items) =&gt; compactWithState(items, harness.state)</code> 传给 <code>agentLoop</code>，不要挂在 <code>transformContext</code> 上。',
    ],
    api: [
      ['agentLoop({ ..., compact })', '4.4 新增选项：每轮请求前调用 compact(input)，返回数组时替换持久 input，再走 transformContext。'],
      ['summarize(items) / estimateTokens(items)', '已写好：请模型把旧对话写成摘要 / 按字符数除以 4 估算 token 数。'],
      ['buildLongHistory()', '已写好：构造包含 80 行 logs/billing.log、超过 COMPACT_THRESHOLD（1000 token）的历史对话。'],
      ['readTool / editTool / bashTool / createHarness()', '已提供：配合本课已写好的 load_skill 和 update_plan 工具完成剩余步骤。'],
    ],
    hints: [
      '<code>formatWorkingState</code> 里用 <code>if (state.mode)</code>、<code>if (state.loadedSkills?.length)</code> 和 <code>if (state.plan?.length)</code> 分别拼出模式、已加载技能和带状态的清单项。',
      '<code>compactWithState</code> 返回 <code>[{ role: "user", content: "之前的对话摘要：\\n" + summary + "\\n\\n" + workingState }, ...input.slice(cut)]</code>。',
    ],
    after: '切到「Harness」页签和「轨迹」看这次运行：第 1 轮触发一次压缩，持久对话从 80 行日志缩成摘要加 <working-state>，后面几轮不再重复压缩；模型没有重调 load_skill 或重读税率表，直接改好 src/tax.js、补上 test/tax.test.js 并跑通 npm test，清单推进到 3/3 全部完成。第 5 章把长探索拆给独立上下文的子 Agent。',
    tryNext: '把 main 里初始的 harness.state.mode 临时删掉（或清空 loadedSkills），再运行看看缺少一项工作状态后 Agent 会卡在哪一步。',
    harnessTab: true,
    realCap: 16,
    file: 'compaction-state.ts',
    provides: [
      'fs',
      'path',
      'readTool',
      'editTool',
      'bashTool',
      'agentLoop',
      'createHarness',
    ],
    exports: ['main', 'formatWorkingState', 'compactWithState'],
    starter: `import fs from "node:fs";
import path from "node:path";
import OpenAI from "openai";

// 已提供：readTool、editTool、bashTool、agentLoop()、createHarness()

type PlanItem = {
  step: string;
  status: "pending" | "in_progress" | "completed";
};

const client = new OpenAI();
const COMPACT_THRESHOLD = 1000;
const KEEP_RECENT = 200;
const SUMMARY_PROMPT =
  "把下面这段对话写成摘要，分 ## 目标、## 进展、## 下一步 三节。";

const estimateTokens = (items: any[]) =>
  Math.ceil(JSON.stringify(items).length / 4);

// 已写好：把旧消息转成纯文本并请模型写摘要
async function summarize(items: any[]) {
  const text = items
    .map((it) => {
      if (it.role === "user") return "[用户]: " + it.content;
      if (it.type === "function_call")
        return "[调用工具] " + it.name + " " + it.arguments;
      if (it.type === "function_call_output")
        return "[工具结果]: " + String(it.output).slice(0, 200);
      if (it.type === "message")
        return "[助手]: " + it.content.map((c: any) => c.text).join("");
      return "";
    })
    .join("\\n");
  const res = await client.responses.create({
    model: "gpt-4.1-mini",
    instructions: SUMMARY_PROMPT,
    input: [{ role: "user", content: text }],
  });
  return res.output_text;
}

// 已写好：构造一段已完成第 1 步、包含大段对账日志的长对话
function buildLongHistory(): any[] {
  const logChunk = fs
    .readFileSync(path.resolve("logs/billing.log"), "utf8")
    .split("\\n")
    .slice(0, 80)
    .join("\\n");
  return [
    {
      role: "user",
      content:
        "按 tax-rules 规范给 billing 加上 CA 州税计算并补测试，先查对账日志与税率表。",
    },
    {
      type: "function_call",
      call_id: "call_hist_1",
      name: "read",
      arguments: JSON.stringify({
        path: "logs/billing.log",
        offset: 1,
        limit: 80,
      }),
    },
    {
      type: "function_call_output",
      call_id: "call_hist_1",
      output: logChunk,
    },
    {
      type: "message",
      role: "assistant",
      content: [
        {
          type: "output_text",
          text: "已完成第 1 步：加载 tax-rules 并确认 CA 税率 8.25%，接下来继续第 2 步。",
        },
      ],
    },
    { role: "user", content: "继续按清单完成剩下的工作。" },
  ];
}

function formatWorkingState(_state: Record<string, any>) {
  // TODO：没有整理当前模式、已加载技能和任务清单
  return "";
}

async function compactWithState(input: any[], _state: Record<string, any>) {
  if (estimateTokens(input) <= COMPACT_THRESHOLD) return input;
  let cut = input.length;
  let kept = 0;
  for (let i = input.length - 1; i > 0; i--) {
    kept += estimateTokens([input[i]]);
    if (kept > KEEP_RECENT) break;
    if (input[i].role === "user") cut = i;
  }
  const summary = await summarize(input.slice(0, cut));
  // TODO：压缩后只留文字摘要，丢掉了模式、清单和已加载技能
  return [
    { role: "user", content: "之前的对话摘要：\\n" + summary },
    ...input.slice(cut),
  ];
}

async function main() {
  const harness = createHarness({ extensions: [] });
  harness.state.mode = "build";
  harness.state.loadedSkills = ["tax-rules"];
  harness.state.plan = [
    { step: "加载 tax-rules 并确认 CA 税率 8.25%", status: "completed" },
    { step: "在 src/tax.js 新增并导出 calcStateTax", status: "in_progress" },
    { step: "在 test/tax.test.js 补测试并运行 npm test", status: "pending" },
  ];

  // 已写好：压缩后供模型更新清单或（失忆时）重复加载技能的工具
  const loadSkillTool = {
    name: "load_skill",
    description: "按名称加载技能正文与 baseDir",
    parameters: {
      type: "object",
      properties: { name: { type: "string" } },
      required: ["name"],
    },
    execute(args: { name: string }) {
      const baseDir = path.resolve(".agents/skills", args.name);
      return (
        \`<skill name="\${args.name}" baseDir="\${baseDir}">\\n\` +
        fs.readFileSync(path.join(baseDir, "SKILL.md"), "utf8") +
        "\\n</skill>"
      );
    },
  };
  const updatePlanTool = {
    name: "update_plan",
    description: "更新任务清单状态",
    parameters: {
      type: "object",
      properties: { items: { type: "array" } },
      required: ["items"],
    },
    execute(args: { items: PlanItem[] }) {
      harness.state.plan = args.items;
      const done = args.items.filter((it) => it.status === "completed").length;
      return \`清单已更新（已完成 \${done}/\${args.items.length}）\`;
    },
  };

  const result = await agentLoop({
    tools: [readTool, editTool, bashTool, loadSkillTool, updatePlanTool],
    instructions: "你是 billing 项目的代码助手，回答简洁准确。",
    input: buildLongHistory(),
    compact: (items: any[]) => compactWithState(items, harness.state),
  });
  console.log("压缩后持久对话条数：", result.input.length);
  return { result, state: harness.state };
}
`,
    practice: `import fs from "node:fs";
import path from "node:path";
import OpenAI from "openai";

// 已提供：readTool、editTool、bashTool、agentLoop()、createHarness()

type PlanItem = {
  step: string;
  status: "pending" | "in_progress" | "completed";
};

const client = new OpenAI();
const COMPACT_THRESHOLD = 1000;
const KEEP_RECENT = 200;
const SUMMARY_PROMPT =
  "把下面这段对话写成摘要，分 ## 目标、## 进展、## 下一步 三节。";

const estimateTokens = (items: any[]) =>
  Math.ceil(JSON.stringify(items).length / 4);

// 已写好：把旧消息转成纯文本并请模型写摘要
async function summarize(items: any[]) {
  const text = items
    .map((it) => {
      if (it.role === "user") return "[用户]: " + it.content;
      if (it.type === "function_call")
        return "[调用工具] " + it.name + " " + it.arguments;
      if (it.type === "function_call_output")
        return "[工具结果]: " + String(it.output).slice(0, 200);
      if (it.type === "message")
        return "[助手]: " + it.content.map((c: any) => c.text).join("");
      return "";
    })
    .join("\\n");
  const res = await client.responses.create({
    model: "gpt-4.1-mini",
    instructions: SUMMARY_PROMPT,
    input: [{ role: "user", content: text }],
  });
  return res.output_text;
}

// 已写好：构造一段已完成第 1 步、包含大段对账日志的长对话
function buildLongHistory(): any[] {
  const logChunk = fs
    .readFileSync(path.resolve("logs/billing.log"), "utf8")
    .split("\\n")
    .slice(0, 80)
    .join("\\n");
  return [
    {
      role: "user",
      content:
        "按 tax-rules 规范给 billing 加上 CA 州税计算并补测试，先查对账日志与税率表。",
    },
    {
      type: "function_call",
      call_id: "call_hist_1",
      name: "read",
      arguments: JSON.stringify({
        path: "logs/billing.log",
        offset: 1,
        limit: 80,
      }),
    },
    {
      type: "function_call_output",
      call_id: "call_hist_1",
      output: logChunk,
    },
    {
      type: "message",
      role: "assistant",
      content: [
        {
          type: "output_text",
          text: "已完成第 1 步：加载 tax-rules 并确认 CA 税率 8.25%，接下来继续第 2 步。",
        },
      ],
    },
    { role: "user", content: "继续按清单完成剩下的工作。" },
  ];
}

function formatWorkingState(state: Record<string, any>) {
  // 把当前模式、已加载技能和带状态的任务清单整理成 <working-state>
@@  const lines: string[] = [];
@@  if (state.mode) lines.push("当前模式：" + state.mode);
@@  if (state.loadedSkills?.length) {
@@    lines.push("已加载技能：" + state.loadedSkills.join(", "));
@@  }
@@  if (state.plan?.length) {
@@    lines.push("任务清单：");
@@    for (const item of state.plan as PlanItem[]) {
@@      lines.push("- [" + item.status + "] " + item.step);
@@    }
@@  }
@@  return "<working-state>\\n" + lines.join("\\n") + "\\n</working-state>";
}

async function compactWithState(input: any[], state: Record<string, any>) {
  if (estimateTokens(input) <= COMPACT_THRESHOLD) return input;
  let cut = input.length;
  let kept = 0;
  for (let i = input.length - 1; i > 0; i--) {
    kept += estimateTokens([input[i]]);
    if (kept > KEEP_RECENT) break;
    if (input[i].role === "user") cut = i;
  }
  const summary = await summarize(input.slice(0, cut));
  // 把摘要与工作状态拼成第一条消息，接上切点之后的最近原文
@@  const workingState = formatWorkingState(state);
@@  return [
@@    {
@@      role: "user",
@@      content: "之前的对话摘要：\\n" + summary + "\\n\\n" + workingState,
@@    },
@@    ...input.slice(cut),
@@  ];
}

async function main() {
  const harness = createHarness({ extensions: [] });
  harness.state.mode = "build";
  harness.state.loadedSkills = ["tax-rules"];
  harness.state.plan = [
    { step: "加载 tax-rules 并确认 CA 税率 8.25%", status: "completed" },
    { step: "在 src/tax.js 新增并导出 calcStateTax", status: "in_progress" },
    { step: "在 test/tax.test.js 补测试并运行 npm test", status: "pending" },
  ];

  // 已写好：压缩后供模型更新清单或（失忆时）重复加载技能的工具
  const loadSkillTool = {
    name: "load_skill",
    description: "按名称加载技能正文与 baseDir",
    parameters: {
      type: "object",
      properties: { name: { type: "string" } },
      required: ["name"],
    },
    execute(args: { name: string }) {
      const baseDir = path.resolve(".agents/skills", args.name);
      return (
        \`<skill name="\${args.name}" baseDir="\${baseDir}">\\n\` +
        fs.readFileSync(path.join(baseDir, "SKILL.md"), "utf8") +
        "\\n</skill>"
      );
    },
  };
  const updatePlanTool = {
    name: "update_plan",
    description: "更新任务清单状态",
    parameters: {
      type: "object",
      properties: { items: { type: "array" } },
      required: ["items"],
    },
    execute(args: { items: PlanItem[] }) {
      harness.state.plan = args.items;
      const done = args.items.filter((it) => it.status === "completed").length;
      return \`清单已更新（已完成 \${done}/\${args.items.length}）\`;
    },
  };

  const result = await agentLoop({
    tools: [readTool, editTool, bashTool, loadSkillTool, updatePlanTool],
    instructions: "你是 billing 项目的代码助手，回答简洁准确。",
    input: buildLongHistory(),
    // 通过 compact 选项替换持久 input（不覆盖在 transformContext 里）
@@    compact: (items: any[]) => compactWithState(items, harness.state),
  });
  console.log("压缩后持久对话条数：", result.input.length);
  return { result, state: harness.state };
}
`,
    checks: [
      {
        label: 'formatWorkingState 包含当前模式、已加载技能和带状态的任务清单',
        test: async (ctx) => {
          const block = String(
            ctx.exp.formatWorkingState({
              mode: 'build',
              loadedSkills: ['tax-rules'],
              plan: [
                { step: '步骤一', status: 'completed' },
                { step: '步骤二', status: 'in_progress' },
                { step: '步骤三', status: 'pending' },
              ],
            }),
          );
          ctx.expect(
            block.includes('build') &&
              block.includes('tax-rules') &&
              block.includes('completed') &&
              block.includes('步骤一') &&
              block.includes('in_progress') &&
              block.includes('步骤二') &&
              block.includes('pending') &&
              block.includes('步骤三'),
            `formatWorkingState 缺少模式、技能或带状态的清单项：\n${block}`,
          );
        },
      },
      {
        label: 'compactWithState 在短对话时原样返回，超阈值时返回摘要并重注入工作状态',
        test: async (ctx) => {
          const state = {
            mode: 'build',
            loadedSkills: ['tax-rules'],
            plan: [
              { step: '加载 tax-rules 并确认 CA 税率 8.25%', status: 'completed' },
              { step: '在 src/tax.js 新增并导出 calcStateTax', status: 'in_progress' },
            ],
          };
          const short = [{ role: 'user', content: '你好' }];
          const untouched = await ctx.exp.compactWithState(short, state);
          ctx.expect(
            untouched === short && ctx.course.modelCalls() === 0,
            '短对话未超阈值，不应压缩也不应请求模型。',
          );
          const longInput = [
            { role: 'user', content: '历史背景：' + '长'.repeat(4600) },
            { role: 'user', content: '继续按清单完成剩下的工作。' },
          ];
          const compacted = await ctx.exp.compactWithState(longInput, state);
          ctx.expect(
            Array.isArray(compacted) && compacted.length === 2,
            `压缩后应只剩摘要消息和最新用户消息共 2 条，实际：${compacted?.length}`,
          );
          const head = String(compacted[0]?.content ?? '');
          ctx.expect(
            head.includes('##') &&
              head.includes('build') &&
              head.includes('tax-rules') &&
              head.includes('calcStateTax'),
            `摘要消息里缺少压缩摘要或重注入的工作状态：\n${head}`,
          );
          ctx.expect(
            compacted[1] === longInput[1],
            '切点之后的最近用户消息没有原样保留。',
          );
        },
      },
      {
        label: '运行 main 经 compact 替换持久对话，不重复已完成步骤并走完剩余清单',
        test: async (ctx) => {
          const out = await ctx.exp.main();
          const rounds = ctx.trace().filter((s: any) => s.kind === 'model');
          const summaryCalls = rounds.filter((r: any) => !r.agentId);
          ctx.expect(
            summaryCalls.length === 1,
            `应只在超阈值时压缩 1 次，实际发起了 ${summaryCalls.length} 次摘要请求。`,
          );
          const stored = out?.result?.input ?? [];
          const hasHugeLog = stored.some(
            (it: any) => it?.type === 'function_call_output' && String(it.output ?? '').length > 3000,
          );
          ctx.expect(
            !hasHugeLog && String(stored[0]?.content ?? '').includes('tax-rules'),
            'agentLoop 的 compact 选项应替换持久 input，清除旧日志并保留摘要与工作状态。',
          );

          const calls = rounds
            .filter((r: any) => !!r.agentId)
            .flatMap((r: any) =>
              (r.response?.output ?? []).filter((o: any) => o.type === 'function_call'),
            );
          const repeatedSkill = calls.some((c: any) => c.name === 'load_skill');
          ctx.expect(
            !repeatedSkill,
            '压缩前已加载 tax-rules，压缩后不应再次调用 load_skill。',
          );
          const repeatedTaxTable = calls.some(
            (c: any) =>
              c.name === 'read' &&
              String(JSON.parse(c.arguments || '{}').path ?? '').includes('tax-table.md'),
          );
          ctx.expect(
            !repeatedTaxTable,
            '第 1 步已完成，压缩后不应重新读取 references/tax-table.md。',
          );

          const taxCode = String(ctx.course.read('src/tax.js'));
          ctx.expect(
            taxCode.includes('calcStateTax'),
            `src/tax.js 还没实现 calcStateTax，当前内容：\n${taxCode}`,
          );
          const testRes = ctx.course.tests();
          ctx.expect(
            testRes.fail === 0 && testRes.pass >= 7,
            `压缩后继续完成的测试应全部通过（至少 7 条），实际结果：\n${testRes.output}`,
          );
          const finalPlan = out?.state?.plan;
          ctx.expect(
            Array.isArray(finalPlan) &&
              finalPlan.length === 3 &&
              finalPlan.every((it: any) => it.status === 'completed'),
            `结束时清单 3 项应全部 completed，实际是：${JSON.stringify(finalPlan)}`,
          );
        },
      },
    ],
    mistakes: [
      {
        name: '忘了在 formatWorkingState 里注入当前模式',
        replace: [
          'if (state.mode) lines.push("当前模式：" + state.mode);',
          '// 忘了注入模式',
        ],
        fails: 'formatWorkingState 包含当前模式、已加载技能和带状态的任务清单',
      },
      {
        name: '忘了在 formatWorkingState 里注入已加载技能',
        replace: [
          '  if (state.loadedSkills?.length) {\n    lines.push("已加载技能：" + state.loadedSkills.join(", "));\n  }',
          '  // 忘了注入已加载技能',
        ],
        fails: 'formatWorkingState 包含当前模式、已加载技能和带状态的任务清单',
      },
      {
        name: 'compactWithState 没把 workingState 拼进摘要消息',
        replace: [
          'content: "之前的对话摘要：\\n" + summary + "\\n\\n" + workingState,',
          'content: "之前的对话摘要：\\n" + summary,',
        ],
        fails: 'compactWithState 在短对话时原样返回，超阈值时返回摘要并重注入工作状态',
      },
      {
        name: '把 compact 传给了 transformContext 而不是 agentLoop 的 compact 选项',
        replace: [
          'compact: (items: any[]) => compactWithState(items, harness.state),',
          'transformContext: (items: any[]) => compactWithState(items, harness.state),',
        ],
        fails: '运行 main 经 compact 替换持久对话，不重复已完成步骤并走完剩余清单',
      },
    ],
  },
};
