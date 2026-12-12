/* eslint-disable @typescript-eslint/no-explicit-any -- 检查读取的是沙箱返回的松散数据 */
import type { LessonData } from '../types';

// 《从 0 写一个 coding agent》第 1 章。practice 里 @@ 开头是灰色占位行；去掉标记就是参考实现。
// checks 会被序列化后送进沙箱执行，函数体里只能使用 ctx。
const CH1 = '第 1 章 · 读：看清项目';

export const codingChapter1: Record<string, LessonData> = {
  'ls-tool': {
    num: '1.1', chapter: CH1, title: 'ls：分清文件和目录',
    goal: 'ls 工具把子目录标出来，模型顺着目录找到测试文件。',
    body: [
      '问"测试文件都放在哪？"，模型会先列出项目根目录。起点代码的 ls 只把名字连在一起，看不出 <code>test</code> 是文件还是目录。模型把它当文件去读，报错了。',
      'pi 的 ls 在目录名后面加 <code>/</code>，并按名字排序；<code>fs.readdirSync</code> 不保证返回顺序。已提供的 <code>agentLoop</code> 就是上一课写的循环，传入工具和 input 就能跑。',
    ],
    task: [
      '名字按字母排序。',
      '是目录的，名字后面加 <code>/</code>。用 <code>fs.statSync(完整路径).isDirectory()</code> 判断。',
    ],
    api: [
      ['fs.readdirSync(dir)', '目录里的名字（不含路径），顺序不固定。'],
      ['fs.statSync(path).isDirectory()', '这个路径是不是目录。'],
      ['path.resolve(p) / path.join(dir, name)', '和 Node 一样：resolve 从项目目录算出绝对路径，join 拼接路径。'],
      ['agentLoop({ tools, input })', '上一课的循环，返回 { text, input }。'],
      ['readTool', 'read 工具。'],
    ],
    hints: ['<code>names.sort()</code> 会原地排序，按字符编码比较，点开头的名字排在最前。', '判断目录要用完整路径：<code>path.join(dir, name)</code>。'],
    after: '工具的输出是给模型看的。目录名后面多一个 <code>/</code>，模型就不会把 test 当文件去读，省掉一次出错的往返。',
    tryNext: '让 ls 列出 <code>src</code>，看看输出。',
    file: 'ls.ts', provides: ['fs', 'path', 'readTool', 'agentLoop'], exports: ['main', 'lsTool'],
    starter: `import fs from "node:fs";
import path from "node:path";

// 已提供：readTool、agentLoop()（上一课写的循环）

const lsTool = {
  name: "ls",
  description: "列出目录里的文件和子目录，子目录名后面带 /",
  parameters: {
    type: "object",
    properties: {
      path: { type: "string", description: "要列出的目录，不填就是当前目录" },
    },
    required: [],
  },
  execute(args: { path?: string }) {
    const dir = path.resolve(args.path || ".");
    // TODO：看不出哪个是目录，顺序也是乱的
    return fs.readdirSync(dir).join("\\n");
  },
};

async function main() {
  await agentLoop({
    tools: [lsTool, readTool],
    input: [{ role: "user", content: "测试文件都放在哪？" }],
  });
}
`,
    practice: `import fs from "node:fs";
import path from "node:path";

// 已提供：readTool、agentLoop()（上一课写的循环）

const lsTool = {
  name: "ls",
  description: "列出目录里的文件和子目录，子目录名后面带 /",
  parameters: {
    type: "object",
    properties: {
      path: { type: "string", description: "要列出的目录，不填就是当前目录" },
    },
    required: [],
  },
  execute(args: { path?: string }) {
    const dir = path.resolve(args.path || ".");
    // 按名字排序，目录名后面加 /
@@    const names = fs.readdirSync(dir).sort();
@@    return names
@@      .map((name) =>
@@        fs.statSync(path.join(dir, name)).isDirectory() ? name + "/" : name,
@@      )
@@      .join("\\n");
  },
};

async function main() {
  await agentLoop({
    tools: [lsTool, readTool],
    input: [{ role: "user", content: "测试文件都放在哪？" }],
  });
}
`,
    checks: [
      { label: '目录名后面带 /', test: async (ctx) => {
        const lines = String(await ctx.exp.lsTool.execute({})).split('\n');
        ctx.expect(lines.includes('src/') && lines.includes('test/') && lines.includes('README.md'), `根目录列出来是：${lines.join(' ')}。src 和 test 是目录，应该写成 src/、test/。`);
      }},
      { label: '按名字排序', test: async (ctx) => {
        const lines = String(await ctx.exp.lsTool.execute({})).split('\n');
        const sorted = lines.slice().sort();
        ctx.expect(lines.join() === sorted.join(), `顺序是：${lines.join(' ')}。`);
      }},
      { label: '能列子目录', test: async (ctx) => {
        const out = String(await ctx.exp.lsTool.execute({ path: 'test' }));
        ctx.expect(out.includes('price.test.js') && !out.includes('README'), `ls test 的结果是：${out}`);
      }},
      { label: 'Agent 找到了测试目录', test: async (ctx) => {
        await ctx.exp.main();
        const said = ctx.logs().map((l: any) => l.t + (l.w ? '' : '\n')).join('');
        ctx.expect(said.includes('price.test.js'), `Agent 的回答是：${said}`);
      }},
    ],
    mistakes: [{ name: '忘了排序', replace: ['fs.readdirSync(dir).sort()', 'fs.readdirSync(dir)'], fails: '按名字排序' }],
  },

  'read-range': {
    num: '1.2', chapter: CH1, title: 'read：大文件分段读',
    goal: '读大文件时一次只返回一段，并告诉模型下一段从哪里读。',
    body: [
      '问"logs/build.log 里最后报了什么错？"。这份日志一百多行，起点代码的 read 把整个文件塞进上下文，请求超过了模拟模型的上下文上限（1500 token），直接被拒绝。',
      '真实模型的上下文大得多，一百多行装得下，不会被拒绝。可真实项目里的日志和源文件动辄几千上万行，迟早会超出上限。起点代码一直用模拟模型运行，所以总能看到这次 400。',
      'pi 的 read 一次最多返回 2000 行，多出来的截掉，末尾附一句提示，告诉模型下次从哪一行接着读。这里把上限调成 40 行；参数 <code>offset</code> 是从第几行开始（从 1 算），<code>limit</code> 是最多读几行。',
    ],
    task: [
      '从第 <code>offset</code> 行开始，最多取 <code>MAX_LINES</code> 行；<code>limit</code> 更小就按 limit。',
      '后面还有内容时，末尾加上 <code>[显示第 a-b 行，共 n 行。用 offset=b+1 继续读。]</code>。',
    ],
    api: [['fs.readFileSync(path, "utf8")', '读出整个文件。'], ['agentLoop({ tools, input })', '第 0 章写的循环。']],
    hints: ['offset 从 1 开始，换成数组下标要减 1。', '<code>lines.slice(start, end)</code> 取出这一段，end 不要超过总行数。', '提示里的 a 是 start + 1，b 是 end。'],
    after: '截断提示是写给模型的操作说明：它读到 <code>offset=41</code>，就知道下一步该怎么调用。模拟模型看了第一段，直接跳到最后一段去找报错，两次就读完了。',
    tryNext: '把 MAX_LINES 改成 100 再运行，看看请求会不会再次超限。',
    file: 'read.ts', provides: ['fs', 'path', 'agentLoop'], exports: ['main', 'readTool'],
    realCap: 8,
    starter: `import fs from "node:fs";
import path from "node:path";

// 已提供：agentLoop()

const MAX_LINES = 40;

const readTool = {
  name: "read",
  description: "读取文件内容。大文件会截断，按提示用 offset 继续读",
  parameters: {
    type: "object",
    properties: {
      path: { type: "string", description: "文件路径，相对于项目目录" },
      offset: { type: "number", description: "从第几行开始读，从 1 开始" },
      limit: { type: "number", description: "最多读几行" },
    },
    required: ["path"],
  },
  execute(args: { path: string; offset?: number; limit?: number }) {
    const lines = fs.readFileSync(path.resolve(args.path), "utf8").split("\\n");
    // TODO：不管文件多大都整个返回
    return lines.join("\\n");
  },
};

async function main() {
  await agentLoop({
    tools: [readTool],
    input: [{ role: "user", content: "logs/build.log 里最后报了什么错？" }],
  });
}
`,
    practice: `import fs from "node:fs";
import path from "node:path";

// 已提供：agentLoop()

const MAX_LINES = 40;

const readTool = {
  name: "read",
  description: "读取文件内容。大文件会截断，按提示用 offset 继续读",
  parameters: {
    type: "object",
    properties: {
      path: { type: "string", description: "文件路径，相对于项目目录" },
      offset: { type: "number", description: "从第几行开始读，从 1 开始" },
      limit: { type: "number", description: "最多读几行" },
    },
    required: ["path"],
  },
  execute(args: { path: string; offset?: number; limit?: number }) {
    const lines = fs.readFileSync(path.resolve(args.path), "utf8").split("\\n");
    // 从 offset 开始取一段，最多 MAX_LINES 行
@@    const start = (args.offset || 1) - 1;
@@    const count = Math.min(args.limit || MAX_LINES, MAX_LINES);
@@    const end = Math.min(start + count, lines.length);
@@    const shown = lines.slice(start, end).join("\\n");
    // 后面还有，就告诉模型下次从哪一行接着读
@@    if (end >= lines.length) return shown;
@@    return (
@@      shown +
@@      "\\n\\n[显示第 " +
@@      (start + 1) +
@@      "-" +
@@      end +
@@      " 行，共 " +
@@      lines.length +
@@      " 行。用 offset=" +
@@      (end + 1) +
@@      " 继续读。]"
@@    );
  },
};

async function main() {
  await agentLoop({
    tools: [readTool],
    input: [{ role: "user", content: "logs/build.log 里最后报了什么错？" }],
  });
}
`,
    checks: [
      { label: '一次最多返回 40 行', test: async (ctx) => {
        const out = String(ctx.exp.readTool.execute({ path: 'logs/build.log' }));
        const body = out.split('\n\n[')[0].split('\n');
        ctx.expect(body.length <= 40, `返回了 ${body.length} 行。`);
        ctx.expect(out.includes('[显示第 1-40 行'), `末尾没有"[显示第 1-40 行…"的提示。结尾是：${out.slice(-60)}`);
      }},
      { label: '提示里给出下一次的 offset', test: async (ctx) => {
        const out = String(ctx.exp.readTool.execute({ path: 'logs/build.log' }));
        const total = ctx.course.read('logs/build.log').split('\n').length;
        ctx.expect(out.includes('共 ' + total + ' 行') && out.includes('offset=41'), `提示是：${out.slice(out.lastIndexOf('['))}，应该写出总行数 ${total} 和 offset=41。`);
      }},
      { label: '按 offset 和 limit 读', test: async (ctx) => {
        const lines = ctx.course.read('logs/build.log').split('\n');
        const out = String(ctx.exp.readTool.execute({ path: 'logs/build.log', offset: 10, limit: 3 }));
        const body = out.split('\n\n[')[0].split('\n');
        ctx.expect(body.length === 3 && body[0] === lines[9] && body[2] === lines[11], `offset 10、limit 3 读出来是：${body.join(' / ')}`);
        ctx.expect(out.includes('offset=13'), `末尾的提示应该是 offset=13，实际是：${out.slice(out.lastIndexOf('['))}`);
      }},
      { label: '读到文件末尾就不加提示', test: async (ctx) => {
        const out = String(ctx.exp.readTool.execute({ path: 'README.md' }));
        ctx.expect(out === ctx.course.read('README.md'), `README.md 很短，应该原样返回，实际是：${out}`);
      }},
      { label: 'Agent 找到了日志里的报错', test: async (ctx) => {
        await ctx.exp.main();
        const said = ctx.logs().map((l: any) => l.t + (l.w ? '' : '\n')).join('');
        ctx.expect(said.includes('coupon.js'), `Agent 的回答是：${said}`);
      }},
    ],
    mistakes: [
      { name: '忘了截断提示', replace: ['    if (end >= lines.length) return shown;\n', '    return shown;\n'], fails: '一次最多返回 40 行' },
      { name: 'offset 没减 1', replace: ['(args.offset || 1) - 1', '(args.offset || 0)'], fails: '按 offset 和 limit 读' },
    ],
  },

  'grep-tool': {
    num: '1.3', chapter: CH1, title: 'grep：按内容找代码',
    goal: 'grep 进到子目录里搜，模型找得到 formatPrice 定义在哪、哪里用到。',
    body: [
      '问"formatPrice 在哪里定义，哪些文件用到了它？"。起点代码的 grep 只搜项目根目录下的文件，不进子目录。代码都在 <code>src/</code> 和 <code>test/</code> 里，它一处都没搜到，模型只好回答没搜到 formatPrice。',
      'pi 的 grep 底层用 ripgrep，每条结果写成 <code>文件:行号: 内容</code>。整套工具里只有 grep 输出行号：read 原样返回文本，后面的 edit 也不靠行号定位。',
    ],
    task: [
      '遇到目录就递归进去接着搜，跳过 <code>node_modules</code> 和点开头的名字。',
      '每条结果写成 <code>相对路径:行号: 这一行去掉首尾空白</code>，相对路径用 <code>path.relative(process.cwd(), 完整路径)</code>。',
    ],
    api: [
      ['fs.readdirSync / fs.statSync / fs.readFileSync', '和上一课一样。'],
      ['path.relative(from, to)', '从 from 到 to 的相对路径。'],
      ['process.cwd()', '当前目录，也就是 /workspace/shop。'],
    ],
    hints: ['写一个内部函数 <code>walk(dir)</code>，遇到目录就 <code>walk(full)</code>。', '行号从 1 开始：<code>i + 1</code>。'],
    after: '搜索结果带上行号，模型就能说出"定义在 src/price.js 第 1 行"。pi 的 grep 默认最多返回 100 条，超出时截断并注明；从 1.4 起已提供的 grepTool 也限制了条数。',
    tryNext: '搜一下 <code>require(</code>，看看各文件依赖了谁。',
    file: 'grep.ts', provides: ['fs', 'path', 'agentLoop'], exports: ['main', 'grepTool'],
    starter: `import fs from "node:fs";
import path from "node:path";

// 已提供：agentLoop()

const grepTool = {
  name: "grep",
  description: "在项目文件里搜索文字，返回 文件:行号: 内容",
  parameters: {
    type: "object",
    properties: {
      pattern: { type: "string", description: "要搜索的文字" },
      path: { type: "string", description: "在哪个目录里搜，不填就是当前目录" },
    },
    required: ["pattern"],
  },
  execute(args: { pattern: string; path?: string }) {
    const hits: string[] = [];
    const dir = path.resolve(args.path || ".");
    // TODO：只搜了这一层的文件，没进子目录
    for (const name of fs.readdirSync(dir).sort()) {
      const full = path.join(dir, name);
      if (fs.statSync(full).isDirectory()) continue;
      const lines = fs.readFileSync(full, "utf8").split("\\n");
      lines.forEach((line, i) => {
        if (line.includes(args.pattern))
          hits.push(name + ":" + (i + 1) + ": " + line.trim());
      });
    }
    return hits.length ? hits.join("\\n") : "没有找到匹配的内容";
  },
};

async function main() {
  await agentLoop({
    tools: [grepTool],
    input: [
      { role: "user", content: "formatPrice 在哪里定义，哪些文件用到了它？" },
    ],
  });
}
`,
    practice: `import fs from "node:fs";
import path from "node:path";

// 已提供：agentLoop()

const grepTool = {
  name: "grep",
  description: "在项目文件里搜索文字，返回 文件:行号: 内容",
  parameters: {
    type: "object",
    properties: {
      pattern: { type: "string", description: "要搜索的文字" },
      path: { type: "string", description: "在哪个目录里搜，不填就是当前目录" },
    },
    required: ["pattern"],
  },
  execute(args: { pattern: string; path?: string }) {
    const hits: string[] = [];
    // 递归：遇到目录就进去接着搜
@@    const walk = (dir: string) => {
@@      for (const name of fs.readdirSync(dir).sort()) {
@@        if (name === "node_modules" || name.startsWith(".")) continue;
@@        const full = path.join(dir, name);
@@        if (fs.statSync(full).isDirectory()) {
@@          walk(full);
@@          continue;
@@        }
@@        const lines = fs.readFileSync(full, "utf8").split("\\n");
@@        lines.forEach((line, i) => {
@@          if (!line.includes(args.pattern)) return;
          // 相对路径:行号: 内容
@@          const file = path.relative(process.cwd(), full);
@@          hits.push(file + ":" + (i + 1) + ": " + line.trim());
@@        });
@@      }
@@    };
@@    walk(path.resolve(args.path || "."));
    return hits.length ? hits.join("\\n") : "没有找到匹配的内容";
  },
};

async function main() {
  await agentLoop({
    tools: [grepTool],
    input: [
      { role: "user", content: "formatPrice 在哪里定义，哪些文件用到了它？" },
    ],
  });
}
`,
    checks: [
      { label: '搜得到子目录里的文件', test: async (ctx) => {
        const out = String(ctx.exp.grepTool.execute({ pattern: 'formatPrice' }));
        ctx.expect(out.includes('function formatPrice(cents) {') && out.includes('cart.js'), `搜 formatPrice 的结果：\n${out}`);
      }},
      { label: '结果是 相对路径:行号: 内容', test: async (ctx) => {
        const out = String(ctx.exp.grepTool.execute({ pattern: 'formatPrice' }));
        ctx.expect(out.split('\n').includes('src/price.js:1: function formatPrice(cents) {'), `应该有一行 src/price.js:1: function formatPrice(cents) {，实际是：\n${out}`);
        ctx.expect(!out.includes('/workspace/'), '结果里的路径应该是相对路径，不要带 /workspace/shop 前缀。');
      }},
      { label: '跳过点开头的文件', test: async (ctx) => {
        const out = String(ctx.exp.grepTool.execute({ pattern: 'PAYMENT_KEY' }));
        ctx.expect(out === '没有找到匹配的内容', `PAYMENT_KEY 只在 .env 里，应该搜不到，实际是：${out}`);
      }},
      { label: '可以只搜一个目录', test: async (ctx) => {
        const out = String(ctx.exp.grepTool.execute({ pattern: 'formatPrice', path: 'test' }));
        ctx.expect(out.includes('test/price.test.js') && !out.split('\n').some((l: string) => l.startsWith('src/')), `只在 test 里搜，结果是：\n${out}`);
      }},
      { label: 'Agent 说出了定义和用到的地方', test: async (ctx) => {
        await ctx.exp.main();
        const said = ctx.logs().map((l: any) => l.t + (l.w ? '' : '\n')).join('');
        ctx.expect(said.includes('src/price.js 第 1 行') && said.includes('src/cart.js'), `Agent 的回答是：${said}`);
      }},
    ],
    mistakes: [{ name: '路径没改成相对路径', replace: ['          const file = path.relative(process.cwd(), full);\n', '          const file = full;\n'], fails: '结果是 相对路径:行号: 内容' }],
  },

  'read-agent': {
    num: '1.4', chapter: CH1, title: '综合：只读的项目助手',
    goal: 'agentLoop 带着 ls、read、grep 回答关于代码的问题，工具出错时循环照常继续。',
    body: [
      '把这一章的三个工具交给 Agent，再把 0.3 写的 agentLoop 搬回文件里。这次多处理一件事：工具会出错，比如读一个不存在的文件。',
      'pi 不让工具的错误打断循环：错误信息当作工具结果交回模型，让它自己换个办法。Responses API 的工具结果没有"出错"标记，这门课统一在前面写上 <code>Error: </code>。',
    ],
    task: [
      '循环里按 <code>call.name</code> 找到工具并执行。找不到工具或执行时抛错，输出写成 <code>"Error: " + 错误信息</code>。',
      '最多请求 <code>maxSteps</code> 次，用完了返回 <code>{ text: "已达到步数上限", input }</code>。',
    ],
    api: [['streamResponse(request)', '0.1 写过的流式请求：边生成边打印回答，返回完整回复，用法和 client.responses.create 一样。'], ['lsTool / readTool / grepTool', '这一章写的三个工具，execute 返回字符串。']],
    hints: ['把"找工具 + 执行"整个包进 <code>try</code>，<code>catch</code> 里写错误输出。', '找不到工具时自己 <code>throw new Error("没有这个工具：" + call.name)</code>，交给同一个 catch。'],
    after: '工具出错时，错误交回给模型，循环照常往下走。模型看到 Error，往往会自己补救，比如换个路径，或者先 ls 一下。下一章让 Agent 改文件。',
    tryNext: '问"读一下 src/discount.js"，看看模型怎么处理报错。',
    modelTip: { prefer: 'real', why: '综合课，看看自己写的只读助手碰上真实模型，能不能把问题答对。' },
    file: 'read-agent.ts', provides: ['streamResponse', 'lsTool', 'readTool', 'grepTool'], exports: ['main', 'agentLoop', 'lsTool', 'readTool', 'grepTool'],
    realCap: 10,
    starter: `// 已提供：streamResponse()（0.1 写过）、lsTool、readTool、grepTool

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
  // TODO：把 0.3 的循环写在这里，这次要接住工具的错误
  return { text: "", input };
}

async function main() {
  await agentLoop({
    tools: [lsTool, readTool, grepTool],
    input: [{ role: "user", content: "cartSummary 返回的字符串长什么样？" }],
  });
}
`,
    practice: `// 已提供：streamResponse()（0.1 写过）、lsTool、readTool、grepTool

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
@@  for (let step = 0; step < maxSteps; step++) {
@@    const response = await streamResponse({
@@      model: "gpt-4.1-mini",
@@      input,
@@      tools: schemas,
@@    });
@@    const calls = response.output.filter(
@@      (item) => item.type === "function_call",
@@    );
@@    if (calls.length === 0) {
@@      input.push(...response.output);
@@      return { text: response.output_text, input };
@@    }
@@    for (const call of calls) {
@@      let output;
      // 工具出错也不中断：把错误当成结果交回模型
@@      try {
@@        const tool = tools.find((t) => t.name === call.name);
@@        if (!tool) throw new Error("没有这个工具：" + call.name);
@@        output = String(await tool.execute(JSON.parse(call.arguments)));
@@      } catch (error: any) {
@@        output = "Error: " + error.message;
@@      }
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
  await agentLoop({
    tools: [lsTool, readTool, grepTool],
    input: [{ role: "user", content: "cartSummary 返回的字符串长什么样？" }],
  });
}
`,
    checks: [
      { label: '回答了 cartSummary 的格式', test: async (ctx) => {
        const a = (await ctx.exp.agentLoop({ tools: [ctx.exp.lsTool, ctx.exp.readTool, ctx.exp.grepTool], input: [{ role: 'user', content: 'cartSummary 返回的字符串长什么样？' }] })).text;
        ctx.expect(typeof a === 'string' && a.includes('件商品'), `回答是"${a}"`);
      }},
      { label: '先搜再读，一共请求 4 次模型', test: async (ctx) => {
        await ctx.exp.agentLoop({ tools: [ctx.exp.lsTool, ctx.exp.readTool, ctx.exp.grepTool], input: [{ role: 'user', content: 'cartSummary 返回的字符串长什么样？' }] });
        ctx.expect(ctx.calls() === 4, `请求了 ${ctx.calls()} 次。搜 cartSummary、读 cart.js、读 price.js、回答，一共 4 次。`);
      }},
      { label: '读不存在的文件，循环不会崩', test: async (ctx) => {
        let a: any;
        try { a = (await ctx.exp.agentLoop({ tools: [ctx.exp.lsTool, ctx.exp.readTool, ctx.exp.grepTool], input: [{ role: 'user', content: '读一下 src/discount.js' }] })).text; }
        catch (e: any) { ctx.expect(false, `agentLoop 抛出了错误：${e.message}。工具出错时应该把错误交回模型。`); }
        const outputs = ctx.trace().filter((s: any) => s.kind === 'model').flatMap((s: any) => s.request.input).filter((i: any) => i.type === 'function_call_output');
        ctx.expect(outputs.some((o: any) => String(o.output).startsWith('Error: ')), '交回模型的工具结果里没有以 "Error: " 开头的错误。');
        ctx.expect(typeof a === 'string' && a.includes('没有'), `回答是"${a}"`);
      }},
      { label: '步数用完就停下', test: async (ctx) => {
        const a = (await ctx.exp.agentLoop({ tools: [ctx.exp.lsTool, ctx.exp.readTool, ctx.exp.grepTool], input: [{ role: 'user', content: 'cartSummary 返回的字符串长什么样？' }], maxSteps: 2 })).text;
        ctx.expect(a === '已达到步数上限' && ctx.calls() === 2, `maxSteps 是 2，请求了 ${ctx.calls()} 次，返回的 text 是"${a}"。`);
      }},
    ],
    mistakes: [{ name: '没有接住工具的错误', replace: ['      } catch (error: any) {\n        output = "Error: " + error.message;\n      }', '      } finally {\n      }'], fails: '读不存在的文件，循环不会崩' }],
  },
};
