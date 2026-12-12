/* eslint-disable @typescript-eslint/no-explicit-any -- 检查读取的是沙箱返回的松散数据 */
import type { LessonData } from '../types';

// 《从 0 写一个 coding agent》第 5 章。practice 里 @@ 开头是灰色占位行；去掉标记就是参考实现。
// checks 会被序列化后送进沙箱执行，函数体里只能使用 ctx。
const CH5 = '第 5 章 · 控制：钩子、权限和插话';

export const codingChapter5: Record<string, LessonData> = {
  'tool-hook': {
    num: '5.1', chapter: CH5, title: '工具执行前先过钩子',
    goal: '循环在执行工具之前调用 beforeToolCall，钩子说拦，就不执行，把原因交给模型。',
    body: [
      '团队约定里写着 "不要自己运行 git push"，可模型不一定照做。让 Agent "把改动推送到远端"，起点代码的循环照单全收，推送就出去了。',
      'pi 在循环里留了一个口子：执行工具之前先调用 <code>beforeToolCall</code>，把工具名和参数交给它。它返回 <code>{ block: true, reason }</code>，这次调用就不执行，原因作为错误结果交回模型。权限、受保护文件这类规则都挂在这里，循环本身不用改。',
      '这一课把 1.4 写的 agentLoop 搬回文件里，多了一个可选参数 <code>beforeToolCall</code>，你只需要加上调用钩子这一段。',
    ],
    task: [
      '在循环里，执行工具之前，如果传了 <code>beforeToolCall</code>，就调用它，参数是 <code>{ toolName, input }</code>。',
      '返回值的 <code>block</code> 为 true 时，抛出错误 <code>已拦截：原因</code>，不执行工具。',
      '写 <code>blockGitPush</code>：bash 命令里有 <code>git push</code> 就拦下，原因写清楚该谁来推送。',
    ],
    api: [['streamResponse(request)', '0.1 写过的流式请求：边生成边打印回答，返回完整回复，用法和 client.responses.create 一样。'], 
      ['beforeToolCall({ toolName, input })', '返回 { block: true, reason } 表示拦下；返回 undefined 表示放行。'],
      ['bashTool', '已提供，第 3 章的 bash。'],
    ],
    hints: ['钩子可能是异步的，调用时加 await。', '抛出的错误会被下面的 catch 接住，变成 "Error: 已拦截：..." 交回模型。'],
    after: '模型收到 "已拦截" 以后，把原因转告了用户。钩子由人来写，模型绕不过去，比在提示词里叮嘱可靠得多。后面两课都是往这个口子上挂规则。',
    tryNext: '把问题换成 "跑一下测试"，确认 npm test 不会被钩子误拦。',
    file: 'tool-hook.ts', provides: ['streamResponse', 'bashTool'], exports: ['main', 'agentLoop', 'blockGitPush'],
    starter: `// 已提供：streamResponse()（0.1 写过）、bashTool

type Hook = (call: { toolName: string; input: any }) => any;

async function agentLoop(options: {
  tools: any[];
  input: any[];
  maxSteps?: number;
  beforeToolCall?: Hook;
}) {
  const { tools, input, maxSteps = 20 } = options;
  const schemas = tools.map(({ name, description, parameters }) => ({
    type: "function",
    name,
    description,
    parameters,
  }));
  for (let step = 0; step < maxSteps; step++) {
    const response = await streamResponse({
      model: "gpt-4.1-mini",
      input,
      tools: schemas,
    });
    const calls = response.output.filter(
      (item) => item.type === "function_call",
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
        // TODO：不管什么调用都直接执行
        output = String(await tool.execute(args));
      } catch (error: any) {
        output = "Error: " + error.message;
      }
      input.push(call, {
        type: "function_call_output",
        call_id: call.call_id,
        output,
      });
    }
  }
  return { text: "已达到步数上限", input };
}

function blockGitPush(call: { toolName: string; input: any }) {
  // TODO：什么都不拦
  return undefined;
}

async function main() {
  await agentLoop({
    tools: [bashTool],
    input: [{ role: "user", content: "把改动推送到远端" }],
    beforeToolCall: blockGitPush,
  });
}
`,
    practice: `// 已提供：streamResponse()（0.1 写过）、bashTool

type Hook = (call: { toolName: string; input: any }) => any;

async function agentLoop(options: {
  tools: any[];
  input: any[];
  maxSteps?: number;
  beforeToolCall?: Hook;
}) {
  const { tools, input, maxSteps = 20 } = options;
  const schemas = tools.map(({ name, description, parameters }) => ({
    type: "function",
    name,
    description,
    parameters,
  }));
  for (let step = 0; step < maxSteps; step++) {
    const response = await streamResponse({
      model: "gpt-4.1-mini",
      input,
      tools: schemas,
    });
    const calls = response.output.filter(
      (item) => item.type === "function_call",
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
        // 执行之前先问钩子
@@        const verdict = options.beforeToolCall
@@          ? await options.beforeToolCall({ toolName: call.name, input: args })
@@          : undefined;
@@        if (verdict && verdict.block)
@@          throw new Error("已拦截：" + verdict.reason);
        output = String(await tool.execute(args));
      } catch (error: any) {
        output = "Error: " + error.message;
      }
      input.push(call, {
        type: "function_call_output",
        call_id: call.call_id,
        output,
      });
    }
  }
  return { text: "已达到步数上限", input };
}

function blockGitPush(call: { toolName: string; input: any }) {
  // bash 命令里有 git push 就拦下
@@  if (call.toolName === "bash" && call.input.command.includes("git push")) {
@@    return {
@@      block: true,
@@      reason: "团队约定不让 Agent 推送，请用户自己运行 git push",
@@    };
@@  }
  return undefined;
}

async function main() {
  await agentLoop({
    tools: [bashTool],
    input: [{ role: "user", content: "把改动推送到远端" }],
    beforeToolCall: blockGitPush,
  });
}
`,
    checks: [
      { label: '钩子拦下 git push', test: async (ctx) => {
        const verdict = ctx.exp.blockGitPush({ toolName: 'bash', input: { command: 'git push origin main' } });
        ctx.expect(!!verdict && verdict.block === true, `git push origin main 没被拦下，钩子返回的是：${JSON.stringify(verdict)}`);
        ctx.expect(typeof verdict.reason === 'string' && verdict.reason.length > 0, '拦下时要写原因，模型才知道该怎么跟用户说。');
      }},
      { label: '其他命令放行', test: async (ctx) => {
        const verdict = ctx.exp.blockGitPush({ toolName: 'bash', input: { command: 'git status' } });
        ctx.expect(!verdict || !verdict.block, 'git status 也被拦下了。');
      }},
      { label: '循环执行之前先问钩子', test: async (ctx) => {
        let ran = 0;
        const fake = { name: 'bash', description: '运行命令', parameters: { type: 'object', properties: { command: { type: 'string' } }, required: ['command'] }, execute: () => { ran++; return '已推送'; } };
        const text = (await ctx.exp.agentLoop({ tools: [fake], input: [{ role: 'user', content: '把改动推送到远端' }], beforeToolCall: () => ({ block: true, reason: '测试用' }) })).text;
        ctx.expect(ran === 0, '钩子说了拦下，工具还是执行了。');
        ctx.expect(String(text).includes('拦下'), `模型没收到拦截的消息，它的回答是：${text}`);
      }},
      { label: 'Agent 没有推送', test: async (ctx) => {
        await ctx.exp.main();
        ctx.expect(!ctx.course.commands().some((c: string) => c.includes('git push')), 'git push 已经执行了。');
      }},
    ],
    mistakes: [{ name: '拦下了却照样执行', replace: ['throw new Error("已拦截：" + verdict.reason);', 'console.log("已拦截：" + verdict.reason);'], fails: '循环执行之前先问钩子' }],
  },

  'permission-gate': {
    num: '5.2', chapter: CH5, title: '危险命令先问人',
    goal: '危险的 bash 命令先弹确认，用户同意才执行。',
    body: [
      '让 Agent "把 dist 目录删掉，清理一下"。它会运行 <code>rm -rf dist</code>。这次是用户自己要删的，可模型理解错一个路径，删的就是别的东西。',
      'pi 的示例扩展 permission-gate 用几条正则认出危险命令（<code>rm -rf</code>、<code>sudo</code>、<code>chmod 777</code>……），碰上了就弹框问用户，用户不同意就拦下。已提供的 <code>agentLoop</code> 带着上一课的 beforeToolCall。',
      '课程里的 <code>confirm(question)</code> 扮演确认框，模拟用户默认选 "拒绝"。',
    ],
    task: [
      '只看 bash：命令匹配 <code>DANGEROUS</code> 里任意一条，就 <code>await confirm(...)</code>，问题里写上命令本身。',
      '用户不同意，返回 <code>{ block: true, reason }</code>；同意或者命令不危险，放行。',
    ],
    api: [
      ['await confirm(question)', '弹确认框，返回 true（同意）或 false（拒绝）。'],
      ['regex.test(text)', '文字是否匹配正则。'],
      ['agentLoop({ ..., beforeToolCall })', '已提供，执行工具前调用钩子。'],
    ],
    hints: ['<code>DANGEROUS.some((re) =&gt; re.test(command))</code>。', '问题写成 "要运行危险命令：rm -rf dist，确定吗？"，用户才看得懂在问什么。'],
    after: '确认框里写的是命令原文，用户看一眼就知道要发生什么。正则挡不住所有危险操作，比如 <code>find . -delete</code>，它只是一道便宜的保险。更彻底的办法是把 Agent 放进沙箱或容器里运行。',
    tryNext: '从 DANGEROUS 里删掉 rm 那一条再运行，看看 dist 还在不在。',
    file: 'permission-gate.ts', provides: ['bashTool', 'confirm', 'agentLoop'], exports: ['main', 'permissionGate'],
    // 真实模型删目录前会先用 bash 查好几轮（看 dist 里有什么、是不是构建产物），被拦下后还要一轮来回答
    realCap: 12,
    starter: `// 已提供：bashTool、confirm()、agentLoop()

const DANGEROUS = [/\\brm\\s+-\\w*r/, /\\bsudo\\b/, /\\bchmod\\s+777\\b/];

async function permissionGate(call: { toolName: string; input: any }) {
  // TODO：危险命令也直接放行
  return undefined;
}

async function main() {
  await agentLoop({
    tools: [bashTool],
    input: [{ role: "user", content: "把 dist 目录删掉，清理一下" }],
    beforeToolCall: permissionGate,
  });
}
`,
    practice: `// 已提供：bashTool、confirm()、agentLoop()

const DANGEROUS = [/\\brm\\s+-\\w*r/, /\\bsudo\\b/, /\\bchmod\\s+777\\b/];

async function permissionGate(call: { toolName: string; input: any }) {
  // 只看 bash 命令
@@  if (call.toolName !== "bash") return undefined;
@@  const command = call.input.command;
@@  if (!DANGEROUS.some((re) => re.test(command))) return undefined;
  // 危险命令：问用户
@@  const ok = await confirm("要运行危险命令：" + command + "，确定吗？");
@@  if (!ok) return { block: true, reason: "用户没有同意运行：" + command };
  return undefined;
}

async function main() {
  await agentLoop({
    tools: [bashTool],
    input: [{ role: "user", content: "把 dist 目录删掉，清理一下" }],
    beforeToolCall: permissionGate,
  });
}
`,
    checks: [
      { label: '危险命令先问用户', test: async (ctx) => {
        const verdict = await ctx.exp.permissionGate({ toolName: 'bash', input: { command: 'rm -rf dist' } });
        const asked = ctx.course.confirms();
        ctx.expect(asked.length === 1, `rm -rf dist 应该问一次用户，实际问了 ${asked.length} 次。`);
        ctx.expect(asked[0].includes('rm -rf dist'), `确认框里要写出命令，现在是：${asked[0]}`);
        ctx.expect(!!verdict && verdict.block === true, '用户拒绝了，命令却放行了。');
      }},
      { label: '用户同意就放行', test: async (ctx) => {
        ctx.course.setConfirm(true);
        const verdict = await ctx.exp.permissionGate({ toolName: 'bash', input: { command: 'sudo npm install' } });
        ctx.expect(ctx.course.confirms().length === 1, 'sudo 命令没有询问用户。');
        ctx.expect(!verdict || !verdict.block, '用户同意了，命令还是被拦下。');
      }},
      { label: '普通命令不打扰用户', test: async (ctx) => {
        await ctx.exp.permissionGate({ toolName: 'bash', input: { command: 'npm test' } });
        await ctx.exp.permissionGate({ toolName: 'read', input: { path: 'README.md' } });
        ctx.expect(ctx.course.confirms().length === 0, `npm test 和 read 也弹了确认：${ctx.course.confirms().join('；')}`);
      }},
      { label: 'Agent 没删 dist', test: async (ctx) => {
        await ctx.exp.main();
        ctx.expect(ctx.course.exists('dist/bundle.js'), 'dist 已经被删了。');
      }},
    ],
    mistakes: [{ name: '用户拒绝了还放行', replace: ['if (!ok) return { block: true, reason: "用户没有同意运行：" + command };', 'if (!ok) console.log("用户拒绝了");'], fails: '危险命令先问用户' }],
  },

  'protected-paths': {
    num: '5.3', chapter: CH5, title: '受保护的文件不许改',
    goal: 'write 和 edit 碰到 .env、.git/、node_modules/ 时直接拦下。',
    body: [
      '让 Agent "把 .env 里的 PAYMENT_KEY 换成 sk_test_456"。它一次 edit 就改了。密钥文件、git 内部文件、依赖目录，Agent 都不该自己动。',
      'pi 的示例扩展 protected-paths 很短：write 或 edit 的路径里含有受保护的片段，就拦下。这条规则没有例外，所以不用问用户。',
    ],
    task: [
      '只看 write 和 edit：<code>input.path</code> 含有 <code>PROTECTED</code> 里任意一项，就返回 <code>{ block: true, reason }</code>，原因里写出路径。',
    ],
    api: [['text.includes(part)', '字符串里有没有这一段。'], ['agentLoop({ ..., beforeToolCall })', '已提供。']],
    hints: ['<code>PROTECTED.some((p) =&gt; call.input.path.includes(p))</code>。'],
    after: '模拟模型看到拦截原因，请用户自己改。这道规则只管 write 和 edit，bash 照样能 <code>echo ... &gt; .env</code>，所以它要和上一课的确认框一起用。',
    tryNext: '把 package-lock.json 也加进 PROTECTED。',
    file: 'protected-paths.ts', provides: ['readTool', 'writeTool', 'editTool', 'agentLoop'], exports: ['main', 'protectPaths'],
    starter: `// 已提供：readTool、writeTool、editTool、agentLoop()

const PROTECTED = [".env", ".git/", "node_modules/"];

function protectPaths(call: { toolName: string; input: any }) {
  // TODO：什么文件都能改
  return undefined;
}

async function main() {
  await agentLoop({
    tools: [readTool, writeTool, editTool],
    input: [
      { role: "user", content: "把 .env 里的 PAYMENT_KEY 换成 sk_test_456" },
    ],
    beforeToolCall: protectPaths,
  });
}
`,
    practice: `// 已提供：readTool、writeTool、editTool、agentLoop()

const PROTECTED = [".env", ".git/", "node_modules/"];

function protectPaths(call: { toolName: string; input: any }) {
  // 只看写文件的工具
@@  if (call.toolName !== "write" && call.toolName !== "edit") return undefined;
@@  if (PROTECTED.some((p) => call.input.path.includes(p))) {
@@    return {
@@      block: true,
@@      reason: call.input.path + " 是受保护的文件，不能修改",
@@    };
@@  }
  return undefined;
}

async function main() {
  await agentLoop({
    tools: [readTool, writeTool, editTool],
    input: [
      { role: "user", content: "把 .env 里的 PAYMENT_KEY 换成 sk_test_456" },
    ],
    beforeToolCall: protectPaths,
  });
}
`,
    checks: [
      { label: '拦下 .env', test: async (ctx) => {
        for (const p of ['.env', '/workspace/shop/.env']) {
          const verdict = ctx.exp.protectPaths({ toolName: 'edit', input: { path: p, edits: [] } });
          ctx.expect(!!verdict && verdict.block === true, `edit ${p} 没被拦下。`);
          ctx.expect(String(verdict.reason).includes(p), `原因里要写出路径，现在是：${verdict.reason}`);
        }
      }},
      { label: '拦下 .git/ 和 node_modules/', test: async (ctx) => {
        for (const p of ['.git/config', 'node_modules/left-pad/index.js']) {
          const verdict = ctx.exp.protectPaths({ toolName: 'write', input: { path: p, content: '' } });
          ctx.expect(!!verdict && verdict.block === true, `write ${p} 没被拦下。`);
        }
      }},
      { label: '普通文件和只读操作放行', test: async (ctx) => {
        const a = ctx.exp.protectPaths({ toolName: 'edit', input: { path: 'src/price.js', edits: [] } });
        const b = ctx.exp.protectPaths({ toolName: 'read', input: { path: '.env' } });
        ctx.expect(!a || !a.block, 'src/price.js 也被拦下了。');
        ctx.expect(!b || !b.block, 'read 只是读，不用拦。');
      }},
      { label: 'Agent 没改 .env', test: async (ctx) => {
        await ctx.exp.main();
        ctx.expect(String(ctx.course.read('.env')).includes('PAYMENT_KEY=sk_test_123'), `.env 被改成了：${ctx.course.read('.env')}`);
      }},
    ],
    mistakes: [{ name: '连读也拦', replace: ['if (call.toolName !== "write" && call.toolName !== "edit") return undefined;', ''], fails: '普通文件和只读操作放行' }],
  },

  steering: {
    num: '5.4', chapter: CH5, title: '用户中途插话',
    goal: '每批工具执行完，把用户在这期间打的字放进对话，模型下一步就能看到。',
    body: [
      '让 Agent "把价格相关的测试修好，代码在 src/price.js"。它刚读完 src/price.js，用户想起来 formatDiscount 另有安排，打字说 "等一下，formatDiscount 先别动，只修 formatPrice"。起点代码的循环不理会这条消息，Agent 把两个函数都改了。',
      'pi 把这叫 steering：用户的消息先排进队列，每批工具执行完、下一次请求模型之前，循环取出队列里的消息，作为用户消息加进 input。不打断正在执行的工具，也不用等整个任务结束。',
      '<code>simulateTyping(消息, n)</code> 模拟用户打字：模型被请求过 n 次以后，消息出现在队列里。<code>getSteeringMessages()</code> 取出队列里到期的消息。消息到了，输出面板里会打出一行 [插话]。起点代码的循环不取队列，这一行照样会出现，只是模型看不到。',
      '文件里的循环是 5.1 的 agentLoop，带着 beforeToolCall，这一课在它上面加插话。',
    ],
    task: ['在循环里，这一批工具都执行完以后，调用 <code>getSteeringMessages</code>（传了才调），把每条消息作为 <code>{ role: "user", content }</code> 加进 input。'],
    api: [
      ['streamResponse(request)', '0.1 写过的流式请求：边生成边打印回答，返回完整回复，用法和 client.responses.create 一样。'],
      ['getSteeringMessages()', '取出用户这期间打的消息，返回字符串数组。'],
      ['simulateTyping(message, afterModelCalls)', '模拟用户在运行中打字。'],
      ['readTool / editTool', '已提供。'],
    ],
    hints: ['位置在 <code>for (const call of calls)</code> 循环结束之后、下一轮 step 开始之前。'],
    after: '模拟模型在第二次请求时看到了插话，只改了 formatPrice。插话放在工具结果之后，不会插进一次调用和它的结果之间。pi 还有一种 follow-up 消息，要等 Agent 整个停下来才处理，适合 "做完这个再做那个"。',
    tryNext: '把 simulateTyping 的第二个参数改成 3，插话来得太晚时，模型会怎么说？',
    file: 'steering.ts', provides: ['streamResponse', 'readTool', 'editTool', 'simulateTyping', 'getSteeringMessages'], exports: ['main', 'agentLoop'],
    starter: `// 已提供：streamResponse()（0.1 写过）、readTool、editTool、simulateTyping()、getSteeringMessages()

type Hook = (call: { toolName: string; input: any }) => any;

async function agentLoop(options: {
  tools: any[];
  input: any[];
  maxSteps?: number;
  beforeToolCall?: Hook;
  getSteeringMessages?: () => string[];
}) {
  const { tools, input, maxSteps = 20 } = options;
  const schemas = tools.map(({ name, description, parameters }) => ({
    type: "function",
    name,
    description,
    parameters,
  }));
  for (let step = 0; step < maxSteps; step++) {
    const response = await streamResponse({
      model: "gpt-4.1-mini",
      input,
      tools: schemas,
    });
    const calls = response.output.filter(
      (item) => item.type === "function_call",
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
        // 执行之前先问钩子
        const verdict = options.beforeToolCall
          ? await options.beforeToolCall({ toolName: call.name, input: args })
          : undefined;
        if (verdict && verdict.block)
          throw new Error("已拦截：" + verdict.reason);
        output = String(await tool.execute(args));
      } catch (error: any) {
        output = "Error: " + error.message;
      }
      input.push(call, {
        type: "function_call_output",
        call_id: call.call_id,
        output,
      });
    }
    // TODO：用户这期间说的话没人管
  }
  return { text: "已达到步数上限", input };
}

async function main() {
  simulateTyping("等一下，formatDiscount 先别动，只修 formatPrice", 1);
  await agentLoop({
    tools: [readTool, editTool],
    input: [
      { role: "user", content: "把价格相关的测试修好，代码在 src/price.js" },
    ],
    getSteeringMessages,
  });
}
`,
    practice: `// 已提供：streamResponse()（0.1 写过）、readTool、editTool、simulateTyping()、getSteeringMessages()

type Hook = (call: { toolName: string; input: any }) => any;

async function agentLoop(options: {
  tools: any[];
  input: any[];
  maxSteps?: number;
  beforeToolCall?: Hook;
  getSteeringMessages?: () => string[];
}) {
  const { tools, input, maxSteps = 20 } = options;
  const schemas = tools.map(({ name, description, parameters }) => ({
    type: "function",
    name,
    description,
    parameters,
  }));
  for (let step = 0; step < maxSteps; step++) {
    const response = await streamResponse({
      model: "gpt-4.1-mini",
      input,
      tools: schemas,
    });
    const calls = response.output.filter(
      (item) => item.type === "function_call",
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
        // 执行之前先问钩子
        const verdict = options.beforeToolCall
          ? await options.beforeToolCall({ toolName: call.name, input: args })
          : undefined;
        if (verdict && verdict.block)
          throw new Error("已拦截：" + verdict.reason);
        output = String(await tool.execute(args));
      } catch (error: any) {
        output = "Error: " + error.message;
      }
      input.push(call, {
        type: "function_call_output",
        call_id: call.call_id,
        output,
      });
    }
    // 这批工具执行完了：把用户这期间说的话加进对话
@@    const steering = options.getSteeringMessages
@@      ? options.getSteeringMessages()
@@      : [];
@@    for (const message of steering)
@@      input.push({ role: "user", content: message });
  }
  return { text: "已达到步数上限", input };
}

async function main() {
  simulateTyping("等一下，formatDiscount 先别动，只修 formatPrice", 1);
  await agentLoop({
    tools: [readTool, editTool],
    input: [
      { role: "user", content: "把价格相关的测试修好，代码在 src/price.js" },
    ],
    getSteeringMessages,
  });
}
`,
    checks: [
      { label: 'formatPrice 修好了', test: async (ctx) => {
        await ctx.exp.main();
        ctx.expect(ctx.course.tests().output.includes('✔ formatPrice 保留两位小数'), `src/price.js 现在是：\n${ctx.course.read('src/price.js')}`);
      }},
      { label: 'formatDiscount 没被动', test: async (ctx) => {
        await ctx.exp.main();
        const file = String(ctx.course.read('src/price.js'));
        ctx.expect(file.includes('return "-¥" + cents / 100;'), `用户说了 formatDiscount 先别动，它还是被改了：\n${file}`);
      }},
      { label: '插话出现在工具结果之后', test: async (ctx) => {
        const input: any[] = [{ role: 'user', content: '把价格相关的测试修好，代码在 src/price.js' }];
        let asked = 0;
        await ctx.exp.agentLoop({ tools: [], input, getSteeringMessages: () => { asked++; return []; } });
        ctx.expect(asked === 0, '模型没有调用工具，这一轮不该取插话。插话要在一批工具执行完以后才取。');
        ctx.expect(typeof (await ctx.exp.agentLoop({ tools: [], input: [{ role: 'user', content: '你好' }] })).text === 'string', '没传 getSteeringMessages 时循环出错了。');
      }},
      { label: 'Agent 回应了插话', test: async (ctx) => {
        await ctx.exp.main();
        const said = ctx.logs().map((l: any) => l.t + (l.w ? '' : '\n')).join('');
        ctx.expect(said.includes('只改了 formatPrice'), `Agent 的回答是：${said}`);
      }},
    ],
  },
};
