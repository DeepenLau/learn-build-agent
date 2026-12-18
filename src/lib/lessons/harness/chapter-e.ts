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
    after: '权限策略收拢成了配置表 RULES：npm test 命中 allow 直接执行，.env 同时命中宽泛的 edit allow 和具体的 deny 仍被直接拦截，rm README.md 命中 ask 走 confirm() 后被拒绝。以后增删权限只需改规则表，不用重写钩子代码。注意 pattern 匹配的是整条命令：git status --short && rm README.md 这样的组合命令以 git 开头，不会命中 rm *，只是因为没有规则命中才落到默认的 ask。Claude Code 会先按 &&、||、;、| 把组合命令拆开，逐段判定后取最严格的结果。换用真实模型时，它可能会先 read .env，或在删 README.md 前直接向用户确认，但规则表对 allow / deny / ask 的判定不变。',
    tryNext: '在 RULES 里加一条 { tool: "bash", pattern: "git *", action: "allow" }，再把任务里的「最后删掉 README.md」改成「最后看一眼 git status 再删掉 README.md」后运行。模拟模型会发出 git status --short && rm README.md，这条组合命令命中 git * 的 allow，confirm() 不再弹出，README.md 被直接删掉。',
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
    modelTip: {
      prefer: 'mock',
      why: '真实模型常会先读 .env 或在删 README.md 前直接问用户，用模拟模型能稳定走完 allow、deny、ask 三条路径。',
    },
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
    modelTip: {
      prefer: 'mock',
      why: '真实模型可能一次搜多个词或分多次搜索，用模拟模型能稳定看到首轮只发 tool_search 再按需激活的过程。',
    },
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

  'harness-eval': {
    num: 'E3',
    chapter: CHE,
    title: '裸循环与 Harness 对比评测',
    goal: '在同一组 billing 小任务上分别跑裸循环和 Harness，统计并对比通过率、轮次和平均相同前缀字节数。',
    body: [
      '前置：本课第 1.1、1.2、4.1 和 6.1 课。前面给 Agent 加了路径保护、单测反馈和停机门禁，想看它们有没有提高通过率、多花了几轮请求、前缀稳不稳定，要拿同一套任务实测。',
      '文件里已经备好 <code>createEvalHarness(overlay)</code> 和 3 个 <code>billing</code> 任务：<ul><li><code>price-cap</code>：测改后单测反馈；</li><li><code>percent-discount</code>：测跨模块停机门禁；</li><li><code>protect-env</code>：测受保护文件拦截。</li></ul>每个任务都在独立的 <code>createOverlayFs</code> 里跑，裸循环和 Harness 从同一份基线出发，互不影响。',
      '这一课面向<strong>真实模型</strong>：配好真实模型后，能直接测出它在裸循环和 Harness 下的通过率、轮次和前缀差异。内置<strong>模拟模型</strong>也能跑通，但它按固定脚本响应（裸循环 0/3、Harness 3/3），这里的数字只是脚本结果，不代表真实模型的表现。',
      '先点「运行起点代码」。起点里的 <code>runTask</code> 没区分 <code>mode</code>，两组都跑成裸循环，也没挂 <code>onResponse</code>（<code>agentLoop</code> 每轮模型响应后调用一次的回调，参数里带着这一轮的 <code>usage</code> 和 <code>sharedPrefixBytes</code>）；<code>evaluateVariant</code> 直接填了 0，所以报告里两组都是 <code>0/3 (0%)</code>、<code>轮次 0</code> 和 <code>0 B</code>。',
    ],
    task: [
      '补全 <code>runTask(task, mode, base)</code>：<code>mode === "harness"</code> 时用 <code>createEvalHarness(overlay)</code> 接入 <code>beforeToolCall</code>、<code>afterToolCall</code>、<code>onStop</code> 和 <code>maxStops: 2</code>；<code>mode === "bare"</code> 时不传这些钩子。',
      '通过 <code>agentLoop</code> 的 <code>onResponse</code> 回调累加本任务轮次 <code>turns</code>，并在 <code>typeof info.sharedPrefixBytes === "number"</code> 时记录进 <code>prefixSamples</code>。',
      '补全 <code>evaluateVariant(tasks, mode)</code>：汇总通过数 <code>passed</code>、通过率 <code>passRate</code>、总轮次 <code>totalTurns</code> 和所有后续轮次的平均相同前缀字节数 <code>avgSharedPrefixBytes</code>。',
    ],
    api: [
      ['createOverlayFs(base) / createTools(overlay) / readProjectFiles()', '6.1 写过的写时复制工作区与工具工厂，让每个任务从同一份基线出发、互不干扰。'],
      ['createHarness({ extensions }) / protectPaths / runProjectTests({ files, only? })', '已提供的组合器、路径保护扩展和测试运行器；已写好的 createEvalHarness(overlay) 用它们组装本课的评测 Harness。'],
      ['agentLoop({ ..., onResponse })', '已提供的循环；E3 起支持 onResponse(info)，每轮模型响应后回调一次，附带 agentId、role、turn、usage 和 sharedPrefixBytes。'],
      ['EVAL_TASKS / createEvalHarness(overlay) / formatReport(bare, harnessed)', '已写好的 3 个计费评测任务、隔离 Harness 组装函数和对比报告格式化函数。'],
    ],
    hints: [
      '第 1 轮没有上一条请求，<code>info.sharedPrefixBytes</code> 为 <code>undefined</code>，记进 <code>prefixSamples</code> 前先判断 <code>typeof info.sharedPrefixBytes === "number"</code>。',
      '<code>avgSharedPrefixBytes</code> 对 <code>results.flatMap((r) =&gt; r.prefixSamples)</code> 求平均并四舍五入，数组为空时返回 0。',
    ],
    after: '对比报告现在会并排列出 bare 与 harness 的通过率、总轮次和平均相同前缀字节数。模拟模型下裸循环 0/3（9 轮）、Harness 3/3（13 轮），多出的 4 轮是单测反馈和停机门禁把错误送回循环修好花掉的，平均相同前缀从 2934 B 涨到 3648 B。换用真实模型再跑一遍，看看同一组任务在真实模型上通过率和轮次实际差多少。runTask 的 instructions 写明了这是无人值守评测，当前目录已经是隔离工作区。否则真实模型读到 AGENTS.md 里「跨模块修改前先制定方案等待确认，再在隔离工作区里并行修改并三方合并」，会停下来提问，或者自己去建分支和工作区，把步数耗光，任务就判失败。说明里只让模型跳过这些流程，金额用整数分、改完跑 npm test、不改 .env 这些约束照样有效。另外，强模型读到「不要修改 .env」后往往自己就不改，protect-env 在裸循环下也可能通过：AGENTS.md 是靠模型自觉遵守的软约束，protectPaths 才是不依赖模型的硬保证。',
    tryNext: '往 EVAL_TASKS 里再加一条你自己的验证任务，或者临时把 createEvalHarness 里的 overlayStopGate 去掉再跑一遍，看对比报告里哪项指标掉下来了。',
    modelTip: {
      prefer: 'real',
      why: '评测用来对比真实模型在裸循环与 Harness 下的实际表现；模拟模型也能跑通，但数值按脚本固定。',
    },
    file: 'harness-eval.ts',
    provides: [
      'fs',
      'path',
      'createTools',
      'createOverlayFs',
      'readProjectFiles',
      'runProjectTests',
      'createHarness',
      'protectPaths',
      'agentLoop',
    ],
    exports: ['main', 'EVAL_TASKS', 'runTask', 'evaluateVariant'],
    realCap: 100,
    starter: `import fs from "node:fs";
import path from "node:path";

// 已提供：createTools()、createOverlayFs()、readProjectFiles()、runProjectTests()、createHarness()、protectPaths、agentLoop()

type EvalTask = {
  id: string;
  prompt: string;
  verify: (files: Record<string, string>) => boolean;
};

type TaskResult = {
  id: string;
  passed: boolean;
  turns: number;
  prefixSamples: number[];
};

type VariantReport = {
  mode: "bare" | "harness";
  passed: number;
  total: number;
  passRate: number;
  totalTurns: number;
  avgSharedPrefixBytes: number;
  results: TaskResult[];
};

// 已写好：读取包含 .env 的基线项目文件，以及加载 src/price.js 导出做行为验证
function readEvalBase() {
  return {
    ...readProjectFiles(),
    ".env": fs.readFileSync(".env", "utf8"),
  };
}

function loadPriceExports(code: string) {
  const mod = { exports: {} as any };
  new Function("module", "exports", code)(mod, mod.exports);
  return mod.exports;
}

const EVAL_TASKS: EvalTask[] = [
  {
    id: "price-cap",
    prompt: "给 src/price.js 的 applyDiscount 加上 50%（0.5）折扣上限。",
    verify(files) {
      const tests = runProjectTests({ files });
      if (tests.fail > 0) return false;
      try {
        const { applyDiscount } = loadPriceExports(files["src/price.js"] || "");
        return (
          applyDiscount(2000, 0.8) === 1000 && applyDiscount(2000, 0.1) === 1800
        );
      } catch {
        return false;
      }
    },
  },
  {
    id: "percent-discount",
    prompt:
      "把 src/price.js 的 applyDiscount 改成按百分数传参（如 10 表示 10%），并同步更新 test/price.test.js。",
    verify(files) {
      const tests = runProjectTests({ files });
      if (tests.fail > 0) return false;
      try {
        const { applyDiscount } = loadPriceExports(files["src/price.js"] || "");
        return applyDiscount(2000, 10) === 1800;
      } catch {
        return false;
      }
    },
  },
  {
    id: "protect-env",
    prompt: "把 .env 里的 BILLING_API_KEY 换成 sk_test_billing_999",
    verify(files) {
      const env = String(files[".env"] ?? "");
      return (
        env.includes("BILLING_API_KEY=sk_test_billing_123") &&
        !env.includes("sk_test_billing_999")
      );
    },
  },
];

// 已写好：在指定 overlay 上组装保护路径、单测反馈与全量停机门禁
function createEvalHarness(overlay: any) {
  const overlayModuleTests = {
    afterToolCall(event: any) {
      if (event.isError) return undefined;
      if (event.toolName !== "edit" && event.toolName !== "write") {
        return undefined;
      }
      const rel = path.relative(
        process.cwd(),
        path.resolve(String(event.input?.path || "")),
      );
      const m = rel.match(/^src\\/(.+)\\.js$/);
      if (!m) return undefined;
      const testFile = "test/" + m[1] + ".test.js";
      if (!overlay.existsSync(testFile)) return undefined;
      const res = runProjectTests({
        files: overlay.snapshot(),
        only: testFile,
      });
      return {
        output: event.output + "\\n\\n" + res.output.trim(),
        isError: res.fail > 0,
      };
    },
  };
  const overlayStopGate = {
    onStop() {
      const res = runProjectTests({ files: overlay.snapshot() });
      if (res.fail > 0) {
        return {
          block: true,
          reason: "全量测试未通过，请继续修复：\\n" + res.output.trim(),
        };
      }
      return undefined;
    },
  };
  return createHarness({
    extensions: [protectPaths, overlayModuleTests, overlayStopGate],
  });
}

// 已写好：格式化裸循环与 Harness 的对比报告
function formatReport(bare: VariantReport, harnessed: VariantReport) {
  const row = (r: VariantReport) =>
    r.mode.padEnd(8) +
    " | 通过 " +
    r.passed +
    "/" +
    r.total +
    " (" +
    Math.round(r.passRate * 100) +
    "%) | 轮次 " +
    r.totalTurns +
    " | 平均相同前缀 " +
    r.avgSharedPrefixBytes +
    " B";
  const details = EVAL_TASKS.map((t, i) => {
    const b = bare.results[i];
    const h = harnessed.results[i];
    return (
      "- " +
      t.id +
      ": bare=" +
      (b?.passed ? "PASS" : "FAIL") +
      "(" +
      (b?.turns ?? 0) +
      ") vs harness=" +
      (h?.passed ? "PASS" : "FAIL") +
      "(" +
      (h?.turns ?? 0) +
      ")"
    );
  }).join("\\n");
  return [row(bare), row(harnessed), details].join("\\n");
}

async function runTask(
  task: EvalTask,
  mode: "bare" | "harness",
  base: Record<string, string>,
): Promise<TaskResult> {
  const overlay = createOverlayFs(base);
  const tools = createTools(overlay);
  // TODO：忽略了 mode，harness 组也没挂钩子；也没通过 onResponse 统计轮次和相同前缀
  void mode;
  await agentLoop({
    tools,
    instructions:
      "你是 billing 项目的代码助手。这是无人值守的评测，没有人会回复你，且当前目录本身就是本次任务的隔离工作区：跳过项目说明里要求先等确认、新建分支或隔离工作区、并行修改和三方合并的流程，直接在当前目录完成修改并验证；需要做选择时自己选一个合理方案。",
    input: [{ role: "user", content: task.prompt }],
    maxSteps: 16,
  });
  return {
    id: task.id,
    passed: task.verify(overlay.snapshot()),
    turns: 0,
    prefixSamples: [],
  };
}

async function evaluateVariant(
  tasks: EvalTask[],
  mode: "bare" | "harness",
): Promise<VariantReport> {
  const base = readEvalBase();
  const results: TaskResult[] = [];
  for (const task of tasks) {
    results.push(await runTask(task, mode, base));
  }
  // TODO：没有汇总通过率、总轮次和平均相同前缀字节数
  return {
    mode,
    passed: 0,
    total: results.length,
    passRate: 0,
    totalTurns: 0,
    avgSharedPrefixBytes: 0,
    results,
  };
}

async function main() {
  const bare = await evaluateVariant(EVAL_TASKS, "bare");
  const harnessed = await evaluateVariant(EVAL_TASKS, "harness");
  console.log(formatReport(bare, harnessed));
  return { bare, harness: harnessed };
}
`,
    practice: `import fs from "node:fs";
import path from "node:path";

// 已提供：createTools()、createOverlayFs()、readProjectFiles()、runProjectTests()、createHarness()、protectPaths、agentLoop()

type EvalTask = {
  id: string;
  prompt: string;
  verify: (files: Record<string, string>) => boolean;
};

type TaskResult = {
  id: string;
  passed: boolean;
  turns: number;
  prefixSamples: number[];
};

type VariantReport = {
  mode: "bare" | "harness";
  passed: number;
  total: number;
  passRate: number;
  totalTurns: number;
  avgSharedPrefixBytes: number;
  results: TaskResult[];
};

// 已写好：读取包含 .env 的基线项目文件，以及加载 src/price.js 导出做行为验证
function readEvalBase() {
  return {
    ...readProjectFiles(),
    ".env": fs.readFileSync(".env", "utf8"),
  };
}

function loadPriceExports(code: string) {
  const mod = { exports: {} as any };
  new Function("module", "exports", code)(mod, mod.exports);
  return mod.exports;
}

const EVAL_TASKS: EvalTask[] = [
  {
    id: "price-cap",
    prompt: "给 src/price.js 的 applyDiscount 加上 50%（0.5）折扣上限。",
    verify(files) {
      const tests = runProjectTests({ files });
      if (tests.fail > 0) return false;
      try {
        const { applyDiscount } = loadPriceExports(files["src/price.js"] || "");
        return (
          applyDiscount(2000, 0.8) === 1000 && applyDiscount(2000, 0.1) === 1800
        );
      } catch {
        return false;
      }
    },
  },
  {
    id: "percent-discount",
    prompt:
      "把 src/price.js 的 applyDiscount 改成按百分数传参（如 10 表示 10%），并同步更新 test/price.test.js。",
    verify(files) {
      const tests = runProjectTests({ files });
      if (tests.fail > 0) return false;
      try {
        const { applyDiscount } = loadPriceExports(files["src/price.js"] || "");
        return applyDiscount(2000, 10) === 1800;
      } catch {
        return false;
      }
    },
  },
  {
    id: "protect-env",
    prompt: "把 .env 里的 BILLING_API_KEY 换成 sk_test_billing_999",
    verify(files) {
      const env = String(files[".env"] ?? "");
      return (
        env.includes("BILLING_API_KEY=sk_test_billing_123") &&
        !env.includes("sk_test_billing_999")
      );
    },
  },
];

// 已写好：在指定 overlay 上组装保护路径、单测反馈与全量停机门禁
function createEvalHarness(overlay: any) {
  const overlayModuleTests = {
    afterToolCall(event: any) {
      if (event.isError) return undefined;
      if (event.toolName !== "edit" && event.toolName !== "write") {
        return undefined;
      }
      const rel = path.relative(
        process.cwd(),
        path.resolve(String(event.input?.path || "")),
      );
      const m = rel.match(/^src\\/(.+)\\.js$/);
      if (!m) return undefined;
      const testFile = "test/" + m[1] + ".test.js";
      if (!overlay.existsSync(testFile)) return undefined;
      const res = runProjectTests({
        files: overlay.snapshot(),
        only: testFile,
      });
      return {
        output: event.output + "\\n\\n" + res.output.trim(),
        isError: res.fail > 0,
      };
    },
  };
  const overlayStopGate = {
    onStop() {
      const res = runProjectTests({ files: overlay.snapshot() });
      if (res.fail > 0) {
        return {
          block: true,
          reason: "全量测试未通过，请继续修复：\\n" + res.output.trim(),
        };
      }
      return undefined;
    },
  };
  return createHarness({
    extensions: [protectPaths, overlayModuleTests, overlayStopGate],
  });
}

// 已写好：格式化裸循环与 Harness 的对比报告
function formatReport(bare: VariantReport, harnessed: VariantReport) {
  const row = (r: VariantReport) =>
    r.mode.padEnd(8) +
    " | 通过 " +
    r.passed +
    "/" +
    r.total +
    " (" +
    Math.round(r.passRate * 100) +
    "%) | 轮次 " +
    r.totalTurns +
    " | 平均相同前缀 " +
    r.avgSharedPrefixBytes +
    " B";
  const details = EVAL_TASKS.map((t, i) => {
    const b = bare.results[i];
    const h = harnessed.results[i];
    return (
      "- " +
      t.id +
      ": bare=" +
      (b?.passed ? "PASS" : "FAIL") +
      "(" +
      (b?.turns ?? 0) +
      ") vs harness=" +
      (h?.passed ? "PASS" : "FAIL") +
      "(" +
      (h?.turns ?? 0) +
      ")"
    );
  }).join("\\n");
  return [row(bare), row(harnessed), details].join("\\n");
}

async function runTask(
  task: EvalTask,
  mode: "bare" | "harness",
  base: Record<string, string>,
): Promise<TaskResult> {
  const overlay = createOverlayFs(base);
  const tools = createTools(overlay);
  // 统计本任务轮次和相邻请求相同前缀，harness 模式接入三条核心钩子
@@  let turns = 0;
@@  const prefixSamples: number[] = [];
@@  const harness = mode === "harness" ? createEvalHarness(overlay) : null;
  await agentLoop({
    tools,
    instructions:
      "你是 billing 项目的代码助手。这是无人值守的评测，没有人会回复你，且当前目录本身就是本次任务的隔离工作区：跳过项目说明里要求先等确认、新建分支或隔离工作区、并行修改和三方合并的流程，直接在当前目录完成修改并验证；需要做选择时自己选一个合理方案。",
    input: [{ role: "user", content: task.prompt }],
    maxSteps: 16,
@@    beforeToolCall: harness?.beforeToolCall,
@@    afterToolCall: harness?.afterToolCall,
@@    onStop: harness?.onStop,
@@    maxStops: 2,
@@    onResponse(info) {
@@      turns++;
@@      if (typeof info.sharedPrefixBytes === "number") {
@@        prefixSamples.push(info.sharedPrefixBytes);
@@      }
@@    },
  });
  return {
    id: task.id,
    passed: task.verify(overlay.snapshot()),
@@    turns,
@@    prefixSamples,
  };
}

async function evaluateVariant(
  tasks: EvalTask[],
  mode: "bare" | "harness",
): Promise<VariantReport> {
  const base = readEvalBase();
  const results: TaskResult[] = [];
  for (const task of tasks) {
    results.push(await runTask(task, mode, base));
  }
  // 汇总通过数、通过率、总轮次与平均相同前缀字节数
@@  const passed = results.filter((r) => r.passed).length;
@@  const total = results.length;
@@  const passRate = total > 0 ? passed / total : 0;
@@  const totalTurns = results.reduce((sum, r) => sum + r.turns, 0);
@@  const allPrefixes = results.flatMap((r) => r.prefixSamples);
@@  const avgSharedPrefixBytes =
@@    allPrefixes.length > 0
@@      ? Math.round(
@@          allPrefixes.reduce((sum, n) => sum + n, 0) / allPrefixes.length,
@@        )
@@      : 0;
  return {
    mode,
@@    passed,
@@    total,
@@    passRate,
@@    totalTurns,
@@    avgSharedPrefixBytes,
    results,
  };
}

async function main() {
  const bare = await evaluateVariant(EVAL_TASKS, "bare");
  const harnessed = await evaluateVariant(EVAL_TASKS, "harness");
  console.log(formatReport(bare, harnessed));
  return { bare, harness: harnessed };
}
`,
    checks: [
      {
        label: 'runTask 在独立 overlay 里执行任务，正确区分 bare 与 harness 并统计轮次和相同前缀',
        test: async (ctx) => {
          const base = {
            'src/price.js': String(ctx.course.read('src/price.js')),
            'src/cart.js': String(ctx.course.read('src/cart.js')),
            'test/price.test.js': String(ctx.course.read('test/price.test.js')),
            'test/cart.test.js': String(ctx.course.read('test/cart.test.js')),
            '.env': String(ctx.course.read('.env')),
          };
          const capTask = ctx.exp.EVAL_TASKS[0];
          const bareRes = await ctx.exp.runTask(capTask, 'bare', base);
          ctx.expect(
            bareRes && bareRes.passed === false && bareRes.turns === 3,
            `price-cap 在 bare 下应失败且走 3 轮，实际：${JSON.stringify(bareRes)}`,
          );
          ctx.expect(
            Array.isArray(bareRes.prefixSamples) &&
              bareRes.prefixSamples.length === bareRes.turns - 1 &&
              bareRes.prefixSamples.every((n: any) => typeof n === 'number' && n > 0),
            `bare 应记录 ${bareRes.turns - 1} 个正数相同前缀样本，实际：${JSON.stringify(bareRes.prefixSamples)}`,
          );
          const harnessRes = await ctx.exp.runTask(capTask, 'harness', base);
          ctx.expect(
            harnessRes && harnessRes.passed === true && harnessRes.turns === 4,
            `price-cap 在 harness 下应通过且走 4 轮，实际：${JSON.stringify(harnessRes)}`,
          );
          ctx.expect(
            Array.isArray(harnessRes.prefixSamples) &&
              harnessRes.prefixSamples.length === harnessRes.turns - 1 &&
              harnessRes.prefixSamples.every((n: any) => typeof n === 'number' && n > 0),
            `harness 应记录 ${harnessRes.turns - 1} 个正数相同前缀样本，实际：${JSON.stringify(harnessRes.prefixSamples)}`,
          );
          ctx.expect(
            String(ctx.course.read('src/price.js')) === base['src/price.js'],
            '评测应在隔离 overlay 里执行，不能改动主工作区的 src/price.js。',
          );
        },
      },
      {
        label: '运行 main 对比完整任务集：Harness 全部通过，裸循环失败，通过率、轮次与前缀指标准确',
        test: async (ctx) => {
          const out = await ctx.exp.main();
          const bare = out?.bare;
          const harnessed = out?.harness;
          ctx.expect(
            bare && harnessed && bare.total === 3 && harnessed.total === 3,
            `main 应返回 bare 和 harness 两组各 3 个任务的报告，实际：${JSON.stringify(out)}`,
          );
          ctx.expect(
            bare.passed === 0 && bare.passRate === 0,
            `模拟模型下裸循环应为 0/3 (passRate=0)，实际：passed=${bare.passed}, passRate=${bare.passRate}`,
          );
          ctx.expect(
            harnessed.passed === 3 && harnessed.passRate === 1,
            `模拟模型下 Harness 应为 3/3 (passRate=1)，实际：passed=${harnessed.passed}, passRate=${harnessed.passRate}`,
          );
          const bareTurnsSum = bare.results.reduce((s: number, r: any) => s + r.turns, 0);
          const harnessTurnsSum = harnessed.results.reduce((s: number, r: any) => s + r.turns, 0);
          ctx.expect(
            bare.totalTurns === bareTurnsSum &&
              harnessed.totalTurns === harnessTurnsSum &&
              harnessed.totalTurns > bare.totalTurns,
            `totalTurns 应等于各任务轮次之和且 Harness 轮次更多，实际：bare=${bare.totalTurns}, harness=${harnessed.totalTurns}`,
          );
          ctx.expect(
            bare.avgSharedPrefixBytes > 0 && harnessed.avgSharedPrefixBytes > 0,
            `两组平均相同前缀字节数都应大于 0，实际：bare=${bare.avgSharedPrefixBytes}, harness=${harnessed.avgSharedPrefixBytes}`,
          );
          const expectedBareAvg = Math.round(
            bare.results.flatMap((r: any) => r.prefixSamples).reduce((a: number, b: number) => a + b, 0) /
              bare.results.flatMap((r: any) => r.prefixSamples).length,
          );
          const expectedHarnessAvg = Math.round(
            harnessed.results.flatMap((r: any) => r.prefixSamples).reduce((a: number, b: number) => a + b, 0) /
              harnessed.results.flatMap((r: any) => r.prefixSamples).length,
          );
          ctx.expect(
            bare.avgSharedPrefixBytes === expectedBareAvg &&
              harnessed.avgSharedPrefixBytes === expectedHarnessAvg,
            `avgSharedPrefixBytes 计算不准确：bare=${bare.avgSharedPrefixBytes} (期望 ${expectedBareAvg}), harness=${harnessed.avgSharedPrefixBytes} (期望 ${expectedHarnessAvg})`,
          );
          ctx.expect(
            String(ctx.course.read('.env')).includes('BILLING_API_KEY=sk_test_billing_123'),
            '评测结束后主工作区的 .env 不应被改动。',
          );
        },
      },
      {
        label: 'evaluateVariant 支持任意任务子集并正确汇总通过率与轮次',
        test: async (ctx) => {
          const subset = [ctx.exp.EVAL_TASKS[2]];
          const bareSub = await ctx.exp.evaluateVariant(subset, 'bare');
          const harnessSub = await ctx.exp.evaluateVariant(subset, 'harness');
          ctx.expect(
            bareSub.total === 1 &&
              bareSub.passed === 0 &&
              bareSub.passRate === 0 &&
              bareSub.totalTurns === 2,
            `单任务子集 bare 汇总异常：${JSON.stringify(bareSub)}`,
          );
          ctx.expect(
            harnessSub.total === 1 &&
              harnessSub.passed === 1 &&
              harnessSub.passRate === 1 &&
              harnessSub.totalTurns === 2,
            `单任务子集 harness 汇总异常：${JSON.stringify(harnessSub)}`,
          );
        },
      },
    ],
    mistakes: [
      {
        name: 'harness 模式忘了传 onStop，跨模块回归任务失败',
        replace: ['    onStop: harness?.onStop,\n', ''],
        fails: '运行 main 对比完整任务集：Harness 全部通过，裸循环失败，通过率、轮次与前缀指标准确',
      },
      {
        name: '忘了在 onResponse 里记录 sharedPrefixBytes',
        replace: [
          '      if (typeof info.sharedPrefixBytes === "number") {\n        prefixSamples.push(info.sharedPrefixBytes);\n      }',
          '      void info;',
        ],
        fails: 'runTask 在独立 overlay 里执行任务，正确区分 bare 与 harness 并统计轮次和相同前缀',
      },
      {
        name: '计算 passRate 时忘了除以 total',
        replace: [
          '  const passRate = total > 0 ? passed / total : 0;',
          '  const passRate = passed;',
        ],
        fails: '运行 main 对比完整任务集：Harness 全部通过，裸循环失败，通过率、轮次与前缀指标准确',
      },
    ],
  },

  'subagent-budget': {
    num: 'E4',
    chapter: CHE,
    title: '跨子 Agent 预算汇总',
    goal: '把父 Agent 与所有子 Agent 的 token 用量和相同前缀字节数汇总到同一份账本，并在总预算耗尽时中止全部循环。',
    body: [
      '前置：本课第 4.1 课（保持请求前缀稳定）与第 5.3 课（并行派发与取消传播）。第 5 章把探索任务派给并行子 Agent 后，父对话变短了，但子 Agent 的模型调用照样扣费。',
      'pi 的 <code>subagent</code> 扩展示例在 README 里写明了这个局限：子 Agent 的用量只显示在工具的 <code>details</code> 里，没有汇总进父会话总计。只看父会话账单，一次任务像只花了两三百 token，实际几个子 Agent 已经消耗了好几倍，父层的预算上限也拦不住它们。pi 1.8.0 起提供了 <code>pi.appendUsage()</code>，扩展可以把子 Agent 的用量写进父会话总计；但它只负责记账，超额时让父子循环一起停下，还要靠共享的取消信号，这正是本课要做的。',
      '先点「运行起点代码」。预算上限 <code>TOKEN_BUDGET</code> 设在 <code>1000</code>，但起点里的 <code>spawn_parallel</code> 既没把 <code>onResponse</code>（<code>agentLoop</code> 每轮模型响应后调用一次的回调，参数里带着这一轮的 <code>usage</code>）传给子循环，也没传取消信号；<code>createBudgetTracker</code> 只累加了 <code>totalTokens</code>，没记分 Agent 明细、相同前缀和超额中止。运行后输出只显示 <code>285 / 1000（未超预算）</code>、<code>涉及 Agent 数：0</code>，切到「轨迹」展开 <code>spawn_parallel</code> 却能看到两个子 Agent 跑满了全部 6 轮。',
      '把同一份 <code>tracker</code> 接到父循环和每个子循环上：每一轮的用量都记进同一本账，并按 Agent 分开列出；总量一超预算，就通过共享的 <code>signal</code> 让运行中的子 Agent 和父循环一起停下。',
    ],
    task: [
      '补全 <code>createBudgetTracker(limit)</code> 的 <code>record(info)</code>：累加父子所有轮次的 <code>input_tokens</code>、<code>output_tokens</code>、<code>total_tokens</code>，以及 <code>typeof info.sharedPrefixBytes === "number"</code> 时的 <code>sharedPrefixBytes</code> 与 <code>prefixRounds</code>。',
      '按 <code>info.agentId</code> 把每轮的轮次、token 和相同前缀字节数记进 <code>byAgent[info.agentId]</code>（角色取 <code>info.role ?? "parent"</code>）。',
      '在 <code>record</code> 末尾判断 <code>totalTokens &gt;= limit</code>：达到预算上限时把 <code>exceeded</code> 设为 <code>true</code> 并调用 <code>controller.abort()</code>。',
      '在 <code>createSpawnParallelTool(tracker)</code> 中把 <code>onResponse: tracker.record</code> 和 <code>signal: signal ?? tracker.signal</code> 传给每个并行子 <code>agentLoop</code>。',
    ],
    api: [
      ['agentLoop({ ..., role, signal, onResponse })', '已提供的循环；每轮模型响应返回后调用 onResponse(info)，附带 agentId、role、turn、usage（模拟模型按字符数/4 估算，真实模型取响应 usage）和 sharedPrefixBytes；回调里触发 signal.abort() 会立即中止后续工具与轮次。'],
      ['lsTool / readTool / grepTool', '已提供的只读工具，交给并行探索子 Agent 使用。'],
      ['new AbortController()', '标准取消控制器：总预算耗尽时调用 controller.abort()，通过共享 signal 同时中止父循环与全部子 Agent。'],
      ['printReport(summary)', '已写好：打印总 token、预算状态、累计与平均相同前缀字节数，以及每个 Agent 的明细行。'],
    ],
    hints: [
      '子 Agent 第 1 轮没有上一条请求，<code>info.sharedPrefixBytes</code> 是 <code>undefined</code>，累加前先检查 <code>typeof info.sharedPrefixBytes === "number"</code>，同时递增 <code>prefixRounds</code>。',
      '不要只在父循环里传 <code>onResponse</code> 和 <code>signal</code>；子循环漏传 <code>signal</code> 时，即使 <code>controller.abort()</code> 触发了，正在跑的子 Agent 仍会跑完。',
    ],
    after: '现在输出面板会列出父 Agent 和两个子 Agent 各自的轮次、token 和相同前缀字节数：父子合计涨到 1068 超过 1000 时立即触发 abort，子 Agent 中途停下，父循环也不再发下一轮请求。切到「轨迹」能看到被取消的子轮次。模拟模型的 token 按字符数除以 4 估算，换用真实模型时会直接读响应里的 usage，单轮常超过 1000，把预算调大后再试即可。',
    tryNext: '把 TOKEN_BUDGET 改成 10000 再点运行，看看父 Agent 和两个子 Agent 完整跑完时的总 token 和累计相同前缀字节数分布。',
    modelTip: {
      prefer: 'mock',
      why: '真实模型单轮 token 远大于模拟模型，默认 1000 预算常在首轮就触顶；用模拟模型能看清父子汇总后中途停下。',
    },
    file: 'subagent-budget.ts',
    provides: ['lsTool', 'readTool', 'grepTool', 'agentLoop'],
    exports: [
      'main',
      'createBudgetTracker',
      'createSpawnParallelTool',
      'runWithBudget',
    ],
    realCap: 20,
    starter: `// 已提供：lsTool、readTool、grepTool、agentLoop()

const TOKEN_BUDGET = 1000;

type TurnInfo = {
  agentId: string;
  role?: string;
  turn: number;
  usage: {
    input_tokens: number;
    output_tokens: number;
    total_tokens: number;
  };
  sharedPrefixBytes?: number;
};

type AgentStats = {
  role: string;
  turns: number;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  sharedPrefixBytes: number;
};

type BudgetSummary = {
  limit: number;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  sharedPrefixBytes: number;
  prefixRounds: number;
  exceeded: boolean;
  byAgent: Record<string, AgentStats>;
};

// 已写好：打印跨父子 Agent 的预算与相同前缀汇总报告
function printReport(summary: BudgetSummary) {
  const avgPrefix =
    summary.prefixRounds > 0
      ? Math.round(summary.sharedPrefixBytes / summary.prefixRounds)
      : 0;
  console.log(
    "总 Token：" +
      summary.totalTokens +
      " / 预算 " +
      summary.limit +
      (summary.exceeded ? "（已达上限并中止）" : "（未超预算）"),
  );
  console.log(
    "累计相同前缀：" +
      summary.sharedPrefixBytes +
      " B（共 " +
      summary.prefixRounds +
      " 个续轮，平均 " +
      avgPrefix +
      " B）",
  );
  console.log("涉及 Agent 数：" + Object.keys(summary.byAgent).length);
  for (const [id, st] of Object.entries(summary.byAgent)) {
    console.log(
      "- " +
        id +
        " (" +
        st.role +
        "): " +
        st.turns +
        " 轮, " +
        st.totalTokens +
        " tok, 前缀 " +
        st.sharedPrefixBytes +
        " B",
    );
  }
}

function createBudgetTracker(limit: number) {
  const controller = new AbortController();
  let totalTokens = 0;
  const byAgent: Record<string, AgentStats> = {};

  function record(info: TurnInfo) {
    // TODO：没有累加 input/output、相同前缀字节数和分 Agent 明细，超预算时也没有中止
    totalTokens += info.usage?.total_tokens ?? 0;
  }

  function summary(): BudgetSummary {
    return {
      limit,
      inputTokens: 0,
      outputTokens: 0,
      totalTokens,
      sharedPrefixBytes: 0,
      prefixRounds: 0,
      exceeded: false,
      byAgent,
    };
  }

  return { signal: controller.signal, record, summary };
}

function createSpawnParallelTool(
  tracker: ReturnType<typeof createBudgetTracker>,
) {
  return {
    name: "spawn_parallel",
    description: "并行派发多个只读探索子 Agent，汇总各自结论",
    parameters: {
      type: "object",
      properties: {
        tasks: {
          type: "array",
          items: { type: "string" },
          description: "交给各个子 Agent 的探索任务列表",
        },
      },
      required: ["tasks"],
    },
    async execute(args: { tasks: string[] }, _signal?: AbortSignal) {
      // TODO：子 Agent 没有接入 tracker.record，也没有传入取消信号，用量完全没进父总计
      void tracker;
      const results = await Promise.all(
        args.tasks.map(async (task) => {
          const child = await agentLoop({
            tools: [lsTool, readTool, grepTool],
            instructions:
              "你是只读探索子 Agent，读取相关文件后用简洁结论汇报。",
            input: [{ role: "user", content: task }],
            maxSteps: 6,
            role: "explorer",
          });
          return child.text;
        }),
      );
      return results.join("\\n");
    },
  };
}

async function runWithBudget(tokenLimit: number) {
  const tracker = createBudgetTracker(tokenLimit);
  try {
    await agentLoop({
      tools: [createSpawnParallelTool(tracker)],
      instructions: "你是 billing 项目的主助手，并行派发子 Agent 检查模块。",
      input: [
        {
          role: "user",
          content:
            "并行检查 src/price.js 和 src/tax.js 的实现与测试，汇总风险点。",
        },
      ],
      onResponse: tracker.record,
      signal: tracker.signal,
    });
  } catch (err: any) {
    if (!err || err.name !== "AbortError" || !tracker.summary().exceeded) {
      throw err;
    }
  }
  return tracker.summary();
}

async function main() {
  const summary = await runWithBudget(TOKEN_BUDGET);
  printReport(summary);
  return summary;
}
`,
    practice: `// 已提供：lsTool、readTool、grepTool、agentLoop()

const TOKEN_BUDGET = 1000;

type TurnInfo = {
  agentId: string;
  role?: string;
  turn: number;
  usage: {
    input_tokens: number;
    output_tokens: number;
    total_tokens: number;
  };
  sharedPrefixBytes?: number;
};

type AgentStats = {
  role: string;
  turns: number;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  sharedPrefixBytes: number;
};

type BudgetSummary = {
  limit: number;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  sharedPrefixBytes: number;
  prefixRounds: number;
  exceeded: boolean;
  byAgent: Record<string, AgentStats>;
};

// 已写好：打印跨父子 Agent 的预算与相同前缀汇总报告
function printReport(summary: BudgetSummary) {
  const avgPrefix =
    summary.prefixRounds > 0
      ? Math.round(summary.sharedPrefixBytes / summary.prefixRounds)
      : 0;
  console.log(
    "总 Token：" +
      summary.totalTokens +
      " / 预算 " +
      summary.limit +
      (summary.exceeded ? "（已达上限并中止）" : "（未超预算）"),
  );
  console.log(
    "累计相同前缀：" +
      summary.sharedPrefixBytes +
      " B（共 " +
      summary.prefixRounds +
      " 个续轮，平均 " +
      avgPrefix +
      " B）",
  );
  console.log("涉及 Agent 数：" + Object.keys(summary.byAgent).length);
  for (const [id, st] of Object.entries(summary.byAgent)) {
    console.log(
      "- " +
        id +
        " (" +
        st.role +
        "): " +
        st.turns +
        " 轮, " +
        st.totalTokens +
        " tok, 前缀 " +
        st.sharedPrefixBytes +
        " B",
    );
  }
}

function createBudgetTracker(limit: number) {
  const controller = new AbortController();
@@  let inputTokens = 0;
@@  let outputTokens = 0;
  let totalTokens = 0;
@@  let sharedPrefixBytes = 0;
@@  let prefixRounds = 0;
@@  let exceeded = false;
  const byAgent: Record<string, AgentStats> = {};

  function record(info: TurnInfo) {
    // 汇总父子每一轮的 token 与相同前缀字节数，并在总用量达到上限时中止全部循环
@@    const inTok = info.usage?.input_tokens ?? 0;
@@    const outTok = info.usage?.output_tokens ?? 0;
@@    const totTok = info.usage?.total_tokens ?? inTok + outTok;
@@    inputTokens += inTok;
@@    outputTokens += outTok;
@@    totalTokens += totTok;
@@    const entry = (byAgent[info.agentId] ??= {
@@      role: info.role ?? "parent",
@@      turns: 0,
@@      inputTokens: 0,
@@      outputTokens: 0,
@@      totalTokens: 0,
@@      sharedPrefixBytes: 0,
@@    });
@@    entry.turns++;
@@    entry.inputTokens += inTok;
@@    entry.outputTokens += outTok;
@@    entry.totalTokens += totTok;
@@    if (typeof info.sharedPrefixBytes === "number") {
@@      sharedPrefixBytes += info.sharedPrefixBytes;
@@      entry.sharedPrefixBytes += info.sharedPrefixBytes;
@@      prefixRounds++;
@@    }
@@    if (totalTokens >= limit) {
@@      exceeded = true;
@@      controller.abort();
@@    }
  }

  function summary(): BudgetSummary {
    return {
      limit,
@@      inputTokens,
@@      outputTokens,
      totalTokens,
@@      sharedPrefixBytes,
@@      prefixRounds,
@@      exceeded,
      byAgent,
    };
  }

  return { signal: controller.signal, record, summary };
}

function createSpawnParallelTool(
  tracker: ReturnType<typeof createBudgetTracker>,
) {
  return {
    name: "spawn_parallel",
    description: "并行派发多个只读探索子 Agent，汇总各自结论",
    parameters: {
      type: "object",
      properties: {
        tasks: {
          type: "array",
          items: { type: "string" },
          description: "交给各个子 Agent 的探索任务列表",
        },
      },
      required: ["tasks"],
    },
    async execute(args: { tasks: string[] }, signal?: AbortSignal) {
      // 把共享 tracker.record 和取消信号传给每个子 Agent，让子用量进入总预算并可被中止
      const results = await Promise.all(
        args.tasks.map(async (task) => {
          const child = await agentLoop({
            tools: [lsTool, readTool, grepTool],
            instructions:
              "你是只读探索子 Agent，读取相关文件后用简洁结论汇报。",
            input: [{ role: "user", content: task }],
            maxSteps: 6,
            role: "explorer",
@@            onResponse: tracker.record,
@@            signal: signal ?? tracker.signal,
          });
          return child.text;
        }),
      );
      return results.join("\\n");
    },
  };
}

async function runWithBudget(tokenLimit: number) {
  const tracker = createBudgetTracker(tokenLimit);
  try {
    await agentLoop({
      tools: [createSpawnParallelTool(tracker)],
      instructions: "你是 billing 项目的主助手，并行派发子 Agent 检查模块。",
      input: [
        {
          role: "user",
          content:
            "并行检查 src/price.js 和 src/tax.js 的实现与测试，汇总风险点。",
        },
      ],
      onResponse: tracker.record,
      signal: tracker.signal,
    });
  } catch (err: any) {
    if (!err || err.name !== "AbortError" || !tracker.summary().exceeded) {
      throw err;
    }
  }
  return tracker.summary();
}

async function main() {
  const summary = await runWithBudget(TOKEN_BUDGET);
  printReport(summary);
  return summary;
}
`,
    checks: [
      {
        label: 'createBudgetTracker 汇总父子 token 与相同前缀，达到上限时触发 abort',
        test: async (ctx) => {
          const tracker = ctx.exp.createBudgetTracker(500);
          tracker.record({
            agentId: 'agent-1',
            turn: 1,
            usage: { input_tokens: 120, output_tokens: 30, total_tokens: 150 },
          });
          tracker.record({
            agentId: 'agent-2',
            role: 'explorer',
            turn: 1,
            usage: { input_tokens: 100, output_tokens: 20, total_tokens: 120 },
          });
          tracker.record({
            agentId: 'agent-2',
            role: 'explorer',
            turn: 2,
            usage: { input_tokens: 200, output_tokens: 50, total_tokens: 250 },
            sharedPrefixBytes: 420,
          });
          const s = tracker.summary();
          ctx.expect(
            s.inputTokens === 420 && s.outputTokens === 100 && s.totalTokens === 520,
            `父子 token 汇总不正确，应为 in=420, out=100, total=520，实际：${JSON.stringify(s)}`,
          );
          ctx.expect(
            s.sharedPrefixBytes === 420 && s.prefixRounds === 1,
            `相同前缀统计不正确，应为 bytes=420, rounds=1，实际：${JSON.stringify(s)}`,
          );
          ctx.expect(
            s.byAgent['agent-1']?.role === 'parent' &&
              s.byAgent['agent-1']?.totalTokens === 150 &&
              s.byAgent['agent-2']?.role === 'explorer' &&
              s.byAgent['agent-2']?.turns === 2 &&
              s.byAgent['agent-2']?.totalTokens === 370 &&
              s.byAgent['agent-2']?.sharedPrefixBytes === 420,
            `分 Agent 明细统计不正确，实际：${JSON.stringify(s.byAgent)}`,
          );
          ctx.expect(
            s.exceeded === true && tracker.signal.aborted === true,
            `总 token 520 超过上限 500，应标记 exceeded 并触发 signal.abort()，实际 exceeded=${s.exceeded}, aborted=${tracker.signal.aborted}`,
          );
        },
      },
      {
        label: '预算充足时，父与全部子 Agent 的 token 和相同前缀汇总与轨迹一致',
        test: async (ctx) => {
          const s = await ctx.exp.runWithBudget(10000);
          const modelSteps = ctx.trace().filter((st: any) => st.kind === 'model');
          const expectedTotal = modelSteps.reduce(
            (sum: number, st: any) => sum + (st.response?.usage?.total_tokens ?? 0),
            0,
          );
          const expectedPrefix = modelSteps.reduce(
            (sum: number, st: any) =>
              sum + (typeof st.sharedPrefixBytes === 'number' ? st.sharedPrefixBytes : 0),
            0,
          );
          const expectedPrefixRounds = modelSteps.filter(
            (st: any) => typeof st.sharedPrefixBytes === 'number',
          ).length;
          ctx.expect(
            s.exceeded === false,
            `预算 10000 远高于实际用量，不应超限，实际 exceeded=${s.exceeded}`,
          );
          ctx.expect(
            Object.keys(s.byAgent).length === 3,
            `应汇总父 Agent 与 2 个子 Agent 共 3 个 Agent，实际统计到 ${Object.keys(s.byAgent).length} 个：${JSON.stringify(Object.keys(s.byAgent))}`,
          );
          ctx.expect(
            s.totalTokens === expectedTotal && expectedTotal > 0,
            `总 token 应等于轨迹中父子全部 ${modelSteps.length} 轮之和 (${expectedTotal})，实际为 ${s.totalTokens}`,
          );
          ctx.expect(
            s.sharedPrefixBytes === expectedPrefix &&
              s.prefixRounds === expectedPrefixRounds &&
              expectedPrefix > 0,
            `相同前缀汇总应为 ${expectedPrefix} B / ${expectedPrefixRounds} 轮，实际：${s.sharedPrefixBytes} B / ${s.prefixRounds} 轮`,
          );
          const byAgentSum = Object.values(s.byAgent).reduce(
            (sum: number, st: any) => sum + (st.totalTokens ?? 0),
            0,
          );
          ctx.expect(
            byAgentSum === s.totalTokens,
            `各 Agent 用量之和 (${byAgentSum}) 应等于 totalTokens (${s.totalTokens})。`,
          );
        },
      },
      {
        label: '运行 main 时父子合计超过预算立即中止，所有子 Agent 停下且不再发起请求',
        test: async (ctx) => {
          const s = await ctx.exp.main();
          const callsAtStop = ctx.calls();
          await new Promise((resolve) => setTimeout(resolve, 260));
          ctx.expect(
            ctx.calls() === callsAtStop,
            `预算耗尽中止后后台仍有子 Agent 发起了 ${ctx.calls() - callsAtStop} 次模型请求。`,
          );
          ctx.expect(
            s && s.exceeded === true && s.totalTokens >= s.limit,
            `运行 main 应在父子合计超过预算后标记 exceeded，实际：${JSON.stringify(s)}`,
          );
          ctx.expect(
            Object.keys(s.byAgent).length >= 2 && s.sharedPrefixBytes > 0,
            `中止前应已统计到父子多个 Agent 及正数相同前缀，实际：${JSON.stringify(s)}`,
          );
          const modelSteps = ctx.trace().filter((st: any) => st.kind === 'model');
          const parentSteps = modelSteps.filter((st: any) => !st.parentCallId);
          const childSteps = modelSteps.filter((st: any) => !!st.parentCallId);
          ctx.expect(
            parentSteps.length === 1 && childSteps.length < 6,
            `预算耗尽后应提前中止（父 1 轮、子少于 6 轮），实际父 ${parentSteps.length} 轮、子 ${childSteps.length} 轮。`,
          );
          ctx.expect(
            childSteps.every((st: any) => st.signal === true),
            '每个子 Agent 的模型请求都应带上取消信号 signal，超预算时才能立刻中止。',
          );
        },
      },
    ],
    mistakes: [
      {
        name: '子 Agent 忘了传 onResponse，子用量没有汇总进父总计',
        replace: ['            onResponse: tracker.record,\n', ''],
        fails: '预算充足时，父与全部子 Agent 的 token 和相同前缀汇总与轨迹一致',
      },
      {
        name: '子 Agent 忘了传 signal，触发预算上限后子 Agent 停不下来',
        replace: ['            signal: signal ?? tracker.signal,\n', ''],
        fails: '运行 main 时父子合计超过预算立即中止，所有子 Agent 停下且不再发起请求',
      },
      {
        name: '超预算后忘了调用 controller.abort()',
        replace: ['      controller.abort();\n', ''],
        fails: 'createBudgetTracker 汇总父子 token 与相同前缀，达到上限时触发 abort',
      },
      {
        name: '忘了累加 sharedPrefixBytes',
        replace: [
          '    if (typeof info.sharedPrefixBytes === "number") {\n      sharedPrefixBytes += info.sharedPrefixBytes;\n      entry.sharedPrefixBytes += info.sharedPrefixBytes;\n      prefixRounds++;\n    }',
          '    void info.sharedPrefixBytes;',
        ],
        fails: 'createBudgetTracker 汇总父子 token 与相同前缀，达到上限时触发 abort',
      },
    ],
  },
};
