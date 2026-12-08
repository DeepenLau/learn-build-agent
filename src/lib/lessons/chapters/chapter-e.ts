/* eslint-disable @typescript-eslint/no-explicit-any -- 检查读取的是沙箱返回的松散数据 */
import type { LessonData } from '../types';

// 选修课时（E1～E9，互不依赖）
const CHE = '选修 · 真实模型、协议与框架';

export const chapterE: Record<string, LessonData> = {
  'real-model-config': {
    num: 'E1', chapter: CHE, title: '换成真实模型：OpenAI 或 DeepSeek',
    goal: '写出兼容 OpenAI 与 DeepSeek 的客户端配置和请求体，不硬编码密钥，也不依赖不兼容字段。',
    body: [
      '主线课时全部用模拟模型，不需要密钥。课时代码用的就是官方 <code>openai</code> SDK。放到本地后，给 <code>new OpenAI({ apiKey, baseURL })</code> 传上密钥和服务地址，再把请求里的 <code>model</code> 换成对应的模型名，就能接 OpenAI 或兼容接口（如 DeepSeek）。',
      '密钥只从环境变量读取，不写进源码。这一课只在沙箱里检查配置，不发网络请求。想让课时代码真的请求模型，点页面顶部的「真实模型」，保存服务地址、模型名和 Key，之后每一课的「运行」都会改用它。',
      'DeepSeek 的旧模型名 <code>deepseek-chat</code> 已经停用，现在用 <code>deepseek-flash</code>。它的 Responses 接口不保存对话，也不支持 <code>previous_response_id</code>，所以每次都要显式传完整的 <code>input</code> 数组。',
    ],
    task: [
      '实现 <code>buildClientConfig(provider, env)</code>：<code>"openai"</code> 用 <code>https://api.openai.com/v1</code>、<code>OPENAI_API_KEY</code> 和默认模型 <code>"gpt-4.1-mini"</code>；<code>"deepseek"</code> 用 <code>https://api.deepseek.com</code>、<code>DEEPSEEK_API_KEY</code> 和默认模型 <code>"deepseek-flash"</code>。环境变量里有 <code>OPENAI_BASE_URL</code>、<code>OPENAI_MODEL</code>（DeepSeek 是 <code>DEEPSEEK_BASE_URL</code>、<code>DEEPSEEK_MODEL</code>）时，优先用环境变量的值。缺少密钥时抛出错误。',
      '实现 <code>buildRequest(modelName, input, tools)</code>：构造标准的 Responses 请求对象 <code>{ model, input, tools }</code>，不包含 <code>previous_response_id</code>。',
    ],
    api: [['previewConfig(config)', '平台提供的配置检查函数，不发起网络请求，返回脱敏后的预览结果。']],
    hints: [
      '先判断 <code>provider === "deepseek"</code>，再分别取环境变量里的 <code>apiKey</code>。<code>baseURL</code> 和模型名先看环境变量，没有再用默认值，比如 <code>env.OPENAI_MODEL || "gpt-4.1-mini"</code>。',
      '缺密钥时 <code>if (!apiKey) throw new Error("缺少 API Key")</code>，切勿给默认值或把真实密钥写死在代码里。',
    ],
    after: '这套配置和结课下载里的 runtime.ts 完全一致：本地执行 OPENAI_API_KEY=... bun mini-agent.ts 即可切到真实 OpenAI；再加 OPENAI_BASE_URL=https://api.deepseek.com 和 OPENAI_MODEL=deepseek-flash 就能切到 DeepSeek。',
    tryNext: '试着把 env 设成空对象 {} 调用 buildClientConfig，确认缺少密钥时会立刻报错。',
    file: 'real-model-config.ts', provides: ['previewConfig'], exports: ['main', 'buildClientConfig', 'buildRequest'],
    starter: `// 已提供：previewConfig(config)（只在沙箱校验配置，不发真实网络请求）

function buildClientConfig(
  provider: "openai" | "deepseek",
  env: Record<string, string | undefined>,
) {
  // TODO：没有按供应商切换 baseURL/model，也没有校验环境变量里的密钥
  return { baseURL: "", apiKey: "", model: "" };
}

function buildRequest(modelName: string, input: any[], tools: any[] = []) {
  return { model: modelName, input, tools, previous_response_id: "resp_old" };
}

async function main() {
  // 模拟的环境变量，里面是示例值，不是真实密钥
  const env = {
    OPENAI_API_KEY: "sk-demo-openai-0001",
    DEEPSEEK_API_KEY: "sk-demo-ds-0002",
  };
  console.log("OpenAI：", previewConfig(buildClientConfig("openai", env)));
  console.log("DeepSeek：", previewConfig(buildClientConfig("deepseek", env)));
  console.log(
    "请求体：",
    buildRequest("deepseek-flash", [
      { role: "user", content: "杭州现在多少度？" },
    ]),
  );
}
`,
    practice: `// 已提供：previewConfig(config)（只在沙箱校验配置，不发真实网络请求）

function buildClientConfig(
  provider: "openai" | "deepseek",
  env: Record<string, string | undefined>,
) {
  // 按供应商读取对应的环境变量和默认模型，不硬编码任何密钥
@@  const isDeepSeek = provider === "deepseek";
@@  const apiKey = isDeepSeek ? env.DEEPSEEK_API_KEY : env.OPENAI_API_KEY;
@@  if (!apiKey || apiKey.trim() === "") {
@@    throw new Error(
@@      "缺少环境变量：" + (isDeepSeek ? "DEEPSEEK_API_KEY" : "OPENAI_API_KEY"),
@@    );
@@  }
@@  return {
@@    baseURL: isDeepSeek
@@      ? env.DEEPSEEK_BASE_URL || "https://api.deepseek.com"
@@      : env.OPENAI_BASE_URL || "https://api.openai.com/v1",
@@    apiKey,
@@    model: isDeepSeek
@@      ? env.DEEPSEEK_MODEL || "deepseek-flash"
@@      : env.OPENAI_MODEL || "gpt-4.1-mini",
@@  };
}

function buildRequest(modelName: string, input: any[], tools: any[] = []) {
  // 显式传完整 input，不使用 DeepSeek 不兼容的 previous_response_id
@@  return { model: modelName, input, tools };
}

async function main() {
  // 模拟的环境变量，里面是示例值，不是真实密钥
  const env = {
    OPENAI_API_KEY: "sk-demo-openai-0001",
    DEEPSEEK_API_KEY: "sk-demo-ds-0002",
  };
  console.log("OpenAI：", previewConfig(buildClientConfig("openai", env)));
  console.log("DeepSeek：", previewConfig(buildClientConfig("deepseek", env)));
  console.log(
    "请求体：",
    buildRequest("deepseek-flash", [
      { role: "user", content: "杭州现在多少度？" },
    ]),
  );
}
`,
    checks: [
      { label: 'OpenAI 配置正确读取环境变量并使用官方地址', test: async (ctx) => {
        const cfg = ctx.exp.buildClientConfig('openai', { OPENAI_API_KEY: 'sk-test-1234' });
        ctx.expect(cfg.baseURL === 'https://api.openai.com/v1' && cfg.apiKey === 'sk-test-1234' && cfg.model === 'gpt-4.1-mini', `OpenAI 配置：${JSON.stringify(cfg)}`);
      }},
      { label: 'DeepSeek 配置使用兼容地址和模型名', test: async (ctx) => {
        const cfg = ctx.exp.buildClientConfig('deepseek', { DEEPSEEK_API_KEY: 'sk-ds-9999' });
        ctx.expect(cfg.baseURL === 'https://api.deepseek.com' && cfg.apiKey === 'sk-ds-9999' && cfg.model === 'deepseek-flash', `DeepSeek 配置：${JSON.stringify(cfg)}`);
      }},
      { label: '环境变量里配了服务地址和模型名时优先使用', test: async (ctx) => {
        const cfg = ctx.exp.buildClientConfig('openai', { OPENAI_API_KEY: 'sk-test-1234', OPENAI_BASE_URL: 'https://api.deepseek.com', OPENAI_MODEL: 'deepseek-flash' });
        ctx.expect(cfg.baseURL === 'https://api.deepseek.com' && cfg.model === 'deepseek-flash', `配了 OPENAI_BASE_URL 和 OPENAI_MODEL 以后：${JSON.stringify(cfg)}。本地运行时就靠这两个环境变量切换服务和模型。`);
      }},
      { label: '缺少 API Key 时明确报错，不会返回空密钥', test: async (ctx) => {
        let threw = false;
        try { ctx.exp.buildClientConfig('openai', {}); } catch { threw = true; }
        ctx.expect(threw, '环境变量没有 OPENAI_API_KEY 时应该抛出错误。');
      }},
      { label: '请求体兼容 DeepSeek（不含 previous_response_id）', test: async (ctx) => {
        const req = ctx.exp.buildRequest('deepseek-flash', [{ role: 'user', content: '你好' }], []);
        ctx.expect(req.model === 'deepseek-flash' && Array.isArray(req.input) && !('previous_response_id' in req), `请求体：${JSON.stringify(req)}`);
      }},
    ],
    mistakes: [
      { name: '请求体里还留着 previous_response_id', replace: ['return { model: modelName, input, tools };', 'return { model: modelName, input, tools, previous_response_id: "resp_1" };'], fails: '请求体兼容 DeepSeek（不含 previous_response_id）' },
    ],
  },

  streaming: {
    num: 'E2', chapter: CHE, title: '流式输出与中途取消',
    goal: '用 for await 逐块读取模型流式输出，并在触发 AbortController 时及时中断。',
    body: [
      '长回答如果等全部生成完再显示，用户要干等好几秒。流式输出（Streaming）让模型每生成几个字就发一个 <code>response.output_text.delta</code> 事件。',
      '请求里加上 <code>stream: true</code> 后，<code>client.responses.create</code> 返回一串事件，可以用 <code>for await</code> 逐个读取。',
      '起点代码还是一次性拿完整响应，<code>onDelta</code> 从未被调用，也无法中途停止。',
      '想看真实效果，可以点页面顶部的「真实模型」，保存服务地址、模型名和 Key 再运行，文字会从真实模型一块块传回来。代码里的 <code>model</code> 会换成你保存的模型名。',
    ],
    task: [
      '请求时加上 <code>stream: true</code>，第二个参数传 <code>{ signal }</code>，再用 <code>for await (const event of stream)</code> 逐个读取事件。',
      '遇到 <code>event.type === "response.output_text.delta"</code> 时，把 <code>event.delta</code> 拼进结果并调用 <code>onDelta(event.delta)</code>。',
      '如果捕获到 <code>AbortError</code>，返回 <code>{ text, aborted: true }</code>；正常结束返回 <code>{ text, aborted: false }</code>。',
    ],
    api: [
      ['client.responses.create({ model, input, stream: true }, { signal })', '返回事件流，依次产出 { type: "response.output_text.delta", delta } 和 { type: "response.completed", response }。'],
    ],
    hints: [
      '在 <code>try</code> 块里执行 <code>for await</code> 循环，在 <code>catch (err)</code> 里判断 <code>err.name === "AbortError"</code>。',
      '已收到的文字保存在 <code>let text = ""</code> 里，中途取消时也能保留前面已经输出的那一半。',
    ],
    after: '流式输出改善的是等待体感，中途取消省的是无谓的 token 和时间。界面上的"停止生成"按钮，背后调用的就是 controller.abort()。',
    tryNext: '把 main 里的取消定时器从 90ms 改成 40ms，看看收到几块文字就停下了。',
    file: 'streaming.ts', provides: [], exports: ['main', 'streamAsk'],
    starter: `import OpenAI from "openai";

const client = new OpenAI();

async function streamAsk(
  question: string,
  onDelta: (chunk: string) => void,
  signal?: AbortSignal,
) {
  // TODO：没有用流式接口，onDelta 没被触发，也无法中途取消
  const res = await client.responses.create({
    model: "gpt-4.1-mini",
    input: question,
  });
  return { text: res.output_text, aborted: false };
}

async function main() {
  const chunks: string[] = [];
  const res = await streamAsk("介绍一下杭州", (c) => chunks.push(c));
  console.log("收到片段数：", chunks.length);
  console.log("完整文本：", res.text);
}
`,
    practice: `import OpenAI from "openai";

const client = new OpenAI();

async function streamAsk(
  question: string,
  onDelta: (chunk: string) => void,
  signal?: AbortSignal,
) {
  let text = "";
@@  try {
@@    const stream = await client.responses.create(
@@      { model: "gpt-4.1-mini", input: question, stream: true },
@@      { signal },
@@    );
@@    for await (const event of stream) {
@@      if (event.type === "response.output_text.delta") {
@@        text += event.delta;
        // 每收到一块文字就回调 onDelta
@@        onDelta(event.delta);
@@      }
@@    }
@@    return { text, aborted: false };
@@  } catch (err: any) {
@@    if (err && err.name === "AbortError") return { text, aborted: true };
@@    throw err;
@@  }
}

async function main() {
  const chunks: string[] = [];
  const res = await streamAsk("介绍一下杭州", (c) => chunks.push(c));
  console.log("收到片段数：", chunks.length);
  console.log("完整文本：", res.text);
}
`,
    checks: [
      { label: '逐块触发 onDelta，并拼出完整回答', test: async (ctx) => {
        const chunks: string[] = [];
        const r = await ctx.exp.streamAsk('介绍一下杭州', (c: string) => chunks.push(c));
        ctx.expect(chunks.length >= 3, `只收到 ${chunks.length} 个片段，应该分多块流式返回。`);
        ctx.expect(r.aborted === false && r.text === chunks.join('') && r.text.includes('西湖'), `返回：${JSON.stringify(r)}`);
      }},
      { label: '中途调用 abort 时停止并返回已收到的片段', test: async (ctx) => {
        const controller = new AbortController();
        const chunks: string[] = [];
        const r = await ctx.exp.streamAsk('介绍一下北京', (c: string) => {
          chunks.push(c);
          if (chunks.length >= 2) controller.abort();
        }, controller.signal);
        ctx.expect(r.aborted === true, `应该标记 aborted: true，实际：${JSON.stringify(r)}`);
        ctx.expect(chunks.length === 2 && r.text === chunks.join(''), `取消后又收了多余片段：${chunks.length}`);
      }},
      { label: '换一个问题也能完整流式返回', test: async (ctx) => {
        const chunks: string[] = [];
        const r = await ctx.exp.streamAsk('介绍一下北京', (c: string) => chunks.push(c));
        ctx.expect(r.aborted === false && r.text === chunks.join('') && r.text.includes('故宫'), `问北京时返回：${JSON.stringify(r)}。是不是把问题写死了？`);
      }},
    ],
    mistakes: [
      { name: '忘了传 signal', replace: ['      { signal },\n', ''], fails: '中途调用 abort 时停止并返回已收到的片段' },
    ],
  },

  'mcp-jsonrpc': {
    num: 'E3', chapter: CHE, title: '手写 MCP：用 JSON-RPC 列出并调用工具',
    goal: '直接发送 JSON-RPC 2.0 消息完成 MCP 握手、列出工具和调用工具。',
    body: [
      'MCP（Model Context Protocol）把工具做成独立服务，客户端和服务端通过 JSON-RPC 2.0 通信。每条请求都有 <code>jsonrpc: "2.0"</code>、<code>id</code>、<code>method</code> 和 <code>params</code>。',
      '沙箱里提供了一个模拟 MCP 服务端 <code>mcpTransport(message)</code>。起点代码没按 JSON-RPC 2.0 格式发消息，服务端直接拒绝。',
    ],
    task: [
      '发送 <code>initialize</code> 消息握手（带 <code>jsonrpc: "2.0"</code>、<code>id: 1</code>）。',
      '发送 <code>tools/list</code> 拿回服务端暴露的工具列表。',
      '发送 <code>tools/call</code> 调用 <code>get_weather</code>（参数 <code>{ city }</code>），解析 <code>result.content[0].text</code> 并返回 <code>{ toolNames, weather }</code>。',
    ],
    api: [['mcpTransport(message)', '沙箱内的模拟 MCP 服务端，接收标准 JSON-RPC 2.0 请求，支持 initialize、tools/list 和 tools/call。']],
    hints: [
      '<code>tools/call</code> 的 <code>params</code> 格式是 <code>{ name: "get_weather", arguments: { city } }</code>。',
      'MCP 工具结果放在 <code>callRes.result.content[0].text</code> 里，是一个 JSON 字符串，用 <code>JSON.parse</code> 解析。',
    ],
    after: '看清这三条 JSON-RPC 消息，MCP 就不再神秘：无非是用统一格式发现工具（tools/list）和调用工具（tools/call）。下一节用 SDK 省去手拼消息的麻烦。',
    tryNext: '试着用 tools/call 调用 get_air_quality 查北京空气质量。',
    file: 'mcp-jsonrpc.ts', provides: ['mcpTransport'], exports: ['main', 'queryViaMcp'],
    starter: `// 已提供：mcpTransport(message)（沙箱模拟的 MCP 服务端）

async function queryViaMcp(city: string) {
  // TODO：发送标准 JSON-RPC 2.0 的 initialize、tools/list、tools/call
  const res = await mcpTransport({ method: "tools/list" });
  return { toolNames: [], weather: res };
}

async function main() {
  console.log(await queryViaMcp("杭州"));
}
`,
    practice: `// 已提供：mcpTransport(message)（沙箱模拟的 MCP 服务端）

async function queryViaMcp(city: string) {
  // 1. 握手：initialize
@@  await mcpTransport({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2024-11-05" } });
  // 2. 列出服务端提供的全部工具：tools/list
@@  const listRes = await mcpTransport({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} });
@@  const toolNames = listRes.result.tools.map((t: any) => t.name);
  // 3. 调用指定工具：tools/call
@@  const callRes = await mcpTransport({
@@    jsonrpc: "2.0",
@@    id: 3,
@@    method: "tools/call",
    // params 里放工具名 name 和参数 arguments
@@    params: { name: "get_weather", arguments: { city } },
@@  });
@@  const weather = JSON.parse(callRes.result.content[0].text);
  return { toolNames, weather };
}

async function main() {
  console.log(await queryViaMcp("杭州"));
}
`,
    checks: [
      { label: '依次发送了合法的 initialize、tools/list、tools/call', test: async (ctx) => {
        await ctx.exp.queryViaMcp('杭州');
        const methods = ctx.trace().filter((s) => s.kind === 'tool' && String(s.name).startsWith('mcp:')).map((s) => s.name);
        ctx.expect(methods.join(',') === 'mcp:initialize,mcp:tools/list,mcp:tools/call', `实际调用顺序：${methods.join(',')}`);
      }},
      { label: '列出了服务端工具并拿到杭州天气', test: async (ctx) => {
        const r = await ctx.exp.queryViaMcp('杭州');
        ctx.expect(r.toolNames.includes('get_weather') && r.weather && r.weather.temp === 18, `返回：${JSON.stringify(r)}`);
      }},
      { label: '换一个城市也能查对', test: async (ctx) => {
        const r = await ctx.exp.queryViaMcp('北京');
        ctx.expect(r.weather && r.weather.city === '北京' && r.weather.temp === 6, `查北京返回：${JSON.stringify(r)}`);
      }},
    ],
    mistakes: [
      { name: '漏写了 jsonrpc: "2.0"', replace: ['jsonrpc: "2.0", id: 2', 'id: 2'], fails: '依次发送了合法的 initialize、tools/list、tools/call' },
    ],
  },

  'mcp-sdk': {
    num: 'E4', chapter: CHE, title: '用 MCP SDK 连接一个服务',
    goal: '用 MCP 客户端 SDK 动态发现工具、转成模型工具说明，并在循环里通过 mcpClient.callTool 执行。',
    body: [
      '真实项目里不会手拼 JSON-RPC，而是用官方 <code>@modelcontextprotocol/sdk</code> 的 <code>Client</code> 和传输层（如 <code>StdioClientTransport</code>）。',
      '<strong>模拟说明</strong>：浏览器沙箱里无法启动本地子进程和真实 npm 包，本课提供的 <code>McpClient</code> 与 <code>mockMcpTransport</code> 是与官方 SDK 方法签名一致的最小模拟客户端（<code>connect</code> / <code>listTools</code> / <code>callTool</code> / <code>close</code>），底层仍走模拟天气数据。',
    ],
    task: [
      '创建 <code>new McpClient({ name: "agent-lab", version: "1.0.0" })</code>，调用 <code>await mcpClient.connect(mockMcpTransport)</code>。',
      '调用 <code>await mcpClient.listTools()</code>，把每个 MCP 工具的 <code>inputSchema</code> 映射成 Responses API 要求的 <code>parameters</code>。',
      '跑完 Agent 循环，用 <code>await mcpClient.callTool({ name, arguments })</code> 执行工具，并在 <code>finally</code> 里调用 <code>await mcpClient.close()</code>。',
    ],
    api: [
      ['McpClient / mockMcpTransport', '接口对齐官方 MCP TypeScript SDK 的最小模拟客户端和传输层。'],
      ['client.responses.create({ model, input, tools })', '收到转换后的工具列表后发起工具调用。'],
    ],
    hints: [
      'MCP 工具字段是 <code>inputSchema</code>，OpenAI Responses API 工具字段是 <code>{ type: "function", name, description, parameters: t.inputSchema }</code>。',
      '<code>mcpClient.callTool</code> 返回 <code>{ content: [{ type: "text", text }] }</code>，取出 <code>res.content[0].text</code> 放进 <code>function_call_output.output</code>。',
    ],
    after: '有了 MCP，Agent 代码里不用再写死每个工具的 Schema 和实现：换一个 MCP 服务，重启连接就能自动发现新工具。',
    tryNext: '把问题改成"北京空气怎么样？"，确认 Agent 自动发现了 MCP 服务里的第二个工具。',
    file: 'mcp-sdk.ts', provides: ['McpClient', 'mockMcpTransport'], exports: ['main', 'runWithMcp'],
    starter: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：McpClient（模拟官方 MCP SDK）、mockMcpTransport

async function runWithMcp(question: string) {
  // TODO：连接 MCP 服务，把 listTools() 转换成模型可用的 tools，再用 callTool() 执行
  const res = await client.responses.create({ model: "gpt-4.1-mini", input: question });
  return res.output_text;
}

async function main() {
  console.log(await runWithMcp("杭州今天天气怎么样？"));
}
`,
    practice: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：McpClient（模拟官方 MCP SDK）、mockMcpTransport

async function runWithMcp(question: string) {
@@  const mcpClient = new McpClient({ name: "agent-lab", version: "1.0.0" });
@@  await mcpClient.connect(mockMcpTransport);
@@  try {
    // 动态拉取工具列表，并把 inputSchema 映射为 Responses API 的 parameters
@@    const { tools: mcpTools } = await mcpClient.listTools();
@@    const tools = mcpTools.map((t: any) => ({ type: "function", name: t.name, description: t.description, parameters: t.inputSchema }));
    const input: any[] = [{ role: "user", content: question }];
    for (let step = 0; step < 5; step++) {
      const res = await client.responses.create({ model: "gpt-4.1-mini", input, tools });
      const calls = res.output.filter((i: any) => i.type === "function_call");
      if (calls.length === 0) return res.output_text;
      for (const call of calls) {
        // 通过 MCP 客户端执行工具并取回文本结果
@@        const toolRes = await mcpClient.callTool({ name: call.name, arguments: JSON.parse(call.arguments || "{}") });
@@        input.push(call, { type: "function_call_output", call_id: call.call_id, output: toolRes.content[0].text });
      }
    }
    return "已达到步数上限";
@@  } finally {
@@    await mcpClient.close();
@@  }
}

async function main() {
  console.log(await runWithMcp("杭州今天天气怎么样？"));
}
`,
    checks: [
      { label: '通过 MCP 动态发现工具并答出杭州天气', test: async (ctx) => {
        const a = await ctx.exp.runWithMcp('杭州今天天气怎么样？');
        const mcpCalls = ctx.trace().filter((s) => s.kind === 'tool' && String(s.name).startsWith('mcp:')).map((s) => s.name);
        ctx.expect(mcpCalls.includes('mcp:tools/list') && mcpCalls.includes('mcp:tools/call'), `MCP 调用记录：${mcpCalls.join(',')}`);
        ctx.expect(typeof a === 'string' && a.includes('18°C'), `回答：${a}`);
      }},
      { label: '不改代码也能调用 MCP 暴露的空气质量工具', test: async (ctx) => {
        const a = await ctx.exp.runWithMcp('北京空气怎么样？');
        ctx.expect(typeof a === 'string' && a.includes('128'), `问北京空气回答：${a}`);
      }},
      { label: '用完后关闭了 MCP 连接', test: async (ctx) => {
        await ctx.exp.runWithMcp('杭州今天天气怎么样？');
        const names = ctx.trace().filter((s) => s.kind === 'tool' && String(s.name).startsWith('mcp:')).map((s) => s.name);
        ctx.expect(names[names.length - 1] === 'mcp:close', `MCP 调用记录：${names.join(',')}，最后应该调用 mcpClient.close()。`);
      }},
    ],
    mistakes: [
      { name: '忘了把 inputSchema 改成 parameters', replace: ['parameters: t.inputSchema', 'inputSchema: t.inputSchema'], fails: '通过 MCP 动态发现工具并答出杭州天气' },
    ],
  },

  'plan-and-execute': {
    num: 'E5', chapter: CHE, title: '先列计划再执行',
    goal: '面对多步任务，先让模型生成结构化步骤列表，再按步骤依次执行并汇总结果。',
    body: [
      '一步步即兴发挥有时会走偏。对于步骤清晰的任务，可以先用一次结构化调用列出计划 <code>steps: string[]</code>，再逐条执行。',
      '起点代码跳过规划，直接把复杂目标丢给模型，没有形成分步计划和每步产出。',
    ],
    task: [
      '先请求一次模型（带"拆解步骤/计划"的 <code>instructions</code> 和 <code>json_schema</code>），解析出 <code>plan: string[]</code>。',
      '依次执行每一步（调用已提供的 <code>runStep</code> 逻辑或带工具的循环），把每步输出收集进 <code>results</code>。',
      '返回 <code>{ plan, results, summary }</code>，其中 <code>summary</code> 是最后一步的结果。',
    ],
    api: [
      ['client.responses.create({ model, instructions, input, text, tools })', '带计划 instructions + json_schema 时返回 { steps: string[] }。'],
      ['tools / runTool(call)', '执行具体步骤时调用天气工具。'],
    ],
    hints: [
      '执行一步时，可以把之前步骤的 <code>results</code> 拼进提示，让最后一步"汇总对比"能看到前面查到的温度。',
      '每步跑一个小型工具循环（最多 3 步），拿到文本结果后 push 进 <code>results</code>。',
    ],
    after: '先规划再执行（Plan-and-Execute）让过程更可控，也方便在执行前把计划展示给人确认或修改。代价是多了规划的延迟，任务太简单时反而没必要。',
    tryNext: '把目标改成"对比上海和广州的天气"，观察生成的 plan 是否自动换成了上海和广州。',
    file: 'plan-and-execute.ts', provides: ['tools', 'runTool'], exports: ['main', 'planAndExecute'],
    starter: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：tools、runTool()

async function runStep(task: string) {
  const input: any[] = [{ role: "user", content: task }];
  for (let i = 0; i < 3; i++) {
    const res = await client.responses.create({ model: "gpt-4.1-mini", input, tools });
    const calls = res.output.filter((o: any) => o.type === "function_call");
    if (calls.length === 0) return res.output_text;
    for (const c of calls) input.push(c, runTool(c));
  }
  return "";
}

async function planAndExecute(goal: string) {
  // TODO：没有先生成计划，直接当成一步执行
  const summary = await runStep(goal);
  return { plan: [] as string[], results: [summary], summary };
}

async function main() {
  console.log(await planAndExecute("对比杭州和北京的天气并给出总结"));
}
`,
    practice: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：tools、runTool()

async function runStep(task: string) {
  const input: any[] = [{ role: "user", content: task }];
  for (let i = 0; i < 3; i++) {
    const res = await client.responses.create({ model: "gpt-4.1-mini", input, tools });
    const calls = res.output.filter((o: any) => o.type === "function_call");
    if (calls.length === 0) return res.output_text;
    for (const c of calls) input.push(c, runTool(c));
  }
  return "";
}

async function planAndExecute(goal: string) {
  // 1. 先让模型产出结构化步骤计划
@@  const planRes = await client.responses.create({
@@    model: "gpt-4.1-mini",
@@    instructions: "把目标拆解成按顺序执行的简短计划步骤，输出 JSON。",
@@    input: goal,
@@    text: { format: { type: "json_schema", name: "plan", schema: { type: "object", properties: { steps: { type: "array" } }, required: ["steps"] } } },
@@  });
@@  const plan: string[] = JSON.parse(planRes.output_text).steps;
  // 2. 按计划逐步执行，把前序结果传给后续步骤
@@  const results: string[] = [];
@@  for (const step of plan) {
    // 拼上已有结果再执行当前步骤
@@    const prompt = results.length ? step + "\\n已有结果：" + results.join("；") : step;
@@    results.push(await runStep(prompt));
@@  }
  return { plan, results, summary: results[results.length - 1] || "" };
}

async function main() {
  console.log(await planAndExecute("对比杭州和北京的天气并给出总结"));
}
`,
    checks: [
      { label: '先生成了包含多个步骤的计划', test: async (ctx) => {
        const r = await ctx.exp.planAndExecute('对比杭州和北京的天气并给出总结');
        ctx.expect(Array.isArray(r.plan) && r.plan.length === 3, `plan 有 ${r.plan?.length} 步，应该是 3 步。`);
      }},
      { label: '按计划依次执行并汇总两地温度', test: async (ctx) => {
        const r = await ctx.exp.planAndExecute('对比杭州和北京的天气并给出总结');
        ctx.expect(r.results.length === 3 && r.summary.includes('18°C') && r.summary.includes('6°C'), `summary：${r.summary}`);
      }},
      { label: '换上海和广州也能动态规划并执行', test: async (ctx) => {
        const r = await ctx.exp.planAndExecute('对比上海和广州的天气并给出总结');
        ctx.expect(r.plan.some((s: string) => s.includes('上海')) && r.summary.includes('16°C') && r.summary.includes('24°C'), `返回：${JSON.stringify(r)}`);
      }},
    ],
    mistakes: [
      { name: '没有把前序结果传给汇总步骤', replace: ['const prompt = results.length ? step + "\\n已有结果：" + results.join("；") : step;', 'const prompt = step;'], fails: '按计划依次执行并汇总两地温度' },
    ],
  },

  'sub-agent': {
    num: 'E6', chapter: CHE, title: '把子任务交给另一个 Agent',
    goal: '把天气和待办拆成两个上下文隔离的子 Agent，主 Agent 像调用普通工具一样分派任务。',
    body: [
      '把所有工具和十几轮中间结果全堆进一个 Agent 的 <code>input</code>，上下文会迅速变乱。把专职能力包成子 Agent（各自有独立的 <code>input</code> 和受限工具），主 Agent 只收它们的结论。',
      '起点代码直接把 <code>ask_weather_agent</code> 和 <code>ask_todo_agent</code> 当空壳返回，没有真的启动子循环。',
    ],
    task: [
      '实现 <code>runSubAgent(subTools, task)</code>：用全新的 <code>input</code> 和传入的 <code>subTools</code> 跑一次 Agent 循环，只返回最终文字。',
      '在主 Agent 里，收到 <code>ask_weather_agent</code> 时用天气 <code>tools</code> 调子 Agent；收到 <code>ask_todo_agent</code> 时用 <code>todoTools</code> 调子 Agent。',
    ],
    api: [
      ['tools / todoTools / runTool', '分别是天气工具、待办工具和执行器。'],
      ['client.responses.create({ model, input, tools })', '主 Agent 收到两个委派工具说明后，会并行分派子任务。'],
    ],
    hints: [
      '子 Agent 就是第 2 章的最小循环，区别在于每次调用都新建独立的 <code>input = [{ role: "user", content: task }]</code>。',
      '把子 Agent 的返回值包成 <code>{ summary: answer }</code> 作为 <code>function_call_output</code> 交回给主 Agent。',
    ],
    after: '多 Agent 协作最常见的落地写法，是让主 Agent 把子 Agent 当成普通工具来调用：上下文隔离、权限隔离、接口也简单。',
    tryNext: '打印主 Agent 最后一次请求的 input，确认里面只有子 Agent 的总结，没有子 Agent 内部的天气/待办原始工具轨迹。',
    file: 'sub-agent.ts', provides: ['tools', 'todoTools', 'runTool'], exports: ['main', 'runSubAgent', 'runOrchestrator'],
    starter: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：tools（天气）、todoTools（待办）、runTool()

const delegateTools = [
  { type: "function", name: "ask_weather_agent", description: "把天气查询任务交给天气子 Agent", parameters: { type: "object", properties: { task: { type: "string" } }, required: ["task"] } },
  { type: "function", name: "ask_todo_agent", description: "把待办查询任务交给待办子 Agent", parameters: { type: "object", properties: { task: { type: "string" } }, required: ["task"] } },
];

async function runSubAgent(subTools: any[], task: string) {
  // TODO：用独立的 input 和受限的 subTools 跑完子 Agent 循环
  return "未执行：" + task;
}

async function runOrchestrator(question: string) {
  const input: any[] = [{ role: "user", content: question }];
  for (let step = 0; step < 5; step++) {
    const res = await client.responses.create({ model: "gpt-4.1-mini", input, tools: delegateTools });
    const calls = res.output.filter((i: any) => i.type === "function_call");
    if (calls.length === 0) return res.output_text;
    for (const call of calls) {
      const { task } = JSON.parse(call.arguments || "{}");
      const summary = call.name === "ask_weather_agent" ? await runSubAgent(tools, task) : await runSubAgent(todoTools, task);
      input.push(call, { type: "function_call_output", call_id: call.call_id, output: JSON.stringify({ summary }) });
    }
  }
  return "已达到步数上限";
}

async function main() {
  console.log(await runOrchestrator("看看杭州天气，再查一下待办"));
}
`,
    practice: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：tools（天气）、todoTools（待办）、runTool()

const delegateTools = [
  { type: "function", name: "ask_weather_agent", description: "把天气查询任务交给天气子 Agent", parameters: { type: "object", properties: { task: { type: "string" } }, required: ["task"] } },
  { type: "function", name: "ask_todo_agent", description: "把待办查询任务交给待办子 Agent", parameters: { type: "object", properties: { task: { type: "string" } }, required: ["task"] } },
];

async function runSubAgent(subTools: any[], task: string) {
  // 每个子 Agent 有自己独立的 input 和受限工具集
@@  const input: any[] = [{ role: "user", content: task }];
@@  for (let step = 0; step < 4; step++) {
@@    const res = await client.responses.create({ model: "gpt-4.1-mini", input, tools: subTools });
@@    const calls = res.output.filter((i: any) => i.type === "function_call");
    // 子任务完成时只返回文字总结
@@    if (calls.length === 0) return res.output_text;
@@    for (const call of calls) input.push(call, runTool(call));
@@  }
  return "子任务达到步数上限";
}

async function runOrchestrator(question: string) {
  const input: any[] = [{ role: "user", content: question }];
  for (let step = 0; step < 5; step++) {
    const res = await client.responses.create({ model: "gpt-4.1-mini", input, tools: delegateTools });
    const calls = res.output.filter((i: any) => i.type === "function_call");
    if (calls.length === 0) return res.output_text;
    for (const call of calls) {
      const { task } = JSON.parse(call.arguments || "{}");
      const summary = call.name === "ask_weather_agent" ? await runSubAgent(tools, task) : await runSubAgent(todoTools, task);
      input.push(call, { type: "function_call_output", call_id: call.call_id, output: JSON.stringify({ summary }) });
    }
  }
  return "已达到步数上限";
}

async function main() {
  console.log(await runOrchestrator("看看杭州天气，再查一下待办"));
}
`,
    checks: [
      { label: '主 Agent 汇总了天气和待办两个子 Agent 的结果', test: async (ctx) => {
        const a = await ctx.exp.runOrchestrator('看看杭州天气，再查一下待办');
        ctx.expect(typeof a === 'string' && a.includes('18°C') && a.includes('买牛奶'), `回答：${a}`);
      }},
      { label: '两个子 Agent 各自只看到自己的工具', test: async (ctx) => {
        await ctx.exp.runOrchestrator('看看杭州天气，再查一下待办');
        const toolSets = ctx.trace().filter((s) => s.kind === 'model').map((s) => (s.request.tools || []).map((t: any) => t.name));
        ctx.expect(toolSets.some((names) => names.includes('get_weather') && !names.includes('list_todos')), '天气子 Agent 混入了待办工具。');
        ctx.expect(toolSets.some((names) => names.includes('list_todos') && !names.includes('get_weather')), '待办子 Agent 混入了天气工具。');
      }},
      { label: '换北京也能正常委派', test: async (ctx) => {
        const a = await ctx.exp.runOrchestrator('看看北京天气，再查一下待办');
        ctx.expect(typeof a === 'string' && a.includes('6°C') && a.includes('买牛奶'), `问北京回答：${a}`);
      }},
    ],
    mistakes: [
      { name: '子 Agent 没有循环，只发了一次模型请求', replace: ['  for (let step = 0; step < 4; step++) {', '  for (let step = 0; step < 1; step++) {'], fails: '主 Agent 汇总了天气和待办两个子 Agent 的结果' },
    ],
  },

  checkpoints: {
    num: 'E7', chapter: CHE, title: '检查点：中断后接着跑',
    goal: '每完成一步工具调用就保存任务检查点；中断恢复后从断点接着跑，不重复调用已完成的工具。',
    body: [
      '跑了三步的任务如果中途断电、进程重启或等人工审批暂停，从头再跑既浪费钱又可能重复执行副作用。保存任务检查点（checkpoint）就能从断点接着跑。',
      '本课用 <code>checkpointStore</code> 模拟持久化存储。起点代码每次都新建空 <code>input</code>，恢复后会把查天气再跑一遍。',
    ],
    task: [
      '启动时先用 <code>checkpointStore.load(taskId)</code> 恢复 <code>input</code> 和已执行步数；没有就新建。',
      '每执行完一轮工具调用，立刻用 <code>checkpointStore.save(taskId, { input, status: "running" })</code> 存盘。',
      '支持 <code>pauseAfterStep</code> 参数模拟中断：如果已到达暂停点，返回 <code>{ status: "paused", answer: "" }</code>；拿到最终回答后保存 <code>status: "done"</code> 并返回。',
    ],
    api: [
      ['checkpointStore', '包含 save(taskId, data)、load(taskId)、clear(taskId) 的检查点存储。'],
      ['model / tools / runTool', '同主线课程。'],
    ],
    hints: [
      '<code>const saved = checkpointStore.load(taskId);</code>，如果 <code>saved?.status === "done"</code> 直接返回 <code>{ status: "done", answer: saved.answer }</code>。',
      '拿到新工具结果并 push 进 <code>input</code> 后，先 <code>checkpointStore.save(...)</code>，再判断是否到了 <code>pauseAfterStep</code>。',
    ],
    after: '真实环境里，检查点会写进数据库或由 Temporal、LangGraph Checkpointer 这类引擎托管。核心数据结构就是你刚才保存的 input 和 status。',
    tryNext: '任务完成后再用同一个 taskId 再调一次 runWithCheckpoint，确认模型请求次数为 0。',
    file: 'checkpoints.ts', provides: ['tools', 'runTool', 'checkpointStore'], exports: ['main', 'runWithCheckpoint'],
    starter: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：tools、runTool()、checkpointStore

async function runWithCheckpoint(taskId: string, question: string, pauseAfterStep?: number) {
  // TODO：没有从 checkpointStore 恢复，也没有保存每一步进度
  const input: any[] = [{ role: "user", content: question }];
  for (let step = 0; step < 5; step++) {
    const res = await client.responses.create({ model: "gpt-4.1-mini", input, tools });
    const calls = res.output.filter((i: any) => i.type === "function_call");
    if (calls.length === 0) return { status: "done", answer: res.output_text };
    for (const call of calls) input.push(call, runTool(call));
    if (pauseAfterStep != null && step + 1 >= pauseAfterStep) return { status: "paused", answer: "" };
  }
  return { status: "limit", answer: "" };
}

async function main() {
  console.log("第一次（第 1 步后中断）：", await runWithCheckpoint("job-1", "杭州现在适合跑步吗？", 1));
  console.log("恢复继续跑：", await runWithCheckpoint("job-1", "杭州现在适合跑步吗？"));
}
`,
    practice: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：tools、runTool()、checkpointStore

async function runWithCheckpoint(taskId: string, question: string, pauseAfterStep?: number) {
  // 1. 先尝试从检查点恢复；已经完成就直接返回
@@  const saved = checkpointStore.load(taskId);
@@  if (saved && saved.status === "done") return { status: "done", answer: saved.answer };
@@  const input: any[] = saved ? saved.input : [{ role: "user", content: question }];

  for (let step = 0; step < 5; step++) {
    const res = await client.responses.create({ model: "gpt-4.1-mini", input, tools });
    const calls = res.output.filter((i: any) => i.type === "function_call");
    if (calls.length === 0) {
      // 2. 完成时存盘，避免重复运行
@@      checkpointStore.save(taskId, { input, status: "done", answer: res.output_text });
      return { status: "done", answer: res.output_text };
    }
    for (const call of calls) input.push(call, runTool(call));
    // 3. 每轮工具执行完立刻保存检查点
@@    checkpointStore.save(taskId, { input, status: "running" });
    if (pauseAfterStep != null && step + 1 >= pauseAfterStep) return { status: "paused", answer: "" };
  }
  return { status: "limit", answer: "" };
}

async function main() {
  console.log("第一次（第 1 步后中断）：", await runWithCheckpoint("job-1", "杭州现在适合跑步吗？", 1));
  console.log("恢复继续跑：", await runWithCheckpoint("job-1", "杭州现在适合跑步吗？"));
}
`,
    checks: [
      { label: '中断后恢复能得出完整回答', test: async (ctx) => {
        const p = await ctx.exp.runWithCheckpoint('job-1', '杭州现在适合跑步吗？', 1);
        ctx.expect(p && p.status === 'paused', `第一次应该暂停，实际：${JSON.stringify(p)}`);
        const r = await ctx.exp.runWithCheckpoint('job-1', '杭州现在适合跑步吗？');
        ctx.expect(r && r.status === 'done' && r.answer.includes('18°C') && r.answer.includes('42'), `恢复后结果：${JSON.stringify(r)}`);
      }},
      { label: '恢复时不会重复调用已完成的 getWeather', test: async (ctx) => {
        await ctx.exp.runWithCheckpoint('job-2', '杭州现在适合跑步吗？', 1);
        await ctx.exp.runWithCheckpoint('job-2', '杭州现在适合跑步吗？');
        const weatherCalls = ctx.trace().filter((s) => s.kind === 'tool' && s.name === 'getWeather');
        ctx.expect(weatherCalls.length === 1, `getWeather 被调用了 ${weatherCalls.length} 次，恢复时应该跳过已完成的步骤，总共只调 1 次。`);
      }},
      { label: '已完成的任务再次调用直接返回，不请求模型', test: async (ctx) => {
        await ctx.exp.runWithCheckpoint('job-3', '杭州今天天气怎么样？');
        const before = ctx.calls();
        const r = await ctx.exp.runWithCheckpoint('job-3', '杭州今天天气怎么样？');
        ctx.expect(ctx.calls() === before && r.status === 'done' && r.answer.includes('18°C'), '已完成任务再次调用时不应重复请求模型。');
      }},
    ],
    mistakes: [
      { name: '忘了保存中间检查点，恢复后又重新查了天气', replace: ['    checkpointStore.save(taskId, { input, status: "running" });\n', ''], fails: '恢复时不会重复调用已完成的 getWeather' },
    ],
  },

  'user-memory': {
    num: 'E8', chapter: CHE, title: '跨会话记住用户偏好',
    goal: '把用户提到的常驻城市和回答风格存进 memoryStore，新会话自动注入 instructions。',
    body: [
      '第 3 章的上下文只在同一次对话里有效；关掉窗口重开一个新会话，<code>input</code> 又清空了。跨会话记忆的做法是把长期偏好存进外部存储，每次开新会话时读出来拼进 <code>instructions</code>。',
      '起点代码没有读写 <code>memoryStore</code>，所以第二段新会话问"我这边今天多少度？"时，模型完全不知道你在哪。',
    ],
    task: [
      '先用 <code>memoryStore.get(userId)</code> 取出已有偏好。',
      '如果本次问题里出现"我住在XX"就更新 <code>prefs.city</code>，出现"简短"就更新 <code>prefs.brief = true</code>，并写回 <code>memoryStore.set(userId, prefs)</code>。',
      '把记住的偏好拼成 <code>instructions</code>（例如 <code>"用户常驻城市：" + prefs.city</code>，如果 <code>brief</code> 再加"只用一句话简短回答"）发给模型。',
    ],
    api: [
      ['memoryStore', '提供 get(userId) 和 set(userId, prefs) 的跨会话记忆存储。'],
      ['client.responses.create({ model, instructions, input, tools })', '问"我这边多少度？"时会从 instructions 里找用户常驻城市。'],
    ],
    hints: [
      '用正则提取城市：<code>question.match(/我住在([\\u4e00-\\u9fa5]{2,3})/)</code>。',
      '注意每次 <code>chatSession</code> 都是全新的 <code>input = [{ role: "user", content: question }]</code>，靠 <code>memoryStore</code> 跨会话传递偏好。',
    ],
    after: '短期上下文靠 input，长期偏好靠外部记忆库。记得让用户能查看、修改和清空自己的记忆，避免存进过时或错误的信息。',
    tryNext: '换一个 userId（如 "u2"）问"我这边多少度？"，确认不同用户的记忆互相隔离。',
    file: 'user-memory.ts', provides: ['tools', 'runTool', 'memoryStore'], exports: ['main', 'chatSession'],
    starter: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：tools、runTool()、memoryStore

async function chatSession(userId: string, question: string) {
  // TODO：没有读写 memoryStore，新会话记不住用户偏好
  const input: any[] = [{ role: "user", content: question }];
  for (let step = 0; step < 4; step++) {
    const res = await client.responses.create({ model: "gpt-4.1-mini", input, tools });
    const calls = res.output.filter((i: any) => i.type === "function_call");
    if (calls.length === 0) return res.output_text;
    for (const call of calls) input.push(call, runTool(call));
  }
  return "已达到步数上限";
}

async function main() {
  console.log("会话 1：", await chatSession("u1", "我住在成都，以后请简短回答。"));
  console.log("会话 2：", await chatSession("u1", "今天我这边多少度？"));
}
`,
    practice: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：tools、runTool()、memoryStore

async function chatSession(userId: string, question: string) {
  // 1. 读取该用户的长期偏好，并从当前话里更新偏好
@@  const prefs = memoryStore.get(userId);
@@  const cityMatch = question.match(/我住在([\u4e00-\u9fa5]{2,3})/);
@@  if (cityMatch) prefs.city = cityMatch[1];
@@  if (question.includes("简短")) prefs.brief = true;
  // 把更新后的偏好保存回 memoryStore
@@  memoryStore.set(userId, prefs);

  // 2. 把偏好拼进 instructions，注入本次全新会话
@@  const parts: string[] = [];
@@  if (prefs.city) parts.push("用户常驻城市：" + prefs.city);
@@  if (prefs.brief) parts.push("只用一句话简短回答。");
@@  const instructions = parts.join(" ");

  const input: any[] = [{ role: "user", content: question }];
  for (let step = 0; step < 4; step++) {
    const res = await client.responses.create({ model: "gpt-4.1-mini", instructions, input, tools });
    const calls = res.output.filter((i: any) => i.type === "function_call");
    if (calls.length === 0) return res.output_text;
    for (const call of calls) input.push(call, runTool(call));
  }
  return "已达到步数上限";
}

async function main() {
  console.log("会话 1：", await chatSession("u1", "我住在成都，以后请简短回答。"));
  console.log("会话 2：", await chatSession("u1", "今天我这边多少度？"));
}
`,
    checks: [
      { label: '新会话能记住上一会话说过的城市并查出温度', test: async (ctx) => {
        await ctx.exp.chatSession('u1', '我住在成都，以后请简短回答。');
        const a = await ctx.exp.chatSession('u1', '今天我这边多少度？');
        ctx.expect(typeof a === 'string' && a.includes('成都') && a.includes('14°C'), `会话 2 回答：${a}`);
      }},
      { label: '不同 userId 的记忆互不串扰', test: async (ctx) => {
        await ctx.exp.chatSession('u1', '我住在成都。');
        const a = await ctx.exp.chatSession('u2', '今天我这边多少度？');
        ctx.expect(typeof a === 'string' && a.includes('不知道'), `u2 不该知道 u1 的城市：${a}`);
      }},
      { label: '换一个城市（如广州）也能记住', test: async (ctx) => {
        await ctx.exp.chatSession('u3', '我住在广州。');
        const a = await ctx.exp.chatSession('u3', '今天我这边多少度？');
        ctx.expect(typeof a === 'string' && a.includes('广州') && a.includes('24°C'), `u3 回答：${a}`);
      }},
    ],
    mistakes: [
      { name: '忘了把 instructions 传给 model', replace: ['client.responses.create({ model: "gpt-4.1-mini", instructions, input, tools })', 'client.responses.create({ model: "gpt-4.1-mini", input, tools })'], fails: '新会话能记住上一会话说过的城市并查出温度' },
    ],
  },

  'framework-loop': {
    num: 'E9', chapter: CHE, title: '对照框架：LangGraph 与 Agents SDK 里的同一个循环',
    goal: '用极简等价的 StateGraph 和 SdkAgent 跑同一道天气题，看清框架外壳下还是第 2 章的同一个循环。',
    body: [
      'LangGraph 把 Agent 写成状态图（节点 + 条件边），OpenAI Agents SDK 把 Agent 写成配置对象 + <code>run()</code>。表面写法差别很大，底层跑的都是第 2 章那个循环：请求模型 -> 有工具调用就执行并回到模型 -> 没有就结束。',
      '<strong>模拟说明</strong>：本课提供的 <code>StateGraph</code> 和 <code>SdkAgent / runSdkAgent</code> 是 30 行极简等价实现，只保留最核心的图执行与循环封装；真实框架还包含持久化、流式、Handoff、可视化追踪等工程能力，但核心控制流完全一致。',
    ],
    task: [
      '给 <code>StateGraph</code> 补上 <code>model</code> 节点的条件边：有工具调用去 <code>"tools"</code>，没有就去 <code>END</code>。',
      '补上从 <code>"tools"</code> 回到 <code>"model"</code> 的边，让图能循环起来。',
      '在 <code>compareFrameworks(question)</code> 里同时运行图和 <code>runSdkAgent</code>，返回 <code>{ graphAnswer, sdkAnswer }</code>。',
    ],
    api: [
      ['StateGraph / START / END', '极简 LangGraph 等价接口：addNode / addEdge / addConditionalEdges / compile().invoke(state)。'],
      ['SdkAgent / runSdkAgent(agent, question)', '极简 OpenAI Agents SDK 等价接口，返回 { finalOutput }。'],
    ],
    hints: [
      '条件边写法：<code>.addConditionalEdges("model", (s: any) => s.calls.length > 0 ? "tools" : END)</code>。',
      '工具执行完要回到模型：<code>.addEdge("tools", "model")</code>。',
    ],
    after: '看懂了手写的 20 行循环，再看任何 Agent 框架都不再是黑盒：你可以清楚判断什么时候该直接手写循环，什么时候才值得引入框架。',
    tryNext: '把问题换成"杭州现在适合跑步吗？"，观察 StateGraph 的 model -> tools -> model 走了两圈。',
    file: 'framework-loop.ts', provides: ['tools', 'runTool', 'StateGraph', 'START', 'END', 'SdkAgent', 'runSdkAgent'], exports: ['main', 'compareFrameworks'],
    starter: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：tools、runTool()，以及极简等价的 StateGraph/START/END 与 SdkAgent/runSdkAgent

function buildGraph() {
  return new StateGraph()
    .addNode("model", async (state: any) => {
      const res = await client.responses.create({ model: "gpt-4.1-mini", input: state.input, tools });
      const calls = res.output.filter((i: any) => i.type === "function_call");
      return { calls, answer: res.output_text };
    })
    .addNode("tools", (state: any) => {
      const next = [...state.input];
      for (const call of state.calls) next.push(call, runTool(call));
      return { input: next, calls: [] };
    })
    .addEdge(START, "model")
    // TODO：缺少条件边和从 tools 回到 model 的边，图走一步就停了
    .addEdge("model", END)
    .compile();
}

async function compareFrameworks(question: string) {
  const graph = buildGraph();
  const state = await graph.invoke({ input: [{ role: "user", content: question }], calls: [], answer: "" });
  const sdkAgent = new SdkAgent({ name: "weather", instructions: "查天气并回答", tools });
  const sdkRes = await runSdkAgent(sdkAgent, question);
  return { graphAnswer: state.answer, sdkAnswer: sdkRes.finalOutput };
}

async function main() {
  console.log(await compareFrameworks("杭州现在适合跑步吗？"));
}
`,
    practice: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：tools、runTool()，以及极简等价的 StateGraph/START/END 与 SdkAgent/runSdkAgent

function buildGraph() {
  return new StateGraph()
    .addNode("model", async (state: any) => {
      const res = await client.responses.create({ model: "gpt-4.1-mini", input: state.input, tools });
      const calls = res.output.filter((i: any) => i.type === "function_call");
      return { calls, answer: res.output_text };
    })
    .addNode("tools", (state: any) => {
      const next = [...state.input];
      for (const call of state.calls) next.push(call, runTool(call));
      return { input: next, calls: [] };
    })
    .addEdge(START, "model")
    // 条件边：有工具调用去 tools，否则结束
@@    .addConditionalEdges("model", (state: any) => (state.calls.length > 0 ? "tools" : END))
    // 工具跑完回到 model，形成和第 2 章相同的循环
@@    .addEdge("tools", "model")
    .compile();
}

async function compareFrameworks(question: string) {
  const graph = buildGraph();
  const state = await graph.invoke({ input: [{ role: "user", content: question }], calls: [], answer: "" });
  const sdkAgent = new SdkAgent({ name: "weather", instructions: "查天气并回答", tools });
  const sdkRes = await runSdkAgent(sdkAgent, question);
  return { graphAnswer: state.answer, sdkAnswer: sdkRes.finalOutput };
}

async function main() {
  console.log(await compareFrameworks("杭州现在适合跑步吗？"));
}
`,
    checks: [
      { label: 'StateGraph 走完多步循环并得到最终回答', test: async (ctx) => {
        const r = await ctx.exp.compareFrameworks('杭州现在适合跑步吗？');
        ctx.expect(typeof r.graphAnswer === 'string' && r.graphAnswer.includes('18°C') && r.graphAnswer.includes('42'), `graphAnswer：${r.graphAnswer}`);
      }},
      { label: 'StateGraph 和 SdkAgent 得出一致的结果', test: async (ctx) => {
        const r = await ctx.exp.compareFrameworks('杭州现在适合跑步吗？');
        ctx.expect(r.graphAnswer === r.sdkAnswer, `两者结果不同：graph="${r.graphAnswer}"，sdk="${r.sdkAnswer}"`);
      }},
      { label: '换一个不需要工具的问题也能立刻结束', test: async (ctx) => {
        const r = await ctx.exp.compareFrameworks('你好');
        ctx.expect(r.graphAnswer.includes('你好') && r.graphAnswer === r.sdkAnswer, `回答：${JSON.stringify(r)}`);
      }},
    ],
    mistakes: [
      { name: '忘了从 tools 回到 model 的边', replace: ['    .addEdge("tools", "model")\n', ''], fails: 'StateGraph 走完多步循环并得到最终回答' },
    ],
  },
};
