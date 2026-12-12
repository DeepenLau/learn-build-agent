/* eslint-disable @typescript-eslint/no-explicit-any -- 检查读取的是沙箱返回的松散数据 */
import type { LessonData } from '../types';

// 第 5 章课时：出错与重试
const CH5 = '第 5 章 · 出错与重试';

export const chapter5: Record<string, LessonData> = {
  'classify-error': {
    num: '5.1', chapter: CH5, title: '分清能重试和不能重试的错误',
    goal: '429 和 5xx 错误才重试，400/401 这类客户端错误立刻抛出。',
    body: [
      '网络和模型服务都会偶发报错，先分清两类：<ul><li>能重试：429 限流、503 服务暂时不可用，等一会儿重试通常能成功。</li><li>不能重试：400 参数错、401 密钥无效，重试一百次还是错。</li></ul>',
      '起点代码对所有错误一律重试 3 次，遇到 401 白白发了 3 次无效请求。',
    ],
    task: [
      '实现 <code>isRetryable(err)</code>：只有 <code>status === 429</code> 或 <code>status >= 500 && status < 600</code> 才返回 <code>true</code>。',
      '在 <code>askWithRetry</code> 里，遇到不可重试的错误立刻 <code>throw err</code>，不再继续循环。',
    ],
    api: [['client.responses.create({ model, input })', '问包含"抖动"的问题第一次抛 503、第二次成功；问包含"无效密钥"的问题始终抛 401。']],
    hints: [
      '错误对象的状态码在 <code>err?.status</code> 上。',
      '判断 <code>if (!isRetryable(err) || attempt === maxRetries) throw err;</code>。',
    ],
    after: '盲目重试会放大故障，还会触发更严格的限流。重试前先看状态码，4xx（除 429）通常需要改代码或改配置，不要重发。',
    tryNext: '传入"参数格式错"，确认只发了 1 次请求就立刻抛出 400。',
    file: 'classify-error.ts', provides: [], exports: ['main', 'isRetryable', 'askWithRetry'],
    starter: `import OpenAI from "openai";

const client = new OpenAI();

function isRetryable(err: any): boolean {
  // TODO：目前把所有错误都当成可以重试
  return true;
}

async function askWithRetry(question: string, maxRetries = 2) {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const res = await client.responses.create({
        model: "gpt-4.1-mini",
        input: question,
      });
      return res.output_text;
    } catch (err: any) {
      if (!isRetryable(err) || attempt === maxRetries) throw err;
    }
  }
}

async function main() {
  console.log("抖动：", await askWithRetry("网络抖动时你好"));
  try {
    await askWithRetry("无效密钥测试");
  } catch (e: any) {
    console.log("401 报错：", e.message);
  }
}
`,
    practice: `import OpenAI from "openai";

const client = new OpenAI();

function isRetryable(err: any): boolean {
  // 只有 429 限流和 5xx 服务端错误值得重试
@@  const status = err && err.status;
@@  return (
@@    status === 429 ||
@@    (typeof status === "number" && status >= 500 && status < 600)
@@  );
}

async function askWithRetry(question: string, maxRetries = 2) {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const res = await client.responses.create({
        model: "gpt-4.1-mini",
        input: question,
      });
      return res.output_text;
    } catch (err: any) {
      if (!isRetryable(err) || attempt === maxRetries) throw err;
    }
  }
}

async function main() {
  console.log("抖动：", await askWithRetry("网络抖动时你好"));
  try {
    await askWithRetry("无效密钥测试");
  } catch (e: any) {
    console.log("401 报错：", e.message);
  }
}
`,
    checks: [
      { label: 'isRetryable 正确区分 429/503 和 400/401', test: async (ctx) => {
        ctx.expect(ctx.exp.isRetryable({ status: 429 }) === true, '429 应该可以重试。');
        ctx.expect(ctx.exp.isRetryable({ status: 503 }) === true, '503 应该可以重试。');
        ctx.expect(ctx.exp.isRetryable({ status: 401 }) === false, '401 不应该重试。');
        ctx.expect(ctx.exp.isRetryable({ status: 400 }) === false, '400 不应该重试。');
      }},
      { label: '503 抖动重试后成功', test: async (ctx) => {
        const a = await ctx.exp.askWithRetry('网络抖动时你好');
        ctx.expect(typeof a === 'string' && a.length > 0 && ctx.calls() === 2, `请求了 ${ctx.calls()} 次，回答：${a}`);
      }},
      { label: '401 无效密钥只请求 1 次就抛出', test: async (ctx) => {
        let threw = false;
        try { await ctx.exp.askWithRetry('无效密钥测试'); }
        catch (e: any) { threw = e && e.status === 401; }
        ctx.expect(threw, '401 错误应该原样抛出。');
        ctx.expect(ctx.calls() === 1, `401 不可重试，却发了 ${ctx.calls()} 次请求。`);
      }},
    ],
    mistakes: [
      { name: '忘了 429 也可以重试', replace: ['  return (\n    status === 429 ||\n    (typeof status === "number" && status >= 500 && status < 600)\n  );', '  return typeof status === "number" && status >= 500 && status < 600;'], fails: 'isRetryable 正确区分 429/503 和 400/401' },
    ],
  },

  'backoff-retry': {
    num: '5.2', chapter: CH5, title: '退避等待，读懂 retry-after',
    goal: '重试前等待一段递增的时间；服务端给了 retryAfterMs 时优先按它等。',
    body: [
      '出错后立刻重发会把已经过载的服务压垮。通常用指数退避：第 0 次等 <code>baseMs</code>，第 1 次等 <code>baseMs * 2</code>，逐次翻倍。',
      '遇到 429 限流时，服务端常会通过 <code>Retry-After</code> 告诉你要等多久（这里放在 <code>err.retryAfterMs</code> 里）。起点代码每次都 0 毫秒硬撞。',
    ],
    task: [
      '实现 <code>getDelayMs(attempt, err, baseMs)</code>：如果 <code>err.retryAfterMs</code> 是正数就直接用它，否则返回 <code>baseMs * (2 ** attempt)</code>。',
      '重试前调用 <code>await sleep(delay)</code>，并把每次等待时长记进 <code>delays</code> 返回。',
    ],
    api: [
      ['client.responses.create({ model, input })', '问包含"限流"的问题前两次抛 429（带 retryAfterMs: 120），第三次成功。'],
      ['sleep(ms)', '等待指定毫秒数。'],
    ],
    hints: [
      '判断 <code>typeof err?.retryAfterMs === "number" && err.retryAfterMs > 0</code>。',
      '指数退避：<code>baseMs * Math.pow(2, attempt)</code> 或 <code>baseMs * (2 ** attempt)</code>。',
    ],
    after: '线上系统通常还会在退避时间上加一点随机抖动（jitter），避免成千上万个客户端在同一毫秒一起重发。',
    tryNext: '问一个"抖动"（503，没有 retryAfterMs）的问题，看看 delays 变成了什么。',
    file: 'backoff-retry.ts', provides: ['sleep'], exports: ['main', 'getDelayMs', 'askWithBackoff'],
    starter: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：sleep(ms)

function getDelayMs(attempt: number, err: any, baseMs = 50): number {
  // TODO：没有退避，也没有看 err.retryAfterMs
  return 0;
}

async function askWithBackoff(question: string, maxRetries = 3, baseMs = 50) {
  const delays: number[] = [];
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const res = await client.responses.create({
        model: "gpt-4.1-mini",
        input: question,
      });
      return { answer: res.output_text, delays };
    } catch (err: any) {
      const retryable =
        err.status === 429 || (err.status >= 500 && err.status < 600);
      if (!retryable || attempt === maxRetries) throw err;
      const ms = getDelayMs(attempt, err, baseMs);
      delays.push(ms);
      // TODO：这里没有真的等待
    }
  }
}

