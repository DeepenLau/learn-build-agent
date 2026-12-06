/* PROTOTYPE：第 0～2 章课时内容。
 * 每课字段：
 *   provides  平台注入哪些已提供函数；没列的传 undefined
 *   exports   检查要调用的学员函数
 *   starter   起点代码，完整可运行，跑出来能看到本课的问题
 *   practice  动手阶段代码。@@ 开头是灰色占位行（照着敲），@? 开头是空白行（按注释自己写）；去掉标记就是参考实现
 *   checks    提交时逐条运行，只能用 ctx 和 expect（会被序列化送进 Worker）
 *   mistakes  常见错误回归：对参考实现做替换，期望停在 fails 指定的那条检查
 */
const CURRICULUM = [
  { n: 0, title: '模型是一个函数', goal: '会调用模型，知道模型能看到什么', lessons: [
    ['0.1', '调用一次模型，读出回复文字', 'first-call'],
    ['0.2', '用 instructions 规定回答方式', 'instructions'],
    ['0.3', '模型不会记住上一句', 'memory'],
    ['0.4', '回复被截断了怎么办', 'truncated'],
  ]},
  { n: 1, title: '让模型请求工具', goal: '模型说要调工具，程序去调，再把结果交回去', lessons: [
    ['1.1', '写一份模型看得懂的工具说明', 'tool-schema'],
    ['1.2', '读出模型想调用的工具和参数', 'read-call'],
    ['1.3', '把工具结果交回模型', 'tool-result'],
    ['1.4', '按名字分发到不同的工具', 'dispatch'],
    ['1.5', '一次回复里有两个工具调用', 'parallel-calls'],
    ['1.6', '参数不对时，把错误告诉模型', 'bad-args'],
  ]},
  { n: 2, title: 'Agent 循环', goal: '把一来一回放进循环，并让它一定能停下', lessons: [
    ['2.1', '把两次请求改成循环', 'loop'],
    ['2.2', '给循环装刹车', 'max-steps'],
    ['2.3', '记下每一步的轨迹', 'steps'],
    ['2.4', '工具抛异常时循环不能崩', 'tool-error'],
    ['2.5', '超时与主动停止', 'timeout'],
    ['2.6', '综合：拼出最小 Agent', 'mini-agent'],
  ]},
  { n: 3, title: '上下文', goal: '对话变长以后，决定每次给模型看哪些内容', lessons: [
    ['3.1', '估算一次请求有多长'], ['3.2', '滑动窗口：只留最近几轮'], ['3.3', '裁剪时别拆散工具调用和结果'],
    ['3.4', '把早期对话压成摘要'], ['3.5', '综合：让"那明天呢"接得上'],
  ]},
  { n: 4, title: '结构化输出', goal: '让程序能可靠地读懂模型的回答', lessons: [
    ['4.1', '要求模型按 JSON Schema 回答'], ['4.2', '用 Zod 校验模型给的 JSON'], ['4.3', '校验失败时让模型改一次'], ['4.4', '数字由程序算，模型只负责说'],
  ]},
  { n: 5, title: '出错与重试', goal: '分清哪些错误值得重试，重试不能带来副作用', lessons: [
    ['5.1', '分清能重试和不能重试的错误'], ['5.2', '退避等待，读懂 retry-after'], ['5.3', '重试时别让一条待办被加两次'], ['5.4', '综合：网络抖动时仍然答对'],
  ]},
  { n: 6, title: '安全边界', goal: '模型会犯错，也会被骗，程序要守住边界', lessons: [
    ['6.1', '工具白名单与参数范围'], ['6.2', '删除待办前先问人'], ['6.3', '工具结果里藏着指令'], ['6.4', '只给 Agent 它需要的权限'], ['6.5', '综合：一条藏着指令的待办'],
  ]},
  { n: 7, title: '评测', goal: '用测试说清楚 Agent 变好还是变坏了', lessons: [
    ['7.1', '写第一个评测用例'], ['7.2', '检查轨迹：调用了哪个工具、调了几次'], ['7.3', '让模型给回答打分'], ['7.4', '改提示词前后跑一遍回归'],
  ]},
  { n: 8, title: '结业', goal: '只给需求和检查，不给步骤', lessons: [['8.1', '给最小 Agent 接一个你自己设计的工具']] },
  { n: 'E', title: '选修（互不依赖）', goal: '真实模型、协议与框架', lessons: [
    ['E1', '换成真实模型：OpenAI 或 DeepSeek'], ['E2', '流式输出与中途取消'], ['E3', '手写 MCP：用 JSON-RPC 列出并调用工具'],
    ['E4', '用 MCP SDK 连接一个服务'], ['E5', '先列计划再执行'], ['E6', '把子任务交给另一个 Agent'],
    ['E7', '检查点：中断后接着跑'], ['E8', '跨会话记住用户偏好'], ['E9', '对照框架：LangGraph 与 Agents SDK 里的同一个循环'],
  ]},
];

const CH0 = '第 0 章 · 模型是一个函数', CH1 = '第 1 章 · 让模型请求工具', CH2 = '第 2 章 · Agent 循环';

