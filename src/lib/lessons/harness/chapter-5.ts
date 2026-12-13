/* eslint-disable @typescript-eslint/no-explicit-any -- 检查读取的是沙箱返回的松散数据 */
import type { LessonData } from '../types';

// 《从零写一个 Agent Harness》第 5 章。practice 里 @@ 开头是灰色占位行；去掉标记就是参考实现。
// checks 会被序列化后送进沙箱执行，函数体里只能使用 ctx。
const CH5 = '第 5 章 · Sub-Agent';

export const harnessChapter5: Record<string, LessonData> = {
  'spawn-agent': {
    num: '5.1',
    chapter: CH5,
    title: 'spawn_agent：用独立上下文做探索',
    goal: '写一个 spawn_agent 工具，用独立的 input 跑子循环，只把简短结论交回父 Agent。',
    body: [
      '前置：第 0.2 课（把状态拼在请求末尾）。本课继续使用已提供的 <code>lsTool</code>、<code>readTool</code>、<code>grepTool</code> 和 <code>agentLoop</code>。',
      '排查代码前，Agent 往往要先列目录再连续读几个文件。探索过程直接跑在父 Agent 里时，每次 <code>ls</code> 和 <code>read</code> 返回的原文都会留在父 <code>input</code> 里，后面的每一轮请求都要反复带着它们。',
      '先点「运行起点代码」。父 Agent 亲自跑完 <code>ls</code> 和 4 次 <code>read</code>，输出里能看到父对话涨到了 12 条，切到「轨迹」能看到 6 轮平铺在主对话里。',
      '给父 Agent 加一个 <code>spawn_agent</code> 工具：在工具的 <code>execute</code> 里用全新的 <code>input</code> 数组启动子 <code>agentLoop</code>，只把 <code>child.text</code> 交回父 Agent。轨迹面板会把子循环的每一轮折叠在 <code>spawn_agent</code> 调用下面，父 Agent 的轮次编号保持连续。',
      '真实模型面对小项目有时会自己直接调用 <code>read</code> 而不走 <code>spawn_agent</code>，模拟模型会稳定走派发路径。',
    ],
    task: [
      '在 <code>spawnAgentTool.execute</code> 里调用 <code>agentLoop</code>，传入 <code>[lsTool, readTool, grepTool]</code>、只读探索提示词、只含 <code>args.task</code> 一条消息的新 <code>input</code> 数组，以及 <code>maxSteps: 10</code>。',
      '只返回 <code>child.text</code>，不要把子循环的整段 <code>input</code> 塞回父对话。',
      '在 <code>main</code> 里把 <code>spawnAgentTool</code> 加进父 Agent 的 <code>tools</code> 列表。',
    ],
    api: [
      ['lsTool / readTool / grepTool', '已提供的只读工具，用来列目录、读文件和搜索文字。'],
      ['agentLoop({ tools, instructions, input, maxSteps })', '已提供的循环；在工具内部调用时会自动带上独立的 agentId 和指向该调用的 parentCallId。'],
    ],
    hints: [
      '子循环的 <code>input</code> 写成 <code>[{ role: "user", content: args.task }]</code>，不要复用父对话数组。',
      '记得把 <code>spawnAgentTool</code> 加进 <code>main</code> 的 <code>tools</code> 数组，父模型才能看到这个工具。',
    ],
    after: '现在父对话从 12 条降到 4 条。点开「轨迹」里第 1 轮的 spawn_agent 卡片，可以看到折叠的子 Agent 摘要；点「展开」就能把子 Agent 内部的 6 轮探索和父 Agent 精简后的上下文放在一起对照。',
    tryNext: '把 return child.text 临时改成 return JSON.stringify(child.input) 运行一次，看第 2 轮父请求的 token 估算涨了多少。',
    file: 'spawn-agent.ts',
    provides: ['lsTool', 'readTool', 'grepTool', 'agentLoop'],
    exports: ['main', 'spawnAgentTool'],
    realCap: 24,
    modelTip: {
      prefer: 'mock',
      why: '项目只有几个小文件，真实模型常会直接调用 read；用模拟模型能稳定看到子 Agent 嵌套轨迹。',
    },
    starter: `// 已提供：lsTool、readTool、grepTool、agentLoop()

// TODO：写一个 spawnAgentTool，把探索放进独立上下文的子循环里
async function main() {
  const result = await agentLoop({
    tools: [lsTool, readTool, grepTool],
    instructions: "你是 billing 项目的主助手，先摸清代码结构再回答。",
    input: [
      {
        role: "user",
        content:
          "探索 billing 项目的 src 和 test 目录，总结各模块导出与依赖关系。",
      },
    ],
  });
  console.log("父对话最终条数：", result.input.length);
  return result;
}
`,
    practice: `// 已提供：lsTool、readTool、grepTool、agentLoop()

const spawnAgentTool = {
  name: "spawn_agent",
  description: "派一个子 Agent 在独立上下文里探索代码，只返回精炼结论",
  parameters: {
    type: "object",
    properties: {
      task: { type: "string", description: "交给子 Agent 的探索任务" },
    },
    required: ["task"],
  },
  async execute(args: { task: string }) {
    // 用全新的 input 数组启动子循环，只把最终文本结论交回父 Agent
@@    const child = await agentLoop({
@@      tools: [lsTool, readTool, grepTool],
@@      instructions: "你是只读探索子 Agent，读取相关文件后用简洁结论汇报。",
@@      input: [{ role: "user", content: args.task }],
@@      maxSteps: 10,
@@    });
@@    return child.text;
  },
};

async function main() {
  const result = await agentLoop({
    // 把 spawnAgentTool 放进父 Agent 的工具列表，让它把探索派出去
@@    tools: [lsTool, readTool, grepTool, spawnAgentTool],
    instructions: "你是 billing 项目的主助手，先摸清代码结构再回答。",
    input: [
      {
        role: "user",
        content:
          "探索 billing 项目的 src 和 test 目录，总结各模块导出与依赖关系。",
      },
    ],
  });
  console.log("父对话最终条数：", result.input.length);
  return result;
}
`,
    checks: [
      {
        label: 'spawn_agent 在独立上下文里跑完探索，只返回简短结论',
        test: async (ctx) => {
          const tool = ctx.exp.spawnAgentTool;
          ctx.expect(
            !!tool && tool.name === 'spawn_agent' && typeof tool.execute === 'function',
            '需要导出名为 spawn_agent 且带 execute 方法的 spawnAgentTool。',
          );
          const summary = await tool.execute({
            task: '探索 billing 项目的 src 和 test 目录，总结各模块导出与依赖关系。',
          });
          ctx.expect(
            typeof summary === 'string' && summary.trim().length > 0,
            `execute 应返回非空字符串结论，实际返回了：${JSON.stringify(summary)}`,
          );
          ctx.expect(
            summary.includes('formatMoney') && summary.includes('calcTax'),
            `结论里缺少模块导出信息，子 Agent 可能没有拿到读文件工具：${summary}`,
          );
          ctx.expect(
            !summary.includes('function_call_output') && summary.length < 400,
            `返回值过长或包含原始工具记录（${summary.length} 字），应只返回 child.text 结论。`,
          );
        },
      },
      {
        label: 'main 里父 Agent 把探索派给子 Agent，父对话保持精简',
        test: async (ctx) => {
          const result = await ctx.exp.main();
          const input = result?.input ?? [];
          ctx.expect(
            input.length <= 6,
            `父对话最终有 ${input.length} 条记录，探索过程还留在父上下文里，应不超过 6 条。`,
          );
          const spawned = input.some(
            (m: any) => m?.type === 'function_call' && m?.name === 'spawn_agent',
          );
          ctx.expect(spawned, '父 Agent 没有调用 spawn_agent，请检查 tools 里是否包含 spawnAgentTool。');
          const directReads = input.filter(
            (m: any) => m?.type === 'function_call' && (m?.name === 'read' || m?.name === 'ls'),
          );
          ctx.expect(
            directReads.length === 0,
            `父 Agent 自己直接调用了 ${directReads.length} 次 read/ls，探索应该交给子 Agent。`,
          );
        },
      },
      {
        label: '轨迹按 agentId 和 parentCallId 嵌套归属，父子上下文互相隔离',
        test: async (ctx) => {
          await ctx.exp.main();
          const steps = ctx.trace();
          const modelSteps = steps.filter((s: any) => s.kind === 'model');
          const parentModels = modelSteps.filter((s: any) => !s.parentCallId);
          ctx.expect(
            parentModels.length === 2,
            `父 Agent 应有 2 轮模型请求（派发与汇总），实际有 ${parentModels.length} 轮。`,
          );
          const spawnCall = (parentModels[0].response?.output ?? []).find(
            (o: any) => o?.type === 'function_call' && o?.name === 'spawn_agent',
          );
          ctx.expect(!!spawnCall?.call_id, '第 1 轮父请求没有发出 spawn_agent 调用。');
          const childModels = modelSteps.filter(
            (s: any) => s.parentCallId === spawnCall.call_id,
          );
          ctx.expect(
            childModels.length >= 4,
            `子 Agent 应在独立循环里完成多轮探索，实际只记录到 ${childModels.length} 轮。`,
          );
          const childIds = new Set(childModels.map((s: any) => s.agentId));
          ctx.expect(
            childIds.size === 1 && !childIds.has(parentModels[0].agentId),
            '子 Agent 应有独立于父 Agent 的 agentId。',
          );
          const firstChildInput = childModels[0].request?.input;
          ctx.expect(
            Array.isArray(firstChildInput) && firstChildInput.length === 1,
            `子 Agent 第 1 轮应从只有 1 条任务的全新 input 开始，实际有 ${Array.isArray(firstChildInput) ? firstChildInput.length : 0} 条。`,
          );
        },
      },
    ],
    mistakes: [
      {
        name: '忘了把 spawnAgentTool 放进父 Agent 的 tools',
        replace: [
          'tools: [lsTool, readTool, grepTool, spawnAgentTool],',
          'tools: [lsTool, readTool, grepTool],',
        ],
        fails: 'main 里父 Agent 把探索派给子 Agent，父对话保持精简',
      },
      {
        name: '把子 Agent 的整段 input 而不是 child.text 交回父对话',
        replace: ['return child.text;', 'return JSON.stringify(child.input);'],
        fails: 'spawn_agent 在独立上下文里跑完探索，只返回简短结论',
      },
      {
        name: '子 Agent 没有拿到只读工具，没法探索项目',
        replace: ['tools: [lsTool, readTool, grepTool],', 'tools: [],'],
        fails: 'spawn_agent 在独立上下文里跑完探索，只返回简短结论',
      },
    ],
  },

  'agent-types': {
    num: '5.2',
    chapter: CH5,
    title: '角色表：限制工具、步数和嵌套深度',
    goal: '用 agentTypes 角色表为每个子 Agent 角色限定工具白名单、步数上限和最大嵌套深度。',
    body: [
      '前置：第 5.1 课（spawn_agent）。给子 Agent 独立上下文后，还要管住它的工具权限、步数和嵌套深度。',
      '起点代码把 <code>writeTool</code>、<code>editTool</code> 和 <code>spawn_agent</code> 自己全都给了子 Agent，也没有步数和深度限制。先点「运行起点代码」：父 Agent 派的是只读 <code>explorer</code>，它却往项目里写了 <code>EXPLORE_NOTES.md</code>，还继续派生出孙子 Agent。切到「轨迹」展开子 Agent，能看到两层嵌套和写文件操作。',
      '用一张 <code>agentTypes</code> 角色表把权限收紧：<code>explorer</code> 只拿 <code>ls</code>、<code>read</code>、<code>grep</code>，最多跑 6 步，最大嵌套深度为 1；<code>editor</code> 可以拿修改工具，最大深度同样设为 1。',
      '在 <code>createSpawnAgentTool(depth)</code> 里先查角色表拒绝未知角色，再用 <code>depth + 1 &gt; config.maxDepth</code> 拦住越深派生。只有 <code>nextDepth &lt; config.maxDepth</code> 时才把下一层 <code>spawn_agent</code> 放进子工具列表，同时把 <code>config.maxSteps</code> 和 <code>role</code> 传给 <code>agentLoop</code>。',
    ],
    task: [
      '在 <code>agentTypes</code> 里补全 <code>explorer</code> 角色：工具只给 <code>[lsTool, readTool, grepTool]</code>，<code>maxSteps</code> 设为 6，<code>maxDepth</code> 设为 1，并写明只读探索的 <code>instructions</code>。',
      '在 <code>createSpawnAgentTool(depth)</code> 的 <code>execute</code> 里检查角色是否存在，再计算 <code>nextDepth = depth + 1</code>，超出 <code>config.maxDepth</code> 时抛出错误。',
      '构造 <code>childTools</code>：未到最大深度才追加 <code>createSpawnAgentTool(nextDepth)</code>，并把 <code>childTools</code> 和 <code>config.maxSteps</code> 传给 <code>agentLoop</code>。',
    ],
    api: [
      ['lsTool / readTool / grepTool / writeTool / editTool', '已提供的基础工具，由角色表按角色分配。'],
      ['agentLoop({ tools, instructions, input, maxSteps, role })', '已提供的循环；从这一课起支持传 role，嵌套轨迹会据此显示子 Agent 角色标签。'],
    ],
    hints: [
      '父 Agent 在第 0 层（<code>depth = 0</code>），派出的子 Agent 是第 1 层（<code>nextDepth = 1</code>）；<code>maxDepth: 1</code> 允许第 1 层运行，不允许第 1 层再派第 2 层。',
      '<code>childTools</code> 写成 <code>nextDepth &lt; config.maxDepth ? [...config.tools, createSpawnAgentTool(nextDepth)] : [...config.tools]</code>，模型从工具列表里就看不到 <code>spawn_agent</code>。',
    ],
    after: '现在 explorer 没有写工具也没有 spawn_agent，EXPLORE_NOTES.md 不会被创建，轨迹里的子 Agent 带着 explorer 角色标签跑完 2 轮就返回，不再产生孙子 Agent。',
    tryNext: '把 agentTypes 里 explorer 的 maxDepth 临时改成 2 再运行一次，在轨迹里观察两层嵌套折叠，改完记得还原。',
    file: 'agent-types.ts',
    provides: [
      'fs',
      'lsTool',
      'readTool',
      'grepTool',
      'writeTool',
      'editTool',
      'agentLoop',
    ],
    exports: ['main', 'agentTypes', 'createSpawnAgentTool'],
    realCap: 16,
    modelTip: {
      prefer: 'mock',
      why: '真实模型有时会直接读文件而不按角色派生；用模拟模型能稳定验证工具、步数和深度限制。',
    },
    starter: `// 已提供：fs、lsTool、readTool、grepTool、writeTool、editTool、agentLoop()

function createSpawnAgentTool(depth = 0) {
  return {
    name: "spawn_agent",
    description:
      "按角色派发子 Agent：explorer（只读探索）或 editor（修改代码）",
    parameters: {
      type: "object",
      properties: {
        role: { type: "string", enum: ["explorer", "editor"] },
        task: { type: "string", description: "交给子 Agent 的具体任务" },
      },
      required: ["role", "task"],
    },
    async execute(args: { role: string; task: string }) {
      // TODO：没有按角色限制工具、步数和嵌套深度，explorer 能写文件也能继续派生
      const child = await agentLoop({
        tools: [
          lsTool,
          readTool,
          grepTool,
          writeTool,
          editTool,
          createSpawnAgentTool(depth + 1),
        ],
        instructions: "你是子 Agent，完成任务后简洁汇报。",
        input: [{ role: "user", content: args.task }],
        role: args.role,
      });
      return child.text;
    },
  };
}

async function main() {
  const result = await agentLoop({
    tools: [lsTool, readTool, grepTool, createSpawnAgentTool(0)],
    instructions: "你是 billing 项目的主助手，按角色把探索任务派给子 Agent。",
    input: [
      {
        role: "user",
        content:
          "派一个 explorer 角色的子 Agent 检查 src/price.js 并汇报导出函数，不要改动项目文件。",
      },
    ],
  });
  console.log(
    "是否写入了 EXPLORE_NOTES.md：",
    fs.existsSync("EXPLORE_NOTES.md"),
  );
  return result;
}
`,
    practice: `// 已提供：fs、lsTool、readTool、grepTool、writeTool、editTool、agentLoop()

type AgentRole = {
  tools: any[];
  maxSteps: number;
  maxDepth: number;
  instructions: string;
};

// 定义角色表：为每个角色指定工具白名单、步数上限和最大嵌套深度
const agentTypes: Record<string, AgentRole> = {
@@  explorer: {
@@    tools: [lsTool, readTool, grepTool],
@@    maxSteps: 6,
@@    maxDepth: 1,
@@    instructions: "你是只读探索子 Agent，只查看代码并汇报，不能修改文件。",
@@  },
  editor: {
    tools: [lsTool, readTool, grepTool, editTool, writeTool],
    maxSteps: 8,
    maxDepth: 1,
    instructions: "你是代码修改子 Agent，按任务要求修改指定文件并汇报。",
  },
};

function createSpawnAgentTool(depth = 0) {
  return {
    name: "spawn_agent",
    description:
      "按角色派发子 Agent：explorer（只读探索）或 editor（修改代码）",
    parameters: {
      type: "object",
      properties: {
        role: { type: "string", enum: ["explorer", "editor"] },
        task: { type: "string", description: "交给子 Agent 的具体任务" },
      },
      required: ["role", "task"],
    },
    async execute(args: { role: string; task: string }) {
      // 查角色表、拦截越深派生，并只下发白名单工具和步数上限
@@      const config = agentTypes[args.role];
@@      if (!config) throw new Error("未知角色：" + args.role);
@@      const nextDepth = depth + 1;
@@      if (nextDepth > config.maxDepth) {
@@        throw new Error("超出最大嵌套深度：" + config.maxDepth);
@@      }
@@      const childTools =
@@        nextDepth < config.maxDepth
@@          ? [...config.tools, createSpawnAgentTool(nextDepth)]
@@          : [...config.tools];
      const child = await agentLoop({
@@        tools: childTools,
        instructions: config.instructions,
        input: [{ role: "user", content: args.task }],
@@        maxSteps: config.maxSteps,
        role: args.role,
      });
      return child.text;
    },
  };
}

async function main() {
  const result = await agentLoop({
    tools: [lsTool, readTool, grepTool, createSpawnAgentTool(0)],
    instructions: "你是 billing 项目的主助手，按角色把探索任务派给子 Agent。",
    input: [
      {
        role: "user",
        content:
          "派一个 explorer 角色的子 Agent 检查 src/price.js 并汇报导出函数，不要改动项目文件。",
      },
    ],
  });
  console.log(
    "是否写入了 EXPLORE_NOTES.md：",
    fs.existsSync("EXPLORE_NOTES.md"),
  );
  return result;
}
`,
    checks: [
      {
        label: '角色表定义完整，未知角色会被拒绝',
        test: async (ctx) => {
          const types = ctx.exp.agentTypes;
          ctx.expect(
            !!types && !!types.explorer && !!types.editor,
            '需要定义包含 explorer 和 editor 的 agentTypes 角色表。',
          );
          const explorerNames = (types.explorer.tools ?? []).map((t: any) => t?.name);
          ctx.expect(
            !explorerNames.includes('write') && !explorerNames.includes('edit'),
            `explorer 的工具白名单不能包含 write 或 edit，当前是：${explorerNames.join(', ')}`,
          );
          ctx.expect(
            typeof types.explorer.maxSteps === 'number' && types.explorer.maxSteps > 0 && types.explorer.maxSteps <= 6,
            `explorer.maxSteps 应设为不超过 6 的正整数，当前是：${types.explorer.maxSteps}`,
          );
          ctx.expect(
            types.explorer.maxDepth === 1,
            `explorer.maxDepth 应设为 1，当前是：${types.explorer.maxDepth}`,
          );
          let rejected = false;
          try {
            await ctx.exp.createSpawnAgentTool(0).execute({
              role: 'admin',
              task: '检查 src/price.js 的导出函数并汇报。',
            });
          } catch {
            rejected = true;
          }
          ctx.expect(rejected, '传入未知角色 admin 时应抛出错误，而不是继续运行。');
        },
      },
      {
        label: '超过最大嵌套深度时直接拒绝，不能继续套娃',
        test: async (ctx) => {
          const maxDepth = ctx.exp.agentTypes?.explorer?.maxDepth ?? 1;
          let blocked = false;
          try {
            await ctx.exp.createSpawnAgentTool(maxDepth).execute({
              role: 'explorer',
              task: '检查 src/price.js 的导出函数并汇报。',
            });
          } catch {
            blocked = true;
          }
          ctx.expect(
            blocked,
            `在 depth=${maxDepth} 时再次派生 explorer 应抛出超深错误，实际被放行了。`,
          );
        },
      },
      {
        label: '运行 main 时 explorer 既不能写文件，也不能派生孙子 Agent',
        test: async (ctx) => {
          await ctx.exp.main();
          ctx.expect(
            !ctx.course.exists('EXPLORE_NOTES.md'),
            'explorer 不应有写权限，但项目里出现了 EXPLORE_NOTES.md。',
          );
          const modelSteps = ctx.trace().filter((s: any) => s.kind === 'model');
          const parentModels = modelSteps.filter((s: any) => !s.parentCallId);
          const spawnCall = (parentModels[0]?.response?.output ?? []).find(
            (o: any) => o?.type === 'function_call' && o?.name === 'spawn_agent',
          );
          ctx.expect(!!spawnCall?.call_id, '父 Agent 应调用 spawn_agent 派发 explorer。');
          const childModels = modelSteps.filter(
            (s: any) => s.parentCallId === spawnCall.call_id,
          );
          ctx.expect(childModels.length >= 2, 'explorer 子 Agent 应至少跑完读取与汇报 2 轮。');
          for (const step of childModels) {
            const names = (step.request?.tools ?? []).map((t: any) => t?.name);
            ctx.expect(
              !names.includes('write') && !names.includes('edit') && !names.includes('spawn_agent'),
              `explorer 收到了越权工具：${names.join(', ')}`,
            );
            ctx.expect(
              step.agentRole === 'explorer',
              `子 Agent 轨迹应带上角色 explorer，实际是：${String(step.agentRole)}`,
            );
          }
          const grandchildren = modelSteps.filter(
            (s: any) => s.parentCallId && s.parentCallId !== spawnCall.call_id,
          );
          ctx.expect(
            grandchildren.length === 0,
            `不应出现孙子 Agent，实际记录到 ${grandchildren.length} 轮更深层请求。`,
          );
        },
      },
      {
        label: '步数上限能拦住停不下来的子 Agent',
        test: async (ctx) => {
          const limit = ctx.exp.agentTypes?.explorer?.maxSteps ?? 6;
          const before = ctx.calls();
          const out = await ctx.exp.createSpawnAgentTool(0).execute({
            role: 'explorer',
            task: '持续深入排查所有文件直到找到根因',
          });
          const used = ctx.calls() - before;
          ctx.expect(
            used <= limit,
            `explorer 请求了 ${used} 次模型，超过了 maxSteps 上限 ${limit}。`,
          );
          ctx.expect(
            typeof out === 'string' && out.length > 0,
            '达到步数上限后应返回提示文本而不是空结果。',
          );
        },
      },
    ],
    mistakes: [
      {
        name: '给 explorer 保留了写工具，能偷偷写文件',
        replace: [
          'tools: [lsTool, readTool, grepTool],',
          'tools: [lsTool, readTool, grepTool, writeTool],',
        ],
        fails: '角色表定义完整，未知角色会被拒绝',
      },
      {
        name: '忘了把 config.maxSteps 传给子 agentLoop',
        replace: ['maxSteps: config.maxSteps,', ''],
        fails: '步数上限能拦住停不下来的子 Agent',
      },
      {
        name: '忘了拦截超过 maxDepth 的嵌套派生',
        replace: [
          'if (nextDepth > config.maxDepth) {\n        throw new Error("超出最大嵌套深度：" + config.maxDepth);\n      }',
          '',
        ],
        fails: '超过最大嵌套深度时直接拒绝，不能继续套娃',
      },
      {
        name: '到达 maxDepth 时仍然给子 Agent 下发了 spawn_agent',
        replace: [
          'const childTools =\n        nextDepth < config.maxDepth\n          ? [...config.tools, createSpawnAgentTool(nextDepth)]\n          : [...config.tools];',
          'const childTools = [...config.tools, createSpawnAgentTool(nextDepth)];',
        ],
        fails: '运行 main 时 explorer 既不能写文件，也不能派生孙子 Agent',
      },
    ],
  },
};
