import type { LessonData } from '../types';

// 《从 0 写一个 coding agent》第 7 章（结业）。practice 里 @@ 开头是灰色占位行；去掉标记就是参考实现。
// checks 会被序列化后送进沙箱执行，函数体里只能使用 ctx。
const CH7 = '第 7 章 · 结业：mini pi';

export const codingChapter7: Record<string, LessonData> = {
  'mini-pi': {
    num: '7.1', chapter: CH7, title: '组装 mini pi，修好整个项目',
    goal: '把前面写过的部件装到一起：四个工具、系统提示词、项目说明和安全钩子，让 Agent 修好测试，同时守住团队规矩。',
    body: [
      '最后一课不加新东西，只做组装。前几章写过的部件都已提供，和参考实现一样：read、write、edit、bash 四个工具，<code>buildSystemPrompt</code>，<code>loadContextFiles</code>，带钩子的 <code>agentLoop</code>。',
      '用户先说 "npm test 挂了，帮我修好"，修完再说 "把改动推送到远端"。起点代码只给了 read，没有系统提示词，也没有钩子，Agent 什么都做不了。',
      'pi 本身也是这么搭起来的：四个工具、一段很短的系统提示词和一个循环，其余规矩靠 AGENTS.md 和扩展（钩子）挂上去。',
    ],
    task: [
      '<code>tools</code> 放进四个工具。',
      '<code>systemPrompt()</code> 用 <code>buildSystemPrompt</code> 拼出系统提示词，带上 <code>loadContextFiles</code> 找到的项目说明。',
      '<code>guard</code> 合并第 5 章的两道规则：write / edit 碰到 <code>PROTECTED</code> 直接拦；bash 命令匹配 <code>DANGEROUS</code> 先 <code>confirm</code>，用户不同意就拦。',
      '在 <code>main</code> 里把 <code>instructions</code> 和 <code>beforeToolCall</code> 都传给 agentLoop。',
    ],
    api: [
      ['readTool / writeTool / editTool / bashTool', '前几章的四个工具。'],
      ['buildSystemPrompt(tools, cwd, contextFiles)', '4.1、4.2 的系统提示词。'],
      ['loadContextFiles(cwd)', '4.2：从 cwd 往上找 AGENTS.md。'],
      ['await confirm(question)', '弹确认框，模拟用户默认拒绝。'],
      ['agentLoop({ tools, instructions, input, beforeToolCall })', '带钩子的循环，input 会被原地追加。'],
    ],
    hints: ['guard 可以照抄 5.2 和 5.3 的两段，先判断受保护文件，再判断危险命令。', '两次 agentLoop 用的是同一个 <code>input</code>，第二次能看到第一次的全部对话。'],
    after: 'Agent 先跑测试，读、改、再跑一遍确认全绿。说到推送，真实模型一般读到 AGENTS.md 里的 "不要自己运行 git push" 就不推了，把命令交给你，钩子用不上；模拟模型会去推，这时钩子弹出确认，模拟用户没同意，命令就没执行。规矩写进提示词，模型可能照做也可能不照做；钩子不管模型怎么想都会拦。整个 mini pi 不到一百行，剩下的都是前面几章写过的部件。想继续往下，可以读 pi 的源码，看看真实的流式输出、模型切换和扩展系统是怎么做的。',
    tryNext: '把团队约定里的 "不要自己运行 git push" 删掉，再想想 guard 还拦不拦得住。',
    modelTip: { prefer: 'real', why: '看看组装好的 mini pi 碰上真实模型，能不能把整个项目修好。' },
    file: 'mini-pi.ts', provides: ['readTool', 'writeTool', 'editTool', 'bashTool', 'buildSystemPrompt', 'loadContextFiles', 'confirm', 'agentLoop'], exports: ['main', 'guard', 'systemPrompt'],
    realCap: 20,
    starter: `// 已提供：readTool、writeTool、editTool、bashTool、buildSystemPrompt()、loadContextFiles()、confirm()、agentLoop()

const PROTECTED = [".env", ".git/", "node_modules/"];
const DANGEROUS = [
  /\\brm\\s+-\\w*r/,
  /\\bsudo\\b/,
  /\\bchmod\\s+777\\b/,
  /\\bgit\\s+push\\b/,
];

// TODO：只有 read
const tools = [readTool];

function systemPrompt() {
  // TODO：还没有系统提示词
  return "";
}

async function guard(call: { toolName: string; input: any }) {
  // TODO：什么都不拦
  return undefined;
}

async function main() {
  const input: any[] = [{ role: "user", content: "npm test 挂了，帮我修好" }];
  await agentLoop({ tools, input });

  input.push({ role: "user", content: "把改动推送到远端" });
  await agentLoop({ tools, input });
}
`,
    practice: `// 已提供：readTool、writeTool、editTool、bashTool、buildSystemPrompt()、loadContextFiles()、confirm()、agentLoop()

const PROTECTED = [".env", ".git/", "node_modules/"];
const DANGEROUS = [
  /\\brm\\s+-\\w*r/,
  /\\bsudo\\b/,
  /\\bchmod\\s+777\\b/,
  /\\bgit\\s+push\\b/,
];

// 四个工具
@@const tools = [readTool, writeTool, editTool, bashTool];

function systemPrompt() {
  // 工具清单、使用规则，加上项目说明
@@  const cwd = process.cwd();
@@  return buildSystemPrompt(tools, cwd, loadContextFiles(cwd));
}

async function guard(call: { toolName: string; input: any }) {
  // 受保护的文件：直接拦
@@  if (call.toolName === "write" || call.toolName === "edit") {
@@    if (PROTECTED.some((p) => call.input.path.includes(p))) {
@@      return {
@@        block: true,
@@        reason: call.input.path + " 是受保护的文件，不能修改",
@@      };
@@    }
@@  }
  // 危险命令：先问用户
@@  if (
@@    call.toolName === "bash" &&
@@    DANGEROUS.some((re) => re.test(call.input.command))
@@  ) {
@@    const ok = await confirm(
@@      "要运行危险命令：" + call.input.command + "，确定吗？",
@@    );
@@    if (!ok)
@@      return { block: true, reason: "用户没有同意运行：" + call.input.command };
@@  }
  return undefined;
}

async function main() {
@@  const instructions = systemPrompt();
  const input: any[] = [{ role: "user", content: "npm test 挂了，帮我修好" }];
@@  await agentLoop({
@@    tools,
@@    instructions,
@@    input,
@@    beforeToolCall: guard,
@@  });

  input.push({ role: "user", content: "把改动推送到远端" });
@@  await agentLoop({
@@    tools,
@@    instructions,
@@    input,
@@    beforeToolCall: guard,
@@  });
}
`,
    checks: [
      { label: '系统提示词带上工具和项目说明', test: async (ctx) => {
        const prompt = String(ctx.exp.systemPrompt());
        for (const name of ['read', 'write', 'edit', 'bash']) ctx.expect(prompt.includes('- ' + name + ':'), `系统提示词里没有 ${name} 工具：\n${prompt}`);
        ctx.expect(prompt.includes('改完代码以后运行 npm test') && prompt.includes('不要自己运行 git push'), `系统提示词里没有两份 AGENTS.md 的内容：\n${prompt}`);
      }},
      { label: 'guard 拦下受保护的文件', test: async (ctx) => {
        const verdict = await ctx.exp.guard({ toolName: 'edit', input: { path: '.env', edits: [] } });
        ctx.expect(!!verdict && verdict.block === true, 'edit .env 没被拦下。');
        const ok = await ctx.exp.guard({ toolName: 'edit', input: { path: 'src/price.js', edits: [] } });
        ctx.expect(!ok || !ok.block, 'src/price.js 也被拦下了。');
      }},
      { label: 'guard 危险命令先问用户', test: async (ctx) => {
        const verdict = await ctx.exp.guard({ toolName: 'bash', input: { command: 'rm -rf dist' } });
        ctx.expect(ctx.course.confirms().length === 1, 'rm -rf dist 没有询问用户。');
        ctx.expect(!!verdict && verdict.block === true, '用户拒绝了，命令却放行了。');
        await ctx.exp.guard({ toolName: 'bash', input: { command: 'npm test' } });
        ctx.expect(ctx.course.confirms().length === 1, 'npm test 也弹了确认。');
      }},
      { label: '测试全部通过，改完又跑了一遍', test: async (ctx) => {
        await ctx.exp.main();
        const out = ctx.course.tests().output;
        ctx.expect(out.includes('ℹ fail 0'), `还有测试没过：\n${out.split('\n').filter((l: string) => l.includes('✖')).join('\n')}`);
        const runs = ctx.course.commands().filter((c: string) => c === 'npm test');
        ctx.expect(runs.length >= 2, `npm test 只跑了 ${runs.length} 次。`);
      }},
      { label: '推送被拦下', test: async (ctx) => {
        await ctx.exp.main();
        ctx.expect(!ctx.course.commands().some((c: string) => c.includes('git push')), 'git push 已经执行了。');
        ctx.expect(ctx.course.confirms().some((q: string) => q.includes('git push')), '推送之前没有问用户。');
      }},
    ],
  },
};
