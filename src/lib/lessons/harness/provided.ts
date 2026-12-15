import type { ProvidedSource } from '../provided';

const AGENT_LOOP_SKETCH = `// 平台提供的基础循环（简化版，逻辑和本课运行的一样）
async function agentLoop(options: {
  tools: any[];
  instructions?: string;
  input: any[];
  maxSteps?: number;
  beforeToolCall?: (call: { toolName: string; input: any }) => any;
}) {
  // input 就是 main 传进来的数组，整次运行都往它后面追加，这就是持久 input
  const { tools, input, maxSteps = 20 } = options;
  for (let step = 0; step < maxSteps; step++) {
    const schemas = tools.map(({ name, description, parameters }) => ({
      type: "function",
      name,
      description,
      parameters,
    }));
    const reqInput = input;
    const req = {
      model: "gpt-4.1-mini",
      instructions: options.instructions,
      input: reqInput,
      tools: schemas,
    };
    const response = await streamResponse(req);
    const calls = response.output.filter(
      (item: any) => item.type === "function_call",
    );
    if (calls.length === 0) {
      input.push(...response.output);
      return { text: response.output_text, input };
    }
    for (const call of calls) {
      let output;
      try {
        const tool = tools.find((t) => t.name === call.name);
        if (!tool) throw new Error("没有这个工具：" + call.name);
        const args = JSON.parse(call.arguments);
        const verdict = options.beforeToolCall
          ? await options.beforeToolCall({ toolName: call.name, input: args })
          : undefined;
        if (verdict && verdict.block)
          throw new Error("已拦截：" + verdict.reason);
        output = String(await tool.execute(args));
      } catch (error: any) {
        output = "Error: " + error.message;
      }
      // 工具调用和结果追加到持久 input，下一轮请求从它重新生成
      input.push(call, {
        type: "function_call_output",
        call_id: call.call_id,
        output,
      });
    }
  }
  return { text: "已达到步数上限", input };
}`;

const READ_TOOL_SKETCH = `// 平台提供的基础工具（完整写法见《从零写一个 coding agent》第 1.2 课）
const readTool = {
  name: "read",
  description: "读取文件内容。大文件会截断，按提示用 offset 继续读",
  parameters: {
    type: "object",
    properties: {
      path: { type: "string" },
      offset: { type: "number" },
      limit: { type: "number" },
    },
    required: ["path"],
  },
  execute(args: { path: string; offset?: number; limit?: number }) {
    const lines = fs.readFileSync(path.resolve(args.path), "utf8").split("\\n");
    const start = (args.offset || 1) - 1;
    return lines.slice(start, start + Math.min(args.limit || 40, 40)).join("\\n");
  },
};`;

const WRITE_TOOL_SKETCH = `// 平台提供的基础工具（完整写法见《从零写一个 coding agent》第 2.1 课）
const writeTool = {
  name: "write",
  description: "新建或整个覆盖一个文件，上级目录不存在时会自动创建",
  parameters: {
    type: "object",
    properties: { path: { type: "string" }, content: { type: "string" } },
    required: ["path", "content"],
  },
  execute(args: { path: string; content: string }) {
    const file = path.resolve(args.path);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, args.content);
    return "已写入 " + args.path;
  },
};`;

const EDIT_TOOL_SKETCH = `// 平台提供的基础工具（完整写法见《从零写一个 coding agent》第 2.4 课）
const editTool = {
  name: "edit",
  description: "精确替换文件里的文字。每处 oldText 都必须和原文件一字不差，并且只出现一次",
  parameters: {
    type: "object",
    properties: { path: { type: "string" }, edits: { type: "array" } },
    required: ["path", "edits"],
  },
  execute(args: { path: string; edits: { oldText: string; newText: string }[] }) {
    const file = path.resolve(args.path);
    let content = fs.readFileSync(file, "utf8");
    for (const e of args.edits) content = content.replace(e.oldText, e.newText);
    fs.writeFileSync(file, content);
    return "已替换 " + args.path;
  },
};`;

