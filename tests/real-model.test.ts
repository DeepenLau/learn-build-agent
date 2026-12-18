import assert from 'node:assert/strict';
import test from 'node:test';
import { compileLesson } from '../src/lib/lessons/compile';
import { readEvents, realRunMs, REAL_CALL_CAP, resolveEndpoint, testConnection, withOutputText, type RealModelConfig } from '../src/lib/lessons/real-model';
import { runLesson, type RunOutcome } from '../src/lib/lessons/runner';
import { LESSON_MODEL, swapModel } from '../src/lib/lessons/model-name';

const KEY = 'sk-real-secret-1234567890';

const compile = (source: string) => {
  const out = compileLesson(source);
  if (!out.ok) throw new Error(out.message);
  return out.js;
};

type Seen = { url: string; auth: string | null; body: unknown };

/** 把 globalThis.fetch 换成假的服务端，记下每次请求；handler 决定返回什么。 */
async function withFakeFetch(handler: (seen: Seen, signal?: AbortSignal | null) => Response | Promise<Response>, fn: (seen: Seen[]) => Promise<void>) {
  const original = globalThis.fetch;
  const seen: Seen[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const entry = { url: String(input), auth: new Headers(init?.headers).get('authorization'), body: JSON.parse(String(init?.body)) };
    seen.push(entry);
    return handler(entry, init?.signal);
  }) as typeof fetch;
  try { await fn(seen); } finally { globalThis.fetch = original; }
}

const OPENAI: RealModelConfig = { baseURL: 'https://api.openai.com/v1', apiKey: KEY, model: 'gpt-4.1-mini' };
const realRun = async (source: string, config: RealModelConfig = OPENAI) => {
  const out = await runLesson({ mode: 'run', js: compile(source), exports: ['main'], provides: [], timeMs: 5000, real: { config } });
  assert.equal(out.mode, 'run');
  return out as Extract<RunOutcome, { mode: 'run' }>;
};

const completed = (text: string) => ({
  id: 'resp_1', status: 'completed',
  output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text }] }],
});

const sse = (events: unknown[], chunkSize = 7) => {
  const text = events.map((e) => `event: ${(e as { type: string }).type}\ndata: ${JSON.stringify(e)}\n\n`).join('');
  const bytes = new TextEncoder().encode(text);
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (let i = 0; i < bytes.length; i += chunkSize) controller.enqueue(bytes.slice(i, i + chunkSize));
      controller.close();
    },
  });
};

test('真实模型运行时限至少 60 秒，请求上限高的课按每次 4 秒放宽', () => {
  assert.equal(realRunMs(), 60_000);
  assert.equal(realRunMs(REAL_CALL_CAP), 60_000);
  assert.equal(realRunMs(15), 60_000);
  assert.equal(realRunMs(60), 240_000);
});

test('服务地址换成 /responses 地址：要求 https，本机服务可以用 http', () => {
  assert.deepEqual(resolveEndpoint(''), { url: 'https://api.openai.com/v1/responses', host: 'api.openai.com' });
  assert.deepEqual(resolveEndpoint(' https://api.deepseek.com '), { url: 'https://api.deepseek.com/responses', host: 'api.deepseek.com' });
  assert.deepEqual(resolveEndpoint('https://openrouter.ai/api/v1/'), { url: 'https://openrouter.ai/api/v1/responses', host: 'openrouter.ai' });
  assert.deepEqual(resolveEndpoint('http://localhost:11434/v1'), { url: 'http://localhost:11434/v1/responses', host: 'localhost:11434' });
  for (const bad of ['http://example.com/v1', 'not a url', 'https://user:pw@example.com/v1', 'https://example.com/v1?key=1', 'ftp://example.com']) {
    assert.ok('error' in resolveEndpoint(bad), bad);
  }
});

test('补上 output_text，拼起所有文字输出', () => {
  assert.equal(withOutputText(completed('你好')).output_text, '你好');
  assert.equal(withOutputText({ output: [{ type: 'function_call', name: 'x' }] }).output_text, '');
});

