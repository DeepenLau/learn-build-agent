/* eslint-disable @typescript-eslint/no-explicit-any -- 检查读取的是沙箱返回的松散数据 */
import type { LessonData } from '../types';

// 第 1 章课时。practice 里 @@ 开头是灰色占位行，@? 开头是按注释自己写的空白行；去掉标记就是参考实现。
// checks 会被序列化后送进沙箱执行，函数体里只能使用 ctx。
const CH1 = '第 1 章 · 让模型请求工具';

export const chapter1: Record<string, LessonData> = {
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
    api: [['client.responses.create({ model, input, tools })', 'tools 是工具说明的数组。模型想用工具时，output 里会有 type 为 function_call 的项。']],
    hints: ['parameters 本身是一个 JSON Schema：<code>type: "object"</code>，参数写在 properties 里。', '必填参数列在 <code>required</code> 数组里。'],
    after: '模型只是返回了"请调用 get_weather，参数是 { city: 杭州 }"，并没有真的去查，工具一直在你的程序里。description 写得越清楚，模型越知道什么时候该用它。',
    tryNext: '把 description 改成空字符串再运行，看看模型怎么说。',
    file: 'tool-schema.ts', provides: [], exports: ['main', 'runAgent'],
    starter: `import OpenAI from "openai";

const client = new OpenAI();

async function runAgent(question: string) {
  // TODO：模型没有可用的工具，只能说查不到
  const response = await client.responses.create({ model: "gpt-4.1-mini", input: question });
  return response.output;
}

async function main() {
  const output = await runAgent("杭州现在多少度？");
  console.log(output);
}
`,
    practice: `import OpenAI from "openai";

const client = new OpenAI();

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
@@  const response = await client.responses.create({ model: "gpt-4.1-mini", input: question, tools });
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
        ctx.expect(Array.isArray(req.tools) && req.tools.some((t: any) => t && t.name === 'get_weather'), '请求里没有名为 get_weather 的工具。');
      }},
      { label: '工具有描述，参数 city 是必填的字符串', test: async (ctx) => {
        await ctx.exp.runAgent('杭州现在多少度？');
        const t = (ctx.trace().filter((s) => s.kind === 'model')[0]?.request.tools || []).find((x: any) => x && x.name === 'get_weather') || {};
        ctx.expect(typeof t.description === 'string' && t.description.trim() !== '', 'description 是空的，模型不知道这个工具是做什么的。');
        const city = t.parameters && t.parameters.properties && t.parameters.properties.city;
        ctx.expect(city && city.type === 'string', 'parameters.properties 里没有 type 为 string 的 city。');
        ctx.expect(Array.isArray(t.parameters.required) && t.parameters.required.includes('city'), 'required 里没有 city。');
      }},
      { label: '模型请求调用 get_weather 查杭州', test: async (ctx) => {
        const out = await ctx.exp.runAgent('杭州现在多少度？');
        const c = Array.isArray(out) ? out.find((o) => o.type === 'function_call') : null;
        ctx.expect(c && c.name === 'get_weather', `模型没有请求工具，它回答的是：${Array.isArray(out) ? out.map((o) => o.content ? o.content[0].text : '').join('') : out}`);
        ctx.expect(JSON.parse(c.arguments).city === '杭州', `参数是 ${c.arguments}。`);
      }},
      { label: '换个城市也对', test: async (ctx) => {
        const out = await ctx.exp.runAgent('北京现在多少度？');
        const c = Array.isArray(out) ? out.find((o) => o.type === 'function_call') : null;
        ctx.expect(c && JSON.parse(c.arguments).city === '北京', '问北京时，模型没有请求查北京。');
      }},
    ],
    mistakes: [{ name: '没传 tools', replace: ['client.responses.create({ model: "gpt-4.1-mini", input: question, tools })', 'client.responses.create({ model: "gpt-4.1-mini", input: question })'], fails: '请求里带了 get_weather 工具' }],
  },

  'read-call': {
    num: '1.2', chapter: CH1, title: '读出模型想调用的工具和参数',
    goal: '照模型的请求调用 getWeather，返回查到的数据。',
    body: [
      '上一课模型返回了一条 <code>function_call</code>。它在 <code>response.output</code> 里：<code>name</code> 是工具名，<code>arguments</code> 是参数。',
      'arguments 是一个 JSON 字符串，要先解析成对象。起点代码直接返回了 <code>output_text</code>。',
    ],
    predict: { q: '先猜一猜，起点代码运行后：会打印出什么？', options: ['杭州的天气', '一个空字符串', '报错'], answer: 1, reveal: '空字符串。模型这次没有说话，只发了一条工具调用，所以 output_text 是空的。' },
    task: [
      '在 output 里找到 type 为 <code>function_call</code> 的那一项。',
      '用 <code>JSON.parse</code> 解析 arguments，传给 <code>getWeather</code>，返回它的结果。',
    ],
    api: [
      ['client.responses.create({ model, input, tools })', '请求模型。'],
      ['tools', '上一课写好的工具说明。'],
      ['getWeather({ city })', '查询模拟天气，返回 { city, temp, condition, updatedAt }。'],
    ],
    hints: ['数组的 <code>find</code> 可以按条件找到第一项。', 'arguments 是字符串 <code>\'{"city":"杭州"}\'</code>，解析后才是对象。'],
    after: '工具已经真正执行了，但查到的数据还停在程序里，用户看到的是原始数据。下一课把它交回给模型。',
    tryNext: '打印 call.call_id，下一课会用到它。',
    file: 'read-call.ts', provides: ['getWeather', 'tools'], exports: ['main', 'runAgent'],
    starter: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：getWeather()，以及上一课写好的 tools

async function runAgent(question: string) {
  const response = await client.responses.create({ model: "gpt-4.1-mini", input: question, tools });
  // TODO：模型这次没有说话，只请求了工具
  return response.output_text;
}

async function main() {
  const result = await runAgent("杭州现在多少度？");
  console.log(result);
}
`,
    practice: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：getWeather()，以及上一课写好的 tools

async function runAgent(question: string) {
  const response = await client.responses.create({ model: "gpt-4.1-mini", input: question, tools });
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
        ctx.expect(t.length === 1, `getWeather 被调用了 ${t.length} 次。`);
        ctx.expect(t[0].args && t[0].args.city === '杭州', `参数是 ${JSON.stringify(t[0].args)}。`);
      }},
      { label: '返回了查到的天气数据', test: async (ctx) => {
        const r = await ctx.exp.runAgent('杭州现在多少度？');
        ctx.expect(r && typeof r === 'object' && r.temp === 18, `返回的是 ${JSON.stringify(r)}。`);
      }},
      { label: '换个城市也对', test: async (ctx) => {
        const r = await ctx.exp.runAgent('北京现在多少度？');
        ctx.expect(r && r.city === '北京' && r.temp === 6, `问北京时返回 ${JSON.stringify(r)}。`);
      }},
    ],
    mistakes: [{ name: '没解析 arguments', replace: ['return getWeather(args);', 'return getWeather(call.arguments);'], fails: '调用了 getWeather，参数是杭州' }],
  },

  'tool-result': {
    num: '1.3', chapter: CH1, title: '把工具结果交回模型',
    goal: '让 runAgent 返回一句人能读懂的回答，而不是一段 JSON。',
    body: [
      '上一课程序照模型的请求查到了天气，但数据停在了程序里，模型没看到。',
      '要让模型组织回答，得把两样东西放回 <code>input</code>：模型发出的那条调用，和对应的工具结果。点「运行起点代码」，看看用户最后拿到的是什么。',
    ],
    task: [
      '把模型返回的那条 <code>function_call</code> 原样追加到 <code>input</code>。',
      '再追加一条 <code>function_call_output</code>：<code>call_id</code> 和那条调用相同，<code>output</code> 是查询结果的 JSON 字符串。',
      '用新的 <code>input</code> 再请求一次模型，返回它的 <code>output_text</code>。',
    ],
    api: [
      ['client.responses.create({ model, input, tools })', '请求模型。'],
      ['getWeather({ city })', '查询模拟天气。'],
    ],
    hints: ['工具结果长这样：<code>{ type: "function_call_output", call_id, output }</code>。', 'output 要是字符串，用 <code>JSON.stringify(result)</code>。'],
    after: '模型和工具之间没有直接连接，是程序在中间传话：模型说要调哪个工具，程序去调，再把结果放回 input。这一来一回是 Agent 的基本单元。',
    tryNext: '删掉 input.push(call) 那一行再运行，看看模拟模型报什么错。',
    file: 'tool-result.ts', provides: ['getWeather'], exports: ['main', 'runAgent'],
    starter: `import OpenAI from "openai";

const client = new OpenAI();

const tools = [{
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
  const response = await client.responses.create({ model: "gpt-4.1-mini", input, tools });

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
    practice: `import OpenAI from "openai";

const client = new OpenAI();

const tools = [{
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
  const response = await client.responses.create({ model: "gpt-4.1-mini", input, tools });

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
@@  const final = await client.responses.create({ model: "gpt-4.1-mini", input, tools });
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
        ctx.expect(n === 2, n < 2 ? '只请求了 1 次模型。拿到工具结果后，要再请求一次。' : `请求了 ${n} 次模型，应该是 2 次。`);
      }},
      { label: '第二次请求里有工具结果，call_id 对得上', test: async (ctx) => {
        await ctx.exp.runAgent('杭州今天天气怎么样？');
        const reqs = ctx.trace().filter((s) => s.kind === 'model');
        const callId = reqs[0]?.response?.output?.find((o: any) => o.type === 'function_call')?.call_id;
        const input = reqs[1]?.request.input || [];
        const out = Array.isArray(input) ? input.find((i) => i && i.type === 'function_call_output') : null;
        ctx.expect(out, '第二次请求的 input 里没有 type 为 function_call_output 的项。');
        ctx.expect(out.call_id === callId, `call_id 是 "${out.call_id}"，模型那条调用的 call_id 是 "${callId}"。`);
      }},
      { label: '返回的是模型的回答', test: async (ctx) => {
        const a = await ctx.exp.runAgent('杭州今天天气怎么样？');
        ctx.expect(typeof a === 'string' && !a.trim().startsWith('{'), '返回值还是一段 JSON。要返回第二次请求的 output_text。');
        ctx.expect(a.includes('18°C'), `回答里没有查到的温度：${a}`);
      }},
      { label: '换一个城市也能答对', test: async (ctx) => {
        const a = await ctx.exp.runAgent('北京今天天气怎么样？');
        ctx.expect(typeof a === 'string' && a.includes('北京') && a.includes('6°C'), `问北京时，回答是"${a}"。是不是把城市写死了？`);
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
    file: 'dispatch.ts', provides: ['getWeather', 'getAirQuality', 'tools'], exports: ['main', 'runAgent', 'callTool'],
    starter: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：getWeather()、getAirQuality()，以及包含两个工具说明的 tools

function callTool(call: any) {
  const args = JSON.parse(call.arguments);
  // TODO：不管模型要哪个工具，都调用 getWeather
  return getWeather(args);
}

async function runAgent(question: string) {
  const input: any[] = [{ role: "user", content: question }];
  const response = await client.responses.create({ model: "gpt-4.1-mini", input, tools });
  const call = response.output.find((item) => item.type === "function_call");
  if (!call) return response.output_text;

  const result = callTool(call);
  input.push(call, { type: "function_call_output", call_id: call.call_id, output: JSON.stringify(result) });
  const final = await client.responses.create({ model: "gpt-4.1-mini", input, tools });
  return final.output_text;
}

async function main() {
  console.log(await runAgent("北京空气怎么样？"));
}
`,
    practice: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：getWeather()、getAirQuality()，以及包含两个工具说明的 tools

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
  const response = await client.responses.create({ model: "gpt-4.1-mini", input, tools });
  const call = response.output.find((item) => item.type === "function_call");
  if (!call) return response.output_text;

  const result = callTool(call);
  input.push(call, { type: "function_call_output", call_id: call.call_id, output: JSON.stringify(result) });
  const final = await client.responses.create({ model: "gpt-4.1-mini", input, tools });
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
        ctx.expect(names.includes('getAirQuality'), `实际调用的工具：${names.join('、') || '无'}。`);
        ctx.expect(typeof a === 'string' && a.includes('128'), `回答是：${a}`);
      }},
      { label: '问天气还是调用 getWeather', test: async (ctx) => {
        const a = await ctx.exp.runAgent('杭州今天天气怎么样？');
        ctx.expect(typeof a === 'string' && a.includes('18°C'), `回答是：${a}`);
      }},
      { label: '没有的工具名返回错误', test: async (ctx) => {
        let r;
        try { r = ctx.exp.callTool({ type: 'function_call', name: 'get_time', arguments: '{}', call_id: 'c1' }); }
        catch (e) { ctx.expect(false, `callTool 抛出了异常：${(e as Error).message}。应该返回 { error }。`); }
        ctx.expect(r && typeof r.error === 'string' && r.error.includes('get_time'), `返回的是 ${JSON.stringify(r)}。`);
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
    predict: { q: '先猜一猜，起点代码运行后：模型会怎么回答？', options: ['北京更冷', '说只查到了杭州', '报错'], answer: 1, reveal: '它只拿到了杭州的数据，没法比较。' },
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
    file: 'parallel-calls.ts', provides: ['tools', 'runTool'], exports: ['main', 'runAgent'],
    starter: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：tools、runTool()

async function runAgent(question: string) {
  const input: any[] = [{ role: "user", content: question }];
  const response = await client.responses.create({ model: "gpt-4.1-mini", input, tools });

  // TODO：find 只拿到第一条工具调用
  const call = response.output.find((item) => item.type === "function_call");
  if (!call) return response.output_text;
  input.push(call, runTool(call));

  const final = await client.responses.create({ model: "gpt-4.1-mini", input, tools });
  return final.output_text;
}

async function main() {
  console.log(await runAgent("杭州和北京哪个更冷？"));
}
`,
    practice: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：tools、runTool()

async function runAgent(question: string) {
  const input: any[] = [{ role: "user", content: question }];
  const response = await client.responses.create({ model: "gpt-4.1-mini", input, tools });

  // 取出所有工具调用，一条都不能漏
@@  const calls = response.output.filter((item) => item.type === "function_call");
@@  if (calls.length === 0) return response.output_text;
@@  for (const call of calls) {
  // 每条调用后面跟着它的结果
@?    input.push(call, runTool(call));
@@  }

  const final = await client.responses.create({ model: "gpt-4.1-mini", input, tools });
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
        ctx.expect(outs.length === 2, `第二次请求里有 ${outs.length} 条工具结果，应该是 2 条。`);
      }},
      { label: '回答比较出了结果', test: async (ctx) => {
        const a = await ctx.exp.runAgent('杭州和北京哪个更冷？');
        ctx.expect(typeof a === 'string' && a.includes('北京更冷'), `回答是：${a}`);
      }},
      { label: '只问一个城市也正常', test: async (ctx) => {
        const a = await ctx.exp.runAgent('杭州今天天气怎么样？');
        ctx.expect(typeof a === 'string' && a.includes('18°C'), `回答是：${a}`);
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
    file: 'bad-args.ts', provides: ['tools', 'getWeather'], exports: ['main', 'runAgent'],
    starter: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：tools、getWeather()

function handleCall(call: any) {
  const args = JSON.parse(call.arguments);
  // TODO：模型给的参数不一定对，这里直接用会出错
  const result = getWeather(args);
  return { type: "function_call_output", call_id: call.call_id, output: JSON.stringify(result) };
}

async function runAgent(question: string) {
  const input: any[] = [{ role: "user", content: question }];

  // 第一轮
  let response = await client.responses.create({ model: "gpt-4.1-mini", input, tools });
  let call = response.output.find((item) => item.type === "function_call");
  if (!call) return response.output_text;
  input.push(call, handleCall(call));

  // 第二轮：模型可能还要再调一次工具
  response = await client.responses.create({ model: "gpt-4.1-mini", input, tools });
  call = response.output.find((item) => item.type === "function_call");
  if (!call) return response.output_text;
  input.push(call, handleCall(call));

  response = await client.responses.create({ model: "gpt-4.1-mini", input, tools });
  return response.output_text;
}

async function main() {
  console.log(await runAgent("帝都今天冷不冷？"));
}
`,
    practice: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：tools、getWeather()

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
  let response = await client.responses.create({ model: "gpt-4.1-mini", input, tools });
  let call = response.output.find((item) => item.type === "function_call");
  if (!call) return response.output_text;
  input.push(call, handleCall(call));

  // 第二轮：模型可能还要再调一次工具
  response = await client.responses.create({ model: "gpt-4.1-mini", input, tools });
  call = response.output.find((item) => item.type === "function_call");
  if (!call) return response.output_text;
  input.push(call, handleCall(call));

  response = await client.responses.create({ model: "gpt-4.1-mini", input, tools });
  return response.output_text;
}

async function main() {
  console.log(await runAgent("帝都今天冷不冷？"));
}
`,
    checks: [
      { label: '参数错误时没有崩', test: async (ctx) => {
        try { await ctx.exp.runAgent('帝都今天冷不冷？'); }
        catch (e) { ctx.expect(false, `runAgent 抛出了异常：${(e as Error).message}`); }
      }},
      { label: '把错误交回给了模型', test: async (ctx) => {
        await ctx.exp.runAgent('帝都今天冷不冷？');
        const input = ctx.trace().filter((s) => s.kind === 'model')[1]?.request.input || [];
        const out = Array.isArray(input) ? input.find((i) => i && i.type === 'function_call_output') : null;
        ctx.expect(out && String(out.output).includes('error'), `第一条工具结果是 ${out ? out.output : '无'}，里面应该有 error。`);
      }},
      { label: '模型改正参数后答出了北京的天气', test: async (ctx) => {
        const a = await ctx.exp.runAgent('帝都今天冷不冷？');
        ctx.expect(typeof a === 'string' && a.includes('北京') && a.includes('6°C'), `回答是：${a}`);
      }},
      { label: '参数正确时照常调用', test: async (ctx) => {
        const a = await ctx.exp.runAgent('杭州今天冷不冷？');
        ctx.expect(typeof a === 'string' && a.includes('18°C'), `回答是：${a}`);
      }},
    ],
    mistakes: [{ name: '错误时直接抛出', replace: ['    return { type: "function_call_output", call_id: call.call_id, output: JSON.stringify(error) };', '    throw new Error(error.error);'], fails: '参数错误时没有崩' }],
  },
};
