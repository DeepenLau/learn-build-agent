/* eslint-disable @typescript-eslint/no-explicit-any -- 检查读取的是沙箱返回的松散数据 */
import type { LessonData } from '../types';

// 《从零写一个 coding agent》第 0 章。practice 里 @@ 开头是灰色占位行；去掉标记就是参考实现。
// checks 会被序列化后送进沙箱执行，函数体里只能使用 ctx。
const CH0 = '第 0 章 · 从对话到 coding agent';

export const codingChapter0: Record<string, LessonData> = {
  'show-file': {
    num: '0.1', chapter: CH0, title: '把文件内容交给模型',
    goal: 'ask() 能回答"这个项目是做什么的？"。',
    body: [
      '这门课要写的 Agent 操作一个小项目：网店的工具函数库 shop，放在 <code>/workspace/shop</code>。文件都在内存里，<code>fs</code> 的用法和 Node.js 一样。程序的当前目录就是这个项目，所以读文件写相对路径就行，比如 <code>"README.md"</code>，不用带上前面的目录。项目会随着课程多出一些文件，到了那一课，开头会提示。',
      '这门课请求模型都用流式输出。文件开头已经写好 <code>streamResponse</code>：它带上 <code>stream: true</code> 请求模型，回答一边生成一边打印出来，最后返回完整的回复，用法和 <code>client.responses.create</code> 一样。后面的课时不再写出这段代码，直接提供。',
      '起点代码直接问模型"这个项目是做什么的？"。模型只看得到请求里的内容，项目里的文件它一个字也没看到。',
    ],
    task: ['用 <code>fs.readFileSync</code> 读出 <code>README.md</code>，和问题一起放进 <code>input</code>。'],
    api: [['streamResponse(request)', '已写好：流式请求模型，边生成边打印回答，返回完整回复。'], ['fs.readFileSync(path, "utf8")', '读出项目里的一个文件。相对路径从项目目录 /workspace/shop 算起。']],
    hints: ['README.md 就在项目根目录，路径直接写 <code>"README.md"</code>。', '<code>input</code> 可以是数组：先放一条带文件内容的 user 消息，再放问题。'],
    after: 'coding agent 做任何事，第一步都是把需要的文件内容放进请求。这一课由你挑文件，下一课让模型自己决定要看哪个。',
    tryNext: '把放 README.md 内容的那条消息从 input 里删掉再运行，看看模型拿不到文件内容时怎么回答。',
    file: 'ask.ts', provides: ['fs'], exports: ['main', 'ask'],
    starter: `import OpenAI from "openai";
import fs from "node:fs";

const client = new OpenAI();

// 已写好：流式请求一次模型，回答边生成边打印，打完换行，最后返回完整回复
async function streamResponse(request: any) {
  const stream = await client.responses.create({ ...request, stream: true });
  let response: any;
  for await (const event of stream) {
    if (event.type === "response.output_text.delta") {
      process.stdout.write(event.delta);
    }
    if (event.type === "response.completed") response = event.response;
  }
  if (response && response.output_text) process.stdout.write("\\n");
  return response;
}

async function ask(question: string) {
  // TODO：模型没看到任何项目文件
  const response = await streamResponse({
    model: "gpt-4.1-mini",
    input: question,
  });
  return response.output_text;
}

async function main() {
  await ask("这个项目是做什么的？");
}
`,
    practice: `import OpenAI from "openai";
import fs from "node:fs";

const client = new OpenAI();

// 已写好：流式请求一次模型，回答边生成边打印，打完换行，最后返回完整回复
async function streamResponse(request: any) {
  const stream = await client.responses.create({ ...request, stream: true });
  let response: any;
  for await (const event of stream) {
    if (event.type === "response.output_text.delta") {
      process.stdout.write(event.delta);
    }
    if (event.type === "response.completed") response = event.response;
  }
  if (response && response.output_text) process.stdout.write("\\n");
  return response;
}

async function ask(question: string) {
  // 读出 README.md，和问题一起交给模型
@@  const readme = fs.readFileSync("README.md", "utf8");
  const response = await streamResponse({
    model: "gpt-4.1-mini",
@@    input: [
@@      { role: "user", content: "README.md 的内容：\\n" + readme },
@@      { role: "user", content: question },
@@    ],
  });
  return response.output_text;
}

async function main() {
  await ask("这个项目是做什么的？");
}
`,
    checks: [
      { label: '回答说出了项目是做什么的', test: async (ctx) => {
        const a = await ctx.exp.ask('这个项目是做什么的？');
        ctx.expect(typeof a === 'string' && a.includes('购物车'), `回答是"${a}"，没有说出项目的用途。`);
      }},
      { label: '请求里带上了 README.md 的内容', test: async (ctx) => {
        await ctx.exp.ask('这个项目是做什么的？');
        const req = ctx.trace().find((s: any) => s.kind === 'model')?.request;
        ctx.expect(JSON.stringify(req?.input ?? '').includes('一个小网店的工具函数库'), '发给模型的 input 里没有 README.md 的内容。');
      }},
      { label: '改了 README，回答跟着变', test: async (ctx) => {
        ctx.course.write('README.md', '# notes\n\n一个记笔记的小工具：按标签整理笔记。\n\n运行测试：npm test\n');
        const a = await ctx.exp.ask('这个项目是做什么的？');
        ctx.expect(typeof a === 'string' && a.includes('记笔记'), `README 换成了记笔记工具的介绍，回答却是"${a}"。是不是把内容写死了？`);
      }},
    ],
    mistakes: [{ name: '文件名大小写写错', replace: ['fs.readFileSync("README.md"', 'fs.readFileSync("readme.md"'], fails: '回答说出了项目是做什么的' }],
  },

  'read-tool': {
    num: '0.2', chapter: CH0, title: '让模型自己要文件',
    goal: '模型通过 read 工具自己要文件看，程序读出来交回去。',
    body: [
      '上一课是我们替模型挑好了文件。项目一大，事先就不知道该给它看哪个。',
      '这一课给模型一个 <code>read</code> 工具。它想看哪个文件，就返回一条 <code>function_call</code>；程序读出文件，用 <code>function_call_output</code> 交回去，再请求一次。',
      '工具按 pi（这门课参照的开源 coding agent）的写法，写成一个对象：<code>name</code>、<code>description</code>、<code>parameters</code> 告诉模型这个工具叫什么、怎么用，<code>execute</code> 是程序收到调用后真正去做的事。模型只认前三项，已写好的 <code>schemas</code> 在发请求前把它们转成模型要的格式。',
    ],
    task: [
      '写 <code>readTool</code>：一个必填的字符串参数 <code>path</code>；<code>execute</code> 读出这个文件，返回内容。',
      '模型请求 read 时，用 <code>readTool.execute</code> 拿到文件内容，把调用和结果都放回 <code>input</code>，再请求一次模型。',
    ],
    api: [['streamResponse(request)', '0.1 写过的流式请求：边生成边打印回答，返回完整回复，用法和 client.responses.create 一样。'], 
      ['fs.readFileSync(path, "utf8")', '读出项目里的一个文件。'],
      ['streamResponse({ model, input, tools })', '模型要用工具时，output 里会有 type 为 function_call 的项，arguments 是 JSON 字符串。'],
    ],
    hints: ['parameters 是一个 JSON Schema：<code>type: "object"</code>，参数写在 properties 里，必填的列进 required。', '工具结果的格式是 <code>{ type: "function_call_output", call_id, output }</code>，call_id 要和模型发来的那条调用一致。'],
    after: '模型自己读不了文件，它只是返回一条"请读 README.md"的调用，真正读文件的是 <code>execute</code>。下一课模型要连着看两个文件，只来回一次就不够了。',
    tryNext: '把问题换成"package.json 里有哪些脚本？"。',
    file: 'read-tool.ts', provides: ['streamResponse', 'fs'], exports: ['main', 'ask'],
    starter: `import fs from "node:fs";

// 已提供：streamResponse()（0.1 写过）

// TODO：模型没有读文件的工具
const tools: any[] = [];

// 已提供：模型只认 name、description、parameters，发请求前转成它要的格式
const schemas = tools.map(({ name, description, parameters }) => ({
  type: "function",
  name,
  description,
  parameters,
}));

async function ask(question: string) {
  const input: any[] = [{ role: "user", content: question }];
  const response = await streamResponse({
    model: "gpt-4.1-mini",
    input,
    tools: schemas,
  });
  return response.output_text;
}

async function main() {
  await ask("这个项目是做什么的？");
}
`,
    practice: `import fs from "node:fs";

// 已提供：streamResponse()（0.1 写过）

// read 工具：前三项给模型看，execute 由程序执行
@@const readTool = {
@@  name: "read",
@@  description: "读取项目里一个文件的内容",
@@  parameters: {
@@    type: "object",
@@    properties: {
@@      path: { type: "string", description: "文件路径，相对于项目目录" },
@@    },
@@    required: ["path"],
@@  },
@@  execute(args: { path: string }) {
@@    return fs.readFileSync(args.path, "utf8");
@@  },
@@};

@@const tools = [readTool];

// 已提供：模型只认 name、description、parameters，发请求前转成它要的格式
const schemas = tools.map(({ name, description, parameters }) => ({
  type: "function",
  name,
  description,
  parameters,
}));

async function ask(question: string) {
  const input: any[] = [{ role: "user", content: question }];
  const response = await streamResponse({
    model: "gpt-4.1-mini",
    input,
    tools: schemas,
  });
  // 模型要看文件：交给 readTool 执行，调用和结果都放回 input，再问一次
@@  const call = response.output.find((item) => item.type === "function_call");
@@  if (!call) return response.output_text;
@@  const output = readTool.execute(JSON.parse(call.arguments));
@@  input.push(call, {
@@    type: "function_call_output",
@@    call_id: call.call_id,
@@    output,
@@  });
@@  const next = await streamResponse({
@@    model: "gpt-4.1-mini",
@@    input,
@@    tools: schemas,
@@  });
@@  return next.output_text;
}

async function main() {
  await ask("这个项目是做什么的？");
}
`,
    checks: [
      { label: '模型读了 README.md 才回答', test: async (ctx) => {
        const a = await ctx.exp.ask('这个项目是做什么的？');
        ctx.expect(typeof a === 'string' && a.includes('购物车'), `回答是"${a}"，模型没有读到 README.md。`);
      }},
      { label: '请求了 2 次模型', test: async (ctx) => {
        await ctx.exp.ask('这个项目是做什么的？');
        ctx.expect(ctx.calls() === 2, `请求了 ${ctx.calls()} 次。模型要文件一次，读完回答一次，一共 2 次。`);
      }},
      { label: '读的是模型要的那个文件', test: async (ctx) => {
        ctx.course.write('README.md', '# notes\n\n一个记笔记的小工具：按标签整理笔记。\n\n运行测试：npm test\n');
        const a = await ctx.exp.ask('这个项目是做什么的？');
        ctx.expect(typeof a === 'string' && a.includes('记笔记'), `README 换了内容，回答却是"${a}"。`);
      }},
      { label: '不需要文件的问题只请求 1 次', test: async (ctx) => {
        const a = await ctx.exp.ask('你好');
        ctx.expect(ctx.calls() === 1 && typeof a === 'string' && a.length > 0, `请求了 ${ctx.calls()} 次，回答是"${a}"。模型没要工具时，应该直接返回它的回答。`);
      }},
    ],
    mistakes: [{ name: '漏了把调用放回 input', replace: ['  input.push(call, {', '  input.push({'], fails: '模型读了 README.md 才回答' }],
  },

  'agent-loop': {
    num: '0.3', chapter: CH0, title: '循环到模型说完为止',
    goal: '模型要看几个文件都行，agentLoop 一直跑到它给出回答。',
    body: [
      '问"test/price.test.js 里 formatPrice 的测试在检查什么？"，模型要先看测试文件，再顺着里面的 <code>require("../src/price")</code> 去看实现，才答得上来。起点代码只处理一次工具调用，第二次请求时模型还在要文件，回答是空的。',
      '循环写成 <code>agentLoop({ tools, input })</code>：工具和对话都从外面传进来，上一课的 <code>schemas</code> 挪到了循环里。它返回 <code>{ text, input }</code>，text 是最后的回答，input 是追加过的整段对话。后面的课时直接提供这个 agentLoop，用法一样。',
      '问题里直接给出测试文件的路径，是因为模型还不知道项目里有哪些文件。开着真实模型时，它有时会猜一个不存在的路径，readTool 读不到就抛错，程序直接停下。1.1 会加列目录的 ls 工具，1.4 再让循环接住工具的错误。',
    ],
    predict: { q: '先猜一猜，起点代码运行后会打印什么？', options: ['测试在检查什么', '（回答是空的）', '报错'], answer: 1, reveal: '回答是空的：第二次请求时模型还在要文件，output_text 是空字符串。' },
    task: [
      '把一来一回改成循环：这一轮没有工具调用，就把模型的回答也放进 <code>input</code>，返回 <code>{ text, input }</code>；有就逐个执行，结果放回 <code>input</code>。',
      '最多请求 <code>maxSteps</code> 次，用完了返回 <code>{ text: "已达到步数上限", input }</code>。',
    ],
    api: [['streamResponse(request)', '0.1 写过的流式请求：边生成边打印回答，返回完整回复，用法和 client.responses.create 一样。'], ['readTool', '上一课写的 read 工具：{ name, description, parameters, execute(args) }，execute 返回文件内容。']],
    hints: ['退出循环的条件只有一个：这一轮的 output 里没有 function_call。', '按 <code>call.name</code> 在 tools 里找到工具，再调用它的 <code>execute</code>。', '回答放进 input 用 <code>input.push(...response.output)</code>，接着聊的时候模型才记得自己说过什么。'],
    after: 'pi 的核心循环也是这个结构：模型决定下一步，程序执行，把结果交回去，直到模型给出回答。后面几章都在这个循环上加东西：更多工具、系统提示词、权限检查和会话记录。',
    tryNext: '在 main 里给 agentLoop 多传一个 <code>maxSteps: 1</code>，看看步数太少会怎样。',
    file: 'agent-loop.ts', provides: ['streamResponse', 'readTool'], exports: ['main', 'agentLoop', 'readTool'],
    starter: `// 已提供：streamResponse()（0.1 写过）、readTool（上一课写的）

async function agentLoop(options: {
  tools: any[];
  input: any[];
  maxSteps?: number;
}) {
  const { tools, input, maxSteps = 20 } = options;
  const schemas = tools.map(({ name, description, parameters }) => ({
    type: "function",
    name,
    description,
    parameters,
  }));
  // TODO：只处理了一次工具调用
  const response = await streamResponse({
    model: "gpt-4.1-mini",
    input,
    tools: schemas,
  });
  const calls = response.output.filter((item) => item.type === "function_call");
  for (const call of calls) {
    const output = await readTool.execute(JSON.parse(call.arguments));
    input.push(call, {
      type: "function_call_output",
      call_id: call.call_id,
      output,
    });
  }
  const final = await streamResponse({
    model: "gpt-4.1-mini",
    input,
    tools: schemas,
  });
  return { text: final.output_text, input };
}

async function main() {
  const result = await agentLoop({
    tools: [readTool],
    input: [
      {
        role: "user",
        content: "test/price.test.js 里 formatPrice 的测试在检查什么？",
      },
    ],
  });
  if (!result.text) console.log("（回答是空的）");
}
`,
    practice: `// 已提供：streamResponse()（0.1 写过）、readTool（上一课写的）

async function agentLoop(options: {
  tools: any[];
  input: any[];
  maxSteps?: number;
}) {
  const { tools, input, maxSteps = 20 } = options;
  const schemas = tools.map(({ name, description, parameters }) => ({
    type: "function",
    name,
    description,
    parameters,
  }));
  // 一直循环，模型不再要工具时就是最终回答
@@  for (let step = 0; step < maxSteps; step++) {
@@    const response = await streamResponse({
@@      model: "gpt-4.1-mini",
@@      input,
@@      tools: schemas,
@@    });
@@    const calls = response.output.filter(
@@      (item) => item.type === "function_call",
@@    );
    // 回答也放进 input，再返回
@@    if (calls.length === 0) {
@@      input.push(...response.output);
@@      return { text: response.output_text, input };
@@    }
    // 按名字找到工具，执行，结果放回 input
@@    for (const call of calls) {
@@      const tool = tools.find((t) => t.name === call.name);
@@      const output = await tool.execute(JSON.parse(call.arguments));
@@      input.push(call, {
@@        type: "function_call_output",
@@        call_id: call.call_id,
@@        output,
@@      });
@@    }
@@  }
@@  return { text: "已达到步数上限", input };
}

async function main() {
  const result = await agentLoop({
    tools: [readTool],
    input: [
      {
        role: "user",
        content: "test/price.test.js 里 formatPrice 的测试在检查什么？",
      },
    ],
  });
  if (!result.text) console.log("（回答是空的）");
}
`,
    checks: [
      { label: '看完测试和实现才回答', test: async (ctx) => {
        const r = await ctx.exp.agentLoop({ tools: [ctx.exp.readTool], input: [{ role: 'user', content: 'test/price.test.js 里 formatPrice 的测试在检查什么？' }] });
        const a = r && r.text;
        ctx.expect(typeof a === 'string' && a.includes('¥12.50') && a.includes('两位小数'), `返回的 text 是"${a}"，应该说出测试期望的结果和现在的问题。`);
      }},
      { label: '请求了 3 次模型', test: async (ctx) => {
        await ctx.exp.agentLoop({ tools: [ctx.exp.readTool], input: [{ role: 'user', content: 'test/price.test.js 里 formatPrice 的测试在检查什么？' }] });
        ctx.expect(ctx.calls() === 3, `请求了 ${ctx.calls()} 次。读测试、读实现、回答，一共 3 次。`);
      }},
      { label: '返回的 input 带着整段对话', test: async (ctx) => {
        const input: any[] = [{ role: 'user', content: 'test/price.test.js 里 formatPrice 的测试在检查什么？' }];
        const r = await ctx.exp.agentLoop({ tools: [ctx.exp.readTool], input });
        const last = r && r.input && r.input[r.input.length - 1];
        ctx.expect(!!r && r.input === input, '返回的 input 应该就是传进来的那个数组，在它上面追加。');
        ctx.expect(input.filter((i: any) => i.type === 'function_call_output').length === 2, `input 里应该有两条工具结果，现在是：${JSON.stringify(input.map((i: any) => i.type || i.role))}`);
        ctx.expect(!!last && last.type === 'message' && JSON.stringify(last).includes('¥12.50'), `最后的回答也要放进 input，现在最后一条是：${JSON.stringify(last)}`);
      }},
      { label: '步数用完就停下', test: async (ctx) => {
        const r = await ctx.exp.agentLoop({ tools: [ctx.exp.readTool], input: [{ role: 'user', content: 'test/price.test.js 里 formatPrice 的测试在检查什么？' }], maxSteps: 2 });
        ctx.expect(!!r && r.text === '已达到步数上限' && ctx.calls() === 2, `maxSteps 是 2，请求了 ${ctx.calls()} 次，返回的 text 是"${r && r.text}"。`);
      }},
    ],
    mistakes: [
      { name: '没有退出条件', replace: ['    if (calls.length === 0) {\n      input.push(...response.output);\n      return { text: response.output_text, input };\n    }\n', ''], fails: '看完测试和实现才回答' },
      { name: '回答没放进 input', replace: ['      input.push(...response.output);\n', ''], fails: '返回的 input 带着整段对话' },
    ],
  },
};