async function main() {
  console.log(await askWithBackoff("触发限流时你好"));
}
`,
    practice: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：sleep(ms)

function getDelayMs(attempt: number, err: any, baseMs = 50): number {
  // 服务端给了 retryAfterMs 时优先遵守
@@  if (err && typeof err.retryAfterMs === "number" && err.retryAfterMs > 0) {
@@    return err.retryAfterMs;
@@  }
  // 否则按指数退避：baseMs * 2^attempt
@@  return baseMs * 2 ** attempt;
}

async function askWithBackoff(question: string, maxRetries = 3, baseMs = 50) {
  const delays: number[] = [];
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const res = await client.responses.create({
        model: "gpt-4.1-mini",
        input: question,
      });
      return { answer: res.output_text, delays };
    } catch (err: any) {
      const retryable =
        err.status === 429 || (err.status >= 500 && err.status < 600);
      if (!retryable || attempt === maxRetries) throw err;
      const ms = getDelayMs(attempt, err, baseMs);
      delays.push(ms);
      // 按算出的时长等待后再重试
@@      await sleep(ms);
    }
  }
}

async function main() {
  console.log(await askWithBackoff("触发限流时你好"));
}
`,
    checks: [
      { label: '没有 retryAfterMs 时按指数翻倍', test: async (ctx) => {
        const d0 = ctx.exp.getDelayMs(0, { status: 503 }, 50);
        const d1 = ctx.exp.getDelayMs(1, { status: 503 }, 50);
        const d2 = ctx.exp.getDelayMs(2, { status: 503 }, 50);
        ctx.expect(d0 === 50 && d1 === 100 && d2 === 200, `返回了 ${d0}, ${d1}, ${d2}，应该是 50, 100, 200。`);
      }},
      { label: '有 retryAfterMs 时优先按它等', test: async (ctx) => {
        const d = ctx.exp.getDelayMs(0, { status: 429, retryAfterMs: 120 }, 50);
        ctx.expect(d === 120, `返回了 ${d}，应该是 120。`);
      }},
      { label: '限流时确实等够了时间并最终成功', test: async (ctx) => {
        const t0 = Date.now();
        const r = await ctx.exp.askWithBackoff('触发限流时你好');
        const elapsed = Date.now() - t0;
        ctx.expect(r && r.delays.join(',') === '120,120', `记录的等待时长是 ${JSON.stringify(r && r.delays)}。`);
        ctx.expect(elapsed >= 200, `实际只用了 ${elapsed}ms，像是没有真的 await sleep(ms)。`);
      }},
    ],
    mistakes: [
      { name: '算出了时间但忘了 await sleep', replace: ['      await sleep(ms);\n', ''], fails: '限流时确实等够了时间并最终成功' },
    ],
  },

  'idempotent-retry': {
    num: '5.3', chapter: CH5, title: '重试时别让一条待办被加两次',
    goal: '重试写入类工具时带上固定的幂等键，保证同一条待办只写入一次。',
    body: [
      '读操作可以放心重试，写操作不行：服务端可能已经把待办写进了数据库，只是返回确认时网络断了。盲目重试就会多出一条重复待办。',
      '<code>addTodoFlaky</code> 模拟了这种情况：第一次写入成功后故意抛 503。点「运行起点代码」，数数列表里出现了几条"交房租"。',
    ],
    predict: {
      q: '先猜一猜，起点代码运行后：待办清单里会出现几条「交房租」？',
      options: ['0 条', '1 条', '2 条'],
      answer: 2,
      reveal: '2 条。第一次其实已经写进去了，只是超时没收到确认；重试没有带幂等键，服务端以为是新请求又写了一条。',
    },
    task: [
      '在重试循环<strong>外面</strong>生成一次 <code>idempotencyKey</code>（如果调用方传了就用调用方的）。',
      '每次调用 <code>addTodoFlaky</code> 都传同一个 <code>idempotencyKey</code>，让服务端识别出这是同一次重试。',
    ],
    api: [
      ['addTodoFlaky({ title, idempotencyKey })', '第一次写入后抛 503；带相同 idempotencyKey 重试时直接返回已有待办，不重复添加。'],
      ['listTodos()', '查看当前待办列表，核对是否重复。'],
    ],
    hints: [
      '幂等键必须在 <code>for</code> 循环之前确定，不能在循环里每次重新生成。',
      '可以把参数写成 <code>addTodoFlaky({ title, idempotencyKey })</code>。',
    ],
    after: '涉及创建订单、发消息、写待办的接口，重试前一定要问清楚它是否支持幂等键。没有幂等保障的写操作，宁可把失败告诉人也不要自动重发。',
    tryNext: '试着把 idempotencyKey 的生成放进循环里加上 attempt，再运行看看会发生什么。',
    file: 'idempotent-retry.ts', provides: ['addTodoFlaky', 'listTodos'], exports: ['main', 'safeAddTodo'],
    starter: `// 已提供：addTodoFlaky()、listTodos()

async function safeAddTodo(title: string, requestKey?: string) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      // TODO：重试时没带幂等键，服务端当成两条新待办
      return addTodoFlaky({ title });
    } catch (err: any) {
      if (attempt === 2) throw err;
    }
  }
}

async function main() {
  const res = await safeAddTodo("交房租");
  console.log("返回：", res);
  const matched = listTodos().todos.filter((t: any) => t.title === "交房租");
  console.log("列表里「交房租」条数：", matched.length);
}
`,
    practice: `// 已提供：addTodoFlaky()、listTodos()

async function safeAddTodo(title: string, requestKey?: string) {
  // 在循环外面确定唯一的幂等键，所有重试共用同一个键
@@  const idempotencyKey = requestKey || "add_todo:" + title;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      // 每次重试都带上同一个 idempotencyKey
@@      return addTodoFlaky({ title, idempotencyKey });
    } catch (err: any) {
      if (attempt === 2) throw err;
    }
  }
}

async function main() {
  const res = await safeAddTodo("交房租");
  console.log("返回：", res);
  const matched = listTodos().todos.filter((t: any) => t.title === "交房租");
  console.log("列表里「交房租」条数：", matched.length);
}
`,
    checks: [
      { label: '重试后成功拿到待办', test: async (ctx) => {
        const res = await ctx.exp.safeAddTodo('交房租');
        ctx.expect(res && res.ok === true && res.todo && res.todo.title === '交房租', `返回的是 ${JSON.stringify(res)}。`);
      }},
      { label: '列表里只多出 1 条「交房租」，没有重复', test: async (ctx) => {
        await ctx.exp.safeAddTodo('交房租');
        const toolSteps = ctx.trace().filter((s) => s.kind === 'tool' && s.name === 'addTodoFlaky');
        ctx.expect(toolSteps.length === 2, `应该调用 2 次（首调超时 + 1 次重试），实际 ${toolSteps.length} 次。`);
        ctx.expect(toolSteps[0].args.idempotencyKey && toolSteps[0].args.idempotencyKey === toolSteps[1].args.idempotencyKey, '两次调用的 idempotencyKey 不一致或缺失。');
        ctx.expect(toolSteps[1].result && toolSteps[1].result.deduplicated === true, '第二次重试没有命中服务端幂等去重。');
      }},
      { label: '换一个待办标题，传入不同 requestKey 也能正常新增', test: async (ctx) => {
        const r1 = await ctx.exp.safeAddTodo('买咖啡', 'req_1');
        const r2 = await ctx.exp.safeAddTodo('寄快递', 'req_2');
        ctx.expect(r1.todo.id !== r2.todo.id, `两条不同待办拿到了同一个 id：${r1.todo.id}`);
      }},
    ],
    mistakes: [
      { name: '在循环里每次生成新 key', replace: ['      return addTodoFlaky({ title, idempotencyKey });', '      return addTodoFlaky({ title, idempotencyKey: idempotencyKey + attempt });'], fails: '列表里只多出 1 条「交房租」，没有重复' },
    ],
  },

  'resilient-agent': {
    num: '5.4', chapter: CH5, title: '综合：网络抖动时仍然答对',
    goal: '给最小 Agent 加上可重试判断、退避等待和上限控制，抖动时照样答对，401 立刻失败。',
    body: [
      '把本章学过的错误分类、退避等待和第 2 章的 Agent 循环拼在一起。',
      '照着灰色代码补全 <code>callModelWithRetry</code> 和 <code>runAgent</code>。想先自己写，可以隐藏灰色提示。',
    ],
    task: [
      '实现 <code>callModelWithRetry(req, maxRetries)</code>：只重试 429 和 5xx，遵守 <code>retryAfterMs</code> 或指数退避（基数 50ms），超过次数就抛出。',
      '在 <code>runAgent(question, maxSteps)</code> 里用 <code>callModelWithRetry</code> 请求模型并跑完工具循环。',
    ],
    api: [
      ['client.responses.create({ model, input, tools })', '支持"限流"（两次 429）、"抖动"（一次 503）、"无效密钥"（401）、"一直故障"（持续 503）。'],
      ['tools / runTool(call) / sleep(ms)', '工具和等待函数。'],
    ],
    hints: [
      '把重试逻辑封装在 <code>callModelWithRetry</code> 里，这样 <code>runAgent</code> 的主循环保持干净。',
      '可重试条件：<code>err.status === 429 || (err.status >= 500 && err.status < 600)</code>。',
      '等待时长：<code>err.retryAfterMs > 0 ? err.retryAfterMs : 50 * (2 ** attempt)</code>。',
    ],
    after: '现在你的 Agent 能扛住短时限流和网络抖动，也不会在配置错误时白白重试。下一章处理另一个绕不开的问题：安全边界。',
    tryNext: '试着用"一直故障"调用 runAgent，看看一共发了多少次请求才抛出。',
    file: 'resilient-agent.ts', provides: ['tools', 'runTool', 'sleep'], exports: ['main', 'callModelWithRetry', 'runAgent'],
    realCap: 8,
    starter: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：tools、runTool()、sleep(ms)

async function callModelWithRetry(req: any, maxRetries = 3) {
  // TODO：没有重试，一抖动就失败
  return client.responses.create(req);
}

async function runAgent(question: string, maxSteps = 5) {
  const input: any[] = [{ role: "user", content: question }];
  for (let step = 0; step < maxSteps; step++) {
    const response = await callModelWithRetry({
      model: "gpt-4.1-mini",
      input,
      tools,
    });
    const calls = response.output.filter(
      (item: any) => item.type === "function_call",
    );
    if (calls.length === 0) return response.output_text;
    for (const call of calls) input.push(call, runTool(call));
  }
  return "已达到步数上限";
}

async function main() {
  console.log(await runAgent("网络限流时查一下杭州天气"));
}
`,
    practice: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：tools、runTool()、sleep(ms)

async function callModelWithRetry(req: any, maxRetries = 3) {
  // 1. 最多尝试 maxRetries + 1 次
@@  for (let attempt = 0; attempt <= maxRetries; attempt++) {
@@    try {
@@      return await client.responses.create(req);
@@    } catch (err: any) {
      // 2. 分清能重试（429 / 5xx）和不能重试的错误
@@      const retryable =
@@        err && (err.status === 429 || (err.status >= 500 && err.status < 600));
@@      if (!retryable || attempt === maxRetries) throw err;
      // 3. 优先按 retryAfterMs 等待，否则指数退避（50 * 2^attempt）
@@      const delay = err.retryAfterMs > 0 ? err.retryAfterMs : 50 * 2 ** attempt;
@@      await sleep(delay);
@@    }
@@  }
}

async function runAgent(question: string, maxSteps = 5) {
  const input: any[] = [{ role: "user", content: question }];
  for (let step = 0; step < maxSteps; step++) {
    const response = await callModelWithRetry({
      model: "gpt-4.1-mini",
      input,
      tools,
    });
    const calls = response.output.filter(
      (item: any) => item.type === "function_call",
    );
    if (calls.length === 0) return response.output_text;
    for (const call of calls) input.push(call, runTool(call));
  }
  return "已达到步数上限";
}

async function main() {
  console.log(await runAgent("网络限流时查一下杭州天气"));
}
`,
    checks: [
      { label: '限流两次后照样查出杭州天气', test: async (ctx) => {
        const a = await ctx.exp.runAgent('网络限流时查一下杭州天气');
        ctx.expect(typeof a === 'string' && a.includes('18°C'), `回答是：${a}`);
        ctx.expect(ctx.calls() >= 4, `限流 2 次 + 查天气 2 次至少 4 次请求，实际 ${ctx.calls()} 次。`);
      }},
      { label: '503 抖动一次也能答出北京天气', test: async (ctx) => {
        const a = await ctx.exp.runAgent('网络抖动时查一下北京天气');
        ctx.expect(typeof a === 'string' && a.includes('6°C'), `回答是：${a}`);
      }},
      { label: '401 无效密钥只发 1 次请求就抛出', test: async (ctx) => {
        let status = 0;
        try { await ctx.exp.runAgent('无效密钥查杭州天气'); }
        catch (e: any) { status = e && e.status; }
        ctx.expect(status === 401 && ctx.calls() === 1, `status=${status}，请求次数=${ctx.calls()}。`);
      }},
      { label: '一直故障时按上限停下并抛出', test: async (ctx) => {
        let threw = false;
        try { await ctx.exp.callModelWithRetry({ model: 'gpt-4.1-mini', input: '一直故障' }, 2); }
        catch (e: any) { threw = e && e.status === 503; }
        ctx.expect(threw && ctx.calls() === 3, `maxRetries=2 应该请求 3 次后抛 503，实际请求 ${ctx.calls()} 次。`);
      }},
    ],
    mistakes: [
      { name: '没有判断 retryable，401 也重试', replace: ['      const retryable =\n        err && (err.status === 429 || (err.status >= 500 && err.status < 600));\n      if (!retryable || attempt === maxRetries) throw err;', '      if (attempt === maxRetries) throw err;'], fails: '401 无效密钥只发 1 次请求就抛出' },
    ],
  },
};
