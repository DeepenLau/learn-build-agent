/* eslint-disable @typescript-eslint/no-explicit-any -- 检查读取的是沙箱返回的松散数据 */
import type { LessonData } from '../types';

// 第 0 章课时。practice 里 @@ 开头是灰色占位行，@? 开头是按注释自己写的空白行；去掉标记就是参考实现。
// checks 会被序列化后送进沙箱执行，函数体里只能使用 ctx。
const CH0 = '第 0 章 · 模型是一个函数';

export const chapter0: Record<string, LessonData> = {
  'first-call': {
    num: '0.1', chapter: CH0, title: '调用一次模型，读出回复文字',
    goal: '让 ask 返回模型回复的那句话。',
    body: [
      '开头两行代码是 OpenAI 官方 SDK 的写法：从 <code>openai</code> 包引入 <code>OpenAI</code>，再用 <code>new OpenAI()</code> 创建客户端。<code>client.responses.create()</code> 发出一次请求，传进一个请求对象，拿回一个响应对象。',
      '在网页里，<code>openai</code> 包被换成了模拟模型：<ul><li>不用密钥，同一个问题每次的回答都一样。</li><li><code>model</code> 照常要写模型名，模拟模型不看它的值。</li><li>想在网页里直接试，可以点页面顶部的「真实模型」。</li><li>把这段代码放进本地项目，装上 <code>openai</code> 包并设置 <code>OPENAI_API_KEY</code>，请求就会发给真实模型。</li></ul>',
      '起点代码已经发出了请求，但把整个响应对象原样返回了。点「运行起点代码」，看看响应里有哪些字段。',
    ],
    task: ['把 <code>ask</code> 的返回值改成 <code>response.output_text</code>，也就是模型回复的文字。'],
    api: [['client.responses.create({ model, input })', '发一次请求。model 是模型名，input 是你要问的话。返回的响应对象里，output_text 是回复文字。']],
    hints: ['看一眼输出：回复的那句话在哪个字段里？', '字段名是 <code>output_text</code>。'],
    after: '响应里的 output 数组按顺序放着模型这次产出的每一项，文字、工具调用都在里面。output_text 是把其中的文字拼好的快捷字段。第 1 章读工具调用时会用到 output。',
    tryNext: '把问题改成"你是谁？"，看看回答变不变。',
    file: 'first-call.ts', provides: [], exports: ['main', 'ask'],
    starter: `import OpenAI from "openai";

const client = new OpenAI();

async function ask(question: string) {
  const response = await client.responses.create({
    model: "gpt-4.1-mini",
    input: question,
  });
  // TODO：这里把整个响应对象都返回了
  return response;
}

async function main() {
  const answer = await ask("用一句话介绍你自己");
  console.log(answer);
}
`,
    practice: `import OpenAI from "openai";

const client = new OpenAI();

async function ask(question: string) {
  const response = await client.responses.create({
    model: "gpt-4.1-mini",
    input: question,
  });
  // 回复的文字在 output_text 里
@@  return response.output_text;
}

async function main() {
  const answer = await ask("用一句话介绍你自己");
  console.log(answer);
}
`,
    checks: [
      { label: 'ask 返回的是一段文字', test: async (ctx) => {
        const a = await ctx.exp.ask('用一句话介绍你自己');
        ctx.expect(typeof a === 'string', `ask 返回的是 ${typeof a}，应该是字符串。`);
      }},
      { label: '返回的正是模型的回复', test: async (ctx) => {
        const a = await ctx.exp.ask('用一句话介绍你自己');
        const t = ctx.trace().filter((s) => s.kind === 'model')[0]?.response?.output_text;
        ctx.expect(a === t, `ask 返回"${a}"，模型的回复是"${t}"。`);
      }},
      { label: '换一个问题也一样', test: async (ctx) => {
        const a = await ctx.exp.ask('你是谁？');
        ctx.expect(typeof a === 'string' && a.includes('模拟模型'), `问"你是谁？"时 ask 返回：${a}`);
      }},
    ],
    mistakes: [{ name: '返回 output 数组', replace: ['return response.output_text;', 'return response.output;'], fails: 'ask 返回的是一段文字' }],
  },

  instructions: {
    num: '0.2', chapter: CH0, title: '用 instructions 规定回答方式',
    goal: '让模型只用一句话回答，不超过 20 个字。',
    body: [
      '<code>input</code> 放用户说的话，<code>instructions</code> 放写给模型的规则，比如回答多长、用什么语气。',
      '起点代码只传了 input，模型回答了一大段。',
    ],
    task: [
      '在请求里加上 <code>instructions</code>，要求只用一句话回答、不超过 20 个字。',
      '<code>input</code> 保持不变，还是用户原来的问题。',
    ],
    api: [['client.responses.create({ model, instructions, input })', 'instructions 是给模型的规则，input 是用户的问题。']],
    hints: ['instructions 和 input 是请求对象里并列的两个字段。', '规则写清楚就行，例如"只用一句话回答，不超过 20 个字。"'],
    after: '规则和用户的话分开放，规则就不会跟着用户的话变。后面接工具时，"什么时候该用工具"这类规则也写在 instructions 里。',
    tryNext: '把 instructions 改成"用英文回答"，看看模型怎么变。',
    file: 'instructions.ts', provides: [], exports: ['main', 'ask'],
    starter: `import OpenAI from "openai";

const client = new OpenAI();

async function ask(question: string) {
  const response = await client.responses.create({
    model: "gpt-4.1-mini",
    // TODO：模型不知道你想要多长的回答
    input: question,
  });
  return response.output_text;
}

async function main() {
  const answer = await ask("今天该穿什么出门？");
  console.log(answer);
  console.log("字数：", answer.length);
}
`,
    practice: `import OpenAI from "openai";

const client = new OpenAI();

async function ask(question: string) {
  const response = await client.responses.create({
    model: "gpt-4.1-mini",
    // instructions 是写给模型的规则，input 是用户的问题
@@    instructions: "只用一句话回答，不超过 20 个字。",
    input: question,
  });
  return response.output_text;
}

async function main() {
  const answer = await ask("今天该穿什么出门？");
  console.log(answer);
  console.log("字数：", answer.length);
}
`,
    checks: [
      { label: '请求里带了 instructions', test: async (ctx) => {
        await ctx.exp.ask('今天该穿什么出门？');
        const req = ctx.trace().filter((s) => s.kind === 'model')[0]?.request || {};
        ctx.expect(typeof req.instructions === 'string' && req.instructions.trim() !== '', '请求里没有 instructions，或者它是空的。');
      }},
      { label: 'input 还是用户的问题', test: async (ctx) => {
        await ctx.exp.ask('今天该穿什么出门？');
        const req = ctx.trace().filter((s) => s.kind === 'model')[0]?.request || {};
        ctx.expect(req.input === '今天该穿什么出门？', `input 变成了 ${JSON.stringify(req.input)}。规则写在 instructions 里，input 不用改。`);
      }},
      { label: '回答不超过 20 个字', test: async (ctx) => {
        const a = await ctx.exp.ask('今天该穿什么出门？');
        ctx.expect(typeof a === 'string' && a.length <= 20, `回答有 ${a.length} 个字：${a}`);
      }},
      { label: '换一个问题也很短', test: async (ctx) => {
        const a = await ctx.exp.ask('周末去哪玩？');
        ctx.expect(typeof a === 'string' && a.length <= 20, `问"周末去哪玩？"时，回答有 ${a.length} 个字。`);
      }},
    ],
    mistakes: [{ name: '规则写进 input', replace: ['    instructions: "只用一句话回答，不超过 20 个字。",\n    input: question,', '    input: question + "（只用一句话回答）",'], fails: '请求里带了 instructions' }],
  },

  memory: {
    num: '0.3', chapter: CH0, title: '模型不会记住上一句',
    goal: '让模型在第二次请求里答出你住在哪个城市。',
    body: [
      '每次调用 <code>client.responses.create()</code> 都是一次独立的请求。模型那边不保存对话，它能看到的只有你这一次放进 <code>input</code> 的内容。',
      '起点代码先告诉模型"我住在杭州"，再问"我住在哪个城市？"。',
    ],
    predict: { q: '先猜一猜，起点代码运行后：第二次模型会怎么回答？', options: ['你住在杭州', '说它不知道', '报错'], answer: 1, reveal: '模型说它不知道。第二次请求里只有"我住在哪个城市？"这一句。' },
    task: [
      '把第二次请求的 <code>input</code> 改成消息数组，按顺序放进：你的第一句话、模型的第一次回复、新的问题。',
      '一条消息写成 <code>{ role: "user", content: ... }</code>，模型的回复用 <code>role: "assistant"</code>。',
    ],
    api: [['client.responses.create({ model, input })', 'input 可以是字符串，也可以是消息数组。']],
    hints: ['第一次的回复在 <code>first.output_text</code> 里。', '数组顺序就是对话顺序：user、assistant、user。'],
    after: '聊天产品里的"记忆"，多数是程序在每次请求时把历史消息重新发一遍。对话越长，每次发的内容越多，第 3 章会处理这个长度问题。',
    tryNext: '把 intro 改成"记一下：我住在成都。"再运行，确认回答跟着变了。',
    file: 'memory.ts', provides: [], exports: ['main'],
    starter: `import OpenAI from "openai";

const client = new OpenAI();
const intro = "记一下：我住在杭州。";
const question = "我住在哪个城市？";

async function main() {
  const first = await client.responses.create({
    model: "gpt-4.1-mini",
    input: intro,
  });
  console.log("模型：", first.output_text);

  // TODO：第二次请求只带了这一句话，模型看不到上面的对话
  const second = await client.responses.create({
    model: "gpt-4.1-mini",
    input: question,
  });
  console.log("模型：", second.output_text);
}
`,
    practice: `import OpenAI from "openai";

const client = new OpenAI();
const intro = "记一下：我住在杭州。";
const question = "我住在哪个城市？";

async function main() {
  const first = await client.responses.create({
    model: "gpt-4.1-mini",
    input: intro,
  });
  console.log("模型：", first.output_text);

  // 把之前的对话按顺序放进 input：user、assistant、user
  const second = await client.responses.create({
@@    model: "gpt-4.1-mini",
@@    input: [
@@      { role: "user", content: intro },
@@      { role: "assistant", content: first.output_text },
@@      { role: "user", content: question },
@@    ],
  });
  console.log("模型：", second.output_text);
}
`,
    checks: [
      { label: '请求了两次模型', test: async (ctx) => {
        await ctx.exp.main();
        const n = ctx.trace().filter((s) => s.kind === 'model').length;
        ctx.expect(n === 2, `应该请求 2 次，实际 ${n} 次。`);
      }},
      { label: '第二次请求带上了你的第一句话', test: async (ctx) => {
        await ctx.exp.main();
        const input = ctx.trace().filter((s) => s.kind === 'model')[1]?.request.input;
        ctx.expect(Array.isArray(input), '第二次请求的 input 还是字符串，模型只看得到"我住在哪个城市？"。');
        ctx.expect(input.some((m: any) => m && m.role === 'user' && String(m.content).includes('杭州')), 'input 里没有找到"我住在杭州"那条 user 消息。');
      }},
      { label: '第二次请求带上了模型的回复', test: async (ctx) => {
        await ctx.exp.main();
        const input = ctx.trace().filter((s) => s.kind === 'model')[1]?.request.input;
        ctx.expect(Array.isArray(input) && input.some((m) => m && m.role === 'assistant'), 'input 里缺少 role 为 assistant 的消息。模型说过的话也要还给它。');
      }},
      { label: '模型答出了你住的城市', test: async (ctx) => {
        await ctx.exp.main();
        const reqs = ctx.trace().filter((s) => s.kind === 'model');
        const t = reqs[reqs.length - 1]?.response?.output_text || '';
        ctx.expect(t.includes('杭州'), `模型的回答是"${t}"。`);
      }},
    ],
    mistakes: [{ name: '漏了模型的回复', replace: ['      { role: "assistant", content: first.output_text },\n', ''], fails: '第二次请求带上了模型的回复' }],
  },

  truncated: {
    num: '0.4', chapter: CH0, title: '回复被截断了怎么办',
    goal: '回答被截断时，让 ask 在末尾标上"（回答被截断）"。',
    body: [
      '<code>max_output_tokens</code> 限制模型最多输出多少 token。到了上限，模型会停在半句话，响应的 <code>status</code> 是 <code>"incomplete"</code>，<code>output_text</code> 里只剩前半截。',
      '起点代码不管这些，直接把它当完整回答。模拟模型里一个字算一个 token。',
    ],
    predict: { q: '先猜一猜，起点代码运行后：上限是 12 个 token，会打印出什么？', options: ['完整的介绍', '半句话', '报错'], answer: 1, reveal: '半句话，而且看起来像是正常的回答。' },
    task: [
      '拿到响应后检查 <code>response.status</code>。',
      '是 <code>"incomplete"</code> 时，在文字末尾加上"（回答被截断）"再返回；完整时原样返回。',
    ],
    api: [['client.responses.create({ model, input, max_output_tokens })', '响应的 status 是 "completed" 或 "incomplete"。']],
    hints: ['用 if 判断 <code>response.status === "incomplete"</code>。', '字符串可以直接用 + 拼接。'],
    after: '被截断的回答经常看起来像完整的，程序不检查，就会把半句话交给用户。真实接口里还有别的不完整原因，写在 incomplete_details.reason 里。',
    tryNext: '打印 response.incomplete_details，看看原因字段写的是什么。',
    file: 'truncated.ts', provides: [], exports: ['main', 'ask'],
    starter: `import OpenAI from "openai";

const client = new OpenAI();

// 模拟模型里一个字算一个 token。

async function ask(question: string, maxTokens: number) {
  const response = await client.responses.create({
    model: "gpt-4.1-mini",
    input: question,
    max_output_tokens: maxTokens,
  });
  // TODO：没检查回答是不是完整
  return response.output_text;
}

async function main() {
  console.log(await ask("介绍一下杭州", 12));
}
`,
    practice: `import OpenAI from "openai";

const client = new OpenAI();

// 模拟模型里一个字算一个 token。

async function ask(question: string, maxTokens: number) {
  const response = await client.responses.create({
    model: "gpt-4.1-mini",
    input: question,
    max_output_tokens: maxTokens,
  });
  // status 为 incomplete，说明输出到了上限被截断
@@  if (response.status === "incomplete") {
@@    return response.output_text + "（回答被截断）";
@@  }
  return response.output_text;
}

async function main() {
  console.log(await ask("介绍一下杭州", 12));
}
`,
    checks: [
      { label: '被截断时标上"（回答被截断）"', test: async (ctx) => {
        const a = await ctx.exp.ask('介绍一下杭州', 12);
        ctx.expect(typeof a === 'string' && a.endsWith('（回答被截断）'), `返回的是：${a}`);
      }},
      { label: '完整的回答原样返回', test: async (ctx) => {
        const a = await ctx.exp.ask('介绍一下杭州', 200);
        const t = ctx.trace().filter((s) => s.kind === 'model')[0]?.response?.output_text;
        ctx.expect(a === t, `上限 200 时返回"${a}"，应该和模型回复一样，不加标记。`);
      }},
      { label: '换一个城市也对', test: async (ctx) => {
        const a = await ctx.exp.ask('介绍一下北京', 20);
        ctx.expect(typeof a === 'string' && a.endsWith('（回答被截断）') && a.includes('北京'), `返回的是：${a}`);
      }},
    ],
    mistakes: [{ name: '按长度猜', replace: ['if (response.status === "incomplete") {', 'if (response.output_text.length < 15) {'], fails: '换一个城市也对' }],
  },
};
