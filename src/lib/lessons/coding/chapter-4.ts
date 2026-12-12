/* eslint-disable @typescript-eslint/no-explicit-any -- 检查读取的是沙箱返回的松散数据 */
import type { LessonData } from '../types';

// 《从 0 写一个 coding agent》第 4 章。practice 里 @@ 开头是灰色占位行；去掉标记就是参考实现。
// checks 会被序列化后送进沙箱执行，函数体里只能使用 ctx。
const CH4 = '第 4 章 · 上下文：系统提示词、AGENTS.md 和压缩';

export const codingChapter4: Record<string, LessonData> = {
  'system-prompt': {
    num: '4.1', chapter: CH4, title: '从工具定义生成系统提示词',
    goal: '从工具身上拼出系统提示词：有哪些工具、各自做什么、用的时候要注意什么。',
    body: [
      '让 Agent "src/price.js 里的 formatPrice 少了两位小数，修一下"。起点代码的系统提示词只有一句身份介绍，模拟模型没读文件就凭印象写 oldText，edit 报错，它才回头去读。',
      'pi 的系统提示词由各个工具提供的内容拼成：每个工具带一句 <code>snippet</code> 说明它做什么，再带几条 <code>guidelines</code> 说明怎么用才对。加了工具，提示词跟着变。已提供的 read 和 edit 都带着这两样，比如 edit 的规则是 "改文件之前先用 read 看原文，oldText 要和原文一字不差"。',
    ],
    task: [
      '在 <code>&lt;tools&gt;</code> 里每个工具一行：<code>- 名字: snippet</code>。',
      '在 <code>&lt;rules&gt;</code> 里列出所有工具的 guidelines，每条一行，以 <code>- </code> 开头。',
      '最后一行写上当前目录：<code>&lt;cwd&gt;目录&lt;/cwd&gt;</code>。',
    ],
    api: [
      ['tool.snippet / tool.guidelines', '工具的一句话用途 / 使用规则（字符串数组）。'],
      ['array.flatMap(fn)', '对每项调用 fn，把返回的数组拼成一个。'],
      ['process.cwd()', '当前目录，这里是 /workspace/shop。'],
      ['readTool / editTool / agentLoop()', '已提供。'],
    ],
    hints: ['规则用 <code>tools.flatMap((t) =&gt; t.guidelines)</code> 收集。', '各部分放进数组，最后 <code>join("\\n")</code>。'],
    after: '规则跟着工具走：给了 edit 才有 "先读再改"，给了 bash 才有 "dev server 这类命令要传 timeout"。模型每次请求都带着这些规则，这次第一步就去读文件，省掉了 edit 报错后再回头的那一轮。',
    tryNext: '把 console.log 打出来的系统提示词读一遍，想想还缺什么。',
    file: 'system-prompt.ts', provides: ['readTool', 'editTool', 'agentLoop'], exports: ['main', 'buildSystemPrompt'],
    starter: `// 已提供：readTool、editTool、agentLoop()

function buildSystemPrompt(tools: any[], cwd: string) {
  // TODO：只有一句身份介绍
  return "你是运行在 mini pi 里的编程助手，帮用户查看文件、运行命令、修改代码。";
}

const tools = [readTool, editTool];

async function main() {
  const instructions = buildSystemPrompt(tools, process.cwd());
  console.log(instructions);
  await agentLoop({
    tools,
    instructions,
    input: [
      {
        role: "user",
        content: "src/price.js 里的 formatPrice 少了两位小数，修一下",
      },
    ],
  });
}
`,
    practice: `// 已提供：readTool、editTool、agentLoop()

function buildSystemPrompt(tools: any[], cwd: string) {
  // 每个工具一行，再把所有工具的使用规则收集起来
@@  const toolLines = tools.map((t) => "- " + t.name + ": " + t.snippet);
@@  const rules = tools.flatMap((t) => t.guidelines).map((g) => "- " + g);
  return [
    "你是运行在 mini pi 里的编程助手，帮用户查看文件、运行命令、修改代码。",
@@    "",
@@    "<tools>\\n" + toolLines.join("\\n") + "\\n</tools>",
@@    "",
@@    "<rules>\\n" + rules.join("\\n") + "\\n</rules>",
@@    "",
@@    "<cwd>" + cwd + "</cwd>",
  ].join("\\n");
}

const tools = [readTool, editTool];

async function main() {
  const instructions = buildSystemPrompt(tools, process.cwd());
  console.log(instructions);
  await agentLoop({
    tools,
    instructions,
    input: [
      {
        role: "user",
        content: "src/price.js 里的 formatPrice 少了两位小数，修一下",
      },
    ],
  });
}
`,
    checks: [
      { label: '每个工具一行用途', test: async (ctx) => {
        const prompt = String(ctx.exp.buildSystemPrompt([{ name: 'read', snippet: '读文件', guidelines: ['先读再改'] }, { name: 'bash', snippet: '跑命令', guidelines: [] }], '/x'));
        ctx.expect(prompt.includes('- read: 读文件') && prompt.includes('- bash: 跑命令'), `系统提示词里没有工具清单：\n${prompt}`);
      }},
      { label: '列出工具的使用规则', test: async (ctx) => {
        const prompt = String(ctx.exp.buildSystemPrompt([{ name: 'read', snippet: '读文件', guidelines: ['先读再改', '别用 cat'] }, { name: 'bash', snippet: '跑命令', guidelines: ['长命令传 timeout'] }], '/x'));
        ctx.expect(prompt.includes('- 先读再改') && prompt.includes('- 别用 cat') && prompt.includes('- 长命令传 timeout'), `系统提示词里没有使用规则：\n${prompt}`);
      }},
      { label: '写上当前目录', test: async (ctx) => {
        const prompt = String(ctx.exp.buildSystemPrompt([], '/x/y'));
        ctx.expect(prompt.includes('<cwd>/x/y</cwd>'), `系统提示词里没有 <cwd>/x/y</cwd>：\n${prompt}`);
      }},
      { label: 'Agent 先读后改，一次改对', test: async (ctx) => {
        await ctx.exp.main();
        const out = ctx.course.tests().output;
        ctx.expect(out.includes('✔ formatPrice 保留两位小数'), 'formatPrice 没修好。');
        const calls = ctx.course.modelCalls();
        ctx.expect(calls <= 3, `模型请求了 ${calls} 次：它没先读文件，第一次 edit 失败了。`);
      }},
    ],
  },

  'agents-md': {
    num: '4.2', chapter: CH4, title: '一路往上找 AGENTS.md',
    goal: '从当前目录一路往上找 AGENTS.md，放进系统提示词。',
    body: [
      '项目里有些规矩，模型自己猜不出来：这个仓库改完要跑哪个命令、团队禁止做什么。很多 coding agent 约定把这些写进仓库里的 <code>AGENTS.md</code>。pi 启动时从当前目录一路往上找，每一层找到的都读进来，根目录的排在前面；某一层没有 AGENTS.md，就找 CLAUDE.md。',
      '从这一课起，项目里有了两份：<code>/workspace/AGENTS.md</code> 是团队规则，<code>/workspace/shop/AGENTS.md</code> 写着 "改完代码以后运行 npm test"。起点代码一份都没读，Agent 修完 formatPrice 就收工了，没跑测试。',
      '真实模型常常不用提醒也会跑测试，可跑的不一定是 <code>npm test</code>，测试没全过也可能就收工了。它会不会自己去读 AGENTS.md 要碰运气，读一次还要多花一两轮请求；放进系统提示词，这些规矩每次对话一开始就在。',
    ],
    task: [
      '从 <code>cwd</code> 开始往上走，每层先找 AGENTS.md，没有再找 CLAUDE.md，找到就读进来。',
      '用 <code>unshift</code> 把它放到数组最前面，这样根目录的排在前面。走到 <code>/</code> 就停。',
    ],
    api: [
      ['fs.existsSync(p) / fs.readFileSync(p, "utf8")', '文件是否存在 / 读文件。'],
      ['path.join(dir, name) / path.dirname(dir)', '拼路径 / 上一级目录，path.dirname("/") 还是 "/"。'],
      ['buildSystemPrompt(tools, cwd, contextFiles)', '已提供，上一课的版本，多了一段 &lt;project_context&gt;。'],
    ],
    hints: ['<code>["AGENTS.md", "CLAUDE.md"].find((n) =&gt; fs.existsSync(path.join(dir, n)))</code> 找到这一层该读哪个。', '循环里先处理当前层，再判断 <code>dir === "/"</code>，最后 <code>dir = path.dirname(dir)</code>。'],
    after: '模拟模型在系统提示词里看到 "npm test"，改完就去跑了。AGENTS.md 是普通的 Markdown 文件，团队成员打开也能读。根目录的排在前面，离当前目录近的排在后面；两份规则冲突时，离得近的那份通常管得更具体。',
    tryNext: '在 /workspace/shop/src 下新建一份 AGENTS.md，再把 cwd 换成那个目录，看看能找到几份。',
    modelTip: { prefer: 'real', why: '能看到真实模型照着 AGENTS.md 跑 npm test，测试没全过通常会接着修。' },
    file: 'agents-md.ts', provides: ['fs', 'path', 'readTool', 'editTool', 'bashTool', 'buildSystemPrompt', 'agentLoop'], exports: ['main', 'loadContextFiles'],
    realCap: 8,
    starter: `import fs from "node:fs";
import path from "node:path";

// 已提供：readTool、editTool、bashTool、buildSystemPrompt()、agentLoop()

function loadContextFiles(cwd: string) {
  const found: { path: string; content: string }[] = [];
  // TODO：一份项目说明都没读
  return found;
}

const tools = [readTool, editTool, bashTool];

async function main() {
  const cwd = process.cwd();
  const instructions = buildSystemPrompt(tools, cwd, loadContextFiles(cwd));
  await agentLoop({
    tools,
    instructions,
    input: [
      {
        role: "user",
        content: "src/price.js 里的 formatPrice 少了两位小数，修一下",
      },
    ],
  });
}
`,
    practice: `import fs from "node:fs";
import path from "node:path";

// 已提供：readTool、editTool、bashTool、buildSystemPrompt()、agentLoop()

function loadContextFiles(cwd: string) {
  const found: { path: string; content: string }[] = [];
  // 从 cwd 一路往上找，根目录的排在前面
@@  let dir = cwd;
@@  while (true) {
@@    const name = ["AGENTS.md", "CLAUDE.md"].find((n) =>
@@      fs.existsSync(path.join(dir, n)),
@@    );
@@    if (name) {
@@      const file = path.join(dir, name);
@@      found.unshift({ path: file, content: fs.readFileSync(file, "utf8") });
@@    }
@@    if (dir === "/") break;
@@    dir = path.dirname(dir);
@@  }
  return found;
}

const tools = [readTool, editTool, bashTool];

async function main() {
  const cwd = process.cwd();
  const instructions = buildSystemPrompt(tools, cwd, loadContextFiles(cwd));
  await agentLoop({
    tools,
    instructions,
    input: [
      {
        role: "user",
        content: "src/price.js 里的 formatPrice 少了两位小数，修一下",
      },
    ],
  });
}
`,
    checks: [
      { label: '读到当前目录的 AGENTS.md', test: async (ctx) => {
        const found = ctx.exp.loadContextFiles('/workspace/shop');
        const shop = found.find((f: any) => f.path === '/workspace/shop/AGENTS.md');
        ctx.expect(!!shop && shop.content.includes('npm test'), `找到的是：${JSON.stringify(found.map((f: any) => f.path))}`);
      }},
      { label: '往上找到父目录的，根目录的排前面', test: async (ctx) => {
        const paths = ctx.exp.loadContextFiles('/workspace/shop').map((f: any) => f.path);
        ctx.expect(JSON.stringify(paths) === JSON.stringify(['/workspace/AGENTS.md', '/workspace/shop/AGENTS.md']), `找到的顺序是：${JSON.stringify(paths)}`);
      }},
      { label: '没有 AGENTS.md 时读 CLAUDE.md', test: async (ctx) => {
        ctx.course.remove('/workspace/shop/AGENTS.md');
        ctx.course.write('/workspace/shop/CLAUDE.md', '用中文写提交信息。\n');
        const paths = ctx.exp.loadContextFiles('/workspace/shop').map((f: any) => f.path);
        ctx.expect(paths.indexOf('/workspace/shop/CLAUDE.md') >= 0, `找到的是：${JSON.stringify(paths)}`);
      }},
      { label: 'Agent 按项目说明跑了测试', test: async (ctx) => {
        await ctx.exp.main();
        ctx.expect(ctx.course.commands().indexOf('npm test') >= 0, '改完 formatPrice 以后没有运行 npm test。');
      }},
    ],
    mistakes: [{ name: '用 push 而不是 unshift', replace: ['found.unshift(', 'found.push('], fails: '往上找到父目录的，根目录的排前面' }],
  },

  compaction: {
    num: '4.3', chapter: CH4, title: '上下文快满了：压缩早期对话',
    goal: '对话快超过上下文上限时，把旧消息总结成一段摘要，只留最近几条原文。',
    body: [
      '<code>loadLongSession()</code> 是一段已经聊了很久的会话：修过价格，翻过一大段构建日志，又看了购物车。在后面接一句 "我们一开始要解决什么问题？"，这次请求有一千七百多 token，超过了模拟模型 1500 token 的上限，直接返回 400。',
      '用真实模型运行时，一千七百多 token 远没到上限，不会被拒绝，模型直接从原文里找到了最初的目标。可会话一直聊下去，迟早会超出上限。起点代码一直用模拟模型运行，所以总能看到这次 400。',
      'pi 估算的 token 数一旦超过 "上限减去留给回答的余量"，就开始压缩：从最新的消息往回数，留下一定量的原文，更早的交给模型写成结构化摘要（目标、进展、下一步）。token 数用字符数除以 4 粗略估算，判断要不要压缩已经够用。',
      '压缩要放在循环里做：每跑一轮，input 就多出工具调用和结果，只在调用 agentLoop 之前压一次，管不到后面几次请求。agentLoop 是已提供的，所以它多了一个参数 <code>transformContext</code>：每次请求模型之前，先把 input 交给它，再接着用它返回的数组。pi 的循环里也有这个参数，名字一样。打开「已提供」里的 agentLoop，能看到它加在哪一行。',
      '这一课的数字：超过 <code>THRESHOLD</code>（1200）就压缩，留下最近大约 <code>KEEP_RECENT</code>（300）token 的原文。切点只选在用户消息上，这样不会把一次工具调用和它的结果拆开。<code>serialize</code> 和 <code>summarize</code> 已经写好：前者把消息转成纯文本，工具结果只留前 200 个字；后者请模型写摘要。',
    ],
    task: [
      '没超过 <code>THRESHOLD</code>，原样返回。',
      '从最后一条往前累加每条的 token 数，超过 <code>KEEP_RECENT</code> 就停；途中遇到用户消息，就把切点 <code>cut</code> 移到那里。不要切在第 0 条。',
      '切点之前的交给 <code>summarize</code>，返回 <code>[摘要消息, ...切点之后的原文]</code>。摘要用一条用户消息带上，开头写 "之前的对话摘要："。',
    ],
    api: [
      ['estimate(items)', '已写好：JSON 长度除以 4，向上取整。'],
      ['await summarize(items)', '已写好：请模型把这些消息写成摘要，返回文字。'],
      ['agentLoop({ ..., transformContext })', '每次请求模型之前，先用 transformContext 处理一遍 input。'],
    ],
    hints: ['循环写成 <code>for (let i = input.length - 1; i &gt; 0; i--)</code>，先累加，超了就 break，没超再看是不是用户消息。', '<code>cut</code> 初值设成 <code>input.length</code>，表示一条都不留。'],
    after: '压缩之后，模型从摘要里读到了最初的目标。代价是细节丢了：摘要只说 "改过价格相关的代码"，具体是哪个文件没写，下一课补上这一块。pi 的切点更灵活，也能切在助手消息上，只是绝不切在工具结果上。',
    tryNext: '把 KEEP_RECENT 调到 50，看看保留了哪几条。',
    file: 'compaction.ts', provides: ['agentLoop', 'loadLongSession'], exports: ['main', 'compact'],
    starter: `import OpenAI from "openai";

// 已提供：agentLoop()、loadLongSession()

const client = new OpenAI();
const THRESHOLD = 1200;
const KEEP_RECENT = 300;
const SUMMARY_PROMPT =
  "把下面这段对话写成摘要，分 ## 目标、## 进展、## 下一步 三节。";

// 已写好：粗略估算 token 数
const estimate = (items: any[]) => Math.ceil(JSON.stringify(items).length / 4);

// 已写好：把消息转成纯文本，工具结果只留前 200 个字
function serialize(items: any[]) {
  return items
    .map((item) => {
      if (item.role === "user") return "[用户]: " + item.content;
      if (item.type === "function_call")
        return "[调用工具] " + item.name + " " + item.arguments;
      if (item.type === "function_call_output")
        return "[工具结果]: " + String(item.output).slice(0, 200);
      if (item.type === "message")
        return "[助手]: " + item.content.map((c: any) => c.text).join("");
      return "";
    })
    .join("\\n");
}

// 已写好：请模型写摘要
async function summarize(items: any[]) {
  const response = await client.responses.create({
    model: "gpt-4.1-mini",
    instructions: SUMMARY_PROMPT,
    input: [{ role: "user", content: serialize(items) }],
  });
  return response.output_text;
}

async function compact(input: any[]) {
  // TODO：再长也原样发出去
  return input;
}

async function main() {
  const input = loadLongSession();
  input.push({ role: "user", content: "我们一开始要解决什么问题？" });
  await agentLoop({
    tools: [],
    input,
    transformContext: compact,
  });
}
`,
    practice: `import OpenAI from "openai";

// 已提供：agentLoop()、loadLongSession()

const client = new OpenAI();
const THRESHOLD = 1200;
const KEEP_RECENT = 300;
const SUMMARY_PROMPT =
  "把下面这段对话写成摘要，分 ## 目标、## 进展、## 下一步 三节。";

// 已写好：粗略估算 token 数
const estimate = (items: any[]) => Math.ceil(JSON.stringify(items).length / 4);

// 已写好：把消息转成纯文本，工具结果只留前 200 个字
function serialize(items: any[]) {
  return items
    .map((item) => {
      if (item.role === "user") return "[用户]: " + item.content;
      if (item.type === "function_call")
        return "[调用工具] " + item.name + " " + item.arguments;
      if (item.type === "function_call_output")
        return "[工具结果]: " + String(item.output).slice(0, 200);
      if (item.type === "message")
        return "[助手]: " + item.content.map((c: any) => c.text).join("");
      return "";
    })
    .join("\\n");
}

// 已写好：请模型写摘要
async function summarize(items: any[]) {
  const response = await client.responses.create({
    model: "gpt-4.1-mini",
    instructions: SUMMARY_PROMPT,
    input: [{ role: "user", content: serialize(items) }],
  });
  return response.output_text;
}

async function compact(input: any[]) {
@@  if (estimate(input) <= THRESHOLD) return input;
  // 从后往前留下最近的原文，切点只选在用户消息上
@@  let cut = input.length;
@@  let kept = 0;
@@  for (let i = input.length - 1; i > 0; i--) {
@@    kept += estimate([input[i]]);
@@    if (kept > KEEP_RECENT) break;
@@    if (input[i].role === "user") cut = i;
@@  }
  // 切点之前的写成摘要
@@  const summary = await summarize(input.slice(0, cut));
@@  return [
@@    { role: "user", content: "之前的对话摘要：\\n" + summary },
@@    ...input.slice(cut),
@@  ];
}

async function main() {
  const input = loadLongSession();
  input.push({ role: "user", content: "我们一开始要解决什么问题？" });
  await agentLoop({
    tools: [],
    input,
    transformContext: compact,
  });
}
`,
    checks: [
      { label: '没超过阈值时原样返回', test: async (ctx) => {
        const short = [{ role: 'user', content: '你好' }];
        const out = await ctx.exp.compact(short);
        ctx.expect(JSON.stringify(out) === JSON.stringify(short), `短对话被改动了：${JSON.stringify(out).slice(0, 200)}`);
        ctx.expect(ctx.course.modelCalls() === 0, '短对话不需要压缩，却请求了模型。');
      }},
      { label: '超过阈值时换成摘要', test: async (ctx) => {
        const long: any[] = [];
        for (let i = 0; i < 10; i++) {
          long.push({ role: 'user', content: '第 ' + i + ' 个问题：' + '问'.repeat(300) });
          long.push({ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: '答'.repeat(300) }] });
        }
        const out = await ctx.exp.compact(long);
        ctx.expect(Array.isArray(out) && out.length < long.length, '压缩后消息没有变少。');
        ctx.expect(out[0].role === 'user' && String(out[0].content).includes('## 目标'), `第一条应该是带摘要的用户消息，现在是：${JSON.stringify(out[0]).slice(0, 200)}`);
        ctx.expect(Math.ceil(JSON.stringify(out).length / 4) <= 1200, '压缩后还是超过阈值。');
      }},
      { label: '保留最近的原文，从用户消息处切开', test: async (ctx) => {
        const long: any[] = [];
        for (let i = 0; i < 10; i++) {
          long.push({ role: 'user', content: '第 ' + i + ' 个问题：' + '问'.repeat(300) });
          long.push({ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: '答'.repeat(300) }] });
        }
        const out = await ctx.exp.compact(long);
        ctx.expect(out[1] && out[1].role === 'user', `摘要后面的第一条应该是用户消息，现在是：${JSON.stringify(out[1]).slice(0, 120)}`);
        ctx.expect(out[out.length - 1] === long[long.length - 1], '最后一条消息没有原样保留。');
      }},
      { label: 'Agent 记得一开始的目标', test: async (ctx) => {
        await ctx.exp.main();
        const said = ctx.logs().map((l: any) => l.t + (l.w ? '' : '\n')).join('');
        ctx.expect(said.includes('价格显示少了两位小数'), `Agent 的回答是：${said}`);
      }},
    ],
    mistakes: [{ name: '切在任意消息上', replace: ['if (input[i].role === "user") cut = i;', 'cut = i;'], fails: '保留最近的原文，从用户消息处切开' }],
  },

  'compaction-files': {
    num: '4.4', chapter: CH4, title: '摘要里记下读过和改过的文件',
    goal: '摘要后面附上读过和改过的文件清单，压缩后 Agent 仍然知道自己动过哪些文件。',
    body: [
      '接着上一课的会话，这次问 "我们改过哪些文件？"。改 src/price.js 那次 edit 已经被压进摘要，而摘要只写了 "改过价格相关的代码"。模型答不上来。',
      '模型写的摘要靠不住，文件清单却能从工具调用里准确算出来。pi 压缩时会扫一遍被压掉的工具调用，把读过的和改过的文件分别写进 <code>&lt;read-files&gt;</code> 和 <code>&lt;modified-files&gt;</code>，接在摘要后面。',
    ],
    task: [
      '写 <code>fileOps(items)</code>：遍历 function_call，read 的 path 记为读过，edit 和 write 的 path 记为改过。改过的文件不再重复列进读过。',
      '在 <code>compact</code> 里把两份清单接到摘要后面。',
    ],
    api: [
      ['JSON.parse(item.arguments)', '工具调用的参数是 JSON 字符串。'],
      ['new Set() / set.has(x)', '去重的集合 / 是否包含。'],
      ['[...set]', '把 Set 转成数组。'],
    ],
    hints: ['返回 <code>{ readFiles, modifiedFiles }</code>，readFiles 用 <code>[...read].filter((p) =&gt; !modified.has(p))</code>。', '清单格式：<code>"&lt;modified-files&gt;\\n" + 每行一个路径 + "\\n&lt;/modified-files&gt;"</code>。'],
    after: '能用程序准确算出来的，就别让模型去记。pi 还会把上一份摘要里的文件清单并进新清单，多次压缩以后也不丢；这门课只压缩一次，省掉了这一步。',
    tryNext: '在会话里再加一次 write，看看清单有没有更新。',
    file: 'compaction-files.ts', provides: ['agentLoop', 'loadLongSession'], exports: ['main', 'compact', 'fileOps'],
    starter: `import OpenAI from "openai";

// 已提供：agentLoop()、loadLongSession()

const client = new OpenAI();
const THRESHOLD = 1200;
const KEEP_RECENT = 300;
const SUMMARY_PROMPT =
  "把下面这段对话写成摘要，分 ## 目标、## 进展、## 下一步 三节。";

const estimate = (items: any[]) => Math.ceil(JSON.stringify(items).length / 4);

function serialize(items: any[]) {
  return items
    .map((item) => {
      if (item.role === "user") return "[用户]: " + item.content;
      if (item.type === "function_call")
        return "[调用工具] " + item.name + " " + item.arguments;
      if (item.type === "function_call_output")
        return "[工具结果]: " + String(item.output).slice(0, 200);
      if (item.type === "message")
        return "[助手]: " + item.content.map((c: any) => c.text).join("");
      return "";
    })
    .join("\\n");
}

async function summarize(items: any[]) {
  const response = await client.responses.create({
    model: "gpt-4.1-mini",
    instructions: SUMMARY_PROMPT,
    input: [{ role: "user", content: serialize(items) }],
  });
  return response.output_text;
}

function fileOps(items: any[]) {
  // TODO：还没统计
  return { readFiles: [] as string[], modifiedFiles: [] as string[] };
}

async function compact(input: any[]) {
  if (estimate(input) <= THRESHOLD) return input;
  let cut = input.length;
  let kept = 0;
  for (let i = input.length - 1; i > 0; i--) {
    kept += estimate([input[i]]);
    if (kept > KEEP_RECENT) break;
    if (input[i].role === "user") cut = i;
  }
  const old = input.slice(0, cut);
  // TODO：摘要后面没有文件清单
  const summary = await summarize(old);
  return [
    { role: "user", content: "之前的对话摘要：\\n" + summary },
    ...input.slice(cut),
  ];
}

async function main() {
  const input = loadLongSession();
  input.push({ role: "user", content: "我们改过哪些文件？" });
  await agentLoop({
    tools: [],
    input,
    transformContext: compact,
  });
}
`,
    practice: `import OpenAI from "openai";

// 已提供：agentLoop()、loadLongSession()

const client = new OpenAI();
const THRESHOLD = 1200;
const KEEP_RECENT = 300;
const SUMMARY_PROMPT =
  "把下面这段对话写成摘要，分 ## 目标、## 进展、## 下一步 三节。";

const estimate = (items: any[]) => Math.ceil(JSON.stringify(items).length / 4);

function serialize(items: any[]) {
  return items
    .map((item) => {
      if (item.role === "user") return "[用户]: " + item.content;
      if (item.type === "function_call")
        return "[调用工具] " + item.name + " " + item.arguments;
      if (item.type === "function_call_output")
        return "[工具结果]: " + String(item.output).slice(0, 200);
      if (item.type === "message")
        return "[助手]: " + item.content.map((c: any) => c.text).join("");
      return "";
    })
    .join("\\n");
}

async function summarize(items: any[]) {
  const response = await client.responses.create({
    model: "gpt-4.1-mini",
    instructions: SUMMARY_PROMPT,
    input: [{ role: "user", content: serialize(items) }],
  });
  return response.output_text;
}

function fileOps(items: any[]) {
  // 从工具调用里统计读过和改过的文件
@@  const read = new Set<string>();
@@  const modified = new Set<string>();
@@  for (const item of items) {
@@    if (item.type !== "function_call") continue;
@@    const args = JSON.parse(item.arguments);
@@    if (item.name === "read") read.add(args.path);
@@    if (item.name === "edit" || item.name === "write") modified.add(args.path);
@@  }
@@  return {
@@    readFiles: [...read].filter((p) => !modified.has(p)),
@@    modifiedFiles: [...modified],
@@  };
}

async function compact(input: any[]) {
  if (estimate(input) <= THRESHOLD) return input;
  let cut = input.length;
  let kept = 0;
  for (let i = input.length - 1; i > 0; i--) {
    kept += estimate([input[i]]);
    if (kept > KEEP_RECENT) break;
    if (input[i].role === "user") cut = i;
  }
  const old = input.slice(0, cut);
  // 摘要后面接上文件清单
@@  const ops = fileOps(old);
@@  const summary =
@@    (await summarize(old)) +
@@    "\\n\\n<read-files>\\n" +
@@    ops.readFiles.join("\\n") +
@@    "\\n</read-files>" +
@@    "\\n<modified-files>\\n" +
@@    ops.modifiedFiles.join("\\n") +
@@    "\\n</modified-files>";
  return [
    { role: "user", content: "之前的对话摘要：\\n" + summary },
    ...input.slice(cut),
  ];
}

async function main() {
  const input = loadLongSession();
  input.push({ role: "user", content: "我们改过哪些文件？" });
  await agentLoop({
    tools: [],
    input,
    transformContext: compact,
  });
}
`,
    checks: [
      { label: '分出读过和改过的文件', test: async (ctx) => {
        const fc = (name: string, args: any) => ({ type: 'function_call', call_id: 'c' + Math.random(), name, arguments: JSON.stringify(args) });
        const ops = ctx.exp.fileOps([
          fc('read', { path: 'a.js' }), fc('read', { path: 'b.js' }), fc('edit', { path: 'b.js', edits: [] }),
          fc('write', { path: 'c.js', content: '' }), fc('bash', { command: 'npm test' }),
        ]);
        ctx.expect(JSON.stringify(ops.readFiles) === '["a.js"]', `readFiles 是 ${JSON.stringify(ops.readFiles)}，应该只有 a.js（b.js 改过了，只列在改过里）。`);
        ctx.expect(JSON.stringify(ops.modifiedFiles) === '["b.js","c.js"]', `modifiedFiles 是 ${JSON.stringify(ops.modifiedFiles)}。`);
      }},
      { label: '摘要后面附上文件清单', test: async (ctx) => {
        const long: any[] = [{ role: 'user', content: '修一下价格' }];
        long.push({ type: 'function_call', call_id: 'c1', name: 'read', arguments: JSON.stringify({ path: 'src/price.js' }) });
        long.push({ type: 'function_call_output', call_id: 'c1', output: '...' });
        long.push({ type: 'function_call', call_id: 'c2', name: 'edit', arguments: JSON.stringify({ path: 'src/cart.js', edits: [] }) });
        long.push({ type: 'function_call_output', call_id: 'c2', output: '已替换' });
        for (let i = 0; i < 10; i++) {
          long.push({ role: 'user', content: '第 ' + i + ' 个问题：' + '问'.repeat(300) });
          long.push({ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: '答'.repeat(300) }] });
        }
        const out = await ctx.exp.compact(long);
        const text = String(out[0].content);
        ctx.expect(text.includes('<read-files>\nsrc/price.js\n</read-files>'), `摘要里没有读过的文件清单：\n${text}`);
        ctx.expect(text.includes('<modified-files>\nsrc/cart.js\n</modified-files>'), `摘要里没有改过的文件清单：\n${text}`);
      }},
      { label: 'Agent 说得出改过哪些文件', test: async (ctx) => {
        await ctx.exp.main();
        const said = ctx.logs().map((l: any) => l.t + (l.w ? '' : '\n')).join('');
        ctx.expect(said.includes('src/price.js'), `Agent 的回答是：${said}`);
      }},
    ],
    mistakes: [{ name: '改过的文件也列进读过', replace: ['[...read].filter((p) => !modified.has(p))', '[...read]'], fails: '分出读过和改过的文件' }],
  },
};