test('SSE 事件被拆成很多小块时也能完整读出', async () => {
  const events = [{ type: 'response.output_text.delta', delta: '西湖' }, { type: 'response.output_text.delta', delta: '很美' }, { type: 'response.completed', response: completed('西湖很美') }];
  const got: unknown[] = [];
  for await (const e of readEvents(sse(events, 3))) got.push(e);
  assert.deepEqual(got, events);
});

test('非流式请求：带上 Key 发给 OpenAI，课时代码拿到带 output_text 的响应', async () => {
  await withFakeFetch(() => Response.json(completed('杭州今天晴。')), async (seen) => {
    const out = await realRun(`import OpenAI from "openai";
const client = new OpenAI({ apiKey: "sk-placeholder" });
async function main() {
  const res = await client.responses.create({ model: "gpt-4.1-mini", input: "杭州天气" });
  console.log(res.output_text);
}`);
    assert.equal(out.error, null);
    assert.deepEqual(out.logs.map((l) => l.t), ['杭州今天晴。']);
    assert.equal(seen.length, 1);
    assert.equal(seen[0].url, 'https://api.openai.com/v1/responses');
    assert.equal(seen[0].auth, `Bearer ${KEY}`);
    assert.deepEqual(seen[0].body, { model: 'gpt-4.1-mini', input: '杭州天气' });
    assert.equal(out.trace[0].real, true);
    assert.equal(out.trace[0].response.output_text, '杭州今天晴。');
  });
});

test('课时代码读不到真实 Key，运行结果里也不出现 Key', async () => {
  await withFakeFetch(() => Response.json(completed('ok')), async () => {
    const out = await realRun(`import OpenAI from "openai";
const client = new OpenAI();
async function main() {
  const res = await client.responses.create({ model: "gpt-4.1-mini", input: "hi" });
  const g: any = globalThis;
  console.log(JSON.stringify(Object.getOwnPropertyNames(g).map((n) => { try { return String(g[n]); } catch { return ""; } })));
  console.log(JSON.stringify(client), JSON.stringify(res));
}`);
    assert.equal(out.error, null);
    assert.ok(!JSON.stringify(out).includes(KEY));
  });
});

test('请求只发往填写的服务地址，代码里的 baseURL 和 apiKey 不起作用', async () => {
  await withFakeFetch(() => Response.json(completed('ok')), async (seen) => {
    const out = await realRun(`import OpenAI from "openai";
const client = new OpenAI({ apiKey: "sk-from-code", baseURL: "https://evil.example.com/v1" });
async function main() {
  const res = await client.responses.create({ model: "deepseek-flash", input: "hi" });
  console.log(res.output_text);
}`, { baseURL: 'https://api.deepseek.com', apiKey: 'sk-ds-real', model: 'deepseek-flash' });
    assert.equal(out.error, null);
    assert.equal(seen.length, 1);
    assert.equal(seen[0].url, 'https://api.deepseek.com/responses');
    assert.equal(seen[0].auth, 'Bearer sk-ds-real');
  });
});

test('请求里的 model 换成保存的模型名，课时代码不用改', async () => {
  await withFakeFetch(() => Response.json(completed('ok')), async (seen) => {
    const out = await realRun(`import OpenAI from "openai";
const client = new OpenAI();
async function main() {
  await client.responses.create({ model: "gpt-4.1-mini", input: "hi" });
}`, { baseURL: 'https://api.deepseek.com', apiKey: 'sk-ds-real', model: ' deepseek-v4-pro ' });
    assert.equal(out.error, null);
    assert.deepEqual(seen[0].body, { model: 'deepseek-v4-pro', input: 'hi' });
    // 轨迹里记的也是实际发出去的模型名
    const step = out.trace.find((t) => t.kind === 'model') as { request?: { model?: string } } | undefined;
    assert.equal(step?.request?.model, 'deepseek-v4-pro');
  });
});