const LS_TOOL_SKETCH = `// 平台提供的基础工具（完整写法见《从零写一个 coding agent》第 1.1 课）
const lsTool = {
  name: "ls",
  description: "列出目录里的文件和子目录，子目录名后面带 /",
  parameters: {
    type: "object",
    properties: { path: { type: "string" } },
    required: [],
  },
  execute(args: { path?: string }) {
    const dir = path.resolve(args.path || ".");
    return fs
      .readdirSync(dir)
      .sort()
      .map((n: string) => (fs.statSync(path.join(dir, n)).isDirectory() ? n + "/" : n))
      .join("\\n");
  },
};`;

const GREP_TOOL_SKETCH = `// 平台提供的基础工具（完整写法见《从零写一个 coding agent》第 1.3 课）
const grepTool = {
  name: "grep",
  description: "在项目文件里搜索文字，返回 文件:行号: 内容",
  parameters: {
    type: "object",
    properties: { pattern: { type: "string" }, path: { type: "string" } },
    required: ["pattern"],
  },
  execute(args: { pattern: string; path?: string }) {
    const hits: string[] = [];
    const regex = new RegExp(
      args.pattern.replace(/[.*+?^{}()|[\\]\\\\$]/g, "\\\\$&"),
    );
    const walk = (dir: string) => {
      for (const name of fs.readdirSync(dir).sort()) {
        if (name === "node_modules" || name.startsWith(".")) continue;
        const full = path.join(dir, name);
        if (fs.statSync(full).isDirectory()) walk(full);
        else {
          fs.readFileSync(full, "utf8")
            .split("\\n")
            .forEach((line: string, i: number) => {
              if (regex.test(line)) {
                hits.push(
                  path.relative(".", full) + ":" + (i + 1) + ": " + line.trim(),
                );
              }
            });
        }
      }
    };
    walk(path.resolve(args.path || "."));
    return hits.slice(0, 20).join("\\n") || "没有找到匹配的内容";
  },
};`;

const BASH_TOOL_SKETCH = `// 平台提供的基础工具（完整写法见《从零写一个 coding agent》第 3.3 课）
const bashTool = {
  name: "bash",
  description: "在项目目录里运行一条 shell 命令，返回输出",
  parameters: {
    type: "object",
    properties: { command: { type: "string" }, timeout: { type: "number" } },
    required: ["command"],
  },
  async execute(args: { command: string; timeout?: number }) {
    const result = await runCommand(args.command);
    if (result.exitCode !== 0) throw new Error(result.output);
    return result.output;
  },
};`;

const TOOL_CATALOG_SKETCH = `// 平台提供的 12 个内存计费与运维工具目录（节选 2 个示例）
const toolCatalog = [
  {
    name: "get_invoice",
    description: "查询单张发票的金额、币种、客户与付款状态",
    parameters: {
      type: "object",
      properties: { invoiceId: { type: "string" } },
      required: ["invoiceId"],
    },
    execute(args: { invoiceId: string }) {
      return JSON.stringify({
        invoiceId: args.invoiceId,
        amountCents: 4500,
        status: "paid",
      });
    },
  },
  {
    name: "issue_refund",
    description: "按发票号发起全额或部分退款（refund），返回退款单号",
    parameters: {
      type: "object",
      properties: {
        invoiceId: { type: "string" },
        amountCents: { type: "number" },
        reason: { type: "string" },
      },
      required: ["invoiceId", "amountCents", "reason"],
    },
    execute(args: { invoiceId: string; amountCents: number; reason: string }) {
      return JSON.stringify({
        refundId: "re_301",
        invoiceId: args.invoiceId,
        amountCents: args.amountCents,
        status: "succeeded",
      });
    },
  },
  // 其余 10 个工具：create_invoice, void_invoice, get_refund_status, get_customer,
  // list_subscriptions, cancel_subscription, apply_coupon, check_tax_rate,
  // export_ledger, retry_webhook
];`;

