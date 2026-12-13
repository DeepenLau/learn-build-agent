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
};