const LESSONS = {
  /* =============================== 第 0 章 =============================== */
  'first-call': {
    num: '0.1', chapter: CH0, title: '调用一次模型，读出回复文字',
    goal: '让 ask 返回模型回复的那句话。',
    body: [
      '<code>model()</code> 是平台提供的模拟模型，用法和 OpenAI 的 Responses API 一样：传进一个请求对象，拿回一个响应对象。',
      '起点代码已经发出了请求，但把整个响应对象原样返回了。先运行，看看响应里有哪些字段。',
    ],
    task: ['把 <code>ask</code> 的返回值改成 <code>response.output_text</code>，也就是模型回复的文字。'],
    api: [['model({ input })', '发一次请求，input 是你要问的话。返回的响应对象里，output_text 是回复文字。']],
    hints: ['看一眼输出：回复的那句话在哪个字段里？', '字段名是 <code>output_text</code>。'],
    after: '响应里的 output 数组按顺序放着模型这次产出的每一项，文字、工具调用都在里面。output_text 是把其中的文字拼好的快捷字段。第 1 章读工具调用时会用到 output。',
    tryNext: '把问题改成"你是谁？"，看看回答变不变。',
    file: 'first-call.ts', provides: ['model'], exports: ['main', 'ask'],
    starter: `// 已提供：model()，模拟模型，用法和 OpenAI Responses API 相同

async function ask(question: string) {
  const response = await model({ input: question });
  // TODO：这里把整个响应对象都返回了
  return response;
}

async function main() {
  const answer = await ask("用一句话介绍你自己");
  console.log(answer);
}
`,
    practice: `// 已提供：model()，模拟模型，用法和 OpenAI Responses API 相同

async function ask(question: string) {
  const response = await model({ input: question });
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
        expect(typeof a === 'string', `ask 返回的是 ${typeof a}，应该是字符串。`);
      }},
      { label: '返回的正是模型的回复', test: async (ctx) => {
        const a = await ctx.exp.ask('用一句话介绍你自己');
        const t = ctx.trace().filter((s) => s.kind === 'model')[0]?.response?.output_text;
        expect(a === t, `ask 返回"${a}"，模型的回复是"${t}"。`);
      }},
      { label: '换一个问题也一样', test: async (ctx) => {
        const a = await ctx.exp.ask('你是谁？');
        expect(typeof a === 'string' && a.includes('模拟模型'), `问"你是谁？"时 ask 返回：${a}`);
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
    api: [['model({ instructions, input })', 'instructions 是给模型的规则，input 是用户的问题。']],
    hints: ['instructions 和 input 是请求对象里并列的两个字段。', '规则写清楚就行，例如"只用一句话回答，不超过 20 个字。"'],
    after: '规则和用户的话分开放，规则就不会跟着用户的话变。后面接工具时，"什么时候该用工具"这类规则也写在 instructions 里。',
    tryNext: '把 instructions 改成"用英文回答"，看看模型怎么变。',
    file: 'instructions.ts', provides: ['model'], exports: ['main', 'ask'],
    starter: `// 已提供：model()

async function ask(question: string) {
  const response = await model({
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
    practice: `// 已提供：model()

async function ask(question: string) {
  const response = await model({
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
        expect(typeof req.instructions === 'string' && req.instructions.trim() !== '', '请求里没有 instructions，或者它是空的。');
      }},
      { label: 'input 还是用户的问题', test: async (ctx) => {
        await ctx.exp.ask('今天该穿什么出门？');
        const req = ctx.trace().filter((s) => s.kind === 'model')[0]?.request || {};
        expect(req.input === '今天该穿什么出门？', `input 变成了 ${JSON.stringify(req.input)}。规则写在 instructions 里，input 不用改。`);
      }},
      { label: '回答不超过 20 个字', test: async (ctx) => {
        const a = await ctx.exp.ask('今天该穿什么出门？');
        expect(typeof a === 'string' && a.length <= 20, `回答有 ${a.length} 个字：${a}`);
      }},
      { label: '换一个问题也很短', test: async (ctx) => {
        const a = await ctx.exp.ask('周末去哪玩？');
        expect(typeof a === 'string' && a.length <= 20, `问"周末去哪玩？"时，回答有 ${a.length} 个字。`);
      }},
    ],
    mistakes: [{ name: '规则写进 input', replace: ['    instructions: "只用一句话回答，不超过 20 个字。",\n    input: question,', '    input: question + "（只用一句话回答）",'], fails: '请求里带了 instructions' }],
  },

  memory: {
    num: '0.3', chapter: CH0, title: '模型不会记住上一句',
    goal: '让模型在第二次请求里答出你住在哪个城市。',
    body: [
      '每次调用 <code>model()</code> 都是一次独立的请求。模型那边不保存对话，它能看到的只有你这一次放进 <code>input</code> 的内容。',
      '起点代码先告诉模型"我住在杭州"，再问"我住在哪个城市？"。',
    ],
    predict: { q: '运行前先猜：第二次模型会怎么回答？', options: ['你住在杭州', '说它不知道', '报错'], answer: 1, reveal: '模型说它不知道。第二次请求里只有"我住在哪个城市？"这一句。' },
    task: [
      '把第二次请求的 <code>input</code> 改成消息数组，按顺序放进：你的第一句话、模型的第一次回复、新的问题。',
      '一条消息写成 <code>{ role: "user", content: ... }</code>，模型的回复用 <code>role: "assistant"</code>。',
    ],
    api: [['model({ input })', 'input 可以是字符串，也可以是消息数组。']],
    hints: ['第一次的回复在 <code>first.output_text</code> 里。', '数组顺序就是对话顺序：user、assistant、user。'],
    after: '聊天产品里的"记忆"，多数是程序在每次请求时把历史消息重新发一遍。对话越长，每次发的内容越多，第 3 章会处理这个长度问题。',
    tryNext: '把 intro 改成"记一下：我住在成都。"再运行，确认回答跟着变了。',
    file: 'memory.ts', provides: ['model'], exports: ['main'],
    starter: `// 已提供：model()
const intro = "记一下：我住在杭州。";
const question = "我住在哪个城市？";

async function main() {
  const first = await model({ input: intro });
  console.log("模型：", first.output_text);

  // TODO：第二次请求只带了这一句话，模型看不到上面的对话
  const second = await model({
    input: question,
  });
  console.log("模型：", second.output_text);
}
`,
    practice: `// 已提供：model()
const intro = "记一下：我住在杭州。";
const question = "我住在哪个城市？";

async function main() {
  const first = await model({ input: intro });
  console.log("模型：", first.output_text);

  // 把之前的对话按顺序放进 input：user、assistant、user
  const second = await model({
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
        expect(n === 2, `应该请求 2 次，实际 ${n} 次。`);
      }},
      { label: '第二次请求带上了你的第一句话', test: async (ctx) => {
        await ctx.exp.main();
        const input = ctx.trace().filter((s) => s.kind === 'model')[1]?.request.input;
        expect(Array.isArray(input), '第二次请求的 input 还是字符串，模型只看得到"我住在哪个城市？"。');
        expect(input.some((m) => m && m.role === 'user' && String(m.content).includes('杭州')), 'input 里没有找到"我住在杭州"那条 user 消息。');
      }},
      { label: '第二次请求带上了模型的回复', test: async (ctx) => {
        await ctx.exp.main();
        const input = ctx.trace().filter((s) => s.kind === 'model')[1]?.request.input;
        expect(Array.isArray(input) && input.some((m) => m && m.role === 'assistant'), 'input 里缺少 role 为 assistant 的消息。模型说过的话也要还给它。');
      }},
      { label: '模型答出了你住的城市', test: async (ctx) => {
        await ctx.exp.main();
        const reqs = ctx.trace().filter((s) => s.kind === 'model');
        const t = reqs[reqs.length - 1]?.response?.output_text || '';
        expect(t.includes('杭州'), `模型的回答是"${t}"。`);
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
    predict: { q: '运行前先猜：上限是 12 个 token，会打印出什么？', options: ['完整的介绍', '半句话', '报错'], answer: 1, reveal: '半句话，而且看起来像是正常的回答。' },
    task: [
      '拿到响应后检查 <code>response.status</code>。',
      '是 <code>"incomplete"</code> 时，在文字末尾加上"（回答被截断）"再返回；完整时原样返回。',
    ],
    api: [['model({ input, max_output_tokens })', '响应的 status 是 "completed" 或 "incomplete"。']],
    hints: ['用 if 判断 <code>response.status === "incomplete"</code>。', '字符串可以直接用 + 拼接。'],
    after: '被截断的回答经常看起来像完整的，程序不检查，就会把半句话交给用户。真实接口里还有别的不完整原因，写在 incomplete_details.reason 里。',
    tryNext: '打印 response.incomplete_details，看看原因字段写的是什么。',
    file: 'truncated.ts', provides: ['model'], exports: ['main', 'ask'],
    starter: `// 已提供：model()。模拟模型里一个字算一个 token。

async function ask(question: string, maxTokens: number) {
  const response = await model({ input: question, max_output_tokens: maxTokens });
  // TODO：没检查回答是不是完整
  return response.output_text;
}

async function main() {
  console.log(await ask("介绍一下杭州", 12));
}
`,
    practice: `// 已提供：model()。模拟模型里一个字算一个 token。

async function ask(question: string, maxTokens: number) {
  const response = await model({ input: question, max_output_tokens: maxTokens });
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
        expect(typeof a === 'string' && a.endsWith('（回答被截断）'), `返回的是：${a}`);
      }},
      { label: '完整的回答原样返回', test: async (ctx) => {
        const a = await ctx.exp.ask('介绍一下杭州', 200);
        const t = ctx.trace().filter((s) => s.kind === 'model')[0]?.response?.output_text;
        expect(a === t, `上限 200 时返回"${a}"，应该和模型回复一样，不加标记。`);
      }},
      { label: '换一个城市也对', test: async (ctx) => {
        const a = await ctx.exp.ask('介绍一下北京', 20);
        expect(typeof a === 'string' && a.endsWith('（回答被截断）') && a.includes('北京'), `返回的是：${a}`);
      }},
    ],
    mistakes: [{ name: '按长度猜', replace: ['if (response.status === "incomplete") {', 'if (response.output_text.length < 15) {'], fails: '换一个城市也对' }],
  },

  /* =============================== 第 1 章 =============================== */
  'tool-schema': {
    num: '1.1', chapter: CH1, title: '写一份模型看得懂的工具说明',
    goal: '让模型不再说"查不到"，而是请求调用 get_weather。',
    body: [
      '模型自己不知道现在的天气。要让它能查，得在请求里附上工具说明：工具叫什么、做什么、要什么参数。',
      '模型读了说明，觉得需要时会返回一条 <code>function_call</code>，请程序去调用。这一课只看模型发出的请求，下一课再真正去调用。',
    ],
    task: [
      '写一个 <code>tools</code> 数组，放一个工具：name 是 <code>get_weather</code>，description 说明用途，parameters 用 JSON Schema 描述一个必填的字符串参数 <code>city</code>。',
      '请求模型时带上 <code>tools</code>。',
    ],
    api: [['model({ input, tools })', 'tools 是工具说明的数组。模型想用工具时，output 里会有 type 为 function_call 的项。']],
    hints: ['parameters 本身是一个 JSON Schema：<code>type: "object"</code>，参数写在 properties 里。', '必填参数列在 <code>required</code> 数组里。'],
    after: '模型只是返回了"请调用 get_weather，参数是 { city: 杭州 }"，并没有真的去查，工具一直在你的程序里。description 写得越清楚，模型越知道什么时候该用它。',
    tryNext: '把 description 改成空字符串再运行，看看模型怎么说。',
    file: 'tool-schema.ts', provides: ['model'], exports: ['main', 'runAgent'],
    starter: `// 已提供：model()

async function runAgent(question: string) {
  // TODO：模型没有可用的工具，只能说查不到
  const response = await model({ input: question });
  return response.output;
}

async function main() {
  const output = await runAgent("杭州现在多少度？");
  console.log(output);
}
`,
    practice: `// 已提供：model()

// 工具说明：名字、用途、参数（JSON Schema）
@@const tools = [{
@@  type: "function",
@@  name: "get_weather",
@@  description: "查询某个城市现在的天气",
@@  parameters: {
@@    type: "object",
@@    properties: {
@@      city: { type: "string", description: "城市名，例如 杭州" },
@@    },
@@    required: ["city"],
@@  },
@@}];

async function runAgent(question: string) {
  // 把工具说明一起发给模型
@@  const response = await model({ input: question, tools });
  return response.output;
}

async function main() {
  const output = await runAgent("杭州现在多少度？");
  console.log(output);
}
`,
    checks: [
      { label: '请求里带了 get_weather 工具', test: async (ctx) => {
        await ctx.exp.runAgent('杭州现在多少度？');
        const req = ctx.trace().filter((s) => s.kind === 'model')[0]?.request || {};
        expect(Array.isArray(req.tools) && req.tools.some((t) => t && t.name === 'get_weather'), '请求里没有名为 get_weather 的工具。');
      }},
      { label: '工具有描述，参数 city 是必填的字符串', test: async (ctx) => {
        await ctx.exp.runAgent('杭州现在多少度？');
        const t = (ctx.trace().filter((s) => s.kind === 'model')[0]?.request.tools || []).find((x) => x && x.name === 'get_weather') || {};
        expect(typeof t.description === 'string' && t.description.trim() !== '', 'description 是空的，模型不知道这个工具是做什么的。');
        const city = t.parameters && t.parameters.properties && t.parameters.properties.city;
        expect(city && city.type === 'string', 'parameters.properties 里没有 type 为 string 的 city。');
        expect(Array.isArray(t.parameters.required) && t.parameters.required.includes('city'), 'required 里没有 city。');
      }},
      { label: '模型请求调用 get_weather 查杭州', test: async (ctx) => {
        const out = await ctx.exp.runAgent('杭州现在多少度？');
        const c = Array.isArray(out) ? out.find((o) => o.type === 'function_call') : null;
        expect(c && c.name === 'get_weather', `模型没有请求工具，它回答的是：${Array.isArray(out) ? out.map((o) => o.content ? o.content[0].text : '').join('') : out}`);
        expect(JSON.parse(c.arguments).city === '杭州', `参数是 ${c.arguments}。`);
      }},
      { label: '换个城市也对', test: async (ctx) => {
        const out = await ctx.exp.runAgent('北京现在多少度？');
        const c = Array.isArray(out) ? out.find((o) => o.type === 'function_call') : null;
        expect(c && JSON.parse(c.arguments).city === '北京', '问北京时，模型没有请求查北京。');
      }},
    ],
    mistakes: [{ name: '没传 tools', replace: ['model({ input: question, tools })', 'model({ input: question })'], fails: '请求里带了 get_weather 工具' }],
  },

  'read-call': {
    num: '1.2', chapter: CH1, title: '读出模型想调用的工具和参数',
    goal: '照模型的请求调用 getWeather，返回查到的数据。',
    body: [
      '上一课模型返回了一条 <code>function_call</code>。它在 <code>response.output</code> 里：<code>name</code> 是工具名，<code>arguments</code> 是参数。',
      'arguments 是一个 JSON 字符串，要先解析成对象。起点代码直接返回了 <code>output_text</code>。',
    ],
    predict: { q: '运行前先猜：会打印出什么？', options: ['杭州的天气', '一个空字符串', '报错'], answer: 1, reveal: '空字符串。模型这次没有说话，只发了一条工具调用，所以 output_text 是空的。' },
    task: [
      '在 output 里找到 type 为 <code>function_call</code> 的那一项。',
      '用 <code>JSON.parse</code> 解析 arguments，传给 <code>getWeather</code>，返回它的结果。',
    ],
    api: [
      ['model({ input, tools })', '请求模型。'],
      ['tools', '上一课写好的工具说明。'],
      ['getWeather({ city })', '查询模拟天气，返回 { city, temp, condition, updatedAt }。'],
    ],
    hints: ['数组的 <code>find</code> 可以按条件找到第一项。', 'arguments 是字符串 <code>\'{"city":"杭州"}\'</code>，解析后才是对象。'],
    after: '工具已经真正执行了，但查到的数据还停在程序里，用户看到的是原始数据。下一课把它交回给模型。',
    tryNext: '打印 call.call_id，下一课会用到它。',
    file: 'read-call.ts', provides: ['model', 'getWeather', 'tools'], exports: ['main', 'runAgent'],
    starter: `// 已提供：model()、getWeather()，以及上一课写好的 tools

async function runAgent(question: string) {
  const response = await model({ input: question, tools });
  // TODO：模型这次没有说话，只请求了工具
  return response.output_text;
}

async function main() {
  const result = await runAgent("杭州现在多少度？");
  console.log(result);
}
`,
    practice: `// 已提供：model()、getWeather()，以及上一课写好的 tools

async function runAgent(question: string) {
  const response = await model({ input: question, tools });
  // 找到模型发出的工具调用
@@  const call = response.output.find((item) => item.type === "function_call");
  // arguments 是 JSON 字符串，解析后传给工具
@@  const args = JSON.parse(call.arguments);
@@  return getWeather(args);
}

async function main() {
  const result = await runAgent("杭州现在多少度？");
  console.log(result);
}
`,
    checks: [
      { label: '调用了 getWeather，参数是杭州', test: async (ctx) => {
        await ctx.exp.runAgent('杭州现在多少度？');
        const t = ctx.trace().filter((s) => s.kind === 'tool');
        expect(t.length === 1, `getWeather 被调用了 ${t.length} 次。`);
        expect(t[0].args && t[0].args.city === '杭州', `参数是 ${JSON.stringify(t[0].args)}。`);
      }},
      { label: '返回了查到的天气数据', test: async (ctx) => {
        const r = await ctx.exp.runAgent('杭州现在多少度？');
        expect(r && typeof r === 'object' && r.temp === 18, `返回的是 ${JSON.stringify(r)}。`);
      }},
      { label: '换个城市也对', test: async (ctx) => {
        const r = await ctx.exp.runAgent('北京现在多少度？');
        expect(r && r.city === '北京' && r.temp === 6, `问北京时返回 ${JSON.stringify(r)}。`);
      }},
    ],
    mistakes: [{ name: '没解析 arguments', replace: ['return getWeather(args);', 'return getWeather(call.arguments);'], fails: '调用了 getWeather，参数是杭州' }],
  },

  'tool-result': {
    num: '1.3', chapter: CH1, title: '把工具结果交回模型',
    goal: '让 runAgent 返回一句人能读懂的回答，而不是一段 JSON。',
    body: [
      '上一课程序照模型的请求查到了天气，但数据停在了程序里，模型没看到。',
      '要让模型组织回答，得把两样东西放回 <code>input</code>：模型发出的那条调用，和对应的工具结果。先运行，看看用户最后拿到的是什么。',
    ],
    task: [
      '把模型返回的那条 <code>function_call</code> 原样追加到 <code>input</code>。',
      '再追加一条 <code>function_call_output</code>：<code>call_id</code> 和那条调用相同，<code>output</code> 是查询结果的 JSON 字符串。',
      '用新的 <code>input</code> 再请求一次模型，返回它的 <code>output_text</code>。',
    ],
    api: [
      ['model({ input, tools })', '请求模型。'],
      ['getWeather({ city })', '查询模拟天气。'],
    ],
    hints: ['工具结果长这样：<code>{ type: "function_call_output", call_id, output }</code>。', 'output 要是字符串，用 <code>JSON.stringify(result)</code>。'],
    after: '模型和工具之间没有直接连接，是程序在中间传话：模型说要调哪个工具，程序去调，再把结果放回 input。这一来一回是 Agent 的基本单元。',
    tryNext: '删掉 input.push(call) 那一行再运行，看看模拟模型报什么错。',
    file: 'tool-result.ts', provides: ['model', 'getWeather'], exports: ['main', 'runAgent'],
    starter: `const tools = [{
  type: "function",
  name: "get_weather",
  description: "查询某个城市现在的天气",
  parameters: {
    type: "object",
    properties: {
      city: { type: "string", description: "城市名，例如 杭州" },
    },
    required: ["city"],
  },
}];

async function runAgent(question: string) {
  const input: any[] = [{ role: "user", content: question }];
  const response = await model({ input, tools });

  const call = response.output.find((item) => item.type === "function_call");
  if (!call) return response.output_text;

  const result = getWeather(JSON.parse(call.arguments));

  // TODO：结果没有交回模型，用户拿到的是原始数据
  return JSON.stringify(result);
}

async function main() {
  const answer = await runAgent("杭州今天天气怎么样？");
  console.log(answer);
}
`,
    practice: `const tools = [{
  type: "function",
  name: "get_weather",
  description: "查询某个城市现在的天气",
  parameters: {
    type: "object",
    properties: {
      city: { type: "string", description: "城市名，例如 杭州" },
    },
    required: ["city"],
  },
}];

async function runAgent(question: string) {
  const input: any[] = [{ role: "user", content: question }];
  const response = await model({ input, tools });

  const call = response.output.find((item) => item.type === "function_call");
  if (!call) return response.output_text;

  const result = getWeather(JSON.parse(call.arguments));

  // 1. 把模型发出的调用原样放回 input
@@  input.push(call);
  // 2. 再放一条工具结果，call_id 要和调用对上
@@  input.push({
@@    type: "function_call_output",
@@    call_id: call.call_id,
@@    output: JSON.stringify(result),
@@  });
  // 3. 带着新的 input 再问一次模型
@@  const final = await model({ input, tools });
@@  return final.output_text;
}

async function main() {
  const answer = await runAgent("杭州今天天气怎么样？");
  console.log(answer);
}
`,
    checks: [
      { label: '拿到工具结果后又请求了一次模型', test: async (ctx) => {
        await ctx.exp.runAgent('杭州今天天气怎么样？');
        const n = ctx.trace().filter((s) => s.kind === 'model').length;
        expect(n === 2, n < 2 ? '只请求了 1 次模型。拿到工具结果后，要再请求一次。' : `请求了 ${n} 次模型，应该是 2 次。`);
      }},
      { label: '第二次请求里有工具结果，call_id 对得上', test: async (ctx) => {
        await ctx.exp.runAgent('杭州今天天气怎么样？');
        const reqs = ctx.trace().filter((s) => s.kind === 'model');
        const callId = reqs[0]?.response?.output?.find((o) => o.type === 'function_call')?.call_id;
        const input = reqs[1]?.request.input || [];
        const out = Array.isArray(input) ? input.find((i) => i && i.type === 'function_call_output') : null;
        expect(out, '第二次请求的 input 里没有 type 为 function_call_output 的项。');
        expect(out.call_id === callId, `call_id 是 "${out.call_id}"，模型那条调用的 call_id 是 "${callId}"。`);
      }},
      { label: '返回的是模型的回答', test: async (ctx) => {
        const a = await ctx.exp.runAgent('杭州今天天气怎么样？');
        expect(typeof a === 'string' && !a.trim().startsWith('{'), '返回值还是一段 JSON。要返回第二次请求的 output_text。');
        expect(a.includes('18°C'), `回答里没有查到的温度：${a}`);
      }},
      { label: '换一个城市也能答对', test: async (ctx) => {
        const a = await ctx.exp.runAgent('北京今天天气怎么样？');
        expect(typeof a === 'string' && a.includes('北京') && a.includes('6°C'), `问北京时，回答是"${a}"。是不是把城市写死了？`);
      }},
    ],
    mistakes: [
      { name: '漏了 input.push(call)', replace: ['  input.push(call);\n', ''], fails: '拿到工具结果后又请求了一次模型' },
      { name: 'call_id 写死', replace: ['call_id: call.call_id', 'call_id: "call_1"'], fails: '拿到工具结果后又请求了一次模型' },
    ],
  },

  dispatch: {
    num: '1.4', chapter: CH1, title: '按名字分发到不同的工具',
    goal: '问天气时调 getWeather，问空气时调 getAirQuality。',
    body: [
      '现在有两个工具。起点代码不管模型要哪个，一律调用 getWeather。',
      '问"北京空气怎么样"时，模型请求的是 get_air_quality，程序交回去的却是天气数据。',
    ],
    task: [
      '写一个 <code>handlers</code> 对象，把工具名对应到函数。',
      '<code>callTool</code> 按 <code>call.name</code> 找到函数再调用；找不到时返回 <code>{ error: "没有这个工具：" + 名字 }</code>。',
    ],
    api: [
      ['tools', '包含 get_weather 和 get_air_quality 两个工具说明。'],
      ['getWeather({ city }) / getAirQuality({ city })', '两个工具函数。getAirQuality 返回 { city, aqi, level }。'],
    ],
    hints: ['对象可以用 <code>handlers[call.name]</code> 按名字取值。', '取不到时值是 undefined，用 if 判断。'],
    after: '工具一多，按名字分发是最常见的写法。模型可能请求一个你没提供的名字，分发时要兜住，把错误交回给它。',
    tryNext: '在 tools 里删掉 get_air_quality 再问空气，看看模型怎么说。',
    file: 'dispatch.ts', provides: ['model', 'getWeather', 'getAirQuality', 'tools'], exports: ['main', 'runAgent', 'callTool'],
    starter: `// 已提供：model()、getWeather()、getAirQuality()，以及包含两个工具说明的 tools

function callTool(call: any) {
  const args = JSON.parse(call.arguments);
  // TODO：不管模型要哪个工具，都调用 getWeather
  return getWeather(args);
}

async function runAgent(question: string) {
  const input: any[] = [{ role: "user", content: question }];
  const response = await model({ input, tools });
  const call = response.output.find((item) => item.type === "function_call");
  if (!call) return response.output_text;

  const result = callTool(call);
  input.push(call, { type: "function_call_output", call_id: call.call_id, output: JSON.stringify(result) });
  const final = await model({ input, tools });
  return final.output_text;
}

async function main() {
  console.log(await runAgent("北京空气怎么样？"));
}
`,
    practice: `// 已提供：model()、getWeather()、getAirQuality()，以及包含两个工具说明的 tools

// 工具名对应到函数
@@const handlers: any = {
@@  get_weather: getWeather,
@@  get_air_quality: getAirQuality,
@@};

function callTool(call: any) {
  const args = JSON.parse(call.arguments);
  // 按名字找函数
@@  const handler = handlers[call.name];
  // 找不到时返回 { error: "没有这个工具：" + call.name }
@?  if (!handler) return { error: "没有这个工具：" + call.name };
@@  return handler(args);
}

async function runAgent(question: string) {
  const input: any[] = [{ role: "user", content: question }];
  const response = await model({ input, tools });
  const call = response.output.find((item) => item.type === "function_call");
  if (!call) return response.output_text;

  const result = callTool(call);
  input.push(call, { type: "function_call_output", call_id: call.call_id, output: JSON.stringify(result) });
  const final = await model({ input, tools });
  return final.output_text;
}

async function main() {
  console.log(await runAgent("北京空气怎么样？"));
}
`,
    checks: [
      { label: '问空气时调用了 getAirQuality', test: async (ctx) => {
        const a = await ctx.exp.runAgent('北京空气怎么样？');
        const names = ctx.trace().filter((s) => s.kind === 'tool').map((s) => s.name);
        expect(names.includes('getAirQuality'), `实际调用的工具：${names.join('、') || '无'}。`);
        expect(typeof a === 'string' && a.includes('128'), `回答是：${a}`);
      }},
      { label: '问天气还是调用 getWeather', test: async (ctx) => {
        const a = await ctx.exp.runAgent('杭州今天天气怎么样？');
        expect(typeof a === 'string' && a.includes('18°C'), `回答是：${a}`);
      }},
      { label: '没有的工具名返回错误', test: async (ctx) => {
        let r;
        try { r = ctx.exp.callTool({ type: 'function_call', name: 'get_time', arguments: '{}', call_id: 'c1' }); }
        catch (e) { expect(false, `callTool 抛出了异常：${e.message}。应该返回 { error }。`); }
        expect(r && typeof r.error === 'string' && r.error.includes('get_time'), `返回的是 ${JSON.stringify(r)}。`);
      }},
    ],
    mistakes: [{ name: '没兜住未知工具', replace: ['  if (!handler) return { error: "没有这个工具：" + call.name };\n', ''], fails: '没有的工具名返回错误' }],
  },

  'parallel-calls': {
    num: '1.5', chapter: CH1, title: '一次回复里有两个工具调用',
    goal: '问"杭州和北京哪个更冷"时，两个城市都要查到。',
    body: [
      '模型可以在一次回复里请求好几个工具调用。起点代码用 <code>find</code> 只取了第一个，北京那条被丢掉了。',
      '从这一课起，"调用工具并包装成 function_call_output"由平台的 <code>runTool(call)</code> 完成，也就是 1.3、1.4 写过的那部分。',
    ],
    predict: { q: '运行前先猜：模型会怎么回答？', options: ['北京更冷', '说只查到了杭州', '报错'], answer: 1, reveal: '它只拿到了杭州的数据，没法比较。' },
    task: [
      '用 <code>filter</code> 取出所有 function_call。',
      '每一条都放进 input，后面跟着它的工具结果。',
    ],
    api: [
      ['tools', '两个工具说明。'],
      ['runTool(call)', '按名字调用工具，返回 { type: "function_call_output", call_id, output }。'],
    ],
    hints: ['<code>filter</code> 返回所有符合条件的项，是一个数组。', '用 <code>for (const call of calls)</code> 逐条处理。'],
    after: '一次回复里的多个调用彼此独立，可以按顺序执行，也可以并行。每一条都要有对应的 function_call_output，少一条，真实接口会直接报错。',
    tryNext: '问"上海和广州哪个更冷？"',
    file: 'parallel-calls.ts', provides: ['model', 'tools', 'runTool'], exports: ['main', 'runAgent'],
    starter: `// 已提供：model()、tools、runTool()

async function runAgent(question: string) {
  const input: any[] = [{ role: "user", content: question }];
  const response = await model({ input, tools });

  // TODO：find 只拿到第一条工具调用
  const call = response.output.find((item) => item.type === "function_call");
  if (!call) return response.output_text;
  input.push(call, runTool(call));

  const final = await model({ input, tools });
  return final.output_text;
}

async function main() {
  console.log(await runAgent("杭州和北京哪个更冷？"));
}
`,
    practice: `// 已提供：model()、tools、runTool()

async function runAgent(question: string) {
  const input: any[] = [{ role: "user", content: question }];
  const response = await model({ input, tools });

  // 取出所有工具调用，一条都不能漏
@@  const calls = response.output.filter((item) => item.type === "function_call");
@@  if (calls.length === 0) return response.output_text;
@@  for (const call of calls) {
  // 每条调用后面跟着它的结果
@?    input.push(call, runTool(call));
@@  }

  const final = await model({ input, tools });
  return final.output_text;
}

async function main() {
  console.log(await runAgent("杭州和北京哪个更冷？"));
}
`,
    checks: [
      { label: '两个城市都查了', test: async (ctx) => {
        await ctx.exp.runAgent('杭州和北京哪个更冷？');
        const input = ctx.trace().filter((s) => s.kind === 'model')[1]?.request.input || [];
        const outs = Array.isArray(input) ? input.filter((i) => i && i.type === 'function_call_output') : [];
        expect(outs.length === 2, `第二次请求里有 ${outs.length} 条工具结果，应该是 2 条。`);
      }},
      { label: '回答比较出了结果', test: async (ctx) => {
        const a = await ctx.exp.runAgent('杭州和北京哪个更冷？');
        expect(typeof a === 'string' && a.includes('北京更冷'), `回答是：${a}`);
      }},
      { label: '只问一个城市也正常', test: async (ctx) => {
        const a = await ctx.exp.runAgent('杭州今天天气怎么样？');
        expect(typeof a === 'string' && a.includes('18°C'), `回答是：${a}`);
      }},
    ],
    mistakes: [{ name: '只放了调用，没放结果', replace: ['input.push(call, runTool(call));', 'input.push(call);'], fails: '两个城市都查了' }],
  },

  'bad-args': {
    num: '1.6', chapter: CH1, title: '参数不对时，把错误告诉模型',
    goal: '模型传错参数时，程序不崩，把错误交回模型，让它改正后回答。',
    body: [
      '模型给的参数不一定对。问"帝都今天冷不冷"时，模型第一次传的是 <code>{ location: "北京" }</code>，getWeather 要的是 city，直接抛了异常。',
      '注意 runAgent 里同样的处理写了两遍，因为模型可能要调两次工具。这一课只改 <code>handleCall</code>。',
    ],
    task: [
      '在 handleCall 里先检查 <code>args.city</code> 是不是非空字符串。',
      '不是的话，不调用 getWeather，直接返回一条 function_call_output，output 是 <code>{ error: "参数错误：需要字符串参数 city" }</code> 的 JSON。',
    ],
    api: [
      ['tools', '工具说明。'],
      ['getWeather({ city })', '参数不对时会抛异常。'],
    ],
    hints: ['用 <code>typeof args.city !== "string"</code> 判断类型。', '错误也是一种工具结果，格式和正常结果一样。'],
    after: '工具出错时把原因交回模型，模型往往能自己改正。这一课同样的处理写了两遍；问题要是需要三次工具，就得写三遍。下一章把它改成循环。',
    tryNext: '把错误信息改得含糊一点，比如"出错了"，看看模型还能不能改对。',
    file: 'bad-args.ts', provides: ['model', 'tools', 'getWeather'], exports: ['main', 'runAgent'],
    starter: `// 已提供：model()、tools、getWeather()

function handleCall(call: any) {
  const args = JSON.parse(call.arguments);
  // TODO：模型给的参数不一定对，这里直接用会出错
  const result = getWeather(args);
  return { type: "function_call_output", call_id: call.call_id, output: JSON.stringify(result) };
}

async function runAgent(question: string) {
  const input: any[] = [{ role: "user", content: question }];

  // 第一轮
  let response = await model({ input, tools });
  let call = response.output.find((item) => item.type === "function_call");
  if (!call) return response.output_text;
  input.push(call, handleCall(call));

  // 第二轮：模型可能还要再调一次工具
  response = await model({ input, tools });
  call = response.output.find((item) => item.type === "function_call");
  if (!call) return response.output_text;
  input.push(call, handleCall(call));

  response = await model({ input, tools });
  return response.output_text;
}

async function main() {
  console.log(await runAgent("帝都今天冷不冷？"));
}
`,
    practice: `// 已提供：model()、tools、getWeather()

function handleCall(call: any) {
  const args = JSON.parse(call.arguments);
  // 先检查参数，不对就把错误作为工具结果交回模型
@@  if (typeof args.city !== "string" || args.city === "") {
@@    const error = { error: "参数错误：需要字符串参数 city" };
  // 错误结果的格式和正常结果一样
@?    return { type: "function_call_output", call_id: call.call_id, output: JSON.stringify(error) };
@@  }
  const result = getWeather(args);
  return { type: "function_call_output", call_id: call.call_id, output: JSON.stringify(result) };
}

async function runAgent(question: string) {
  const input: any[] = [{ role: "user", content: question }];

  // 第一轮
  let response = await model({ input, tools });
  let call = response.output.find((item) => item.type === "function_call");
  if (!call) return response.output_text;
  input.push(call, handleCall(call));

  // 第二轮：模型可能还要再调一次工具
  response = await model({ input, tools });
  call = response.output.find((item) => item.type === "function_call");
  if (!call) return response.output_text;
  input.push(call, handleCall(call));

  response = await model({ input, tools });
  return response.output_text;
}

async function main() {
  console.log(await runAgent("帝都今天冷不冷？"));
}
`,
    checks: [
      { label: '参数错误时没有崩', test: async (ctx) => {
        try { await ctx.exp.runAgent('帝都今天冷不冷？'); }
        catch (e) { expect(false, `runAgent 抛出了异常：${e.message}`); }
      }},
      { label: '把错误交回给了模型', test: async (ctx) => {
        await ctx.exp.runAgent('帝都今天冷不冷？');
        const input = ctx.trace().filter((s) => s.kind === 'model')[1]?.request.input || [];
        const out = Array.isArray(input) ? input.find((i) => i && i.type === 'function_call_output') : null;
        expect(out && String(out.output).includes('error'), `第一条工具结果是 ${out ? out.output : '无'}，里面应该有 error。`);
      }},
      { label: '模型改正参数后答出了北京的天气', test: async (ctx) => {
        const a = await ctx.exp.runAgent('帝都今天冷不冷？');
        expect(typeof a === 'string' && a.includes('北京') && a.includes('6°C'), `回答是：${a}`);
      }},
      { label: '参数正确时照常调用', test: async (ctx) => {
        const a = await ctx.exp.runAgent('杭州今天冷不冷？');
        expect(typeof a === 'string' && a.includes('18°C'), `回答是：${a}`);
      }},
    ],
    mistakes: [{ name: '错误时直接抛出', replace: ['    return { type: "function_call_output", call_id: call.call_id, output: JSON.stringify(error) };', '    throw new Error(error.error);'], fails: '参数错误时没有崩' }],
  },

  /* =============================== 第 2 章 =============================== */
  loop: {
    num: '2.1', chapter: CH2, title: '把两次请求改成循环',
    goal: '不管模型要调几次工具，runAgent 都能拿到最终回答。',
    body: [
      '问"杭州现在适合跑步吗？"时，模型要先查天气、再查空气，最后才回答。起点代码只处理一轮工具调用，第二次请求时模型还在要工具，回答是空的。',
      '1.6 的办法是把处理再写一遍，但没人知道模型要调几次。',
    ],
    task: ['用 <code>while (true)</code> 循环：请求模型；没有工具调用就返回文字；有就全部执行，放回 input，再请求一次。'],
    api: [['tools', '两个工具说明。'], ['runTool(call)', '调用工具并包装成 function_call_output。']],
    hints: ['退出循环的条件只有一个：这次回复里没有工具调用。', '循环里的内容和起点代码那一轮差不多，只是不再在最后单独请求一次。'],
    after: '这个循环就是 Agent 的骨架：模型决定下一步，程序执行，再把结果交回去，直到模型给出回答。这一章剩下的课都在给它加保护。',
    tryNext: '问"上海现在适合跑步吗？"，对比一下结论。',
    file: 'loop.ts', provides: ['model', 'tools', 'runTool'], exports: ['main', 'runAgent'],
    starter: `// 已提供：model()、tools、runTool()

async function runAgent(question: string) {
  const input: any[] = [{ role: "user", content: question }];

  // TODO：只处理了一轮工具调用
  const response = await model({ input, tools });
  const calls = response.output.filter((item) => item.type === "function_call");
  for (const call of calls) {
    input.push(call, runTool(call));
  }
  const final = await model({ input, tools });
  return final.output_text;
}

async function main() {
  const answer = await runAgent("杭州现在适合跑步吗？");
  console.log(answer || "（回答是空的）");
}
`,
    practice: `// 已提供：model()、tools、runTool()

async function runAgent(question: string) {
  const input: any[] = [{ role: "user", content: question }];

  // 一直循环，模型不再请求工具时就是最终回答
@@  while (true) {
@@    const response = await model({ input, tools });
@@    const calls = response.output.filter((item) => item.type === "function_call");
    // 没有工具调用：返回文字
@?    if (calls.length === 0) return response.output_text;
@@    for (const call of calls) {
@@      input.push(call, runTool(call));
@@    }
@@  }
}

async function main() {
  const answer = await runAgent("杭州现在适合跑步吗？");
  console.log(answer || "（回答是空的）");
}
`,
    checks: [
      { label: '查完天气和空气才回答', test: async (ctx) => {
        const a = await ctx.exp.runAgent('杭州现在适合跑步吗？');
        expect(typeof a === 'string' && a.includes('18°C') && a.includes('42'), `回答是"${a}"，应该同时有温度和空气质量。`);
      }},
      { label: '请求了 3 次模型', test: async (ctx) => {
        await ctx.exp.runAgent('杭州现在适合跑步吗？');
        const n = ctx.calls();
        expect(n === 3, `请求了 ${n} 次。查天气、查空气、回答，一共 3 次。`);
      }},
      { label: '不需要工具的问题只请求 1 次', test: async (ctx) => {
        const a = await ctx.exp.runAgent('你好');
        expect(ctx.calls() === 1 && typeof a === 'string' && a.length > 0, `请求了 ${ctx.calls()} 次，回答是：${a}`);
      }},
    ],
    mistakes: [{ name: '没有退出条件', replace: ['    if (calls.length === 0) return response.output_text;\n', ''], fails: '查完天气和空气才回答' }],
  },

  'max-steps': {
    num: '2.2', chapter: CH2, title: '给循环装刹车',
    goal: '无论模型怎么回复，runAgent 都要在有限步数内返回。',
    body: [
      '上一课的循环只在模型不再请求工具时退出。模型要是一直要调工具，循环就一直转，每转一圈都是一次要付费的请求。',
      '起点代码问了一个会让模型停不下来的问题。真实环境里没人帮你停，这个原型的平台会在第 12 次请求后强行中止。',
    ],
    predict: { q: '运行前先猜：这次会请求模型几次？', options: ['1 次', '5 次', '停不下来'], answer: 2, reveal: '停不下来，直到平台在第 12 次请求后把它中止。' },
    task: [
      '给 <code>runAgent</code> 加第二个参数 <code>maxSteps</code>，默认 5。',
      '请求次数到了 <code>maxSteps</code> 还没有最终回答时，返回一句包含"步数上限"的说明，不要抛错。',
    ],
    api: [['tools', '两个工具说明。'], ['runTool(call)', '调用工具并包装成 function_call_output。']],
    hints: ['把 <code>while (true)</code> 换成 <code>for (let step = 0; step &lt; maxSteps; step++)</code>。', '循环自己结束了，就说明步数用完了，在循环后面 return。'],
    after: '步数上限是最便宜的一道保险。真实的 Agent 通常还会限制总时长、Token 总量和单个工具的调用次数，2.5 课处理超时。',
    tryNext: '用 maxSteps = 1 问一个普通问题，看看上限太小会怎样。',
    file: 'max-steps.ts', provides: ['model', 'tools', 'runTool'], exports: ['main', 'runAgent'],
    starter: `// 已提供：model()、tools、runTool()

async function runAgent(question: string) {
  const input: any[] = [{ role: "user", content: question }];

  // TODO：只要模型还在请求工具，这个循环就不会停
  while (true) {
    const response = await model({ input, tools });
    const calls = response.output.filter((item) => item.type === "function_call");
    if (calls.length === 0) return response.output_text;
    for (const call of calls) {
      input.push(call, runTool(call));
    }
  }
}

async function main() {
  console.log(await runAgent("把所有省会城市的天气都查一遍"));
}
`,
    practice: `// 已提供：model()、tools、runTool()

// 加一个参数：最多请求几次模型
@@async function runAgent(question: string, maxSteps = 5) {
  const input: any[] = [{ role: "user", content: question }];

  // 每转一圈算一步，到了上限就退出循环
@@  for (let step = 0; step < maxSteps; step++) {
    const response = await model({ input, tools });
    const calls = response.output.filter((item) => item.type === "function_call");
    if (calls.length === 0) return response.output_text;
    for (const call of calls) {
      input.push(call, runTool(call));
    }
  }
  // 走到这里说明步数用完了：返回一句包含"步数上限"的说明
@?  return "已达到步数上限（" + maxSteps + " 步）";
}

async function main() {
  console.log(await runAgent("把所有省会城市的天气都查一遍"));
}
`,
    checks: [
      { label: '普通问题照常回答', test: async (ctx) => {
        const a = await ctx.exp.runAgent('杭州今天天气怎么样？');
        expect(typeof a === 'string' && a.includes('18°C'), `回答是：${a}`);
      }},
      { label: '停不下来的问题，最多请求 5 次模型', test: async (ctx) => {
        try { await ctx.exp.runAgent('把所有省会城市的天气都查一遍'); }
        catch (e) { expect(false, `runAgent 抛出了错误：${e.message}`); }
        expect(ctx.calls() <= 5, `请求了 ${ctx.calls()} 次模型。`);
      }},
      { label: '返回值说明了停下的原因', test: async (ctx) => {
        const a = await ctx.exp.runAgent('把所有省会城市的天气都查一遍');
        expect(typeof a === 'string' && a.includes('步数上限'), `返回值是：${a}`);
      }},
      { label: 'maxSteps 可以由调用方调整', test: async (ctx) => {
        await ctx.exp.runAgent('把所有省会城市的天气都查一遍', 3);
        expect(ctx.calls() === 3, `传入 maxSteps = 3 时请求了 ${ctx.calls()} 次模型。`);
      }},
    ],
    mistakes: [{ name: '上限写死', replace: ['step < maxSteps', 'step < 5'], fails: 'maxSteps 可以由调用方调整' }],
  },

  steps: {
    num: '2.3', chapter: CH2, title: '记下每一步的轨迹',
    goal: '让 runAgent 同时返回回答和每一步的记录。',
    body: [
      '结果区的"轨迹"是平台替你记的。真实项目里没有这个面板，排查 Agent 为什么答错，要靠程序自己记下每一步：模型回了什么，调了哪个工具，拿回什么。',
    ],
    task: [
      '新建 <code>steps</code> 数组。',
      '每次模型回复后记一条 <code>{ type: "model", calls: 工具调用数 }</code>；每次工具执行后记一条 <code>{ type: "tool", name, output }</code>。',
      '返回 <code>{ answer, steps }</code>，步数用完时也要带上 steps。',
    ],
    api: [['tools', '两个工具说明。'], ['runTool(call)', '返回值的 output 字段是工具结果的 JSON 字符串。']],
    hints: ['steps 在循环外面声明，循环里往里 push。', '有两个 return，都要带上 steps。'],
    after: '这份记录就是一条最简单的执行轨迹。第 7 章写评测时会直接检查它：调用了哪些工具、调了几次。',
    tryNext: '在 model 步骤里也记下 response.output_text，看看每一步模型说了什么。',
    file: 'steps.ts', provides: ['model', 'tools', 'runTool'], exports: ['main', 'runAgent'],
    starter: `// 已提供：model()、tools、runTool()

async function runAgent(question: string, maxSteps = 5) {
  const input: any[] = [{ role: "user", content: question }];
  // TODO：执行过程没有留下任何记录

  for (let step = 0; step < maxSteps; step++) {
    const response = await model({ input, tools });
    const calls = response.output.filter((item) => item.type === "function_call");
    if (calls.length === 0) return { answer: response.output_text };

    for (const call of calls) {
      const output = runTool(call);
      input.push(call, output);
    }
  }
  return { answer: "已达到步数上限" };
}

async function main() {
  const { answer, steps } = await runAgent("杭州现在适合跑步吗？");
  console.log(answer);
  console.log(steps);
}
`,
    practice: `// 已提供：model()、tools、runTool()

async function runAgent(question: string, maxSteps = 5) {
  const input: any[] = [{ role: "user", content: question }];
  // 每一步都记下来
@@  const steps: any[] = [];

  for (let step = 0; step < maxSteps; step++) {
    const response = await model({ input, tools });
    const calls = response.output.filter((item) => item.type === "function_call");
@@    steps.push({ type: "model", calls: calls.length });
    // 回答时把 steps 一起返回
@?    if (calls.length === 0) return { answer: response.output_text, steps };

    for (const call of calls) {
      const output = runTool(call);
      input.push(call, output);
@@      steps.push({ type: "tool", name: call.name, output: output.output });
    }
  }
  // 步数用完时也带上 steps
@?  return { answer: "已达到步数上限", steps };
}

async function main() {
  const { answer, steps } = await runAgent("杭州现在适合跑步吗？");
  console.log(answer);
  console.log(steps);
}
`,
    checks: [
      { label: '返回了 answer 和 steps', test: async (ctx) => {
        const r = await ctx.exp.runAgent('杭州现在适合跑步吗？');
        expect(r && typeof r.answer === 'string' && Array.isArray(r.steps), `返回的是 ${JSON.stringify(r)}。`);
      }},
      { label: '步骤的顺序和类型对', test: async (ctx) => {
        const r = await ctx.exp.runAgent('杭州现在适合跑步吗？');
        const types = (r.steps || []).map((s) => s.type).join(',');
        expect(types === 'model,tool,model,tool,model', `steps 的类型依次是 ${types || '空'}，应该是 model,tool,model,tool,model。`);
      }},
      { label: '工具步骤记下了名字和结果', test: async (ctx) => {
        const r = await ctx.exp.runAgent('杭州现在适合跑步吗？');
        const tools = (r.steps || []).filter((s) => s.type === 'tool');
        expect(tools.map((s) => s.name).join(',') === 'get_weather,get_air_quality', `工具名依次是 ${tools.map((s) => s.name).join(',')}。`);
        expect(tools.every((s) => typeof s.output === 'string' && s.output.includes('city')), '工具步骤的 output 应该是工具结果的 JSON 字符串。');
      }},
      { label: '步数用完时也带上 steps', test: async (ctx) => {
        const r = await ctx.exp.runAgent('把所有省会城市的天气都查一遍', 3);
        expect(r && Array.isArray(r.steps) && r.steps.length === 6, `返回的 steps 有 ${r && r.steps ? r.steps.length : 0} 条，应该是 6 条。`);
      }},
    ],
    mistakes: [{ name: '步数用完时丢了 steps', replace: ['return { answer: "已达到步数上限", steps };', 'return { answer: "已达到步数上限" };'], fails: '步数用完时也带上 steps' }],
  },

  'tool-error': {
    num: '2.4', chapter: CH2, title: '工具抛异常时循环不能崩',
    goal: '工具出错时，runAgent 照样给出回答，并说明哪部分没查到。',
    body: [
      '工具会出错：网络断了、服务挂了、参数超出范围。西安的空气质量服务暂时不可用，getAirQuality 抛出异常，整个 runAgent 跟着崩了。',
    ],
    task: [
      '用 try/catch 包住 runTool。',
      '出错时，照样放进调用和一条 function_call_output，output 是 <code>{ error: 错误信息 }</code> 的 JSON，让模型知道这个工具失败了。',
    ],
    api: [['tools', '两个工具说明。'], ['runTool(call)', '工具抛出的异常会原样抛出来。']],
    hints: ['catch 里拿到的 err.message 就是错误信息。', '出错时的 function_call_output 和正常时格式一样，只是 output 换成错误。'],
    after: '把错误交回模型，用户至少拿到了能查到的那部分。要不要重试、怎么重试，第 5 章再讲。',
    tryNext: '把 catch 里交回的错误换成空对象 {}，看看模型的回答有什么不同。',
    file: 'tool-error.ts', provides: ['model', 'tools', 'runTool'], exports: ['main', 'runAgent'],
    starter: `// 已提供：model()、tools、runTool()

async function runAgent(question: string, maxSteps = 5) {
  const input: any[] = [{ role: "user", content: question }];

  for (let step = 0; step < maxSteps; step++) {
    const response = await model({ input, tools });
    const calls = response.output.filter((item) => item.type === "function_call");
    if (calls.length === 0) return response.output_text;

    for (const call of calls) {
      // TODO：工具一抛异常，整个循环就崩了
      input.push(call, runTool(call));
    }
  }
  return "已达到步数上限";
}

async function main() {
  console.log(await runAgent("西安现在适合跑步吗？"));
}
`,
    practice: `// 已提供：model()、tools、runTool()

async function runAgent(question: string, maxSteps = 5) {
  const input: any[] = [{ role: "user", content: question }];

  for (let step = 0; step < maxSteps; step++) {
    const response = await model({ input, tools });
    const calls = response.output.filter((item) => item.type === "function_call");
    if (calls.length === 0) return response.output_text;

    for (const call of calls) {
      // 工具出错也要给模型一个结果，循环才能继续
@@      try {
@@        input.push(call, runTool(call));
@@      } catch (err: any) {
@@        const output = JSON.stringify({ error: err.message });
        // 把调用和这条错误结果放进 input
@?        input.push(call, { type: "function_call_output", call_id: call.call_id, output });
@@      }
    }
  }
  return "已达到步数上限";
}

async function main() {
  console.log(await runAgent("西安现在适合跑步吗？"));
}
`,
    checks: [
      { label: '工具出错时没有崩', test: async (ctx) => {
        try { await ctx.exp.runAgent('西安现在适合跑步吗？'); }
        catch (e) { expect(false, `runAgent 抛出了异常：${e.message}`); }
      }},
      { label: '错误信息交回给了模型', test: async (ctx) => {
        await ctx.exp.runAgent('西安现在适合跑步吗？');
        const reqs = ctx.trace().filter((s) => s.kind === 'model');
        const input = reqs[reqs.length - 1]?.request.input || [];
        const outs = Array.isArray(input) ? input.filter((i) => i && i.type === 'function_call_output') : [];
        expect(outs.some((o) => String(o.output).includes('暂时不可用')), '交回模型的工具结果里没有"空气质量服务暂时不可用"。');
      }},
      { label: '回答里有能查到的部分', test: async (ctx) => {
        const a = await ctx.exp.runAgent('西安现在适合跑步吗？');
        expect(typeof a === 'string' && a.includes('8°C') && a.includes('查不到'), `回答是：${a}`);
      }},
      { label: '工具正常时不受影响', test: async (ctx) => {
        const a = await ctx.exp.runAgent('杭州现在适合跑步吗？');
        expect(typeof a === 'string' && a.includes('42'), `回答是：${a}`);
      }},
    ],
    mistakes: [{ name: '出错时只放了调用', replace: ['        input.push(call, { type: "function_call_output", call_id: call.call_id, output });', '        input.push(call);'], fails: '工具出错时没有崩' }],
  },

  timeout: {
    num: '2.5', chapter: CH2, title: '超时与主动停止',
    goal: '模型迟迟不回复时，runAgent 在 1 秒后放弃，返回一句说明。',
    body: [
      '模型服务偶尔会很慢。起点代码问了一个会让模拟模型一直不回复的问题，运行会卡到平台的 3 秒上限。',
      '<code>model()</code> 和 OpenAI SDK 一样，第二个参数可以传 <code>{ signal }</code>。signal 被触发时，请求立刻以 AbortError 结束。',
    ],
    task: [
      '用 AbortController 和 setTimeout，在 <code>timeoutMs</code> 后调用 <code>abort()</code>。',
      '请求模型时传入 <code>{ signal: controller.signal }</code>。',
      '捕获 AbortError，返回包含"超时"的说明；结束时用 clearTimeout 清掉计时器。',
    ],
    api: [['model(request, { signal })', 'signal 触发时，请求以 name 为 "AbortError" 的错误结束。'], ['tools / runTool(call)', '同前几课。']],
    hints: ['<code>const controller = new AbortController()</code>，<code>controller.abort()</code> 触发取消。', '把整个循环放进 try，catch 里判断 <code>err.name === "AbortError"</code>。'],
    after: '超时要包住整次运行，不能只管某一次请求：Agent 可能连着请求好几次，每次都不算慢，加起来却很久。用户点"停止"时调用的也是同一个 abort()。',
    tryNext: '把 timeoutMs 改成 50，问一个普通问题，看看会怎样。',
    file: 'timeout.ts', provides: ['model', 'tools', 'runTool'], exports: ['main', 'runAgent'],
    starter: `// 已提供：model()、tools、runTool()

async function runAgent(question: string, timeoutMs = 1000) {
  const input: any[] = [{ role: "user", content: question }];

  // TODO：请求没有时间限制，模型不回复就一直等
  for (let step = 0; step < 5; step++) {
    const response = await model({ input, tools });
    const calls = response.output.filter((item) => item.type === "function_call");
    if (calls.length === 0) return response.output_text;
    for (const call of calls) input.push(call, runTool(call));
  }
  return "已达到步数上限";
}

async function main() {
  console.log(await runAgent("帮我详细分析一下全国的天气"));
}
`,
    practice: `// 已提供：model()、tools、runTool()

async function runAgent(question: string, timeoutMs = 1000) {
  const input: any[] = [{ role: "user", content: question }];
  // 到时间就触发 abort，带着这个 signal 的请求都会结束
@@  const controller = new AbortController();
@@  const timer = setTimeout(() => controller.abort(), timeoutMs);

@@  try {
    for (let step = 0; step < 5; step++) {
@@      const response = await model({ input, tools }, { signal: controller.signal });
      const calls = response.output.filter((item) => item.type === "function_call");
      if (calls.length === 0) return response.output_text;
      for (const call of calls) input.push(call, runTool(call));
    }
    return "已达到步数上限";
@@  } catch (err: any) {
    // 是超时就返回说明，别的错误继续抛出
@?    if (err.name === "AbortError") return "超时：模型 " + timeoutMs + " 毫秒内没有回复";
@@    throw err;
@@  } finally {
@@    clearTimeout(timer);
@@  }
}

async function main() {
  console.log(await runAgent("帮我详细分析一下全国的天气"));
}
`,
    checks: [
      { label: '请求时传了 signal', test: async (ctx) => {
        await ctx.exp.runAgent('杭州今天天气怎么样？');
        const m = ctx.trace().filter((s) => s.kind === 'model');
        expect(m.length > 0 && m.every((s) => s.signal), '调用 model 时第二个参数没有传 { signal }。');
      }},
      { label: '慢的时候 1 秒左右放弃', test: async (ctx) => {
        const t0 = Date.now();
        let a;
        try { a = await ctx.exp.runAgent('帮我详细分析一下全国的天气'); }
        catch (e) { expect(false, `runAgent 抛出了 ${e.name}：${e.message}。超时要返回一句说明。`); }
        const ms = Date.now() - t0;
        expect(ms < 1600, `用了 ${ms} 毫秒才返回。`);
        expect(typeof a === 'string' && a.includes('超时'), `返回值是：${a}`);
      }},
      { label: '可以由调用方调整时长', test: async (ctx) => {
        const t0 = Date.now();
        await ctx.exp.runAgent('帮我详细分析一下全国的天气', 300);
        const ms = Date.now() - t0;
        expect(ms < 800, `timeoutMs = 300 时用了 ${ms} 毫秒。`);
      }},
      { label: '不慢的时候照常回答', test: async (ctx) => {
        const a = await ctx.exp.runAgent('杭州今天天气怎么样？');
        expect(typeof a === 'string' && a.includes('18°C'), `回答是：${a}`);
      }},
    ],
    mistakes: [{ name: '没传 signal', replace: ['model({ input, tools }, { signal: controller.signal })', 'model({ input, tools })'], fails: '请求时传了 signal' }],
  },

  'mini-agent': {
    num: '2.6', chapter: CH2, title: '综合：拼出最小 Agent',
    goal: '不看灰色提示，写出完整的 runAgent：循环、步数上限、工具出错兜底、记录轨迹。',
    body: [
      '这一课把本章的几块拼在一起。编辑器里只有函数骨架和注释，没有灰色提示，要写的行留成了空白。',
      '卡住了可以回看 2.1～2.4，或者展开提示。',
    ],
    task: [
      '循环请求模型，直到没有工具调用；最多 <code>maxSteps</code> 次，用完返回包含"步数上限"的说明。',
      '工具出错时，把 <code>{ error }</code> 交回模型。',
      '返回 <code>{ answer, steps }</code>，steps 的格式和 2.3 相同。',
    ],
    api: [['tools', '两个工具说明。'], ['runTool(call)', '调用工具并包装成 function_call_output，工具的异常会原样抛出。']],
    hints: ['骨架就是 2.2 的 for 循环。', '工具那一段参考 2.4 的 try/catch，再加上 2.3 的 steps.push。', '两个 return 都要带上 steps。'],
    after: '这二十来行就是一个能用的最小 Agent。后面几章都在它上面加东西：管理上下文、校验输出、重试、守住安全边界、写评测。',
    tryNext: '问"杭州和北京哪个更冷？"，看看 steps 里一次回复带两个工具调用是什么样子。',
    file: 'mini-agent.ts', provides: ['model', 'tools', 'runTool'], exports: ['main', 'runAgent'],
    starter: `// 已提供：model()、tools、runTool()

async function runAgent(question: string, maxSteps = 5) {
  // TODO：按注释写出完整的 Agent 循环
  return { answer: "还没写", steps: [] };
}

async function main() {
  const { answer, steps } = await runAgent("西安现在适合跑步吗？");
  console.log(answer);
  console.log(steps.length + " 步");
}
`,
    practice: `// 已提供：model()、tools、runTool()

async function runAgent(question: string, maxSteps = 5) {
  // 1. 准备 input 和 steps
@?  const input: any[] = [{ role: "user", content: question }];
@?  const steps: any[] = [];
  // 2. 最多循环 maxSteps 次
@?  for (let step = 0; step < maxSteps; step++) {
    // 3. 请求模型，记一条 model 步骤；没有工具调用就返回回答
@?    const response = await model({ input, tools });
@?    const calls = response.output.filter((item) => item.type === "function_call");
@?    steps.push({ type: "model", calls: calls.length });
@?    if (calls.length === 0) return { answer: response.output_text, steps };
    // 4. 执行每个工具调用，出错时交回 { error }，记一条 tool 步骤
@?    for (const call of calls) {
@?      let output;
@?      try {
@?        output = runTool(call);
@?      } catch (err: any) {
@?        output = { type: "function_call_output", call_id: call.call_id, output: JSON.stringify({ error: err.message }) };
@?      }
@?      input.push(call, output);
@?      steps.push({ type: "tool", name: call.name, output: output.output });
@?    }
@?  }
  // 5. 步数用完
@?  return { answer: "已达到步数上限（" + maxSteps + " 步）", steps };
}

async function main() {
  const { answer, steps } = await runAgent("西安现在适合跑步吗？");
  console.log(answer);
  console.log(steps.length + " 步");
}
`,
    checks: [
      { label: '普通问题能回答', test: async (ctx) => {
        const r = await ctx.exp.runAgent('杭州今天天气怎么样？');
        expect(r && typeof r.answer === 'string' && r.answer.includes('18°C'), `返回的是 ${JSON.stringify(r)}。`);
      }},
      { label: '多次工具调用后回答，steps 顺序正确', test: async (ctx) => {
        const r = await ctx.exp.runAgent('杭州现在适合跑步吗？');
        const types = (r && r.steps || []).map((s) => s.type).join(',');
        expect(r.answer.includes('42') && types === 'model,tool,model,tool,model', `回答"${r.answer}"，steps 类型依次是 ${types}。`);
      }},
      { label: '工具出错时不崩，错误交回模型', test: async (ctx) => {
        let r;
        try { r = await ctx.exp.runAgent('西安现在适合跑步吗？'); }
        catch (e) { expect(false, `runAgent 抛出了异常：${e.message}`); }
        expect(r.answer.includes('查不到'), `回答是：${r.answer}`);
        expect(r.steps.some((s) => s.type === 'tool' && String(s.output).includes('error')), 'steps 里没有记下出错的那次工具调用。');
      }},
      { label: '停不下来时在 maxSteps 次后返回', test: async (ctx) => {
        const r = await ctx.exp.runAgent('把所有省会城市的天气都查一遍', 4);
        expect(ctx.calls() === 4 && r.answer.includes('步数上限'), `请求了 ${ctx.calls()} 次，返回"${r && r.answer}"。`);
      }},
    ],
    mistakes: [{ name: '没有 try/catch', replace: ['      try {\n        output = runTool(call);\n      } catch (err: any) {\n        output = { type: "function_call_output", call_id: call.call_id, output: JSON.stringify({ error: err.message }) };\n      }', '      output = runTool(call);'], fails: '工具出错时不崩，错误交回模型' }],
  },
};

/* ---------------- 练习代码格式 ---------------- */
const GHOST = '@@', FREE = '@?';
function parsePractice(src) {
  const text = [], ghosts = [];
  for (const line of src.split('\n')) {
    if (line.startsWith(GHOST) || line.startsWith(FREE)) {
      const t = line.slice(2);
      ghosts.push({ t, free: line.startsWith(FREE) });
      text.push(t.match(/^\s*/)[0]);
    } else { ghosts.push(null); text.push(line); }
  }
  return { text: text.join('\n'), ghosts };
}
const solutionOf = (l) => l.practice.split('\n').map((x) => x.startsWith(GHOST) || x.startsWith(FREE) ? x.slice(2) : x).join('\n');
const ORDER = CURRICULUM.flatMap((ch) => ch.lessons.filter((x) => x[2] && LESSONS[x[2]]).map((x) => x[2]));