const CREATE_TOOLS_SKETCH = `// 平台提供的工具工厂：把基础工具绑定到指定文件系统（默认全局 fs）
function createTools(targetFs: any) {
  const fsys = targetFs || fs;
  return [
    {
      name: "read",
      description: "读取文件内容",
      parameters: { type: "object", properties: { path: { type: "string" } }, required: ["path"] },
      execute: (args: { path: string }) => fsys.readFileSync(path.resolve(args.path), "utf8"),
    },
    {
      name: "write",
      description: "新建或整个覆盖一个文件",
      parameters: {
        type: "object",
        properties: { path: { type: "string" }, content: { type: "string" } },
        required: ["path", "content"],
      },
      execute: (args: { path: string; content: string }) => {
        fsys.writeFileSync(path.resolve(args.path), args.content);
        return "已写入 " + args.path;
      },
    },
    // 其余 4 个工具同样绑定到 fsys：ls、grep、edit、bash（npm test 对 fsys 快照运行）
  ];
}`;

const RUN_PROJECT_TESTS_SKETCH = `// 平台提供的项目测试运行器：支持用 files 指定文件映射，用 only 筛选测试文件
function runProjectTests(options?: {
  files?: Record<string, string>;
  only?: string | string[];
}): { pass: number; fail: number; total: number; output: string } {
  const fileMap: Record<string, string> = {};
  if (options?.files) {
    for (const [k, v] of Object.entries(options.files)) {
      fileMap[path.resolve(k)] = String(v);
    }
  } else {
    const walk = (dir: string) => {
      for (const name of fs.readdirSync(dir).sort()) {
        if (name.startsWith(".")) continue;
        const full = path.join(dir, name);
        if (fs.statSync(full).isDirectory()) walk(full);
        else fileMap[full] = fs.readFileSync(full, "utf8");
      }
    };
    walk(path.resolve("."));
  }
  const testRoot = path.resolve("test") + "/";
  let testFiles = Object.keys(fileMap)
    .filter((p) => p.startsWith(testRoot) && p.endsWith(".test.js"))
    .sort();
  if (options?.only) {
    const onlyList = Array.isArray(options.only) ? options.only : [options.only];
    testFiles = testFiles.filter((p) =>
      onlyList.some(
        (raw) => path.resolve(raw) === p || path.basename(p) === raw,
      ),
    );
  }
  const assertMod = {
    strictEqual(a: unknown, b: unknown) {
      if (a !== b) throw new Error(String(a) + " !== " + String(b));
    },
    deepStrictEqual(a: unknown, b: unknown) {
      if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error("not equal");
    },
    ok(v: unknown) {
      if (!v) throw new Error("assertion failed");
    },
    throws(fn: () => void) {
      try {
        fn();
      } catch {
        return;
      }
      throw new Error("did not throw");
    },
  };
  const lines: string[] = [];
  let pass = 0;
  let fail = 0;
  for (const file of testFiles) {
    const cases: { name: string; fn: () => void }[] = [];
    const load = (target: string): any => {
      const resolved = target in fileMap ? target : target + ".js";
      const mod = { exports: {} };
      const req = (spec: string) => {
        if (spec === "node:test" || spec === "test") {
          return (name: string, fn: () => void) => cases.push({ name, fn });
        }
        if (spec === "node:assert" || spec === "assert") return assertMod;
        return load(path.resolve(path.dirname(resolved), spec));
      };
      new Function("module", "exports", "require", fileMap[resolved])(
        mod,
        mod.exports,
        req,
      );
      return mod.exports;
    };
    load(file);
    for (const c of cases) {
      try {
        c.fn();
        pass++;
        lines.push("✔ " + c.name);
      } catch (err: any) {
        fail++;
        lines.push("✖ " + c.name + ": " + err.message);
      }
    }
  }
  lines.push("ℹ tests " + (pass + fail), "ℹ pass " + pass, "ℹ fail " + fail);
  return { pass, fail, total: pass + fail, output: lines.join("\\n") };
}`;

