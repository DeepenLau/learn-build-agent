import type { LessonData } from '../types';

// 第 3 章课时。practice 里 @@ 开头是灰色占位行，@? 开头是按注释自己写的空白行；去掉标记就是参考实现。
// checks 会被序列化后送进沙箱执行，函数体里只能使用 ctx。
const CH3 = '第 3 章 · 上下文';

export const chapter3: Record<string, LessonData> = {
  'estimate-tokens': {
    num: '3.1', chapter: CH3, title: '估算一次请求有多长',
    goal: '发给模型前先算出 input 的大致 token 数，超预算时直接拦截。',
    body: [
      '每次请求都有上下文窗口上限。对话轮数一多，加上工具返回的数据，<code>input</code> 很快就会超长，接口直接报 400。',
      '模拟模型里一个字算一个 token。起点代码的 <code>estimateTokens</code> 始终返回 0，发给模型时撞上了 <code>max_input_tokens</code> 上限。',
    ],
    task: [
      '在 <code>estimateTokens</code> 里遍历 <code>items</code>，累加每条消息里的文字长度（可能是 <code>content</code>、<code>output</code> 或 <code>arguments</code>）。',
      '在 <code>askWithinBudget</code> 里，估算长度大于 <code>budget</code> 时不请求模型，直接返回包含"超过预算"的提示。',
    ],
    api: [['client.responses.create({ model, input, max_input_tokens })', '模拟模型按 1 字 ≈ 1 token 计算输入长度，超限时返回 400 错误。']],
    hints: [
      '一条消息的文字可以写成 <code>item.content ?? item.output ?? item.arguments ?? ""</code>。',
      '在 <code>askWithinBudget</code> 里调用 <code>estimateTokens(input)</code>，和 <code>budget</code> 比较。',
    ],
    after: '真实项目里会用对应模型的分词器，或者按字符数做保守估算（中文通常 1 字约 1～2 token）。发请求前先算账，后面裁剪历史才知道该裁多少。',
    tryNext: '把一条工具调用和一条工具结果放进 history，打印它们的估算长度。',
    file: 'estimate-tokens.ts', provides: [], exports: ['main', 'estimateTokens', 'askWithinBudget'],
    starter: `import OpenAI from "openai";

const client = new OpenAI();

// 模拟模型里 1 个字算 1 个 token。

function estimateTokens(items: any[]): number {
  // TODO：这里没有统计任何消息的长度
  return 0;
}

async function askWithinBudget(input: any[], budget: number) {
  if (estimateTokens(input) > budget) {
    return "输入超过预算，请先裁剪对话。";
  }
  const res = await client.responses.create({
    model: "gpt-4.1-mini",
    input,
    max_input_tokens: budget,
  });
  return res.output_text;
}

async function main() {
  const longHistory = [
    {
      role: "user",
      content:
        "介绍一下杭州，我想知道西湖和四季天气，越详细越好，最好把春夏秋冬都说一遍。",
    },
    {
      role: "assistant",
      content:
        "杭州是浙江省的省会，西湖在城西，春秋两季最适合去，冬天湿冷，夏天闷热。",
    },
    { role: "user", content: "今天该穿什么出门？" },
  ];
  console.log("估算 token：", estimateTokens(longHistory));
  console.log(await askWithinBudget(longHistory, 50));
}
`,
    practice: `import OpenAI from "openai";

const client = new OpenAI();

// 模拟模型里 1 个字算 1 个 token。

function estimateTokens(items: any[]): number {
  // 累加每条记录里实际文本的长度
@@  let total = 0;
@@  for (const item of items) {
@@    const text = String(item.content ?? item.output ?? item.arguments ?? "");
@@    total += text.length;
@@  }
@@  return total;
}

async function askWithinBudget(input: any[], budget: number) {
  if (estimateTokens(input) > budget) {
    return "输入超过预算，请先裁剪对话。";
  }
  const res = await client.responses.create({
    model: "gpt-4.1-mini",
    input,
    max_input_tokens: budget,
  });
  return res.output_text;
}

async function main() {
  const longHistory = [
    {
      role: "user",
      content:
        "介绍一下杭州，我想知道西湖和四季天气，越详细越好，最好把春夏秋冬都说一遍。",
    },
    {
      role: "assistant",
      content:
        "杭州是浙江省的省会，西湖在城西，春秋两季最适合去，冬天湿冷，夏天闷热。",
    },
    { role: "user", content: "今天该穿什么出门？" },
  ];
  console.log("估算 token：", estimateTokens(longHistory));
  console.log(await askWithinBudget(longHistory, 50));
}
`,
    checks: [
      { label: '能算出普通消息列表的长度', test: async (ctx) => {
        const m1 = '你好杭州', m2 = '你好';
        const expected = m1.length + m2.length;
        const n = ctx.exp.estimateTokens([{ role: 'user', content: m1 }, { role: 'assistant', content: m2 }]);
        ctx.expect(n === expected, `估算结果是 ${n}，这两条消息一共 ${expected} 个字。`);
      }},
      { label: '工具调用和工具结果也算进去', test: async (ctx) => {
        const args = '{"city":"杭州"}', out = '{"temp":18}';
        const expected = args.length + out.length;
        const n = ctx.exp.estimateTokens([
          { type: 'function_call', call_id: 'c1', name: 'get_weather', arguments: args },
          { type: 'function_call_output', call_id: 'c1', output: out },
        ]);
        ctx.expect(n === expected, `估算结果是 ${n}，arguments(${args.length}) + output(${out.length}) 应该是 ${expected}。`);
      }},
      { label: '超预算时直接拦截，不发请求', test: async (ctx) => {
        const a = await ctx.exp.askWithinBudget([{ role: 'user', content: '这是一段很长的消息，用来测试是否会超过预算上限。' }], 10);
        ctx.expect(ctx.calls() === 0, `已经超预算了，但仍发出了 ${ctx.calls()} 次模型请求。`);
        ctx.expect(typeof a === 'string' && a.includes('超过预算'), `返回的是：${a}`);
      }},
      { label: '在预算内正常请求模型', test: async (ctx) => {
        const a = await ctx.exp.askWithinBudget([{ role: 'user', content: '你好' }], 50);
        ctx.expect(ctx.calls() === 1 && typeof a === 'string' && a.includes('你好'), `请求了 ${ctx.calls()} 次，返回：${a}`);
      }},
    ],
    mistakes: [
      { name: '漏算工具结果 output', replace: ['item.content ?? item.output ?? item.arguments ?? ""', 'item.content ?? ""'], fails: '工具调用和工具结果也算进去' },
    ],
  },

  'sliding-window': {
    num: '3.2', chapter: CH3, title: '滑动窗口：只留最近几轮',
    goal: '对话变长后只保留最近几条消息，避免请求超过上下文上限。',
    body: [
      '最简单的控长办法是滑动窗口：只把最近 N 条消息发给模型，更早的丢掉。',
      '起点代码把整段历史原样发出去，撞上了 80 token 的上限。',
    ],
    predict: {
      q: '先猜一猜：如果只保留最近 2 条消息，再问"我住在哪个城市？"，模型还能答对吗？',
      options: ['能答对', '答不出来，因为前面那句被裁掉了', '报错'],
      answer: 1,
      reveal: '答不出来。滑动窗口丢掉了最早的"我住在杭州"，模型看不到就不记得。',
    },
    task: [
      '实现 <code>trimHistory(history, keep)</code>，只返回数组末尾的 <code>keep</code> 条记录。',
      '在 <code>askWithWindow</code> 里把历史裁到 <code>keep</code> 条后再发给模型。',
    ],
    api: [['client.responses.create({ model, input, max_input_tokens })', '超限时返回 400 错误。']],
    hints: [
      '数组的 <code>slice(-keep)</code> 会取最后 <code>keep</code> 项。',
      '注意先在副本里加上新问题，或者把历史加新问题一起裁，别把刚问的问题裁掉。',
    ],
    after: '滑动窗口实现简单，代价是早期的信息会被永久忘掉。而且如果历史里有工具调用，直接 slice 还会踩到一个坑，下一课马上看到。',
    tryNext: '把 keep 改成 2，再问"我住在哪个城市？"，确认早期的信息确实被裁掉了。',
    file: 'sliding-window.ts', provides: [], exports: ['main', 'trimHistory', 'askWithWindow'],
    starter: `import OpenAI from "openai";

const client = new OpenAI();

function trimHistory(history: any[], keep: number) {
  // TODO：没有裁剪，历史越长请求越大
  return history;
}

async function askWithWindow(history: any[], question: string, keep = 4) {
  const input = trimHistory(
    [...history, { role: "user", content: question }],
    keep,
  );
  const res = await client.responses.create({
    model: "gpt-4.1-mini",
    input,
    max_input_tokens: 80,
  });
  return res.output_text;
}

async function main() {
  const history = [
    { role: "user", content: "介绍一下杭州，我想了解西湖和天气。" },
    {
      role: "assistant",
      content:
        "杭州是浙江省的省会，西湖在城西，春秋两季最适合去，冬天湿冷，夏天闷热。",
    },
    { role: "user", content: "记一下：我住在杭州。" },
    { role: "assistant", content: "好的，记住了，你住在杭州。" },
  ];
  console.log(await askWithWindow(history, "我住在哪个城市？", 3));
}
`,
    practice: `import OpenAI from "openai";

const client = new OpenAI();

function trimHistory(history: any[], keep: number) {
  // 只保留末尾 keep 条消息
@@  if (keep <= 0) return [];
@@  return history.slice(-keep);
}

async function askWithWindow(history: any[], question: string, keep = 4) {
  const input = trimHistory(
    [...history, { role: "user", content: question }],
    keep,
  );
  const res = await client.responses.create({
    model: "gpt-4.1-mini",
    input,
    max_input_tokens: 80,
  });
  return res.output_text;
}

async function main() {
  const history = [
    { role: "user", content: "介绍一下杭州，我想了解西湖和天气。" },
    {
      role: "assistant",
      content:
        "杭州是浙江省的省会，西湖在城西，春秋两季最适合去，冬天湿冷，夏天闷热。",
    },
    { role: "user", content: "记一下：我住在杭州。" },
    { role: "assistant", content: "好的，记住了，你住在杭州。" },
  ];
  console.log(await askWithWindow(history, "我住在哪个城市？", 3));
}
`,
    checks: [
      { label: 'trimHistory 返回末尾指定条数', test: async (ctx) => {
        const out = ctx.exp.trimHistory([1, 2, 3, 4, 5], 2);
        ctx.expect(Array.isArray(out) && out.join(',') === '4,5', `返回了 ${JSON.stringify(out)}，应该是 [4, 5]。`);
      }},
      { label: '裁剪后不会撞上上下文上限', test: async (ctx) => {
        const history = [
          { role: 'user', content: '介绍一下杭州，我想了解西湖和天气。' },
          { role: 'assistant', content: '杭州是浙江省的省会，西湖在城西，春秋两季最适合去，冬天湿冷，夏天闷热。' },
          { role: 'user', content: '记一下：我住在杭州。' },
          { role: 'assistant', content: '好的，记住了，你住在杭州。' },
        ];
        const a = await ctx.exp.askWithWindow(history, '我住在哪个城市？', 3);
        ctx.expect(typeof a === 'string' && a.includes('杭州'), `返回的是：${a}`);
      }},
      { label: '窗口缩小到 2 时，早期消息确实被丢掉了', test: async (ctx) => {
        const history = [
          { role: 'user', content: '记一下：我住在成都。' },
          { role: 'assistant', content: '好的，记住了，你住在成都。' },
          { role: 'user', content: '你好' },
          { role: 'assistant', content: '你好！' },
        ];
        const a = await ctx.exp.askWithWindow(history, '我住在哪个城市？', 2);
        const sent = ctx.trace().filter((s) => s.kind === 'model')[0]?.request.input || [];
        ctx.expect(sent.length === 2, `发给模型 ${sent.length} 条消息，应该是 2 条。`);
        ctx.expect(typeof a === 'string' && a.includes('不知道'), `回答是：${a}`);
      }},
    ],
    mistakes: [
      { name: '保留了开头而不是末尾', replace: ['return history.slice(-keep);', 'return history.slice(0, keep);'], fails: 'trimHistory 返回末尾指定条数' },
    ],
  },

  'pair-safe-trim': {
    num: '3.3', chapter: CH3, title: '裁剪时别拆散工具调用和结果',
    goal: '裁剪带工具调用的历史时，不留下孤立的 function_call_output。',
    body: [
      '第 1 章学过：每条 <code>function_call_output</code> 前面都必须有对应的 <code>function_call</code>，否则接口直接报 400。',
      '起点代码直接用 <code>slice(-3)</code> 裁剪，刚好切在工具调用和工具结果中间，点「运行起点代码」看看报什么错。',
    ],
    task: [
      '在 <code>trimSafe(items, keep)</code> 里先取末尾 <code>keep</code> 条。',
      '如果开头落在了 <code>function_call_output</code> 上，把开头这些找不到配对调用的结果顺手去掉。',
    ],
    api: [['client.responses.create({ model, input })', '遇到没有配对 function_call 的 function_call_output 会返回 400 错误。']],
    hints: [
      '用 <code>while</code> 循环检查第一项：<code>sliced[0]?.type === "function_call_output"</code>。',
      '满足条件就 <code>sliced.shift()</code>，这样即使一次回复有两个工具调用也不会留下半截。',
    ],
    after: '工具调用和结果是成对出现的。无论是滑动窗口还是按 token 预算裁剪，都要把整对一起留或一起丢。',
    tryNext: '在历史里放两条连续的 function_call_output，验证你的 while 循环都能清干净。',
    file: 'pair-safe-trim.ts', provides: [], exports: ['main', 'trimSafe', 'askSafe'],
    starter: `import OpenAI from "openai";

const client = new OpenAI();

function trimSafe(items: any[], keep: number) {
  // TODO：直接 slice 可能切在 function_call 和 function_call_output 中间
  return items.slice(-keep);
}

async function askSafe(history: any[], question: string, keep = 3) {
  const input = trimSafe(
    [...history, { role: "user", content: question }],
    keep,
  );
  const res = await client.responses.create({ model: "gpt-4.1-mini", input });
  return res.output_text;
}

async function main() {
  const history = [
    { role: "user", content: "杭州现在多少度？" },
    {
      type: "function_call",
      call_id: "call_1",
      name: "get_weather",
      arguments: '{"city":"杭州"}',
    },
    {
      type: "function_call_output",
      call_id: "call_1",
      output: '{"city":"杭州","temp":18,"condition":"小雨"}',
    },
    { role: "assistant", content: "杭州现在小雨，18°C。" },
  ];
  console.log(await askSafe(history, "你好", 3));
}
`,
    practice: `import OpenAI from "openai";

const client = new OpenAI();

function trimSafe(items: any[], keep: number) {
  // 先取末尾 keep 条
@@  const sliced = items.slice(-keep);
  // 如果开头是孤立的 function_call_output，去掉直到配对完整
@@  while (sliced.length > 0 && sliced[0].type === "function_call_output") {
    // 去掉开头那条找不到调用的结果
@@    sliced.shift();
@@  }
@@  return sliced;
}

async function askSafe(history: any[], question: string, keep = 3) {
  const input = trimSafe(
    [...history, { role: "user", content: question }],
    keep,
  );
  const res = await client.responses.create({ model: "gpt-4.1-mini", input });
  return res.output_text;
}

async function main() {
  const history = [
    { role: "user", content: "杭州现在多少度？" },
    {
      type: "function_call",
      call_id: "call_1",
      name: "get_weather",
      arguments: '{"city":"杭州"}',
    },
    {
      type: "function_call_output",
      call_id: "call_1",
      output: '{"city":"杭州","temp":18,"condition":"小雨"}',
    },
    { role: "assistant", content: "杭州现在小雨，18°C。" },
  ];
  console.log(await askSafe(history, "你好", 3));
}
`,
    checks: [
      { label: '切在调用和结果之间时，模型不会报 400', test: async (ctx) => {
        const history = [
          { role: 'user', content: '杭州现在多少度？' },
          { type: 'function_call', call_id: 'call_1', name: 'get_weather', arguments: '{"city":"杭州"}' },
          { type: 'function_call_output', call_id: 'call_1', output: '{"city":"杭州","temp":18}' },
          { role: 'assistant', content: '杭州现在 18°C。' },
        ];
        const a = await ctx.exp.askSafe(history, '你好', 3);
        ctx.expect(typeof a === 'string' && a.includes('你好'), `返回的是：${a}`);
      }},
      { label: '一次两个工具结果被拆散时也能清干净', test: async (ctx) => {
        const items = [
          { type: 'function_call', call_id: 'c1', name: 'get_weather', arguments: '{"city":"杭州"}' },
          { type: 'function_call', call_id: 'c2', name: 'get_weather', arguments: '{"city":"北京"}' },
          { type: 'function_call_output', call_id: 'c1', output: '{}' },
          { type: 'function_call_output', call_id: 'c2', output: '{}' },
          { role: 'assistant', content: '北京更冷。' },
          { role: 'user', content: '谢谢' },
        ];
        const out = ctx.exp.trimSafe(items, 4);
        ctx.expect(out.length === 2 && out[0].role === 'assistant', `返回了 ${out.length} 条，第一条是 ${JSON.stringify(out[0])}。`);
      }},
      { label: '成对完整的工具调用和结果照常保留', test: async (ctx) => {
        const items = [
          { role: 'user', content: '查天气' },
          { type: 'function_call', call_id: 'c1', name: 'get_weather', arguments: '{"city":"杭州"}' },
          { type: 'function_call_output', call_id: 'c1', output: '{}' },
          { role: 'assistant', content: '18°C' },
        ];
        const out = ctx.exp.trimSafe(items, 3);
        ctx.expect(out.length === 3 && out[0].type === 'function_call', `完整的一对被误删了：${JSON.stringify(out)}`);
      }},
    ],
    mistakes: [
      { name: '只用 if 删了一条，没处理两条并行结果', replace: ['while (sliced.length > 0 && sliced[0].type === "function_call_output") {', 'if (sliced.length > 0 && sliced[0].type === "function_call_output") {'], fails: '一次两个工具结果被拆散时也能清干净' },
    ],
  },

  'summarize-history': {
    num: '3.4', chapter: CH3, title: '把早期对话压成摘要',
    goal: '裁掉早期对话前先让模型总结成一句摘要，保留关键事实。',
    body: [
      '滑动窗口会把早期说过的事全丢掉。更好的做法是把要裁掉的那一段交给模型压缩成一句话，拼在最近几条消息前面。',
      '起点代码直接丢掉了早期消息，所以模型答不出你住在哪里。',
    ],
    task: [
      '把 <code>history</code> 分成要压缩的 <code>old</code>（前面部分）和保留的 <code>recent</code>（末尾 <code>keep</code> 条）。',
      '用 <code>instructions</code> 要求模型把 <code>old</code> 压成一句摘要。',
      '把 <code>{ role: "assistant", content: "摘要：" + summary }</code> 放在 <code>recent</code> 前面返回。',
    ],
    api: [['client.responses.create({ model, instructions, input })', 'instructions 里要求做摘要时，模拟模型会提炼出关键事实。']],
    hints: [
      '历史条数不超过 <code>keep</code> 时不用压缩，直接返回原数组。',
      '<code>old = history.slice(0, -keep)</code>，<code>recent = history.slice(-keep)</code>。',
      '把摘要消息和 <code>recent</code> 拼成一个新数组：<code>[{ role: "assistant", content: "摘要：" + res.output_text }, ...recent]</code>。',
    ],
    after: '压缩摘要用一次额外的模型请求换取更长的记忆。真实项目里通常在输入超过阈值时才触发压缩，不会每轮都做。',
    tryNext: '把历史里的城市改成"成都"，确认摘要里也跟着变成了成都。',
    file: 'summarize-history.ts', provides: [], exports: ['main', 'compactHistory'],
    starter: `import OpenAI from "openai";

const client = new OpenAI();

async function compactHistory(history: any[], keep = 2) {
  if (history.length <= keep) return history;
  // TODO：直接丢掉了早期对话，里面的重要信息没了
  return history.slice(-keep);
}

async function main() {
  const history = [
    { role: "user", content: "记一下：我住在杭州。" },
    { role: "assistant", content: "好的，记住了，你住在杭州。" },
    { role: "user", content: "周末去哪玩？" },
    { role: "assistant", content: "去湖边走走，晒晒太阳。" },
  ];
  const compacted = await compactHistory(history, 2);
  const res = await client.responses.create({
    model: "gpt-4.1-mini",
    input: [...compacted, { role: "user", content: "我住在哪个城市？" }],
  });
  console.log("压缩后条数：", compacted.length);
  console.log("回答：", res.output_text);
}
`,
    practice: `import OpenAI from "openai";

const client = new OpenAI();

async function compactHistory(history: any[], keep = 2) {
  if (history.length <= keep) return history;
  // 拆成要压缩的早期部分和保留的最近部分
@@  const old = history.slice(0, -keep);
@@  const recent = history.slice(-keep);
  // 请模型把早期对话压成一句摘要
@@  const res = await client.responses.create({
@@    model: "gpt-4.1-mini",
@@    instructions: "把下面的对话压缩成一句摘要，保留关键事实。",
    // 把早期对话传给模型
@@    input: old,
@@  });
  // 把摘要放在最近消息前面返回
@@  return [
@@    { role: "assistant", content: "摘要：" + res.output_text },
@@    ...recent,
@@  ];
}

async function main() {
  const history = [
    { role: "user", content: "记一下：我住在杭州。" },
    { role: "assistant", content: "好的，记住了，你住在杭州。" },
    { role: "user", content: "周末去哪玩？" },
    { role: "assistant", content: "去湖边走走，晒晒太阳。" },
  ];
  const compacted = await compactHistory(history, 2);
  const res = await client.responses.create({
    model: "gpt-4.1-mini",
    input: [...compacted, { role: "user", content: "我住在哪个城市？" }],
  });
  console.log("压缩后条数：", compacted.length);
  console.log("回答：", res.output_text);
}
`,
    checks: [
      { label: '历史不长时不调用模型', test: async (ctx) => {
        const h = [{ role: 'user', content: '你好' }];
        const out = await ctx.exp.compactHistory(h, 2);
        ctx.expect(ctx.calls() === 0 && out.length === 1, `请求了 ${ctx.calls()} 次模型，返回 ${out.length} 条。`);
      }},
      { label: '压缩后条数变成 1 + keep', test: async (ctx) => {
        const history = [
          { role: 'user', content: '记一下：我住在杭州。' },
          { role: 'assistant', content: '好的。' },
          { role: 'user', content: '周末去哪玩？' },
          { role: 'assistant', content: '去湖边。' },
        ];
        const out = await ctx.exp.compactHistory(history, 2);
        ctx.expect(out.length === 3, `压缩后有 ${out.length} 条，应该是 3 条（1 条摘要 + 2 条最近）。`);
      }},
      { label: '靠摘要能答出早期提到的城市', test: async (ctx) => {
        await ctx.exp.main();
        const reqs = ctx.trace().filter((s) => s.kind === 'model');
        const last = reqs[reqs.length - 1]?.response?.output_text || '';
        ctx.expect(last.includes('杭州'), `最终回答是"${last}"，没有记起杭州。`);
      }},
      { label: '换一个城市也能记住', test: async (ctx) => {
        const history = [
          { role: 'user', content: '记一下：我住在成都。' },
          { role: 'assistant', content: '好的。' },
          { role: 'user', content: '你好' },
          { role: 'assistant', content: '你好！' },
        ];
        const out = await ctx.exp.compactHistory(history, 2);
        ctx.expect(String(out[0]?.content || '').includes('成都'), `摘要里没有成都：${JSON.stringify(out[0])}`);
      }},
    ],
    mistakes: [
      { name: '把整段历史都拿去做摘要，没留 recent', replace: ['  return [\n    { role: "assistant", content: "摘要：" + res.output_text },\n    ...recent,\n  ];', '  return [{ role: "assistant", content: "摘要：" + res.output_text }];'], fails: '压缩后条数变成 1 + keep' },
    ],
  },

  'context-agent': {
    num: '3.5', chapter: CH3, title: '综合：让"那明天呢"接得上',
    goal: '写出支持多轮追问的 chat 函数：保存历史、走完工具循环，并在超长时安全裁剪。',
    body: [
      '第一轮问"杭州今天天气怎么样？"，第二轮只问"那明天呢？"。模型要知道你在问杭州，前提是把上一轮对话放进 <code>history</code>。',
      '照着灰色代码补全 <code>trimSafe</code> 和 <code>chat</code>。想先自己写，可以隐藏灰色提示。',
    ],
    task: [
      '实现 <code>trimSafe(items, maxItems)</code>，取末尾 <code>maxItems</code> 条并去掉开头孤立的 <code>function_call_output</code>。',
      '在 <code>chat(history, question, maxItems)</code> 里把问题加入历史，循环请求模型并执行工具，最终把模型回复也记进历史。',
      '返回 <code>{ answer, history }</code>，返回的 <code>history</code> 经过安全裁剪。',
    ],
    api: [
      ['client.responses.create({ model, input, tools })', '追问"那明天呢"时，模型从前文找出最近提到的城市，再带上 <code>date: "tomorrow"</code> 调用 <code>get_weather</code>。'],
      ['tools / runTool(call)', '天气和空气质量工具。<code>get_weather</code> 的 <code>date</code> 可以填 <code>"today"</code> 或 <code>"tomorrow"</code>，不填就查今天。'],
    ],
    hints: [
      '先复制一份 <code>const next = trimSafe([...history, { role: "user", content: question }], maxItems)</code>。',
      '循环里像 2.1 那样处理工具调用；没有工具调用时把 <code>{ role: "assistant", content: response.output_text }</code> 放进 <code>next</code>。',
      '返回前再对 <code>next</code> 做一次 <code>trimSafe(next, maxItems)</code>。',
    ],
    after: '到这里，你的 Agent 已经能多轮追问、调工具、控长度了。接下来第 4 章解决另一个问题：如何让程序可靠地读懂模型返回的数据。',
    tryNext: '连续问三轮："北京今天天气怎么样？" -> "那明天呢？" -> "杭州呢？"。',
    file: 'context-agent.ts', provides: ['tools', 'runTool'], exports: ['main', 'trimSafe', 'chat'],
    realCap: 8,
    starter: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：tools、runTool()

function trimSafe(items: any[], maxItems: number) {
  return items;
}

async function chat(history: any[], question: string, maxItems = 8) {
  // TODO：这里没有把 history 传给模型，第二轮追问接不上
  const res = await client.responses.create({
    model: "gpt-4.1-mini",
    input: question,
    tools,
  });
  return { answer: res.output_text, history };
}

async function main() {
  let history: any[] = [];
  const r1 = await chat(history, "杭州今天天气怎么样？");
  console.log("第一轮：", r1.answer);
  history = r1.history;
  const r2 = await chat(history, "那明天呢？");
  console.log("第二轮：", r2.answer);
}
`,
    practice: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：tools、runTool()

function trimSafe(items: any[], maxItems: number) {
  // 1. 取末尾 maxItems 条，去掉开头孤立的 function_call_output
@@  const sliced = items.slice(-maxItems);
@@  while (sliced.length > 0 && sliced[0].type === "function_call_output") {
@@    sliced.shift();
@@  }
@@  return sliced;
}

async function chat(history: any[], question: string, maxItems = 8) {
  // 2. 把新问题拼到历史后面并安全裁剪
@@  const next = trimSafe(
@@    [...history, { role: "user", content: question }],
@@    maxItems,
@@  );
  // 3. 跑完工具循环（最多 5 步）
@@  for (let step = 0; step < 5; step++) {
@@    const response = await client.responses.create({
@@      model: "gpt-4.1-mini",
@@      input: next,
@@      tools,
@@    });
@@    const calls = response.output.filter(
@@      (item) => item.type === "function_call",
@@    );
@@    if (calls.length === 0) {
@@      next.push({ role: "assistant", content: response.output_text });
@@      return {
@@        answer: response.output_text,
@@        history: trimSafe(next, maxItems),
@@      };
@@    }
@@    for (const call of calls) {
@@      next.push(call, runTool(call));
@@    }
@@  }
  // 4. 超过步数上限时返回当前历史
@@  return { answer: "已达到步数上限", history: trimSafe(next, maxItems) };
}

async function main() {
  let history: any[] = [];
  const r1 = await chat(history, "杭州今天天气怎么样？");
  console.log("第一轮：", r1.answer);
  history = r1.history;
  const r2 = await chat(history, "那明天呢？");
  console.log("第二轮：", r2.answer);
}
`,
    checks: [
      { label: '第一轮查出了杭州天气', test: async (ctx) => {
        const r1 = await ctx.exp.chat([], '杭州今天天气怎么样？');
        ctx.expect(r1 && typeof r1.answer === 'string' && r1.answer.includes('18°C'), `第一轮回答是：${r1 && r1.answer}`);
      }},
      { label: '第二轮问"那明天呢？"能接上杭州', test: async (ctx) => {
        const r1 = await ctx.exp.chat([], '杭州今天天气怎么样？');
        const r2 = await ctx.exp.chat(r1.history, '那明天呢？');
        ctx.expect(r2 && typeof r2.answer === 'string' && r2.answer.includes('杭州') && r2.answer.includes('15°C'), `第二轮回答是：${r2 && r2.answer}`);
      }},
      { label: '换北京再追问"那明天呢？"也对', test: async (ctx) => {
        const r1 = await ctx.exp.chat([], '北京今天天气怎么样？');
        const r2 = await ctx.exp.chat(r1.history, '那明天呢？');
        ctx.expect(r2 && typeof r2.answer === 'string' && r2.answer.includes('北京') && /(?<!\d)3°C/.test(r2.answer), `问北京后追问明天，回答是：${r2 && r2.answer}`);
      }},
      { label: '历史超长时安全裁剪且不超 maxItems', test: async (ctx) => {
        const r1 = await ctx.exp.chat([], '杭州今天天气怎么样？', 2);
        ctx.expect(r1.history.length <= 2, `history 有 ${r1.history.length} 条，超过了 maxItems=2。`);
        ctx.expect(r1.history[0]?.type !== 'function_call_output', '裁剪后的历史开头出现了孤立的 function_call_output。');
        const r2 = await ctx.exp.chat(r1.history, '那明天呢？', 4);
        ctx.expect(typeof r2.answer === 'string' && r2.answer.includes('杭州'), `裁剪后追问失败：${r2.answer}`);
      }},
    ],
    mistakes: [
      { name: '裁剪时没去掉孤立的 function_call_output', replace: ['  while (sliced.length > 0 && sliced[0].type === "function_call_output") {\n    sliced.shift();\n  }\n', ''], fails: '历史超长时安全裁剪且不超 maxItems' },
    ],
  },
};
