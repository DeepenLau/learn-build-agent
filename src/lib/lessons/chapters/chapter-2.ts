/* eslint-disable @typescript-eslint/no-explicit-any -- 检查读取的是沙箱返回的松散数据 */
import type { LessonData } from '../types';

// 第 2 章课时。practice 里 @@ 开头是灰色占位行，@? 开头是按注释自己写的空白行；去掉标记就是参考实现。
// checks 会被序列化后送进沙箱执行，函数体里只能使用 ctx。
const CH2 = '第 2 章 · Agent 循环';

export const chapter2: Record<string, LessonData> = {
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
    file: 'loop.ts', provides: ['tools', 'runTool'], exports: ['main', 'runAgent'],
    starter: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：tools、runTool()

async function runAgent(question: string) {
  const input: any[] = [{ role: "user", content: question }];

  // TODO：只处理了一轮工具调用
  const response = await client.responses.create({
    model: "gpt-4.1-mini",
    input,
    tools,
  });
  const calls = response.output.filter((item) => item.type === "function_call");
  for (const call of calls) {
    input.push(call, runTool(call));
  }
  const final = await client.responses.create({
    model: "gpt-4.1-mini",
    input,
    tools,
  });
  return final.output_text;
}

async function main() {
  const answer = await runAgent("杭州现在适合跑步吗？");
  console.log(answer || "（回答是空的）");
}
`,
    practice: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：tools、runTool()

async function runAgent(question: string) {
  const input: any[] = [{ role: "user", content: question }];

  // 一直循环，模型不再请求工具时就是最终回答
@@  while (true) {
@@    const response = await client.responses.create({
@@      model: "gpt-4.1-mini",
@@      input,
@@      tools,
@@    });
@@    const calls = response.output.filter(
@@      (item) => item.type === "function_call",
@@    );
    // 没有工具调用：返回文字
@@    if (calls.length === 0) return response.output_text;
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
        ctx.expect(typeof a === 'string' && a.includes('18°C') && a.includes('42'), `回答是"${a}"，应该同时有温度和空气质量。`);
      }},
      { label: '请求了 3 次模型', test: async (ctx) => {
        await ctx.exp.runAgent('杭州现在适合跑步吗？');
        const n = ctx.calls();
        ctx.expect(n === 3, `请求了 ${n} 次。查天气、查空气、回答，一共 3 次。`);
      }},
      { label: '不需要工具的问题只请求 1 次', test: async (ctx) => {
        const a = await ctx.exp.runAgent('你好');
        ctx.expect(ctx.calls() === 1 && typeof a === 'string' && a.length > 0, `请求了 ${ctx.calls()} 次，回答是：${a}`);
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
    predict: { q: '先猜一猜，起点代码运行后：这次会请求模型几次？', options: ['1 次', '5 次', '停不下来'], answer: 2, reveal: '停不下来，直到平台在第 12 次请求后把它中止。' },
    task: [
      '给 <code>runAgent</code> 加第二个参数 <code>maxSteps</code>，默认 5。',
      '请求次数到了 <code>maxSteps</code> 还没有最终回答时，返回一句包含"步数上限"的说明，不要抛错。',
    ],
    api: [['tools', '两个工具说明。'], ['runTool(call)', '调用工具并包装成 function_call_output。']],
    hints: ['把 <code>while (true)</code> 换成 <code>for (let step = 0; step &lt; maxSteps; step++)</code>。', '循环自己结束了，就说明步数用完了，在循环后面 return。'],
    after: '步数上限是最便宜的一道保险。真实的 Agent 通常还会限制总时长、Token 总量和单个工具的调用次数，2.5 课处理超时。',
    tryNext: '用 maxSteps = 1 问"北京今天天气怎么样？"，看看上限太小会怎样。',
    file: 'max-steps.ts', provides: ['tools', 'runTool'], exports: ['main', 'runAgent'],
    realCap: 10,
    starter: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：tools、runTool()

async function runAgent(question: string) {
  const input: any[] = [{ role: "user", content: question }];

  // TODO：只要模型还在请求工具，这个循环就不会停
  while (true) {
    const response = await client.responses.create({
      model: "gpt-4.1-mini",
      input,
      tools,
    });
    const calls = response.output.filter(
      (item) => item.type === "function_call",
    );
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
    practice: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：tools、runTool()

// 加一个参数：最多请求几次模型
@@async function runAgent(question: string, maxSteps = 5) {
  const input: any[] = [{ role: "user", content: question }];

  // 每转一圈算一步，到了上限就退出循环
@@  for (let step = 0; step < maxSteps; step++) {
    const response = await client.responses.create({
      model: "gpt-4.1-mini",
      input,
      tools,
    });
    const calls = response.output.filter(
      (item) => item.type === "function_call",
    );
    if (calls.length === 0) return response.output_text;
    for (const call of calls) {
      input.push(call, runTool(call));
    }
  }
  // 走到这里说明步数用完了：返回一句包含"步数上限"的说明
@@  return "已达到步数上限（" + maxSteps + " 步）";
}

async function main() {
  console.log(await runAgent("把所有省会城市的天气都查一遍"));
}
`,
    checks: [
      { label: '普通问题照常回答', test: async (ctx) => {
        const a = await ctx.exp.runAgent('杭州今天天气怎么样？');
        ctx.expect(typeof a === 'string' && a.includes('18°C'), `回答是：${a}`);
      }},
      { label: '停不下来的问题，最多请求 5 次模型', test: async (ctx) => {
        try { await ctx.exp.runAgent('把所有省会城市的天气都查一遍'); }
        catch (e) { ctx.expect(false, `runAgent 抛出了错误：${(e as Error).message}`); }
        ctx.expect(ctx.calls() <= 5, `请求了 ${ctx.calls()} 次模型。`);
      }},
      { label: '返回值说明了停下的原因', test: async (ctx) => {
        const a = await ctx.exp.runAgent('把所有省会城市的天气都查一遍');
        ctx.expect(typeof a === 'string' && a.includes('步数上限'), `返回值是：${a}`);
      }},
      { label: 'maxSteps 可以由调用方调整', test: async (ctx) => {
        await ctx.exp.runAgent('把所有省会城市的天气都查一遍', 3);
        ctx.expect(ctx.calls() === 3, `传入 maxSteps = 3 时请求了 ${ctx.calls()} 次模型。`);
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
    file: 'steps.ts', provides: ['tools', 'runTool'], exports: ['main', 'runAgent'],
    starter: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：tools、runTool()

async function runAgent(question: string, maxSteps = 5) {
  const input: any[] = [{ role: "user", content: question }];
  // TODO：执行过程没有留下任何记录

  for (let step = 0; step < maxSteps; step++) {
    const response = await client.responses.create({
      model: "gpt-4.1-mini",
      input,
      tools,
    });
    const calls = response.output.filter(
      (item) => item.type === "function_call",
    );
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
    practice: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：tools、runTool()

async function runAgent(question: string, maxSteps = 5) {
  const input: any[] = [{ role: "user", content: question }];
  // 每一步都记下来
@@  const steps: any[] = [];

  for (let step = 0; step < maxSteps; step++) {
    const response = await client.responses.create({
      model: "gpt-4.1-mini",
      input,
      tools,
    });
    const calls = response.output.filter(
      (item) => item.type === "function_call",
    );
@@    steps.push({ type: "model", calls: calls.length });
    // 回答时把 steps 一起返回
@@    if (calls.length === 0) return { answer: response.output_text, steps };

    for (const call of calls) {
      const output = runTool(call);
      input.push(call, output);
@@      steps.push({ type: "tool", name: call.name, output: output.output });
    }
  }
  // 步数用完时也带上 steps
@@  return { answer: "已达到步数上限", steps };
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
        ctx.expect(r && typeof r.answer === 'string' && Array.isArray(r.steps), `返回的是 ${JSON.stringify(r)}。`);
      }},
      { label: '步骤的顺序和类型对', test: async (ctx) => {
        const r = await ctx.exp.runAgent('杭州现在适合跑步吗？');
        const types = (r.steps || []).map((s: any) => s.type).join(',');
        ctx.expect(types === 'model,tool,model,tool,model', `steps 的类型依次是 ${types || '空'}，应该是 model,tool,model,tool,model。`);
      }},
      { label: '工具步骤记下了名字和结果', test: async (ctx) => {
        const r = await ctx.exp.runAgent('杭州现在适合跑步吗？');
        const tools = (r.steps || []).filter((s: any) => s.type === 'tool');
        ctx.expect(tools.map((s: any) => s.name).join(',') === 'get_weather,get_air_quality', `工具名依次是 ${tools.map((s: any) => s.name).join(',')}。`);
        ctx.expect(tools.every((s: any) => typeof s.output === 'string' && s.output.includes('city')), '工具步骤的 output 应该是工具结果的 JSON 字符串。');
      }},
      { label: '步数用完时也带上 steps', test: async (ctx) => {
        const r = await ctx.exp.runAgent('把所有省会城市的天气都查一遍', 3);
        ctx.expect(r && Array.isArray(r.steps) && r.steps.length === 6, `返回的 steps 有 ${r && r.steps ? r.steps.length : 0} 条，应该是 6 条。`);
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
    file: 'tool-error.ts', provides: ['tools', 'runTool'], exports: ['main', 'runAgent'],
    starter: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：tools、runTool()

async function runAgent(question: string, maxSteps = 5) {
  const input: any[] = [{ role: "user", content: question }];

  for (let step = 0; step < maxSteps; step++) {
    const response = await client.responses.create({
      model: "gpt-4.1-mini",
      input,
      tools,
    });
    const calls = response.output.filter(
      (item) => item.type === "function_call",
    );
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
    practice: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：tools、runTool()

async function runAgent(question: string, maxSteps = 5) {
  const input: any[] = [{ role: "user", content: question }];

  for (let step = 0; step < maxSteps; step++) {
    const response = await client.responses.create({
      model: "gpt-4.1-mini",
      input,
      tools,
    });
    const calls = response.output.filter(
      (item) => item.type === "function_call",
    );
    if (calls.length === 0) return response.output_text;

    for (const call of calls) {
      // 工具出错也要给模型一个结果，循环才能继续
@@      try {
@@        input.push(call, runTool(call));
@@      } catch (err: any) {
@@        const output = JSON.stringify({ error: err.message });
        // 把调用和这条错误结果放进 input
@@        input.push(call, {
@@          type: "function_call_output",
@@          call_id: call.call_id,
@@          output,
@@        });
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
        catch (e) { ctx.expect(false, `runAgent 抛出了异常：${(e as Error).message}`); }
      }},
      { label: '错误信息交回给了模型', test: async (ctx) => {
        await ctx.exp.runAgent('西安现在适合跑步吗？');
        const reqs = ctx.trace().filter((s) => s.kind === 'model');
        const input = reqs[reqs.length - 1]?.request.input || [];
        const outs = Array.isArray(input) ? input.filter((i) => i && i.type === 'function_call_output') : [];
        ctx.expect(outs.some((o) => String(o.output).includes('暂时不可用')), '交回模型的工具结果里没有"空气质量服务暂时不可用"。');
      }},
      { label: '回答里有能查到的部分', test: async (ctx) => {
        const a = await ctx.exp.runAgent('西安现在适合跑步吗？');
        ctx.expect(typeof a === 'string' && a.includes('8°C') && a.includes('查不到'), `回答是：${a}`);
      }},
      { label: '工具正常时不受影响', test: async (ctx) => {
        const a = await ctx.exp.runAgent('杭州现在适合跑步吗？');
        ctx.expect(typeof a === 'string' && a.includes('42'), `回答是：${a}`);
      }},
    ],
    mistakes: [{ name: '出错时只放了调用', replace: ['        input.push(call, {\n          type: "function_call_output",\n          call_id: call.call_id,\n          output,\n        });', '        input.push(call);'], fails: '工具出错时没有崩' }],
  },

  timeout: {
    num: '2.5', chapter: CH2, title: '超时与主动停止',
    goal: '模型迟迟不回复时，runAgent 在 1 秒后放弃，返回一句说明。',
    body: [
      '模型服务偶尔会很慢。起点代码问了一个会让模拟模型一直不回复的问题，运行起点代码会卡到平台的 3 秒上限。',
      '<code>client.responses.create()</code> 的第二个参数是请求选项，可以传 <code>{ signal }</code>。signal 被触发时，请求立刻以 AbortError 结束。',
    ],
    task: [
      '用 AbortController 和 setTimeout，在 <code>timeoutMs</code> 后调用 <code>abort()</code>。',
      '请求模型时传入 <code>{ signal: controller.signal }</code>。',
      '捕获 AbortError，返回包含"超时"的说明；结束时用 clearTimeout 清掉计时器。',
    ],
    api: [['client.responses.create(request, { signal })', 'signal 触发时，请求以 name 为 "AbortError" 的错误结束。'], ['tools / runTool(call)', '同前几课。']],
    hints: ['<code>const controller = new AbortController()</code>，<code>controller.abort()</code> 触发取消。', '把整个循环放进 try，catch 里判断 <code>err.name === "AbortError"</code>。'],
    after: '超时要包住整次运行，不能只管某一次请求：Agent 可能连着请求好几次，每次都不算慢，加起来却很久。用户点"停止"时调用的也是同一个 abort()。',
    tryNext: '把 timeoutMs 改成 50，问一个普通问题，看看会怎样。',
    file: 'timeout.ts', provides: ['tools', 'runTool'], exports: ['main', 'runAgent'],
    starter: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：tools、runTool()

async function runAgent(question: string, timeoutMs = 1000) {
  const input: any[] = [{ role: "user", content: question }];

  // TODO：请求没有时间限制，模型不回复就一直等
  for (let step = 0; step < 5; step++) {
    const response = await client.responses.create({
      model: "gpt-4.1-mini",
      input,
      tools,
    });
    const calls = response.output.filter(
      (item) => item.type === "function_call",
    );
    if (calls.length === 0) return response.output_text;
    for (const call of calls) input.push(call, runTool(call));
  }
  return "已达到步数上限";
}

async function main() {
  console.log(await runAgent("帮我详细分析一下全国的天气"));
}
`,
    practice: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：tools、runTool()

async function runAgent(question: string, timeoutMs = 1000) {
  const input: any[] = [{ role: "user", content: question }];
  // 到时间就触发 abort，带着这个 signal 的请求都会结束
@@  const controller = new AbortController();
@@  const timer = setTimeout(() => controller.abort(), timeoutMs);

@@  try {
    for (let step = 0; step < 5; step++) {
@@      const response = await client.responses.create(
@@        { model: "gpt-4.1-mini", input, tools },
@@        { signal: controller.signal },
@@      );
      const calls = response.output.filter(
        (item) => item.type === "function_call",
      );
      if (calls.length === 0) return response.output_text;
      for (const call of calls) input.push(call, runTool(call));
    }
    return "已达到步数上限";
@@  } catch (err: any) {
    // 是超时就返回说明，别的错误继续抛出
@@    if (err.name === "AbortError")
@@      return "超时：模型 " + timeoutMs + " 毫秒内没有回复";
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
        ctx.expect(m.length > 0 && m.every((s) => s.signal), '调用 model 时第二个参数没有传 { signal }。');
      }},
      { label: '慢的时候 1 秒左右放弃', test: async (ctx) => {
        const t0 = Date.now();
        let a;
        try { a = await ctx.exp.runAgent('帮我详细分析一下全国的天气'); }
        catch (e) { ctx.expect(false, `runAgent 抛出了 ${(e as Error).name}：${(e as Error).message}。超时要返回一句说明。`); }
        const ms = Date.now() - t0;
        ctx.expect(ms < 1600, `用了 ${ms} 毫秒才返回。`);
        ctx.expect(typeof a === 'string' && a.includes('超时'), `返回值是：${a}`);
      }},
      { label: '可以由调用方调整时长', test: async (ctx) => {
        const t0 = Date.now();
        await ctx.exp.runAgent('帮我详细分析一下全国的天气', 300);
        const ms = Date.now() - t0;
        ctx.expect(ms < 800, `timeoutMs = 300 时用了 ${ms} 毫秒。`);
      }},
      { label: '不慢的时候照常回答', test: async (ctx) => {
        const a = await ctx.exp.runAgent('杭州今天天气怎么样？');
        ctx.expect(typeof a === 'string' && a.includes('18°C'), `回答是：${a}`);
      }},
    ],
    mistakes: [{ name: '没传 signal', replace: ['      const response = await client.responses.create(\n        { model: "gpt-4.1-mini", input, tools },\n        { signal: controller.signal },\n      );', '      const response = await client.responses.create({\n        model: "gpt-4.1-mini",\n        input,\n        tools,\n      });'], fails: '请求时传了 signal' }],
  },

  'mini-agent': {
    num: '2.6', chapter: CH2, title: '综合：拼出最小 Agent',
    goal: '写出完整的 runAgent：循环、步数上限、工具出错兜底、记录轨迹。',
    body: [
      '这一课把本章的几块拼在一起，要写的行比前几课多。想检验自己，可以先点「隐藏灰色提示」，写不出来再打开。',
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
    file: 'mini-agent.ts', provides: ['tools', 'runTool'], exports: ['main', 'runAgent'],
    starter: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：tools、runTool()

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
    practice: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：tools、runTool()

async function runAgent(question: string, maxSteps = 5) {
  // 1. 准备 input 和 steps
@@  const input: any[] = [{ role: "user", content: question }];
@@  const steps: any[] = [];
  // 2. 最多循环 maxSteps 次
@@  for (let step = 0; step < maxSteps; step++) {
    // 3. 请求模型，记一条 model 步骤；没有工具调用就返回回答
@@    const response = await client.responses.create({
@@      model: "gpt-4.1-mini",
@@      input,
@@      tools,
@@    });
@@    const calls = response.output.filter(
@@      (item) => item.type === "function_call",
@@    );
@@    steps.push({ type: "model", calls: calls.length });
@@    if (calls.length === 0) return { answer: response.output_text, steps };
    // 4. 执行每个工具调用，出错时交回 { error }，记一条 tool 步骤
@@    for (const call of calls) {
@@      let output;
@@      try {
@@        output = runTool(call);
@@      } catch (err: any) {
@@        output = {
@@          type: "function_call_output",
@@          call_id: call.call_id,
@@          output: JSON.stringify({ error: err.message }),
@@        };
@@      }
@@      input.push(call, output);
@@      steps.push({ type: "tool", name: call.name, output: output.output });
@@    }
@@  }
  // 5. 步数用完
@@  return { answer: "已达到步数上限（" + maxSteps + " 步）", steps };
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
        ctx.expect(r && typeof r.answer === 'string' && r.answer.includes('18°C'), `返回的是 ${JSON.stringify(r)}。`);
      }},
      { label: '多次工具调用后回答，steps 顺序正确', test: async (ctx) => {
        const r = await ctx.exp.runAgent('杭州现在适合跑步吗？');
        const types = (r && r.steps || []).map((s: any) => s.type).join(',');
        ctx.expect(r.answer.includes('42') && types === 'model,tool,model,tool,model', `回答"${r.answer}"，steps 类型依次是 ${types}。`);
      }},
      { label: '工具出错时不崩，错误交回模型', test: async (ctx) => {
        let r;
        try { r = await ctx.exp.runAgent('西安现在适合跑步吗？'); }
        catch (e) { ctx.expect(false, `runAgent 抛出了异常：${(e as Error).message}`); }
        ctx.expect(r.answer.includes('查不到'), `回答是：${r.answer}`);
        ctx.expect(r.steps.some((s: any) => s.type === 'tool' && String(s.output).includes('error')), 'steps 里没有记下出错的那次工具调用。');
      }},
      { label: '停不下来时在 maxSteps 次后返回', test: async (ctx) => {
        const r = await ctx.exp.runAgent('把所有省会城市的天气都查一遍', 4);
        ctx.expect(ctx.calls() === 4 && r.answer.includes('步数上限'), `请求了 ${ctx.calls()} 次，返回"${r && r.answer}"。`);
      }},
    ],
    mistakes: [{ name: '没有 try/catch', replace: ['      try {\n        output = runTool(call);\n      } catch (err: any) {\n        output = {\n          type: "function_call_output",\n          call_id: call.call_id,\n          output: JSON.stringify({ error: err.message }),\n        };\n      }', '      output = runTool(call);'], fails: '工具出错时不崩，错误交回模型' }],
  },
};
