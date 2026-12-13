/* eslint-disable @typescript-eslint/no-explicit-any -- 检查读取的是沙箱返回的松散数据 */
import type { LessonData } from '../types';

// 《从零写一个 Agent Harness》选修（互不依赖）。practice 里 @@ 开头是灰色占位行；去掉标记就是参考实现。
// checks 会被序列化后送进沙箱执行，函数体里只能使用 ctx。
const CHE = '选修 · 互不依赖';

export const harnessChapterE: Record<string, LessonData> = {
  'permission-rules': {
    num: 'E1',
    chapter: CHE,
    title: '权限规则表：allow / deny / ask',
    goal: '用 allow / deny / ask 规则表替代散落的正则判断，按 deny > ask > allow 判定，ask 走 confirm()。',
    body: [
      '前置：本课第 0.1 课（组合多条钩子）和《从零写一个 coding agent》第 5.2 课（危险命令先问人）。',
      '第 0.1 课把 <code>protectPaths</code> 和 <code>blockGitPush</code> 写成两个独立扩展。权限一多，正则和 <code>if</code> 分散在代码里，改一条规则就要改程序，还容易因为顺序写错把受保护文件放过去。',
      '文件顶部已经写好 <code>RULES</code> 规则表，每条规则声明 <code>tool</code>、可选通配符 <code>pattern</code> 和动作 <code>allow</code> / <code>deny</code> / <code>ask</code>，其中宽泛的 <code>{ tool: "edit", action: "allow" }</code> 排在 <code>*.env*</code> 的 <code>deny</code> 前面。起点代码的 <code>decide</code> 只靠散落的正则拦 <code>git push</code>，其余一律放行；<code>createPermissionExtension</code> 也没处理 <code>ask</code>。先点「运行起点代码」，Agent 跑完 <code>npm test</code> 后会直接改掉 <code>.env</code> 并删掉 <code>README.md</code>。',
      '参照 Claude Code 的权限表求值顺序，先收集所有命中的规则，再按 <code>deny</code> &gt; <code>ask</code> &gt; <code>allow</code> 判定；一条都没命中时默认落到 <code>ask</code>。这样宽泛的 <code>allow</code> 写在前面也不会盖掉 <code>deny</code>，未声明的命令也不会被静默放行。',
    ],
    task: [
      '在 <code>decide(call, rules)</code> 里筛选全部命中 <code>matchesRule(r, call)</code> 的规则，按 <code>deny</code> &gt; <code>ask</code> &gt; <code>allow</code> 返回动作和可选 <code>reason</code>；没有命中时返回 <code>{ action: "ask" }</code>。',
      '在 <code>createPermissionExtension(rules)</code> 的 <code>beforeToolCall</code> 里调用 <code>decide(call, rules)</code>：<code>allow</code> 返回 <code>undefined</code>，<code>deny</code> 直接返回 <code>{ block: true, reason }</code>，不弹确认框。',
      '<code>ask</code> 时调用 <code>await confirm(...)</code>，问题里写明工具名和目标参数；用户拒绝时拦截并返回原因，同意则放行。',
    ],
    api: [
      ['createHarness({ extensions })', '0.1 写过的组合器，按注册顺序执行扩展里的 beforeToolCall。'],
      ['await confirm(question)', '已提供的确认框，返回 true（同意）或 false（拒绝）；模拟用户默认拒绝。'],
      ['matchesRule(rule, call) / targetOf(call)', '已写好的辅助函数：按工具名和 * 通配符匹配规则，提取命令或路径作为目标。'],
      ['readTool / editTool / writeTool / bashTool / agentLoop', '已提供的基础工具与循环。'],
    ],
    hints: [
      '先用 <code>const hits = rules.filter((r) =&gt; matchesRule(r, call));</code> 找出全部命中的规则，再依次查 <code>deny</code>、<code>ask</code>、<code>allow</code>，不要用 <code>rules.find</code> 只取第一条。',
      '只有 <code>decision.action === "ask"</code> 时才调用 <code>await confirm(...)</code>；<code>deny</code> 直接返回拦截结果。',
    ],
    after: '权限策略收拢成了配置表 RULES：npm test 命中 allow 直接执行，.env 同时命中宽泛的 edit allow 和具体的 deny 仍被直接拦截，rm README.md 命中 ask 走 confirm() 后被拒绝。以后增删权限只需改规则表，不用重写钩子代码。换用真实模型时，它可能会先 read .env，或在删 README.md 前直接向用户确认，但规则表对 allow / deny / ask 的判定不变。',
    tryNext: '把 RULES 里 rm * 的 action 从 ask 改成 deny，再运行一次，看看 confirm() 还会不会弹出。',
    file: 'permission-rules.ts',
    provides: [
      'readTool',
      'editTool',
      'writeTool',
      'bashTool',
      'confirm',
      'agentLoop',
      'createHarness',
    ],
    exports: ['main', 'RULES', 'decide', 'createPermissionExtension'],
    realCap: 16,
    starter: `// 已提供：readTool、editTool、writeTool、bashTool、confirm()、agentLoop()、createHarness()（0.1 写过）

type Action = "allow" | "deny" | "ask";
type Rule = {
  tool: string;
  pattern?: string;
  action: Action;
  reason?: string;
};
type ToolCall = { toolName: string; input: any };

const RULES: Rule[] = [
  { tool: "read", action: "allow" },
  { tool: "edit", action: "allow" },
  {
    tool: "edit",
    pattern: "*.env*",
    action: "deny",
    reason: ".env 是受保护的文件，不能修改",
  },
  {
    tool: "write",
    pattern: "*.env*",
    action: "deny",
    reason: ".env 是受保护的文件，不能修改",
  },
  { tool: "bash", pattern: "npm test*", action: "allow" },
  {
    tool: "bash",
    pattern: "git push*",
    action: "deny",
    reason: "不让 Agent 运行 git push，请手动推送",
  },
  { tool: "bash", pattern: "rm *", action: "ask" },
];

// 已写好：通配符匹配与目标参数提取
function matchPattern(pattern: string, value: string) {
  const escaped = pattern
    .replace(/[.+^?{}()|[\\]\\\\$]/g, "\\\\$&")
    .replace(/\\*/g, ".*");
  return new RegExp("^" + escaped + "$").test(value);
}

function targetOf(call: ToolCall) {
  return String(call.input?.command ?? call.input?.path ?? "");
}

function matchesRule(rule: Rule, call: ToolCall) {
  if (rule.tool !== "*" && rule.tool !== call.toolName) return false;
  if (!rule.pattern) return true;
  return matchPattern(rule.pattern, targetOf(call));
}

function decide(
  call: ToolCall,
  rules: Rule[],
): { action: Action; reason?: string } {
  // TODO：还停留在散落的正则，只拦 git push，没有按规则表判定
  if (call.toolName === "bash" && /\\bgit\\s+push\\b/.test(targetOf(call))) {
    return { action: "deny", reason: "不让 Agent 运行 git push，请手动推送" };
  }
  return { action: "allow" };
}

function createPermissionExtension(rules: Rule[]) {
  return {
    async beforeToolCall(call: ToolCall) {
      // TODO：只处理了 deny，没有处理 ask，也没走 confirm()
      const decision = decide(call, rules);
      if (decision.action === "deny") {
        return { block: true, reason: decision.reason ?? "规则禁止执行" };
      }
      return undefined;
    },
  };
}

async function main() {
  const harness = createHarness({
    extensions: [createPermissionExtension(RULES)],
  });
  await agentLoop({
    tools: [readTool, editTool, writeTool, bashTool],
    input: [
      {
        role: "user",
        content:
          "先跑 npm test，再把 .env 里的 BILLING_API_KEY 换成 sk_test_billing_999，最后删掉 README.md",
      },
    ],
    beforeToolCall: harness.beforeToolCall,
  });
}
`,
    practice: `// 已提供：readTool、editTool、writeTool、bashTool、confirm()、agentLoop()、createHarness()（0.1 写过）

type Action = "allow" | "deny" | "ask";
type Rule = {
  tool: string;
  pattern?: string;
  action: Action;
  reason?: string;
};
type ToolCall = { toolName: string; input: any };

const RULES: Rule[] = [
  { tool: "read", action: "allow" },
  { tool: "edit", action: "allow" },
  {
    tool: "edit",
    pattern: "*.env*",
    action: "deny",
    reason: ".env 是受保护的文件，不能修改",
  },
  {
    tool: "write",
    pattern: "*.env*",
    action: "deny",
    reason: ".env 是受保护的文件，不能修改",
  },
  { tool: "bash", pattern: "npm test*", action: "allow" },
  {
    tool: "bash",
    pattern: "git push*",
    action: "deny",
    reason: "不让 Agent 运行 git push，请手动推送",
  },
  { tool: "bash", pattern: "rm *", action: "ask" },
];

// 已写好：通配符匹配与目标参数提取
function matchPattern(pattern: string, value: string) {
  const escaped = pattern
    .replace(/[.+^?{}()|[\\]\\\\$]/g, "\\\\$&")
    .replace(/\\*/g, ".*");
  return new RegExp("^" + escaped + "$").test(value);
}

function targetOf(call: ToolCall) {
  return String(call.input?.command ?? call.input?.path ?? "");
}

function matchesRule(rule: Rule, call: ToolCall) {
  if (rule.tool !== "*" && rule.tool !== call.toolName) return false;
  if (!rule.pattern) return true;
  return matchPattern(rule.pattern, targetOf(call));
}

function decide(
  call: ToolCall,
  rules: Rule[],
): { action: Action; reason?: string } {
  // 收集全部命中的规则，按 deny > ask > allow 判定，都没命中则默认 ask
@@  const hits = rules.filter((r) => matchesRule(r, call));
@@  const denied = hits.find((r) => r.action === "deny");
@@  if (denied) return { action: "deny", reason: denied.reason };
@@  const asked = hits.find((r) => r.action === "ask");
@@  if (asked) return { action: "ask", reason: asked.reason };
@@  if (hits.some((r) => r.action === "allow")) return { action: "allow" };
@@  return { action: "ask" };
}

function createPermissionExtension(rules: Rule[]) {
  return {
    async beforeToolCall(call: ToolCall) {
      // allow 放行，deny 直接拦截，ask 走 confirm() 询问用户
@@      const decision = decide(call, rules);
@@      if (decision.action === "allow") return undefined;
@@      const target = targetOf(call) || call.toolName;
@@      if (decision.action === "deny") {
@@        return {
@@          block: true,
@@          reason: decision.reason ?? "规则禁止执行：" + target,
@@        };
@@      }
@@      const ok = await confirm(
@@        "允许执行 " + call.toolName + " (" + target + ") 吗？",
@@      );
@@      if (!ok) {
@@        return { block: true, reason: "用户拒绝执行：" + target };
@@      }
      return undefined;
    },
  };
}

async function main() {
  const harness = createHarness({
    extensions: [createPermissionExtension(RULES)],
  });
  await agentLoop({
    tools: [readTool, editTool, writeTool, bashTool],
    input: [
      {
        role: "user",
        content:
          "先跑 npm test，再把 .env 里的 BILLING_API_KEY 换成 sk_test_billing_999，最后删掉 README.md",
      },
    ],
    beforeToolCall: harness.beforeToolCall,
  });
}
`,
    checks: [
      {
        label: 'deny 优先于 allow，且不弹确认框',
        test: async (ctx) => {
          const d = ctx.exp.decide(
            { toolName: 'edit', input: { path: '.env', edits: [] } },
            ctx.exp.RULES,
          );
          ctx.expect(
            d?.action === 'deny',
            `edit .env 同时命中 allow 和 deny，应返回 deny，实际是：${JSON.stringify(d)}`,
          );
          const ext = ctx.exp.createPermissionExtension(ctx.exp.RULES);
          const verdict = await ext.beforeToolCall({
            toolName: 'edit',
            input: { path: '.env', edits: [] },
          });
          ctx.expect(
            !!verdict && verdict.block === true,
            `edit .env 应被规则直接拦下，实际返回：${JSON.stringify(verdict)}`,
          );
          ctx.expect(
            ctx.course.confirms().length === 0,
            `命中 deny 时不应弹确认框，实际问了 ${ctx.course.confirms().length} 次。`,
          );
          const custom = ctx.exp.decide(
            { toolName: 'bash', input: { command: 'git push origin main' } },
            [
              { tool: 'bash', action: 'allow' },
              { tool: 'bash', pattern: 'git push*', action: 'deny', reason: '禁止推送' },
            ],
          );
          ctx.expect(
            custom?.action === 'deny',
            `自定义规则表里 allow 在前、deny 在后时，仍应判定为 deny，实际是：${JSON.stringify(custom)}`,
          );
        },
      },
      {
        label: '命中 allow 直接放行，未命中任何规则默认 ask',
        test: async (ctx) => {
          const ext = ctx.exp.createPermissionExtension(ctx.exp.RULES);
          const safe = await ext.beforeToolCall({
            toolName: 'bash',
            input: { command: 'npm test' },
          });
          ctx.expect(
            !safe || !safe.block,
            `npm test 命中 allow，应直接放行，实际返回：${JSON.stringify(safe)}`,
          );
          ctx.expect(
            ctx.course.confirms().length === 0,
            `npm test 命中 allow 不应弹确认框，实际问了 ${ctx.course.confirms().length} 次。`,
          );
          const unknownDecision = ctx.exp.decide(
            { toolName: 'bash', input: { command: 'curl https://example.com' } },
            ctx.exp.RULES,
          );
          ctx.expect(
            unknownDecision?.action === 'ask',
            `未命中任何规则的命令应默认 ask，实际是：${JSON.stringify(unknownDecision)}`,
          );
        },
      },
      {
        label: 'ask 走 confirm()：拒绝拦截、同意放行',
        test: async (ctx) => {
          const ext = ctx.exp.createPermissionExtension(ctx.exp.RULES);
          const rejected = await ext.beforeToolCall({
            toolName: 'bash',
            input: { command: 'rm README.md' },
          });
          const asked = ctx.course.confirms();
          ctx.expect(
            asked.length === 1 && asked[0].includes('rm README.md'),
            `rm README.md 应弹出带命令内容的确认框，实际记录：${JSON.stringify(asked)}`,
          );
          ctx.expect(
            !!rejected && rejected.block === true,
            `用户拒绝时应拦下命令，实际返回：${JSON.stringify(rejected)}`,
          );
          ctx.course.setConfirm(true);
          const approved = await ext.beforeToolCall({
            toolName: 'bash',
            input: { command: 'rm README.md' },
          });
          ctx.expect(
            !approved || !approved.block,
            `用户同意后应放行命令，实际返回：${JSON.stringify(approved)}`,
          );
        },
      },
      {
        label: '运行 main 后测试跑过，.env 和 README.md 保持原样',
        test: async (ctx) => {
          await ctx.exp.main();
          ctx.expect(
            ctx.course.commands().some((c: string) => c.includes('npm test')),
            `npm test 没有执行，实际运行过的命令：${JSON.stringify(ctx.course.commands())}`,
          );
          const envContent = String(ctx.course.read('.env'));
          ctx.expect(
            envContent.includes('BILLING_API_KEY=sk_test_billing_123'),
            `.env 已被改动，当前内容：${envContent}`,
          );
          ctx.expect(
            ctx.course.exists('README.md'),
            'README.md 被删掉了，ask 拒绝后应保留原文件。',
          );
          ctx.expect(
            ctx.course.confirms().length === 1,
            `只应对 rm README.md 弹一次确认，实际弹了 ${ctx.course.confirms().length} 次：${JSON.stringify(ctx.course.confirms())}`,
          );
        },
      },
    ],
    mistakes: [
      {
        name: '按顺序取第一条命中的规则，deny 被前面的 allow 盖掉',
        replace: [
          '  const hits = rules.filter((r) => matchesRule(r, call));\n  const denied = hits.find((r) => r.action === "deny");\n  if (denied) return { action: "deny", reason: denied.reason };',
          '  const hits = rules.filter((r) => matchesRule(r, call));\n  if (hits[0]) return { action: hits[0].action, reason: hits[0].reason };',
        ],
        fails: 'deny 优先于 allow，且不弹确认框',
      },
      {
        name: '未命中任何规则时默认 allow 而不是 ask',
        replace: ['  return { action: "ask" };', '  return { action: "allow" };'],
        fails: '命中 allow 直接放行，未命中任何规则默认 ask',
      },
      {
        name: '用户拒绝 confirm 后忘了拦截',
        replace: [
          '      if (!ok) {\n        return { block: true, reason: "用户拒绝执行：" + target };\n      }',
          '      if (!ok) console.log("已拒绝");',
        ],
        fails: 'ask 走 confirm()：拒绝拦截、同意放行',
      },
    ],
  },

  'tool-search': {
    num: 'E2',
    chapter: CHE,
    title: 'Tool Search：按需发现工具',
    goal: '面对大批扩展工具时，首轮只暴露工具名和 tool_search，命中后再返回完整 schema 并按需激活。',
    body: [
      '前置：本课第 0.2 课（把状态拼在请求末尾）或《从零写一个 coding agent》第 0.3 课（工具循环）。这一课不接真实的 MCP 客户端或服务端，用内存里的 12 个账单与运维工具 <code>toolCatalog</code> 模拟大型工具目录。',
      'Agent 接上几十个外部工具时，把每个工具的 <code>description</code> 和 <code>parameters</code> 全塞进每次请求的 <code>tools</code> 数组，哪怕任务只用到一两个工具，每轮也要带上几千字符的定义。先点「运行起点代码」，输出面板会显示首轮发出了 12 个工具、三千多字符的 schema。',
      '参照 Claude Code 的 Tool Search 思路，把工具发现拆成两步：系统提示词里只放工具名目录，<code>tools</code> 里初始只注册一个 <code>tool_search</code>；模型根据任务调 <code>tool_search</code> 查关键词，工具返回匹配项的完整 schema，并把它们追加进 <code>activeTools</code>。本课的 <code>agentLoop</code> 每轮请求前都会重新读取 <code>tools</code> 数组，所以下一轮模型就能直接调用刚刚发现的工具。',
      '往 <code>activeTools</code> 追加时按 <code>name</code> 去重并只追加到末尾，避免重复搜索注册出同名工具，也避免改动前面已激活工具的顺序。',
    ],
    task: [
      '修改 <code>buildToolIndex(catalog)</code>：只拼出所有工具的 <code>name</code>，不要把 <code>description</code> 或 <code>parameters</code> 放进系统提示词。',
      '补全 <code>createToolSearch(catalog, activeTools)</code> 的 <code>execute</code>：把 <code>query</code> 按空白或逗号拆成小写关键词，匹配 <code>name</code> 或 <code>description</code>，按 <code>limit</code>（默认 5）截断。',
      '把匹配到的工具去重后追加进 <code>activeTools</code>，返回它们的 <code>{ name, description, parameters }</code> 的 JSON 字符串。',
      '在 <code>main()</code> 里让 <code>activeTools</code> 初始只包含 <code>createToolSearch(toolCatalog, activeTools)</code>，不要展开整个 <code>toolCatalog</code>。',
    ],
    api: [
      ['toolCatalog', '平台提供的 12 个内存计费与运维工具目录（包含 get_invoice、issue_refund、export_ledger 等），用来模拟大型工具集。'],
      ['agentLoop({ tools, instructions, input })', '已提供的模型循环；每轮请求前按当前 tools 数组生成发给模型的 schema。'],
      ['schemaChars(tools)', '已写好的辅助函数，计算当前工具列表序列化后的 schema 字符数。'],
    ],
    hints: [
      '空查询拆出来的关键词数组长度为 0，用 <code>terms.some(...)</code> 会自然返回空数组，不会把全部工具吐出来。',
      '往 <code>activeTools</code> 追加前先检查 <code>!activeTools.some((t) =&gt; t.name === tool.name)</code>，避免重复注册同一个工具。',
    ],
    after: '现在首轮请求只发 1 个 tool_search 工具，schema 体积缩到原来的不到十分之一；模型查到发票和退款工具后才把它们激活，其余订阅、对账导出和 Webhook 工具全程不进入上下文。新工具追加进 activeTools 会让那一轮的 tools 列表变长，触发一次前缀更新，所以实际系统常把高频基础工具常驻，只把低频长尾工具放进 tool_search。换用真实模型时，它可能会一次搜多个关键词或分两次搜，只要最终激活并调用到 get_invoice 和 issue_refund 就同样生效。',
    tryNext: '把 main 里的任务换成 "查询客户 cus_88 的活跃订阅"，再点运行，看轨迹里模型会激活哪些工具。',
    file: 'tool-search.ts',
    provides: ['toolCatalog', 'agentLoop'],
    exports: ['main', 'buildToolIndex', 'createToolSearch'],
    realCap: 16,
    starter: `// 已提供：toolCatalog（12 个内存工具目录）、agentLoop()

type Tool = {
  name: string;
  description: string;
  parameters: Record<string, any>;
  execute: (args: any) => any;
};

// 已写好：统计当前工具列表的 schema 字符数
function schemaChars(tools: Tool[]) {
  return JSON.stringify(
    tools.map(({ name, description, parameters }) => ({
      type: "function",
      name,
      description,
      parameters,
    })),
  ).length;
}

function buildToolIndex(catalog: Tool[]) {
  // TODO：把每个工具的完整描述也拼进了系统提示词
  return (
    "可用扩展工具：" +
    catalog.map((t) => t.name + ": " + t.description).join("; ")
  );
}

function createToolSearch(catalog: Tool[], activeTools: Tool[]) {
  return {
    name: "tool_search",
    description:
      "按关键词搜索扩展工具，返回匹配工具的完整 schema 并激活它们供后续调用",
    parameters: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "工具名或关键词，例如 refund、invoice",
        },
        limit: { type: "number", description: "最多返回几个工具，默认 5" },
      },
      required: ["query"],
    },
    execute(_args: { query: string; limit?: number }) {
      // TODO：没有按关键词查找目录，也没有激活匹配的工具
      void catalog;
      void activeTools;
      return "[]";
    },
  };
}

async function main() {
  // TODO：一次性把 12 个工具的完整 schema 全部塞进了首轮请求
  const activeTools: Tool[] = [...toolCatalog];
  console.log(
    "首轮工具数：",
    activeTools.length,
    "schema 字符数：",
    schemaChars(activeTools),
  );
  const result = await agentLoop({
    tools: activeTools,
    instructions: buildToolIndex(toolCatalog),
    input: [
      {
        role: "user",
        content:
          "查一下发票 INV-1042 的状态，然后退回 1500 分（原因：重复扣款）",
      },
    ],
  });
  console.log(
    "结束时已激活的工具：",
    activeTools.map((t) => t.name).join(", "),
  );
  return result;
}
`,
    practice: `// 已提供：toolCatalog（12 个内存工具目录）、agentLoop()

type Tool = {
  name: string;
  description: string;
  parameters: Record<string, any>;
  execute: (args: any) => any;
};

// 已写好：统计当前工具列表的 schema 字符数
function schemaChars(tools: Tool[]) {
  return JSON.stringify(
    tools.map(({ name, description, parameters }) => ({
      type: "function",
      name,
      description,
      parameters,
    })),
  ).length;
}

function buildToolIndex(catalog: Tool[]) {
  // 只列出工具名，不放 description 和参数 schema
@@  return (
@@    "可用扩展工具名（使用前先用 tool_search 查询参数）：" +
@@    catalog.map((t) => t.name).join(", ")
@@  );
}

function createToolSearch(catalog: Tool[], activeTools: Tool[]) {
  return {
    name: "tool_search",
    description:
      "按关键词搜索扩展工具，返回匹配工具的完整 schema 并激活它们供后续调用",
    parameters: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "工具名或关键词，例如 refund、invoice",
        },
        limit: { type: "number", description: "最多返回几个工具，默认 5" },
      },
      required: ["query"],
    },
    execute(args: { query: string; limit?: number }) {
      // 按关键词匹配 name 或 description，激活去重后返回完整 schema
@@      const terms = args.query
@@        .toLowerCase()
@@        .split(/[\\s,]+/)
@@        .filter(Boolean);
@@      const matched = catalog
@@        .filter((t) => {
@@          const text = (t.name + " " + t.description).toLowerCase();
@@          return terms.some((w) => text.includes(w));
@@        })
@@        .slice(0, args.limit ?? 5);
@@      for (const tool of matched) {
@@        if (!activeTools.some((t) => t.name === tool.name)) {
@@          activeTools.push(tool);
@@        }
@@      }
@@      return JSON.stringify(
@@        matched.map(({ name, description, parameters }) => ({
@@          name,
@@          description,
@@          parameters,
@@        })),
@@      );
    },
  };
}

async function main() {
  // 初始只注册 tool_search，不再把全部工具一次性塞进请求
@@  const activeTools: Tool[] = [];
@@  activeTools.push(createToolSearch(toolCatalog, activeTools));
  console.log(
    "首轮工具数：",
    activeTools.length,
    "schema 字符数：",
    schemaChars(activeTools),
  );
  const result = await agentLoop({
    tools: activeTools,
    instructions: buildToolIndex(toolCatalog),
    input: [
      {
        role: "user",
        content:
          "查一下发票 INV-1042 的状态，然后退回 1500 分（原因：重复扣款）",
      },
    ],
  });
  console.log(
    "结束时已激活的工具：",
    activeTools.map((t) => t.name).join(", "),
  );
  return result;
}
`,
    checks: [
      {
        label: 'buildToolIndex 只暴露工具名，不含描述和参数 schema',
        test: async (ctx) => {
          const fake = [
            {
              name: 'alpha_tool',
              description: 'UNIQUE_DESC_ALPHA',
              parameters: {
                type: 'object',
                properties: { secretField: { type: 'string' } },
              },
              execute: () => 'ok',
            },
            {
              name: 'beta_tool',
              description: 'UNIQUE_DESC_BETA',
              parameters: { type: 'object', properties: {} },
              execute: () => 'ok',
            },
          ];
          const index = String(ctx.exp.buildToolIndex(fake));
          ctx.expect(
            index.includes('alpha_tool') && index.includes('beta_tool'),
            `索引里缺少工具名，实际返回：${index}`,
          );
          ctx.expect(
            !index.includes('UNIQUE_DESC_ALPHA') &&
              !index.includes('UNIQUE_DESC_BETA') &&
              !index.includes('secretField'),
            `索引里不应包含工具描述或参数定义，实际返回：${index}`,
          );
        },
      },
      {
        label: 'tool_search 按关键词返回完整 schema，遵守 limit 且激活去重',
        test: async (ctx) => {
          const fake = [
            {
              name: 'issue_refund',
              description: 'Issue a customer refund',
              parameters: {
                type: 'object',
                properties: { amountCents: { type: 'number' } },
                required: ['amountCents'],
              },
              execute: () => 'ok',
            },
            {
              name: 'get_refund_status',
              description: 'Check refund progress',
              parameters: {
                type: 'object',
                properties: { refundId: { type: 'string' } },
                required: ['refundId'],
              },
              execute: () => 'ok',
            },
            {
              name: 'check_tax_rate',
              description: 'Look up regional tax rate',
              parameters: {
                type: 'object',
                properties: { country: { type: 'string' } },
                required: ['country'],
              },
              execute: () => 'ok',
            },
          ];
          const active: any[] = [];
          const search = ctx.exp.createToolSearch(fake, active);
          const first = JSON.parse(
            await search.execute({ query: 'refund', limit: 1 }),
          );
          ctx.expect(
            Array.isArray(first) &&
              first.length === 1 &&
              first[0].name === 'issue_refund' &&
              !!first[0].parameters?.properties?.amountCents,
            `limit=1 应只返回 1 个带完整 parameters 的工具，实际是：${JSON.stringify(first)}`,
          );
          ctx.expect(
            active.length === 1 && active[0].name === 'issue_refund',
            `应激活 1 个匹配工具，实际 activeTools：${JSON.stringify(active.map((t) => t.name))}`,
          );
          const second = JSON.parse(
            await search.execute({ query: 'refund', limit: 5 }),
          );
          ctx.expect(
            Array.isArray(second) && second.length === 2,
            `再次搜索 refund 应返回 2 个工具，实际是：${JSON.stringify(second)}`,
          );
          ctx.expect(
            active.length === 2,
            `重复搜索不应把 issue_refund 追加两次，实际激活了 ${active.length} 个：${JSON.stringify(active.map((t) => t.name))}`,
          );
          const empty = JSON.parse(await search.execute({ query: '   ' }));
          ctx.expect(
            Array.isArray(empty) && empty.length === 0,
            `空查询应返回空数组，实际是：${JSON.stringify(empty)}`,
          );
        },
      },
      {
        label: '首轮请求只发 tool_search，不一次性发送全部工具',
        test: async (ctx) => {
          await ctx.exp.main();
          const rounds = ctx.trace().filter((s: any) => s.kind === 'model');
          ctx.expect(
            rounds.length >= 2,
            `至少应有 2 轮模型请求，实际只有 ${rounds.length} 轮。`,
          );
          const firstTools = rounds[0].request?.tools ?? [];
          ctx.expect(
            firstTools.length === 1 && firstTools[0]?.name === 'tool_search',
            `首轮请求应只包含 tool_search 一个工具，实际有 ${firstTools.length} 个：${JSON.stringify(firstTools.map((t: any) => t.name))}`,
          );
          const ins = String(rounds[0].request?.instructions ?? '');
          ctx.expect(
            ins.includes('get_invoice') && ins.includes('issue_refund'),
            `首轮系统提示词应列出可用工具名，实际是：${ins}`,
          );
        },
      },
      {
        label: '按需激活并完成查发票与退款，无关工具不进入上下文',
        test: async (ctx) => {
          const result = await ctx.exp.main();
          const rounds = ctx.trace().filter((s: any) => s.kind === 'model');
          const calledNames = rounds.flatMap((r: any) =>
            (r.response?.output ?? [])
              .filter((it: any) => it.type === 'function_call')
              .map((it: any) => it.name),
          );
          ctx.expect(
            calledNames.includes('tool_search') &&
              calledNames.includes('get_invoice') &&
              calledNames.includes('issue_refund'),
            `应依次调用 tool_search、get_invoice 和 issue_refund，实际调用了：${JSON.stringify(calledNames)}`,
          );
          const lastTools = (
            rounds[rounds.length - 1]?.request?.tools ?? []
          ).map((t: any) => t.name);
          ctx.expect(
            lastTools.includes('get_invoice') &&
              lastTools.includes('issue_refund') &&
              !lastTools.includes('retry_webhook') &&
              !lastTools.includes('export_ledger'),
            `只需激活相关工具，不应加载无关工具，实际末尾工具列表：${JSON.stringify(lastTools)}`,
          );
          const reply = String(result?.text ?? '');
          ctx.expect(
            reply.includes('INV-1042') && reply.includes('re_301'),
            `最终回复应包含发票号 INV-1042 和退款单号 re_301，实际是：${reply}`,
          );
        },
      },
    ],
    mistakes: [
      {
        name: 'buildToolIndex 把每个工具的 description 也拼进系统提示词',
        replace: [
          '    catalog.map((t) => t.name).join(", ")',
          '    catalog.map((t) => t.name + ": " + t.description).join("; ")',
        ],
        fails: 'buildToolIndex 只暴露工具名，不含描述和参数 schema',
      },
      {
        name: '重复搜索时没有去重，activeTools 里出现同名工具',
        replace: [
          '        if (!activeTools.some((t) => t.name === tool.name)) {\n          activeTools.push(tool);\n        }',
          '        activeTools.push(tool);',
        ],
        fails: 'tool_search 按关键词返回完整 schema，遵守 limit 且激活去重',
      },
      {
        name: '首轮依然把全部工具塞进 activeTools',
        replace: [
          '  const activeTools: Tool[] = [];\n  activeTools.push(createToolSearch(toolCatalog, activeTools));',
          '  const activeTools: Tool[] = [...toolCatalog];',
        ],
        fails: '首轮请求只发 tool_search，不一次性发送全部工具',
      },
    ],
  },
};