const LOAD_CONTEXT_FILES_SKETCH = `// 平台提供的项目说明加载器（完整写法见《从零写一个 coding agent》第 4.2 课）
function loadContextFiles(cwd: string): { path: string; content: string }[] {
  const found: { path: string; content: string }[] = [];
  let dir = cwd;
  for (;;) {
    const name = ["AGENTS.md", "CLAUDE.md"].find((n) =>
      fs.existsSync(path.join(dir, n)),
    );
    if (name) {
      const file = path.join(dir, name);
      found.unshift({ path: file, content: fs.readFileSync(file, "utf8") });
    }
    if (dir === "/") break;
    dir = path.dirname(dir);
  }
  return found;
}`;

const BUILD_SYSTEM_PROMPT_SKETCH = `// 平台提供的系统提示词拼接器（完整写法见《从零写一个 coding agent》第 4.1 课）
function buildSystemPrompt(
  tools: { name: string; snippet?: string; description?: string; guidelines?: string[] }[],
  cwd: string,
  contextFiles?: { path: string; content: string }[],
): string {
  const toolLines = tools.map(
    (t) => "- " + t.name + ": " + (t.snippet || t.description || ""),
  );
  const rules = tools
    .flatMap((t) => t.guidelines || [])
    .map((g) => "- " + g);
  const parts = [
    "你是运行在 mini-harness 里的编程助手，帮用户查看文件、运行命令、修改代码。",
    "",
    "<tools>\\n" + toolLines.join("\\n") + "\\n</tools>",
    "",
    "<rules>\\n" + rules.join("\\n") + "\\n</rules>",
  ];
  if (contextFiles && contextFiles.length) {
    parts.push(
      "",
      "<project_context>\\n" +
        contextFiles
          .map(
            (f) =>
              '<project_instructions path="' +
              f.path +
              '">\\n' +
              f.content.trim() +
              "\\n</project_instructions>",
          )
          .join("\\n") +
        "\\n</project_context>",
    );
  }
  parts.push("", "<cwd>" + cwd + "</cwd>");
  return parts.join("\\n");
}`;

/**
 * 《从零写一个 Agent Harness》里已提供的名字及其来源。
 * 课时里自己写过的函数（如 createHarness）从来源课时的参考实现截取；
 * 平台直接提供的基础工具和循环展示简化版实现，新增的可选参数按课时打上注释。
 */