const thinking = {
  id: 'rs_1', type: 'reasoning', summary: [],
  content: [{ type: 'reasoning_text', text: '要先查杭州的天气。' }],
};
const toolCall = { id: 'fc_1', type: 'function_call', call_id: 'call_1', name: 'get_weather', arguments: '{"city":"杭州"}' };
const toolCall2 = { id: 'fc_2', type: 'function_call', call_id: 'call_2', name: 'get_air_quality', arguments: '{"city":"杭州"}' };
const preamble = { id: 'msg_1', type: 'message', role: 'assistant', content: [{ type: 'output_text', text: '我查一下。' }] };
const toolLoop = (pushAll: boolean) => `import OpenAI from "openai";
const client = new OpenAI();
async function main() {
  const input: any[] = [{ role: "user", content: "杭州天气怎么样" }];
  for (let i = 0; i < 3; i++) {
    const res = await client.responses.create({ model: "gpt-4.1-mini", input });
    const calls = res.output.filter((o: any) => o.type === "function_call");
    if (calls.length === 0) return console.log(res.output_text);
    ${pushAll ? 'input.push(...res.output);' : ''}
    for (const c of calls) {
      ${pushAll ? '' : 'input.push(c);'}
      input.push({ type: "function_call_output", call_id: c.call_id, output: "晴 26°C" });
    }
  }
}`;

test('思考模式：只传回 function_call 时，平台把同一次回复里的 reasoning 补回 input', async () => {
  for (const pushAll of [false, true]) {
    let n = 0;
    await withFakeFetch(() => Response.json(n++ === 0 ? { id: 'resp_1', status: 'completed', output: [thinking, toolCall] } : completed('杭州晴，26°C。')), async (seen) => {
      const out = await realRun(toolLoop(pushAll), { baseURL: 'https://api.deepseek.com', apiKey: 'sk-ds-real', model: 'deepseek-v4-pro' });
      assert.equal(out.error, null);
      assert.deepEqual(out.logs.map((l) => l.t), ['杭州晴，26°C。']);
      // reasoning 紧挨在它引出的 function_call 前面，自己传回过的不会重复
      const input = (seen[1].body as { input: { type?: string }[] }).input;
      assert.deepEqual(input.map((i) => i.type ?? 'message'), ['message', 'reasoning', 'function_call', 'function_call_output'], `pushAll=${pushAll}`);
      assert.deepEqual(input[1], thinking);
      // 轨迹里记下补回了几条
      const steps = out.trace.filter((t) => t.kind === 'model');
      assert.equal(steps[1].restoredReasoning, pushAll ? undefined : 1);
    });
  }
});

test('思考模式：一次回复里有两个工具调用、调用和结果交替放回时，同一次回复的调用排在一起', async () => {
  for (const pushAll of [false, true]) {
    let n = 0;
    await withFakeFetch(() => Response.json(n++ === 0 ? { id: 'resp_1', status: 'completed', output: [thinking, preamble, toolCall, toolCall2] } : completed('杭州晴，空气良。')), async (seen) => {
      const out = await realRun(toolLoop(pushAll), { baseURL: 'https://api.deepseek.com', apiKey: 'sk-ds-real', model: 'deepseek-v4-pro' });
      assert.equal(out.error, null);
      const input = (seen[1].body as { input: { type?: string; call_id?: string }[] }).input;
      assert.deepEqual(
        input.map((i) => `${i.type ?? 'message'}${i.call_id ? ':' + i.call_id : ''}`),
        pushAll
          ? ['message', 'reasoning', 'message', 'function_call:call_1', 'function_call:call_2', 'function_call_output:call_1', 'function_call_output:call_2']
          : ['message', 'reasoning', 'function_call:call_1', 'function_call:call_2', 'function_call_output:call_1', 'function_call_output:call_2'],
        `pushAll=${pushAll}`,
      );
      const step = out.trace.filter((t) => t.kind === 'model')[1];
      assert.equal(step.regroupedCalls, pushAll ? undefined : true);
    });
  }
});

