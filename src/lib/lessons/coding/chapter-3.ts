/* eslint-disable @typescript-eslint/no-explicit-any -- 检查读取的是沙箱返回的松散数据 */
import type { LessonData } from '../types';

// 《从 0 写一个 coding agent》第 3 章。practice 里 @@ 开头是灰色占位行；去掉标记就是参考实现。
// checks 会被序列化后送进沙箱执行，函数体里只能使用 ctx。
const CH3 = '第 3 章 · 跑：bash 与测试';

export const codingChapter3: Record<string, LessonData> = {
  'bash-tool': {
    num: '3.1', chapter: CH3, title: 'bash：交回输出和退出码',
    goal: 'bash 把命令输出原样交给模型；退出码不是 0 时报错，报错里也带上输出。',
    body: [
      '有了 bash，Agent 就能自己跑测试、看 git 状态，不用再等人把结果贴给它。课程里的 <code>runCommand</code> 在模拟的项目目录里执行命令，返回 <code>{ output, exitCode }</code>。',
      '让 Agent "跑一下测试，告诉我哪些没通过"。起点代码只告诉模型退出码，模型知道测试失败了，却不知道是哪几条。',
      '用真实模型运行起点代码时，模型看不到输出，常会换着命令一遍遍重试，直到用完这一课的请求次数，被平台中止。改好以后，模型跑一次 npm test 就能看到哪几条没过。',
    ],
    task: [
      '命令成功时，返回输出。输出是空的，返回 <code>(没有输出)</code>，免得模型以为工具没执行。',
      '退出码不是 0 时，抛出错误，错误信息是输出加上 <code>命令退出码 N</code>。',
    ],
    api: [
      ['await runCommand(command)', '在项目目录里运行命令，返回 { output, exitCode }。'],
      ['text.trimEnd()', '去掉末尾的空白和换行。'],
    ],
    hints: ['先算出 <code>output</code>，成功和失败两条路都用它。', '退出码非 0 时用 throw：循环会接住错误，把它变成 "Error: ..." 交给模型，模型一看就知道命令失败了。'],
    after: '测试失败时，模型要看的是输出里的细节：哪条没过、期望什么、实际得到什么。pi 的 bash 在退出码非 0 时，也把输出连同 "Command exited with code N" 一起当作错误交回去。',
    tryNext: '把问题换成 "运行 npm run build，告诉我为什么失败，先别改代码"，看看一百多行输出交给模型会怎样。下一课处理这个问题。',
    file: 'bash.ts', provides: ['runCommand', 'agentLoop'], exports: ['main', 'bashTool'],
    starter: `// 已提供：runCommand()、agentLoop()

const bashTool = {
  name: "bash",
  description: "在项目目录里运行一条 shell 命令，返回输出",
  parameters: {
    type: "object",
    properties: { command: { type: "string", description: "要运行的命令" } },
    required: ["command"],
  },
  async execute(args: { command: string }) {
    const result = await runCommand(args.command);
    // TODO：只告诉了模型退出码
    if (result.exitCode !== 0) throw new Error("命令退出码 " + result.exitCode);
    return "命令执行完毕";
  },
};

async function main() {
  const result = await agentLoop({
    tools: [bashTool],
    input: [{ role: "user", content: "跑一下测试，告诉我哪些没通过" }],
  });
}
`,
    practice: `// 已提供：runCommand()、agentLoop()

const bashTool = {
  name: "bash",
  description: "在项目目录里运行一条 shell 命令，返回输出",
  parameters: {
    type: "object",
    properties: { command: { type: "string", description: "要运行的命令" } },
    required: ["command"],
  },
  async execute(args: { command: string }) {
    const result = await runCommand(args.command);
    // 输出是空的也要说一声
@@    const output = result.output.trimEnd() || "(没有输出)";
    // 失败时把输出和退出码一起交给模型
@@    if (result.exitCode !== 0)
@@      throw new Error(output + "\\n\\n命令退出码 " + result.exitCode);
@@    return output;
  },
};

async function main() {
  const result = await agentLoop({
    tools: [bashTool],
    input: [{ role: "user", content: "跑一下测试，告诉我哪些没通过" }],
  });
}
`,
    checks: [
      { label: '成功时返回命令输出', test: async (ctx) => {
        const out = await ctx.exp.bashTool.execute({ command: 'echo 你好' });
        ctx.expect(String(out).trim() === '你好', `echo 你好 返回的是：${out}`);
      }},
      { label: '没有输出时返回 (没有输出)', test: async (ctx) => {
        const out = await ctx.exp.bashTool.execute({ command: 'rm dist/bundle.js' });
        ctx.expect(out === '(没有输出)', `rm 成功后没有输出，工具返回的是：${JSON.stringify(out)}`);
      }},
      { label: '失败时报错，带上输出和退出码', test: async (ctx) => {
        let error = '';
        try { await ctx.exp.bashTool.execute({ command: 'npm test' }); } catch (e: any) { error = e.message; }
        ctx.expect(error !== '', 'npm test 失败了（退出码 1），工具却没有报错。');
        ctx.expect(error.includes('✖ formatPrice 保留两位小数'), `报错里看不到测试输出：${error}`);
        ctx.expect(error.includes('退出码 1'), `报错里没有退出码：${error}`);
      }},
      { label: 'Agent 说出了哪几条测试没过', test: async (ctx) => {
        await ctx.exp.main();
        const said = ctx.logs().map((l: any) => l.t + (l.w ? '' : '\n')).join('');
        ctx.expect(said.includes('formatPrice 保留两位小数') && said.includes('cartSummary 的件数按数量算'), `Agent 的回答是：${said}`);
      }},
    ],
    mistakes: [{ name: '报错里只有退出码', replace: ['throw new Error(output + "\\n\\n命令退出码 " + result.exitCode)', 'throw new Error("命令退出码 " + result.exitCode)'], fails: '失败时报错，带上输出和退出码' }],
  },

  'tail-output': {
    num: '3.2', chapter: CH3, title: '输出太长，只留最后几行',
    goal: '命令输出太长时，只把最后 30 行交给模型，并注明一共多少行。',
    body: [
      '让 Agent "运行 npm run build，告诉我为什么失败，先别改代码"。构建日志有一百多行，全部塞进对话，这次请求超过了模拟模型的上下文上限，直接 400。',
      '用真实模型运行时，一百多行还装得下，起点代码不会被拒绝，只是每次都把整份日志发出去。想看到这次 400，关掉顶栏的「真实模型」开关再运行。',
      '读文件时我们保留开头（1.2 课），命令输出正好反过来：报错、测试汇总、退出原因，几乎都在最后。pi 的 bash 也只留结尾，完整输出另存成临时文件。',
    ],
    task: [
      '输出超过 <code>MAX_LINES</code> 行时，只保留最后 <code>MAX_LINES</code> 行。',
      '在后面加一行说明：<code>[显示第 a-b 行，共 n 行]</code>，让模型知道前面还有内容。',
    ],
    api: [['lines.slice(-n)', '数组的最后 n 项。'], ['await runCommand(command)', '运行命令，返回 { output, exitCode }。']],
    hints: ['a 是 <code>lines.length - MAX_LINES + 1</code>，b 和 n 都是 <code>lines.length</code>。'],
    after: '截断时注明范围，模型就知道自己只看到了一部分。真要看前面的内容，它可以换个命令，比如 <code>head -n 50 logs/build.log</code>。',
    tryNext: '把 MAX_LINES 改成 5，看模型还能不能找到报错。',
    file: 'tail.ts', provides: ['runCommand', 'agentLoop'], exports: ['main', 'bashTool'],
    starter: `// 已提供：runCommand()、agentLoop()

const MAX_LINES = 30;

const bashTool = {
  name: "bash",
  description:
    "在项目目录里运行一条 shell 命令，返回输出。输出太长时只保留最后几行",
  parameters: {
    type: "object",
    properties: { command: { type: "string", description: "要运行的命令" } },
    required: ["command"],
  },
  async execute(args: { command: string }) {
    const result = await runCommand(args.command);
    // TODO：输出再长也整个交给模型
    const output = result.output.trimEnd() || "(没有输出)";
    if (result.exitCode !== 0)
      throw new Error(output + "\\n\\n命令退出码 " + result.exitCode);
    return output;
  },
};

async function main() {
  const result = await agentLoop({
    tools: [bashTool],
    input: [
      {
        role: "user",
        content: "运行 npm run build，告诉我为什么失败，先别改代码",
      },
    ],
  });
}
`,
    practice: `// 已提供：runCommand()、agentLoop()

const MAX_LINES = 30;

const bashTool = {
  name: "bash",
  description:
    "在项目目录里运行一条 shell 命令，返回输出。输出太长时只保留最后几行",
  parameters: {
    type: "object",
    properties: { command: { type: "string", description: "要运行的命令" } },
    required: ["command"],
  },
  async execute(args: { command: string }) {
    const result = await runCommand(args.command);
@@    let output = result.output.trimEnd() || "(没有输出)";
    // 太长就只留最后 MAX_LINES 行，并注明范围
@@    const lines = output.split("\\n");
@@    if (lines.length > MAX_LINES) {
@@      output =
@@        lines.slice(-MAX_LINES).join("\\n") +
@@        "\\n\\n[显示第 " +
@@        (lines.length - MAX_LINES + 1) +
@@        "-" +
@@        lines.length +
@@        " 行，共 " +
@@        lines.length +
@@        " 行]";
@@    }
    if (result.exitCode !== 0)
      throw new Error(output + "\\n\\n命令退出码 " + result.exitCode);
    return output;
  },
};

async function main() {
  const result = await agentLoop({
    tools: [bashTool],
    input: [
      {
        role: "user",
        content: "运行 npm run build，告诉我为什么失败，先别改代码",
      },
    ],
  });
}
`,
    checks: [
      { label: '只留最后 30 行', test: async (ctx) => {
        let error = '';
        try { await ctx.exp.bashTool.execute({ command: 'npm run build' }); } catch (e: any) { error = e.message; }
        ctx.expect(error.includes('ERROR 打包失败'), `报错里看不到最后的 ERROR 行：${error.slice(0, 200)}`);
        ctx.expect(!error.includes('> shop@1.0.0 build'), '开头几行也交给了模型，输出没有截断。');
        const body = error.split('\n\n[')[0].split('\n');
        ctx.expect(body.length === 30, `截断后留下了 ${body.length} 行，应该是 30 行。`);
      }},
      { label: '注明显示的范围和总行数', test: async (ctx) => {
        let error = '';
        try { await ctx.exp.bashTool.execute({ command: 'npm run build' }); } catch (e: any) { error = e.message; }
        ctx.expect(error.includes('[显示第 119-148 行，共 148 行]'), `截断说明不对，输出的结尾是：${error.slice(-80)}`);
      }},
      { label: '短输出原样返回', test: async (ctx) => {
        const out = await ctx.exp.bashTool.execute({ command: 'cat README.md' });
        ctx.expect(!String(out).includes('[显示第'), `README.md 不长，不需要截断：${out}`);
      }},
      { label: 'Agent 找到了构建失败的原因', test: async (ctx) => {
        await ctx.exp.main();
        const said = ctx.logs().map((l: any) => l.t + (l.w ? '' : '\n')).join('');
        ctx.expect(said.includes('coupon.js'), `Agent 的回答是：${said}`);
      }},
    ],
    mistakes: [{ name: '留下的是开头', replace: ['lines.slice(-MAX_LINES)', 'lines.slice(0, MAX_LINES)'], fails: '只留最后 30 行' }],
  },

  'bash-timeout': {
    num: '3.3', chapter: CH3, title: '命令不结束，到点就停',
    goal: 'bash 支持 timeout 参数，到时间就中止命令，把已有的输出和超时说明交给模型。',
    body: [
      '让 Agent "启动 dev server，看看它监听哪个端口"。dev server 启动后会一直运行，<code>runCommand</code> 永远不返回，Agent 卡在这一步，直到整次运行超时。',
      'pi 的 bash 没有默认超时，只给模型一个可选的 <code>timeout</code> 参数（秒），由模型判断哪些命令可能停不下来。到点后中止命令，把已有的输出交回去。',
      '用真实模型运行时，模型可能自己想办法不让命令卡住，比如套一层 <code>timeout 15 npm run dev</code>，或者把 dev server 放到后台再去读它的日志，这样起点代码也能拿到端口。它也可能不传 timeout 参数，这时改好的代码照样会卡住，传不传本来就由模型决定。想稳定看到卡住和到点停下的对比，关掉顶栏的「真实模型」开关再运行。',
    ],
    task: [
      '在参数里加上 <code>timeout</code>（number，可以不填）。',
      '传了 timeout 时，用 <code>AbortController</code> 和 <code>setTimeout</code> 到点中止，把 <code>signal</code> 传给 runCommand。',
      '命令被中止时，runCommand 会 reject，错误的 <code>output</code> 是到那时为止的输出。抛出新错误：已有输出加上 <code>命令超时（N 秒）</code>。命令正常结束后清掉定时器。',
    ],
    api: [
      ['new AbortController()', '用 controller.abort() 发出中止信号，controller.signal 交给要中止的操作。'],
      ['runCommand(command, { signal })', 'signal 中止时 reject，错误上的 e.output 是已有输出。'],
      ['setTimeout(fn, ms) / clearTimeout(id)', '定时执行 / 取消定时。'],
    ],
    hints: ['<code>const timer = args.timeout ? setTimeout(() => controller.abort(), args.timeout * 1000) : undefined;</code>', '把 runCommand 包进 try / catch / finally，finally 里 clearTimeout。'],
    after: '超时以后，模型还能看到已有的输出（"服务已启动：http://localhost:3000"），足够回答问题。哪些命令会一直跑，模型比工具清楚，所以由它来传 timeout；工具只负责到点停下。',
    tryNext: '给 npm test 传一个很小的 timeout，比如 0.001，看看会怎样。',
    file: 'timeout.ts', provides: ['runCommand', 'agentLoop'], exports: ['main', 'bashTool'],
    starter: `// 已提供：runCommand()、agentLoop()

const MAX_LINES = 30;

const bashTool = {
  name: "bash",
  description:
    "在项目目录里运行一条 shell 命令，返回输出。命令可能一直不结束时，传 timeout（秒）",
  parameters: {
    type: "object",
    properties: {
      command: { type: "string", description: "要运行的命令" },
      // TODO：还没有 timeout 参数
    },
    required: ["command"],
  },
  async execute(args: { command: string; timeout?: number }) {
    // TODO：命令一直不结束，这里就一直等
    const result = await runCommand(args.command);
    let output = result.output.trimEnd() || "(没有输出)";
    const lines = output.split("\\n");
    if (lines.length > MAX_LINES) {
      output =
        lines.slice(-MAX_LINES).join("\\n") +
        "\\n\\n[显示第 " +
        (lines.length - MAX_LINES + 1) +
        "-" +
        lines.length +
        " 行，共 " +
        lines.length +
        " 行]";
    }
    if (result.exitCode !== 0)
      throw new Error(output + "\\n\\n命令退出码 " + result.exitCode);
    return output;
  },
};

async function main() {
  const result = await agentLoop({
    tools: [bashTool],
    input: [{ role: "user", content: "启动 dev server，看看它监听哪个端口" }],
  });
}
`,
    practice: `// 已提供：runCommand()、agentLoop()

const MAX_LINES = 30;

const bashTool = {
  name: "bash",
  description:
    "在项目目录里运行一条 shell 命令，返回输出。命令可能一直不结束时，传 timeout（秒）",
  parameters: {
    type: "object",
    properties: {
      command: { type: "string", description: "要运行的命令" },
      // 可选的超时秒数，由模型决定要不要传
@@      timeout: { type: "number", description: "超时秒数，可以不填" },
    },
    required: ["command"],
  },
  async execute(args: { command: string; timeout?: number }) {
    // 到点就中止命令
@@    const controller = new AbortController();
@@    const timer = args.timeout
@@      ? setTimeout(() => controller.abort(), args.timeout * 1000)
@@      : undefined;
@@    let result;
@@    try {
@@      result = await runCommand(args.command, { signal: controller.signal });
@@    } catch (e: any) {
@@      throw new Error(e.output + "\\n命令超时（" + args.timeout + " 秒）");
@@    } finally {
@@      clearTimeout(timer);
@@    }
    let output = result.output.trimEnd() || "(没有输出)";
    const lines = output.split("\\n");
    if (lines.length > MAX_LINES) {
      output =
        lines.slice(-MAX_LINES).join("\\n") +
        "\\n\\n[显示第 " +
        (lines.length - MAX_LINES + 1) +
        "-" +
        lines.length +
        " 行，共 " +
        lines.length +
        " 行]";
    }
    if (result.exitCode !== 0)
      throw new Error(output + "\\n\\n命令退出码 " + result.exitCode);
    return output;
  },
};

async function main() {
  const result = await agentLoop({
    tools: [bashTool],
    input: [{ role: "user", content: "启动 dev server，看看它监听哪个端口" }],
  });
}
`,
    checks: [
      { label: '参数里有 timeout', test: async (ctx) => {
        const props = ctx.exp.bashTool.parameters.properties;
        ctx.expect(props.timeout && props.timeout.type === 'number', '参数里没有 number 类型的 timeout，模型不知道可以传超时。');
        ctx.expect(ctx.exp.bashTool.parameters.required.indexOf('timeout') < 0, 'timeout 应该是可选的，不要放进 required。');
      }},
      { label: '到点中止，说明超时', test: async (ctx) => {
        let error = '';
        try { await ctx.exp.bashTool.execute({ command: 'sleep 2', timeout: 0.3 }); } catch (e: any) { error = e.message; }
        ctx.expect(error.includes('超时'), error ? `报错是"${error}"，要说明命令超时了。` : 'sleep 2 设了 0.3 秒超时，工具却等到命令结束才返回。');
      }},
      { label: '超时时带上已有输出', test: async (ctx) => {
        let error = '';
        try { await ctx.exp.bashTool.execute({ command: 'npm run dev', timeout: 0.2 }); } catch (e: any) { error = e.message; }
        ctx.expect(error.includes('localhost:3000'), `超时报错里看不到 dev server 已经打印的内容：${error}`);
      }},
      { label: '没传 timeout 的命令照常运行', test: async (ctx) => {
        const out = await ctx.exp.bashTool.execute({ command: 'echo 好了' });
        ctx.expect(String(out).trim() === '好了', `echo 好了 返回的是：${out}`);
      }},
      { label: 'Agent 说出了端口', test: async (ctx) => {
        await ctx.exp.main();
        const said = ctx.logs().map((l: any) => l.t + (l.w ? '' : '\n')).join('');
        ctx.expect(said.includes('3000'), `Agent 的回答是：${said}`);
      }},
    ],
    mistakes: [{ name: '超时报错丢了已有输出', replace: ['throw new Error(e.output + "\\n命令超时（" + args.timeout + " 秒）")', 'throw new Error("命令超时（" + args.timeout + " 秒）")'], fails: '超时时带上已有输出' }],
  },

  'green-agent': {
    num: '3.4', chapter: CH3, title: '综合：修到测试全绿',
    goal: 'Agent 自己跑测试、找到问题、改好代码，再跑一遍确认全部通过。',
    body: [
      '把这一章写的 bash（输出、截断、超时）放进同一个文件，和已提供的 read、edit 一起交给 Agent。',
      '任务是"npm test 挂了，帮我修好"。起点代码没有 bash，Agent 跑不了测试，只能猜测试文件叫什么、读代码推断哪里错了，改完也没法确认测试有没有通过。',
    ],
    task: [
      '写好 <code>bashTool</code> 的 execute：支持 timeout，输出太长只留最后 <code>MAX_LINES</code> 行，退出码非 0 时报错。',
      '把它加进 <code>tools</code>。',
    ],
    api: [['readTool / editTool', '第 1、2 章的 read 和 edit（2.4 的版本）。'], ['await runCommand(command, { signal })', '运行命令，signal 中止时 reject（见 3.3）。']],
    hints: ['可以照抄 3.3 的 execute。'],
    after: '先跑测试找到哪里坏了，改完再跑一遍确认，coding agent 修 bug 基本都按这个顺序。这次是问题里提到了 npm test，模型才知道要跑它；下一章把怎么跑测试写进项目说明 AGENTS.md。',
    tryNext: '数一数轨迹里模型请求了几次，每次 input 比上一次多了哪几项。',
    file: 'green-agent.ts', provides: ['runCommand', 'readTool', 'editTool', 'agentLoop'], exports: ['main', 'bashTool'],
    realCap: 16,
    starter: `// 已提供：runCommand()、readTool、editTool、agentLoop()

const MAX_LINES = 30;

const bashTool = {
  name: "bash",
  description:
    "在项目目录里运行一条 shell 命令，返回输出。命令可能一直不结束时，传 timeout（秒）",
  parameters: {
    type: "object",
    properties: {
      command: { type: "string", description: "要运行的命令" },
      timeout: { type: "number", description: "超时秒数，可以不填" },
    },
    required: ["command"],
  },
  async execute(args: { command: string; timeout?: number }) {
    // TODO：还没实现
    return "bash 还没实现";
  },
};

// TODO：Agent 没法运行命令
const tools = [readTool, editTool];

async function main() {
  await agentLoop({
    tools,
    input: [{ role: "user", content: "npm test 挂了，帮我修好" }],
  });
}
`,
    practice: `// 已提供：runCommand()、readTool、editTool、agentLoop()

const MAX_LINES = 30;

const bashTool = {
  name: "bash",
  description:
    "在项目目录里运行一条 shell 命令，返回输出。命令可能一直不结束时，传 timeout（秒）",
  parameters: {
    type: "object",
    properties: {
      command: { type: "string", description: "要运行的命令" },
      timeout: { type: "number", description: "超时秒数，可以不填" },
    },
    required: ["command"],
  },
  async execute(args: { command: string; timeout?: number }) {
@@    const controller = new AbortController();
@@    const timer = args.timeout
@@      ? setTimeout(() => controller.abort(), args.timeout * 1000)
@@      : undefined;
@@    let result;
@@    try {
@@      result = await runCommand(args.command, { signal: controller.signal });
@@    } catch (e: any) {
@@      throw new Error(e.output + "\\n命令超时（" + args.timeout + " 秒）");
@@    } finally {
@@      clearTimeout(timer);
@@    }
@@    let output = result.output.trimEnd() || "(没有输出)";
@@    const lines = output.split("\\n");
@@    if (lines.length > MAX_LINES) {
@@      output =
@@        lines.slice(-MAX_LINES).join("\\n") +
@@        "\\n\\n[显示第 " +
@@        (lines.length - MAX_LINES + 1) +
@@        "-" +
@@        lines.length +
@@        " 行，共 " +
@@        lines.length +
@@        " 行]";
@@    }
@@    if (result.exitCode !== 0)
@@      throw new Error(output + "\\n\\n命令退出码 " + result.exitCode);
@@    return output;
  },
};

// 加上 bash
@@const tools = [readTool, editTool, bashTool];

async function main() {
  const result = await agentLoop({
    tools,
    input: [{ role: "user", content: "npm test 挂了，帮我修好" }],
  });
}
`,
    checks: [
      { label: '测试全部通过', test: async (ctx) => {
        await ctx.exp.main();
        const out = ctx.course.tests().output;
        ctx.expect(out.includes('ℹ fail 0'), `还有测试没过：\n${out.split('\n').filter((l: string) => l.includes('✖')).join('\n')}`);
      }},
      { label: '改完又跑了一遍 npm test', test: async (ctx) => {
        await ctx.exp.main();
        const runs = ctx.course.commands().filter((c: string) => c === 'npm test');
        ctx.expect(runs.length >= 2, `npm test 只跑了 ${runs.length} 次，改完之后要再跑一遍确认。`);
      }},
      { label: 'bash 失败时带上输出', test: async (ctx) => {
        let error = '';
        try { await ctx.exp.bashTool.execute({ command: 'npm test' }); } catch (e: any) { error = e.message; }
        ctx.expect(error.includes('✖') && error.includes('退出码 1'), `npm test 失败时工具返回的是：${error}`);
      }},
      { label: 'bash 超时会停下', test: async (ctx) => {
        let error = '';
        try { await ctx.exp.bashTool.execute({ command: 'npm run dev', timeout: 0.2 }); } catch (e: any) { error = e.message; }
        ctx.expect(error.includes('超时') && error.includes('localhost:3000'), `npm run dev 设了 0.2 秒超时，工具返回的是：${error}`);
      }},
    ],
  },
};