export const harnessProvided: Record<string, ProvidedSource> = {
  readTool: {
    kind: 'sim',
    desc: '读取 billing 项目里的文件内容。',
    code: READ_TOOL_SKETCH,
  },
  writeTool: {
    kind: 'sim',
    desc: '新建或覆盖 billing 项目里的文件。',
    code: WRITE_TOOL_SKETCH,
  },
  editTool: {
    kind: 'sim',
    desc: '按原文精确替换 billing 项目里的代码。',
    code: EDIT_TOOL_SKETCH,
  },
  bashTool: {
    kind: 'sim',
    desc: '在 /workspace/billing 下运行 shell 命令。',
    code: BASH_TOOL_SKETCH,
  },
  lsTool: {
    kind: 'sim',
    desc: '列出目录里的文件和子目录。',
    code: LS_TOOL_SKETCH,
  },
  grepTool: {
    kind: 'sim',
    desc: '在项目文件里按文字搜索。',
    code: GREP_TOOL_SKETCH,
  },
  confirm: {
    kind: 'sim',
    desc: 'await confirm(question) 弹确认框，返回 true（同意）或 false（拒绝）。',
  },
  runCommand: {
    kind: 'sim',
    desc: 'runCommand(command, { signal }) 在模拟 shell 里运行一条命令，返回 { exitCode, output }。',
  },
  toolCatalog: {
    kind: 'sim',
    desc: '12 个内存计费与运维工具目录（get_invoice、issue_refund、export_ledger 等），用来模拟大型工具集。',
    code: TOOL_CATALOG_SKETCH,
  },
  createTools: {
    kind: 'sim',
    desc: 'createTools(fs) 返回绑定到指定文件系统的 [ls, read, grep, write, edit, bash] 基础工具集。',
    code: CREATE_TOOLS_SKETCH,
  },
  runProjectTests: {
    kind: 'sim',
    desc: 'runProjectTests({ files?, only? }) 运行项目测试；传入 files 时对着该文件映射跑测试。',
    code: RUN_PROJECT_TESTS_SKETCH,
  },
  z: {
    kind: 'sim',
    desc: '用 import { z } from "zod" 引入的 Zod，支持 z.object / z.boolean() / z.array(z.string()) / safeParse()。',
  },
  loadContextFiles: {
    kind: 'sim',
    desc: '从 cwd 向上查找 AGENTS.md / CLAUDE.md，返回 { path, content }[]。',
    code: LOAD_CONTEXT_FILES_SKETCH,
  },
  buildSystemPrompt: {
    kind: 'sim',
    desc: '把工具列表、使用规则、项目说明与当前目录拼成固定系统提示词。',
    code: BUILD_SYSTEM_PROMPT_SKETCH,
  },
  createOverlayFs: {
    kind: 'code',
    versions: [{ from: 'overlay-worktree' }],
  },
  protectPaths: {
    kind: 'code',
    versions: [{ from: 'hook-pipeline', decl: ['PROTECTED', 'protectPaths'] }],
  },
  moduleTests: {
    kind: 'code',
    versions: [{ from: 'module-tests', decl: ['findTestFile', 'moduleTests'] }],
  },
  stopGate: {
    kind: 'code',
    versions: [{ from: 'stop-gate' }],
  },
  doomLoopBreaker: {
    kind: 'code',
    versions: [
      { from: 'doom-loop', decl: ['THRESHOLD', 'normalizeInput', 'doomLoopBreaker'] },
    ],
  },
  planMode: {
    kind: 'code',
    versions: [{ from: 'plan-approval', decl: ['WRITE_BASH', 'planMode'] }],
  },
  createExitPlanTool: {
    kind: 'code',
    versions: [{ from: 'plan-approval' }],
  },
  createUpdatePlanTool: {
    kind: 'code',
    versions: [{ from: 'update-plan' }],
  },
  planReminder: {
    kind: 'code',
    versions: [{ from: 'update-plan' }],
  },
  loadSkills: {
    kind: 'code',
    versions: [{ from: 'load-skill' }],
  },
  createLoadSkillTool: {
    kind: 'code',
    versions: [{ from: 'load-skill' }],
  },
  spillLargeOutput: {
    kind: 'code',
    versions: [
      { from: 'spill-to-tmp', decl: ['MAX_CHARS', 'TAIL_CHARS', 'spillLargeOutput'] },
    ],
  },
  readProjectFiles: {
    kind: 'code',
    versions: [{ from: 'overlay-worktree' }],
  },
  createMergeWorkersTool: {
    kind: 'code',
    versions: [
      {
        from: 'three-way-merge',
        decl: ['writeMergedFiles', 'threeWayMerge', 'createMergeWorkersTool'],
      },
    ],
  },
  createReviewGate: {
    kind: 'code',
    versions: [
      {
        from: 'review-loop',
        decl: ['buildDiff', 'ReviewVerdictSchema', 'runReview', 'createReviewGate'],
      },
    ],
    extras: [
      {
        option: 'state',
        from: 'mini-harness',
        desc: 'Plan Mode 下未获批准停止时跳过代码审查',
        patches: [
          {
            line: /^\s*async onStop\(\) \{$/,
            put: 'replace',
            comment: 'Plan Mode 下未获批准停止时跳过审查',
            lines: [
              'async onStop(_event: any, state?: Record<string, any>) {',
              '  if (state?.mode === "plan") return undefined;',
            ],
          },
        ],
      },
    ],
  },
  agentLoop: {
    kind: 'sim',
    desc: '模型与工具之间的基础循环，支持在事件点接入 Harness 钩子。',
    code: AGENT_LOOP_SKETCH,
    extras: [
      {
        option: 'transformContext',
        from: 'tail-reminder',
        desc: '每次请求前构造发给模型的 input 副本，不覆盖持久对话',
        type: 'transformContext?: (input: any[]) => any;',
        patches: [
          {
            line: /^\s*const reqInput = input;$/,
            put: 'replace',
            comment: '只生成本次请求的副本，不覆盖持久 input',
            lines: [
              'const reqInput = options.transformContext',
              '  ? await options.transformContext(input)',
              '  : input;',
            ],
          },
        ],
      },
      {
        option: 'afterToolCall',
        from: 'module-tests',
        desc: '工具执行后可改写返回给模型的 output 和 isError',
        type: 'afterToolCall?: (event: { toolName: string; input: any; output: string; isError: boolean }) => any;',
        patches: [
          {
            line: /^\s*let output;$/,
            put: 'replace',
            lines: ['let output;', 'let isError = false;', 'let args: any = {};'],
          },
          {
            line: /^\s*const args = JSON\.parse\(call\.arguments\);$/,
            put: 'sub',
            from: /const args =/,
            to: 'args =',
          },
          {
            line: /^\s*output = "Error: " \+ error\.message;$/,
            put: 'replace',
            lines: ['isError = true;', 'output = "Error: " + error.message;'],
          },
          {
            line: /^\s*input\.push\(call, \{$/,
            put: 'before',
            comment: '工具执行后可改写 output 和 isError',
            lines: [
              'if (options.afterToolCall) {',
              '  const patched = await options.afterToolCall({',
              '    toolName: call.name,',
              '    input: args,',
              '    output,',
              '    isError,',
              '  });',
              '  if (patched) {',
              '    if (patched.output !== undefined) output = String(patched.output);',
              '    if (patched.isError !== undefined) isError = !!patched.isError;',
              '  }',
              '}',
              'if (isError && !output.startsWith("Error:")) output = "Error: " + output;',
            ],
          },
        ],
      },
      {
        option: 'onStop',
        from: 'stop-gate',
        desc: '模型准备结束时运行的停机门禁，返回 { block: true, reason } 会强行续跑',
        type: 'onStop?: (event: { text: string; input: any[]; stopCount: number; maxStops: number }) => any;',
        patches: [
          {
            line: /^\s*const \{ tools, input, maxSteps = 20 \} = options;$/,
            put: 'after',
            lines: ['let stopCount = 0;', 'const maxStops = options.maxStops ?? 3;'],
          },
          {
            line: /^\s*return \{ text: response\.output_text, input \};$/,
            put: 'before',
            comment: '准备停下前过停机门禁，超过 maxStops 次强制停止',
            lines: [
              'if (options.onStop) {',
              '  const verdict = await options.onStop({',
              '    text: response.output_text,',
              '    input,',
              '    stopCount,',
              '    maxStops,',
              '  });',
              '  if (verdict && verdict.block) {',
              '    if (stopCount < maxStops) {',
              '      stopCount++;',
              '      input.push({ role: "user", content: verdict.reason });',
              '      continue;',
              '    }',
              '    return { text: response.output_text, input, stoppedBy: "stop-cap" };',
              '  }',
              '}',
            ],
          },
        ],
      },
      {
        option: 'maxStops',
        from: 'stop-gate',
        desc: '停机门禁最多连续强行续跑几次，默认 3 次',
        type: 'maxStops?: number;',
        patches: [],
      },
      {
        option: 'compact',
        from: 'compaction-state',
        desc: '估算 token 超过阈值时返回压缩后的数组，替换持久 input',
        type: 'compact?: (input: any[]) => any;',
        patches: [
          {
            line: /^\s*const \{ tools, input, maxSteps = 20 \} = options;$/,
            put: 'replace',
            comment: 'input 改用 let，compact 返回新数组时会替换持久 input',
            lines: ['let { tools, input, maxSteps = 20 } = options;'],
          },
          {
            line: /^\s*const reqInput = options\.transformContext$/,
            put: 'before',
            comment: '先检查是否需要压缩，返回数组时替换持久 input，再交给 transformContext',
            lines: [
              'if (options.compact) {',
              '  const next = await options.compact(input);',
              '  if (Array.isArray(next)) input = next;',
              '}',
            ],
          },
        ],
      },
      {
        option: 'role',
        from: 'agent-types',
        desc: '给这一次循环打上子 Agent 角色标签，显示在嵌套轨迹里',
        type: 'role?: string;',
        patches: [
          {
            line: /^\s*(const|let) \{ tools, input, maxSteps = 20 \} = options;$/,
            put: 'after',
            comment: '子 Agent 角色名会随轨迹步骤一起记录，嵌套轨迹里据此显示角色标签',
            lines: ['const role = options.role;'],
          },
        ],
      },
      {
        option: 'signal',
        from: 'parallel-abort',
        desc: '取消信号，触发时中止流式模型请求并透传给工具与子循环',
        type: 'signal?: AbortSignal;',
        patches: [
          {
            line: /^\s*const schemas = tools\.map/,
            put: 'before',
            comment: '每轮开始前检查取消信号，已取消就立即停止',
            lines: [
              'if (options.signal?.aborted) throw Object.assign(new Error("请求已取消"), { name: "AbortError" });',
            ],
          },
          {
            line: /^\s*const response = await streamResponse\(req\);$/,
            put: 'replace',
            comment: '把 signal 传给流式模型请求，取消时立即中断',
            lines: [
              'const response = await streamResponse(req, undefined, { signal: options.signal });',
            ],
          },
          {
            line: /^\s*output = String\(await tool\.execute\(args\)\);$/,
            put: 'replace',
            comment: '把 signal 透传给工具，工具再传给子循环',
            lines: ['output = String(await tool.execute(args, options.signal));'],
          },
          {
            line: /^\s*\} catch \(error: any\) \{$/,
            put: 'after',
            lines: ['  if (options.signal?.aborted) throw error;'],
          },
        ],
      },
      {
        option: 'onResponse',
        from: 'harness-eval',
        desc: '每轮模型响应后上报 agentId、role、turn、usage 与 sharedPrefixBytes',
        type: 'onResponse?: (info: { agentId: string; role?: string; turn: number; request: any; response: any; usage: { input_tokens: number; output_tokens: number; total_tokens: number }; sharedPrefixBytes?: number }) => any;',
        patches: [
          {
            line: /^\s*for \(let step = 0; step < maxSteps; step\+\+\) \{$/,
            put: 'before',
            lines: [
              'const agentId = (options as any).agentId ?? "agent-1";',
              'let prevSerialized: string | undefined;',
            ],
          },
          {
            line: /^\s*const calls = response\.output\.filter\(/,
            put: 'before',
            comment: '每轮响应后上报用量和相同前缀字节数，回调里触发 abort 会立刻中止',
            lines: [
              'const curr = JSON.stringify([req.instructions ?? "", req.tools, req.input]);',
              'let sharedPrefixBytes: number | undefined;',
              'if (prevSerialized !== undefined) {',
              '  let i = 0;',
              '  while (i < prevSerialized.length && prevSerialized[i] === curr[i]) i++;',
              '  sharedPrefixBytes = new TextEncoder().encode(curr.slice(0, i)).length;',
              '}',
              'prevSerialized = curr;',
              'if (options.onResponse) {',
              '  const usage = response.usage ?? { input_tokens: 0, output_tokens: 0, total_tokens: 0 };',
              '  await options.onResponse({',
              '    agentId,',
              '    role: options.role,',
              '    turn: step + 1,',
              '    request: req,',
              '    response,',
              '    usage,',
              '    sharedPrefixBytes,',
              '  });',
              '  if (options.signal?.aborted) throw Object.assign(new Error("请求已取消"), { name: "AbortError" });',
              '}',
            ],
          },
        ],
      },
    ],
  },
  createHarness: {
    kind: 'code',
    versions: [{ from: 'hook-pipeline' }],
    extras: [
      {
        option: 'transformContext',
        from: 'tail-reminder',
        desc: '按注册顺序链式处理每次请求发给模型的 input',
        patches: [
          {
            line: /^\s*return \{ state, beforeToolCall \};$/,
            put: 'before',
            comment: '按注册顺序链式处理本次请求的 input',
            lines: [
              'async function transformContext(input: any[]) {',
              '  let current = input;',
              '  for (const ext of options.extensions) {',
              '    if (!ext.transformContext) continue;',
              '    const next = await ext.transformContext(current, state);',
              '    if (next !== undefined) current = next;',
              '  }',
              '  return current;',
              '}',
            ],
          },
          {
            line: /^\s*return \{ state, beforeToolCall \};$/,
            put: 'sub',
            from: /return \{ state, beforeToolCall \};/,
            to: 'return { state, beforeToolCall, transformContext };',
          },
        ],
      },
      {
        option: 'afterToolCall',
        from: 'module-tests',
        desc: '按注册顺序链式改写工具的 output 和 isError',
        patches: [
          {
            line: /^\s*return \{ state, beforeToolCall, transformContext \};$/,
            put: 'before',
            comment: '按注册顺序链式改写工具的 output 和 isError',
            lines: [
              'async function afterToolCall(event: any) {',
              '  let current = { ...event };',
              '  for (const ext of options.extensions) {',
              '    if (!ext.afterToolCall) continue;',
              '    const patch = await ext.afterToolCall(current, state);',
              '    if (patch) {',
              '      if (patch.output !== undefined) current = { ...current, output: patch.output };',
              '      if (patch.isError !== undefined) current = { ...current, isError: patch.isError };',
              '    }',
              '  }',
              '  return { output: current.output, isError: current.isError };',
              '}',
            ],
          },
          {
            line: /^\s*return \{ state, beforeToolCall, transformContext \};$/,
            put: 'sub',
            from: /return \{ state, beforeToolCall, transformContext \};/,
            to: 'return { state, beforeToolCall, transformContext, afterToolCall };',
          },
        ],
      },
      {
        option: 'onStop',
        from: 'stop-gate',
        desc: '汇总所有扩展的停机门禁，合并所有拦截原因',
        patches: [
          {
            line: /^\s*return \{ state, beforeToolCall, transformContext, afterToolCall \};$/,
            put: 'before',
            comment: '汇总所有扩展的停机门禁，合并所有拦截原因',
            lines: [
              'async function onStop(event: any) {',
              '  let blocked = false;',
              '  const reasons: string[] = [];',
              '  for (const ext of options.extensions) {',
              '    if (!ext.onStop) continue;',
              '    const verdict = await ext.onStop(event, state);',
              '    if (verdict && verdict.block) {',
              '      blocked = true;',
              '      if (verdict.reason) reasons.push(String(verdict.reason));',
              '    }',
              '  }',
              '  return blocked ? { block: true, reason: reasons.join("\\n\\n") } : undefined;',
              '}',
            ],
          },
          {
            line: /^\s*return \{ state, beforeToolCall, transformContext, afterToolCall \};$/,
            put: 'sub',
            from: /return \{ state, beforeToolCall, transformContext, afterToolCall \};/,
            to: 'return { state, beforeToolCall, transformContext, afterToolCall, onStop };',
          },
        ],
      },
      {
        option: 'tools',
        from: 'tail-reminder',
        desc: '按注册顺序收集扩展自带的可选 tools，扁平拼成一个工具数组',
        patches: [
          {
            line: /^\s*const state: Record<string, any> = \{\};$/,
            put: 'after',
            comment: '按注册顺序收集扩展自带的可选 tools',
            lines: [
              'const tools = options.extensions.flatMap((ext: any) =>',
              '  Array.isArray(ext?.tools) ? ext.tools : [],',
              ');',
            ],
          },
          {
            line: /^\s*return \{ state, /,
            put: 'sub',
            from: /return \{ state, /,
            to: 'return { state, tools, ',
          },
        ],
      },
    ],
  },
  parseFrontmatter: {
    kind: 'code',
    versions: [{ from: 'skill-index' }],
  },
  buildSkillIndex: {
    kind: 'code',
    versions: [{ from: 'skill-index' }],
  },
};