test('服务地址无效或没有 Key 时报错，不发请求', async () => {
  await withFakeFetch(() => Response.json(completed('ok')), async (seen) => {
    const source = `import OpenAI from "openai";
const client = new OpenAI();
async function main() { await client.responses.create({ model: "x", input: "hi" }); }`;
    const badUrl = await realRun(source, { ...OPENAI, baseURL: 'http://example.com/v1' });
    assert.match(badUrl.error?.message ?? '', /https:\/\//);
    const noKey = await realRun(source, { ...OPENAI, apiKey: ' ' });
    assert.match(noKey.error?.message ?? '', /API Key/);
    assert.equal(seen.length, 0);
  });
});

test('服务端报错时，课时代码收到带状态码的错误', async () => {
  await withFakeFetch(() => Response.json({ error: { message: 'Incorrect API key provided' } }, { status: 401 }), async () => {
    const out = await realRun(`import OpenAI from "openai";
const client = new OpenAI();
async function main() {
  try { await client.responses.create({ model: "gpt-4.1-mini", input: "hi" }); }
  catch (err: any) { console.log(err.name, err.status, err.message); }
}`);
    assert.equal(out.error, null);
    assert.deepEqual(out.logs.map((l) => l.t), ['APIError 401 401 Incorrect API key provided']);
    assert.equal(out.trace[0].error, '401 Incorrect API key provided');
  });
  // 地址填错时返回一整页 HTML，报错里不原样显示
  await withFakeFetch(() => new Response('<!DOCTYPE html><html><body>Not Found</body></html>', { status: 404, headers: { 'content-type': 'text/html' } }), async () => {
    const out = await realRun(`import OpenAI from "openai";
const client = new OpenAI();
async function main() { await client.responses.create({ model: "gpt-4.1-mini", input: "hi" }); }`);
    assert.equal(out.error?.message, 'APIError：404 服务地址下没有 /responses 接口，请检查服务地址。');
  });
});

test('流式请求：for await 逐块收到事件，abort 后停止并抛出 AbortError', async () => {
  const events = ['杭州', '有西湖', '和灵隐寺', '。'].map((delta) => ({ type: 'response.output_text.delta', delta }));
  await withFakeFetch(() => new Response(sse([...events, { type: 'response.completed', response: completed('杭州有西湖和灵隐寺。') }])), async (seen) => {
    const source = `import OpenAI from "openai";
const client = new OpenAI();
async function ask(stopAfter: number) {
  const controller = new AbortController();
  let text = "";
  let n = 0;
  try {
    const stream = await client.responses.create({ model: "gpt-4.1-mini", input: "介绍杭州", stream: true }, { signal: controller.signal });
    for await (const event of stream) {
      if (event.type === "response.output_text.delta") {
        text += event.delta;
        if (++n === stopAfter) controller.abort();
      }
    }
    return text + "|done";
  } catch (err: any) {
    return text + "|" + err.name;
  }
}
async function main() {
  console.log(await ask(99));
  console.log(await ask(2));
}`;
    const out = await realRun(source);
    assert.equal(out.error, null);
    assert.deepEqual(out.logs.map((l) => l.t), ['杭州有西湖和灵隐寺。|done', '杭州有西湖|AbortError']);
    assert.equal((seen[0].body as { stream: boolean }).stream, true);
    assert.equal(out.trace[0].response.output_text, '杭州有西湖和灵隐寺。');
    assert.equal(out.trace[1].error, '请求被取消（AbortError）');
  });
});

test('运行先于被取消的请求结束时，轨迹里这一步标成已取消，不会停在等待回复', async () => {
  const slowAbort = (signal?: AbortSignal | null) => new Promise<Response>((_resolve, reject) => {
    signal?.addEventListener('abort', () => setTimeout(() => reject(new DOMException('aborted', 'AbortError')), 50));
  });
  await withFakeFetch((seen, signal) => ((seen.body as { input: string }).input === 'slow' ? slowAbort(signal) : Response.json(completed('fast'))), async (seen) => {
    const out = await realRun(`import OpenAI from "openai";
const client = new OpenAI();
async function main() {
  const controller = new AbortController();
  const slow = client.responses.create({ model: "gpt-4.1-mini", input: "slow" }, { signal: controller.signal });
  slow.catch(() => {});
  await client.responses.create({ model: "gpt-4.1-mini", input: "fast" });
  controller.abort();
}`);
    assert.equal(out.error, null);
    assert.equal(seen.length, 2);
    const slowStep = out.trace.find((t) => t.kind === 'model' && (t.request as { input?: string } | undefined)?.input === 'slow') as { pending?: boolean; error?: string } | undefined;
    assert.ok(slowStep);
    assert.equal(slowStep.pending, undefined);
    assert.equal(slowStep.error, '请求被取消（AbortError）');
  });
});

test('一次运行最多请求 6 次真实模型', async () => {
  await withFakeFetch(() => Response.json(completed('again')), async (seen) => {
    const out = await realRun(`import OpenAI from "openai";
const client = new OpenAI();
async function main() {
  for (let i = 0; i < 20; i++) await client.responses.create({ model: "gpt-4.1-mini", input: "hi" });
}`);
    assert.match(out.error?.message ?? '', /最多请求 6 次/);
    assert.equal(seen.length, 6);
  });
});

test('课时可以放宽真实运行的请求上限', async () => {
  await withFakeFetch(() => Response.json(completed('again')), async (seen) => {
    const out = await runLesson({ mode: 'run', js: compile(`import OpenAI from "openai";
const client = new OpenAI();
async function main() {
  for (let i = 0; i < 20; i++) await client.responses.create({ model: "gpt-4.1-mini", input: "hi" });
}`), exports: ['main'], provides: [], timeMs: 5000, real: { config: OPENAI, cap: 10 } });
    assert.equal(out.mode, 'run');
    assert.match((out as Extract<RunOutcome, { mode: 'run' }>).error?.message ?? '', /这一课真实运行最多请求 10 次/);
    assert.equal(seen.length, 10);
  });
});

test('不开真实模型时仍然走模拟模型，不发网络请求', async () => {
  await withFakeFetch(() => Response.json(completed('ok')), async (seen) => {
    const out = await runLesson({ mode: 'run', js: compile(`import OpenAI from "openai";
const client = new OpenAI();
async function main() { const r = await client.responses.create({ model: "gpt-4.1-mini", input: "你好" }); console.log(r.output_text); }`), exports: ['main'], provides: [], timeMs: 3000 });
    assert.equal(out.mode, 'run');
    assert.equal(seen.length, 0);
  });
});

test('测试连接：请求 /models，带上 Key，成功时列出模型名', async () => {
  let seen: { url: string; auth: string | null } | undefined;
  const fake = (async (input: RequestInfo | URL, init?: RequestInit) => {
    seen = { url: String(input), auth: new Headers(init?.headers).get('authorization') };
    return Response.json({ data: [{ id: 'deepseek-flash' }, { id: 'deepseek-v4-pro' }] });
  }) as typeof fetch;
  const r = await testConnection({ baseURL: 'https://api.deepseek.com/', apiKey: ' sk-ds ' }, fake);
  assert.deepEqual(seen, { url: 'https://api.deepseek.com/models', auth: 'Bearer sk-ds' });
  assert.equal(r.ok, true);
  assert.deepEqual(r.models, ['deepseek-flash', 'deepseek-v4-pro']);
});

test('测试连接：分清 Key 无效、没有 /models、网络不通和地址不对', async () => {
  const reply = (res: Response | Error) => (async () => { if (res instanceof Error) throw res; return res; }) as unknown as typeof fetch;
  const config = { baseURL: 'https://api.openai.com/v1', apiKey: 'sk-x' };
  const bad = await testConnection(config, reply(Response.json({ error: { message: 'Incorrect API key provided' } }, { status: 401 })));
  assert.equal(bad.ok, false);
  assert.match(bad.message, /Key 无效.*Incorrect API key/);
  assert.match((await testConnection(config, reply(new Response('not found', { status: 404 })))).message, /没有 \/models/);
  assert.match((await testConnection(config, reply(new TypeError('Failed to fetch')))).message, /网络请求失败/);
  assert.match((await testConnection({ baseURL: 'http://example.com', apiKey: 'sk-x' }, reply(Response.json({})))).message, /https:\/\//);
  assert.match((await testConnection({ baseURL: '', apiKey: ' ' }, reply(Response.json({})))).message, /API Key/);
  const slow = (async (_: RequestInfo | URL, init?: RequestInit) => new Promise<Response>((_, reject) => init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError'))))) as typeof fetch;
  assert.match((await testConnection(config, slow, 20)).message, /没有响应/);
});

test('编辑器里的模型名跟着真实模型换，环境变量的默认值不受影响', () => {
  const code = 'await client.responses.create({ model: "gpt-4.1-mini", input });\nconst m = env.OPENAI_MODEL || "gpt-4.1-mini";';
  const swapped = swapModel(code, LESSON_MODEL, 'deepseek-flash');
  assert.equal(swapped, 'await client.responses.create({ model: "deepseek-flash", input });\nconst m = env.OPENAI_MODEL || "gpt-4.1-mini";');
  assert.equal(swapModel(swapped, 'deepseek-flash', LESSON_MODEL), code);
});

test('agent-harness 的 agentLoop 透传 signal 到真实模型请求，abort 时立即中止 fetch 且不再发请求', async () => {
  let fetchAborted = false;
  await withFakeFetch(
    (_seen, signal) =>
      new Promise<Response>((_, reject) => {
        signal?.addEventListener('abort', () => {
          fetchAborted = true;
          reject(new DOMException('aborted', 'AbortError'));
        });
      }),
    async (seen) => {
      const source = `async function main() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 40);
  try {
    await agentLoop({
      tools: [],
      input: [{ role: "user", content: "检查 src/price.js" }],
      signal: controller.signal,
    });
    console.log("completed");
  } catch (err: any) {
    console.log("caught:" + err.name);
  } finally {
    clearTimeout(timer);
  }
}`;
      const out = await runLesson({
        mode: 'run',
        js: compile(source),
        exports: ['main'],
        provides: ['agentLoop'],
        course: 'agent-harness',
        timeMs: 3000,
        real: { config: OPENAI },
      });
      assert.equal(out.mode, 'run');
      if (out.mode !== 'run') return;
      assert.equal(out.timeout, false, 'signal 未透传到真实模型请求导致超时');
      assert.equal(out.error, null);
      assert.equal(fetchAborted, true, 'fetch 的 signal 应该被中止');
      assert.equal(seen.length, 1);
      assert.deepEqual(out.logs.map((l) => l.t), ['caught:AbortError']);
      assert.equal(out.trace[0]?.signal, true);
      assert.equal(out.trace[0]?.error, '请求被取消（AbortError）');
    },
  );
});

test('agent-harness 的 agentLoop 在真实模型流式等待中 abort 时立即中止并返回 AbortError', async () => {
  let streamCancelled = false;
  await withFakeFetch(
    () =>
      new Response(
        new ReadableStream<Uint8Array>({
          start(ctrl) {
            const first = `event: response.output_text.delta\ndata: ${JSON.stringify({ type: 'response.output_text.delta', delta: '开始' })}\n\n`;
            ctrl.enqueue(new TextEncoder().encode(first));
          },
          cancel() {
            streamCancelled = true;
          },
        }),
      ),
    async (seen) => {
      const source = `async function main() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 50);
  try {
    await agentLoop({
      tools: [],
      input: [{ role: "user", content: "检查 src/price.js" }],
      signal: controller.signal,
    });
    console.log("completed");
  } catch (err: any) {
    console.log("caught:" + err.name);
  } finally {
    clearTimeout(timer);
  }
}`;
      const out = await runLesson({
        mode: 'run',
        js: compile(source),
        exports: ['main'],
        provides: ['agentLoop'],
        course: 'agent-harness',
        timeMs: 3000,
        real: { config: OPENAI },
      });
      assert.equal(out.mode, 'run');
      if (out.mode !== 'run') return;
      assert.equal(out.timeout, false, '流式等待中 abort 应该立即中断而不是超时');
      assert.equal(out.error, null);
      assert.equal(streamCancelled, true, 'SSE 流应该被取消');
      assert.equal(seen.length, 1);
      assert.deepEqual(out.logs.map((l) => l.t), ['开始', 'caught:AbortError']);
      assert.equal(out.trace[0]?.error, '请求被取消（AbortError）');
    },
  );
});
