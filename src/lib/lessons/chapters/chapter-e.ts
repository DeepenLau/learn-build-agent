/* eslint-disable @typescript-eslint/no-explicit-any -- 检查读取的是沙箱返回的松散数据 */
import type { LessonData } from '../types';

// 选修课时（E1～E8，互不依赖）
const CHE = '选修 · 流式、协议与框架';

export const chapterE: Record<string, LessonData> = {
  streaming: {
    num: 'E1', chapter: CHE, title: '流式输出与中途取消',
    goal: '用 for await 逐块读取模型流式输出，并在触发 AbortController 时及时中断。',
    body: [
      '长回答如果等全部生成完再显示，用户要干等好几秒。流式输出（Streaming）让模型每生成几个字就发一个 <code>response.output_text.delta</code> 事件。',
      '请求里加上 <code>stream: true</code> 后，<code>client.responses.create</code> 返回一串事件，可以用 <code>for await</code> 逐个读取。',
      '起点代码还是一次性拿完整响应，<code>onDelta</code> 从未被调用，也无法中途停止。',
      '<code>main</code> 已经写好：每收到一块就用 <code>process.stdout.write</code> 打印出来。它和 <code>console.log</code> 的区别是打印完不换行，所以一块块文字会接成一段。',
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
    tryNext: '在 main 里建一个 AbortController，把 controller.signal 传给 streamAsk，收到 5 块以后调用 controller.abort()，看看文字停在哪里。',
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
  let count = 0;
  const res = await streamAsk("介绍一下杭州", (chunk) => {
    count++;
    // 收到一块就打印一块，不换行，文字接成一段
    process.stdout.write(chunk);
  });
  // 一块都没收到，说明没走流式，只能一次性打印完整回答
  if (count === 0) console.log(res.text);
  console.log("\\n收到片段数：", count);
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
  let count = 0;
  const res = await streamAsk("介绍一下杭州", (chunk) => {
    count++;
    // 收到一块就打印一块，不换行，文字接成一段
    process.stdout.write(chunk);
  });
  // 一块都没收到，说明没走流式，只能一次性打印完整回答
  if (count === 0) console.log(res.text);
  console.log("\\n收到片段数：", count);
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

  'mcp-sdk': {
    num: 'E2', chapter: CHE, title: '给 miniAgent 接上 MCP 服务',
    goal: '用官方 MCP SDK 连上一个工具服务，让第 2 章的最小 Agent 改用服务提供的工具。',
    body: [
      'MCP 把工具放进一个单独运行的服务。Agent 连上服务，用 <code>listTools()</code> 拿工具列表，用 <code>callTool()</code> 执行工具。换一个服务，Agent 的代码不用改。',
      '起点是 2.6 的 <code>runAgent</code>，用的还是写死的本地工具，<strong>先点「运行」看它回答</strong>。这一课只改工具从哪来、交给谁执行，循环不动。',
      '<strong>模拟说明</strong><ul><li>沙箱里的 SDK 和 <code>weather-server.js</code> 都是模拟的，写法与官方 SDK v2（<code>@modelcontextprotocol/client</code>）一致。</li><li>在本地运行时装好这个包，把 <code>args</code> 换成你自己的服务脚本。</li></ul>',
      '改完再运行，打开「轨迹」：<code>mcp:</code> 开头的几步就是 SDK 替你发出的 JSON-RPC 消息。',
    ],
    task: [
      '创建 <code>Client</code>，<code>connect</code> 到 <code>weather-server.js</code>，用完在 <code>finally</code> 里 <code>close()</code>。',
      '用 <code>listTools()</code> 的结果替换写死的 <code>tools</code>，<code>inputSchema</code> 改名为 <code>parameters</code>。',
      '用 <code>callTool()</code> 替换 <code>runTool()</code>，把 <code>content[0].text</code> 交回模型。',
    ],
    api: [
      ['streamResponse(request)', '写在文件开头：用 stream: true 请求模型，边生成边打印文字，返回完整回复，用法和 client.responses.create 一样。'],
      ['Client', 'connect(transport) 完成握手；listTools() 返回 { tools }；callTool({ name, arguments }) 返回 { content, isError }；close() 断开连接。'],
      ['StdioClientTransport', '把服务脚本作为子进程启动。沙箱里只有 weather-server.js。'],
      ['tools、runTool(call)', '第 2 章的本地工具，改完就用不到了。'],
    ],
    hints: [
      '连接的写法：<code>new Client({ name: "agent-lab", version: "1.0.0" })</code>，transport 是 <code>new StdioClientTransport({ command: "node", args: ["weather-server.js"] })</code>。',
      'Responses API 的工具写成 <code>{ type: "function", name, description, parameters: t.inputSchema }</code>。',
      '<code>call.arguments</code> 是 JSON 字符串，先 <code>JSON.parse</code> 再传给 <code>callTool</code>。',
      '工具执行失败时，<code>callTool</code> 返回 <code>isError: true</code>，错误说明也在 <code>content[0].text</code> 里，照样交回模型。原来的 try/catch 留着，兜住连接断开这类会抛出的错误。',
    ],
    after: '工具的说明和实现都搬进了服务，Agent 这边只剩 listTools 和 callTool 两个调用。服务加了新工具，Agent 重新连接就能拿到；要换一组工具，把 args 指向另一个服务脚本。',
    tryNext: '问"西安现在适合跑步吗？"，在轨迹里找到返回 isError: true 的那次 tools/call，再看模型怎么回答。',
    file: 'mcp-agent.ts', provides: ['tools', 'runTool', 'Client', 'StdioClientTransport'], exports: ['main', 'runAgent'],
    starter: `import OpenAI from "openai";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";

const client = new OpenAI();

// 已提供：tools、runTool()（第 2 章的本地工具），模拟的 MCP 服务 weather-server.js

// 流式请求一次模型（E1 讲过）：边生成边打印文字，打完换行，最后返回完整回复
async function streamResponse(request: any) {
  const stream = await client.responses.create({ ...request, stream: true });
  let response: any;
  for await (const event of stream) {
    if (event.type === "response.output_text.delta") {
      process.stdout.write(event.delta);
    }
    if (event.type === "response.completed") response = event.response;
  }
  if (response && response.output_text) process.stdout.write("\\n");
  return response;
}

async function runAgent(question: string, maxSteps = 5) {
  // TODO：连上 weather-server.js，改用服务提供的工具
  const input: any[] = [{ role: "user", content: question }];
  const steps: any[] = [];
  for (let step = 0; step < maxSteps; step++) {
    const response = await streamResponse({
      model: "gpt-4.1-mini",
      input,
      tools,
    });
    const calls = response.output.filter(
      (item) => item.type === "function_call",
    );
    steps.push({ type: "model", calls: calls.length });
    if (calls.length === 0) return { answer: response.output_text, steps };
    for (const call of calls) {
      let output;
      try {
        output = runTool(call);
      } catch (err: any) {
        output = {
          type: "function_call_output",
          call_id: call.call_id,
          output: JSON.stringify({ error: err.message }),
        };
      }
      input.push(call, output);
      steps.push({ type: "tool", name: call.name, output: output.output });
    }
  }
  return { answer: "已达到步数上限（" + maxSteps + " 步）", steps };
}

async function main() {
  const { steps } = await runAgent("杭州今天天气怎么样？");
  console.log(steps.length + " 步");
}
`,
    practice: `import OpenAI from "openai";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";

const client = new OpenAI();

// 已提供：tools、runTool()（第 2 章的本地工具），模拟的 MCP 服务 weather-server.js

// 流式请求一次模型（E1 讲过）：边生成边打印文字，打完换行，最后返回完整回复
async function streamResponse(request: any) {
  const stream = await client.responses.create({ ...request, stream: true });
  let response: any;
  for await (const event of stream) {
    if (event.type === "response.output_text.delta") {
      process.stdout.write(event.delta);
    }
    if (event.type === "response.completed") response = event.response;
  }
  if (response && response.output_text) process.stdout.write("\\n");
  return response;
}

async function runAgent(question: string, maxSteps = 5) {
  // 1. 连上 MCP 服务：weather-server.js 作为子进程启动
@@  const mcp = new Client({ name: "agent-lab", version: "1.0.0" });
@@  await mcp.connect(
@@    new StdioClientTransport({ command: "node", args: ["weather-server.js"] }),
@@  );
@@  try {
    // 2. 向服务要工具列表，inputSchema 换成 parameters
@@    const { tools: mcpTools } = await mcp.listTools();
@@    const tools = mcpTools.map((t: any) => ({
@@      type: "function",
@@      name: t.name,
@@      description: t.description,
@@      parameters: t.inputSchema,
@@    }));
    const input: any[] = [{ role: "user", content: question }];
    const steps: any[] = [];
    for (let step = 0; step < maxSteps; step++) {
      const response = await streamResponse({
        model: "gpt-4.1-mini",
        input,
        tools,
      });
      const calls = response.output.filter(
        (item) => item.type === "function_call",
      );
      steps.push({ type: "model", calls: calls.length });
      if (calls.length === 0) return { answer: response.output_text, steps };
      for (const call of calls) {
        let output;
        try {
          // 3. 请服务执行工具，结果文本放进 function_call_output
@@          const result = await mcp.callTool({
@@            name: call.name,
@@            arguments: JSON.parse(call.arguments),
@@          });
@@          output = {
@@            type: "function_call_output",
@@            call_id: call.call_id,
@@            output: result.content[0].text,
@@          };
        } catch (err: any) {
          output = {
            type: "function_call_output",
            call_id: call.call_id,
            output: JSON.stringify({ error: err.message }),
          };
        }
        input.push(call, output);
        steps.push({ type: "tool", name: call.name, output: output.output });
      }
    }
    return { answer: "已达到步数上限（" + maxSteps + " 步）", steps };
    // 4. 不管怎么结束，都断开连接
@@  } finally {
@@    await mcp.close();
@@  }
}

async function main() {
  const { steps } = await runAgent("杭州今天天气怎么样？");
  console.log(steps.length + " 步");
}
`,
    checks: [
      { label: '从服务取工具并执行，答出杭州天气', test: async (ctx) => {
        const r = await ctx.exp.runAgent('杭州今天天气怎么样？');
        const names = ctx.trace().filter((s) => s.kind === 'tool' && String(s.name).startsWith('mcp:')).map((s) => s.name);
        ctx.expect(names.includes('mcp:tools/list') && names.includes('mcp:tools/call'), `MCP 消息记录：${names.join(',') || '没有'}。工具列表要用 listTools() 取，工具要用 callTool() 执行。`);
        ctx.expect(r && typeof r.answer === 'string' && r.answer.includes('18°C'), `返回的是 ${JSON.stringify(r)}。`);
        const types = (r.steps || []).map((s: any) => s.type).join(',');
        ctx.expect(types === 'model,tool,model', `steps 类型依次是 ${types}，应该和 2.6 一样是 model,tool,model。`);
      }},
      { label: '查空气质量也交给服务执行', test: async (ctx) => {
        const r = await ctx.exp.runAgent('北京空气怎么样？');
        const called = ctx.trace().filter((s) => s.name === 'mcp:tools/call').map((s) => s.args && s.args.params && s.args.params.name);
        ctx.expect(called.includes('get_air_quality'), `通过 tools/call 执行的工具：${called.join(',') || '没有'}。`);
        ctx.expect(r && typeof r.answer === 'string' && r.answer.includes('128'), `问北京空气，返回的是 ${JSON.stringify(r)}。`);
      }},
      { label: '用完后断开了连接', test: async (ctx) => {
        await ctx.exp.runAgent('杭州今天天气怎么样？');
        const names = ctx.trace().filter((s) => s.kind === 'tool' && String(s.name).startsWith('mcp:')).map((s) => s.name);
        ctx.expect(names[names.length - 1] === 'mcp:close', `MCP 消息记录：${names.join(',') || '没有'}，最后应该调用 mcp.close()。`);
      }},
    ],
    mistakes: [
      { name: '没把 inputSchema 换成 parameters', replace: ['parameters: t.inputSchema', 'inputSchema: t.inputSchema'], fails: '从服务取工具并执行，答出杭州天气' },
      { name: 'arguments 没有 JSON.parse', replace: ['arguments: JSON.parse(call.arguments),', 'arguments: call.arguments,'], fails: '从服务取工具并执行，答出杭州天气' },
    ],
  },

  'mcp-server': {
    num: 'E3', chapter: CHE, title: '自己写一个 MCP 服务',
    goal: '用官方 MCP SDK 写一个工具服务，让接上 MCP 的 Agent 用上你登记的工具。',
    body: [
      'MCP 服务登记好工具，等客户端来列出和调用。<code>registerTool</code> 登记一个工具要给三样：<ul><li>工具名，比如 <code>get_weather</code>。</li><li>配置：工具说明，加上用 Zod 写的参数 schema。SDK 根据 schema 生成客户端看到的 <code>inputSchema</code>，收到调用时先用它校验参数。</li><li>处理函数：参数校验通过后才执行，返回的内容交给客户端。</li></ul>',
      '起点代码已经登记了 <code>get_weather</code>。<code>main</code> 让平台提供的 Agent（接上 MCP 的 miniAgent）连上这个服务问北京空气，<strong>先点「运行」</strong>：服务里还没有空气质量工具，Agent 只能说查不到。',
      '<code>serveStdio(createServer)</code> 让这个文件成为 stdio 服务，从标准输入读请求，往标准输出写回复。所以服务里打日志要用 <code>console.error</code>，<code>console.log</code> 会混进 JSON-RPC 消息。',
      '<strong>模拟说明</strong><ul><li>沙箱里的 SDK 是模拟的，写法与官方 SDK v2（<code>@modelcontextprotocol/server</code>）一致。</li><li><code>main</code> 只在沙箱里用。本地的服务文件不需要它，由 Agent 启动这个文件。</li></ul>',
    ],
    task: [
      '照着 <code>get_weather</code> 登记 <code>get_air_quality</code>，处理函数调用 <code>getAirQuality({ city })</code>。',
      '<code>getWeather</code> 查不到城市时返回 <code>{ error }</code>。这时让处理函数返回 <code>isError: true</code>，把 <code>error</code> 写进 <code>text</code>。',
    ],
    api: [
      ['McpServer', 'new McpServer({ name, version }) 创建服务；registerTool(name, { description, inputSchema }, handler) 登记工具，handler 返回 { content: [{ type: "text", text }], isError? }。'],
      ['serveStdio(createServer)', '通过 stdio 提供服务，每来一个连接调用一次 createServer。'],
      ['z', 'Zod，第 4 章用过。'],
      ['getWeather({ city })、getAirQuality({ city })', '查天气和空气质量的数据函数。'],
      ['runAgent(question)', '接上 MCP 的 miniAgent，连 weather-server.js，返回 { answer, steps }。'],
    ],
    hints: [
      '<code>.describe("城市名")</code> 会变成 <code>inputSchema</code> 里 city 的说明，模型靠它知道这个参数填什么。',
      '查不到时返回 <code>{ content: [{ type: "text", text: data.error }], isError: true }</code>。',
      '处理函数抛出的异常，SDK 会自动转成 <code>isError: true</code> 的结果。查不到数据不会抛异常，要自己返回。',
    ],
    after: '工具的说明、参数校验和实现都在服务里。任何 MCP 客户端连上都能用这两个工具，不管是你写的 Agent，还是支持 MCP 的编辑器和桌面应用。',
    tryNext: '把 main 里的问题改成"西安现在适合跑步吗？"。getAirQuality 查西安会抛异常，在轨迹里看 SDK 把它转成了什么结果。',
    file: 'weather-server.ts', provides: ['z', 'McpServer', 'serveStdio', 'getWeather', 'getAirQuality', 'runAgent'], exports: ['main', 'createServer'],
    starter: `import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { z } from "zod";

// 已提供：getWeather()、getAirQuality()，runAgent()（接上 MCP 的 miniAgent，边生成边打印回答）

function createServer() {
  const server = new McpServer({ name: "weather-server", version: "1.0.0" });

  server.registerTool(
    "get_weather",
    {
      description: "查询某个城市现在的天气",
      inputSchema: z.object({ city: z.string().describe("城市名") }),
    },
    async ({ city }) => {
      const data = getWeather({ city });
      // TODO：查不到城市时返回 isError
      return { content: [{ type: "text", text: JSON.stringify(data) }] };
    },
  );

  // TODO：登记 get_air_quality

  return server;
}

// Agent 启动这个文件后，serveStdio 通过标准输入输出收发 JSON-RPC 消息
serveStdio(createServer);

// 只在课程沙箱里用：让 Agent 连上这个服务提问
async function main() {
  await runAgent("北京空气怎么样？");
}
`,
    practice: `import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { z } from "zod";

// 已提供：getWeather()、getAirQuality()，runAgent()（接上 MCP 的 miniAgent，边生成边打印回答）

function createServer() {
  const server = new McpServer({ name: "weather-server", version: "1.0.0" });

  server.registerTool(
    "get_weather",
    {
      description: "查询某个城市现在的天气",
      inputSchema: z.object({ city: z.string().describe("城市名") }),
    },
    async ({ city }) => {
      const data = getWeather({ city });
      // 查不到城市时返回 isError，原因写进 text
@@      if (data.error) {
@@        return { content: [{ type: "text", text: data.error }], isError: true };
@@      }
      return { content: [{ type: "text", text: JSON.stringify(data) }] };
    },
  );

  // 照着 get_weather 登记 get_air_quality
@@  server.registerTool(
@@    "get_air_quality",
@@    {
@@      description: "查询某个城市现在的空气质量指数",
@@      inputSchema: z.object({ city: z.string().describe("城市名") }),
@@    },
@@    async ({ city }) => {
@@      const data = getAirQuality({ city });
@@      return { content: [{ type: "text", text: JSON.stringify(data) }] };
@@    },
@@  );

  return server;
}

// Agent 启动这个文件后，serveStdio 通过标准输入输出收发 JSON-RPC 消息
serveStdio(createServer);

// 只在课程沙箱里用：让 Agent 连上这个服务提问
async function main() {
  await runAgent("北京空气怎么样？");
}
`,
    checks: [
      { label: '服务列出了两个工具，参数都带说明', test: async (ctx) => {
        const mcp = await ctx.mcpClient();
        const { tools } = await mcp.listTools();
        const names = tools.map((t: any) => t.name);
        ctx.expect(names.includes('get_weather') && names.includes('get_air_quality'), `tools/list 返回的工具：${names.join(',') || '没有'}。`);
        const air = tools.find((t: any) => t.name === 'get_air_quality');
        const city = air.inputSchema && air.inputSchema.properties && air.inputSchema.properties.city;
        ctx.expect(air.description && city && city.description, `get_air_quality 列出来是 ${JSON.stringify(air)}，description 和 city 的 .describe() 都要写。`);
      }},
      { label: 'Agent 通过你的服务答出北京空气质量', test: async (ctx) => {
        await ctx.exp.main();
        const called = ctx.trace().filter((s) => s.name === 'mcp:tools/call').map((s) => s.args && s.args.params && s.args.params.name);
        const out = ctx.logs().map((l) => l.t).join('');
        ctx.expect(called.includes('get_air_quality') && out.includes('128'), `Agent 调用的工具：${called.join(',') || '没有'}，输出：${out}`);
      }},
      { label: '查不到的城市返回 isError', test: async (ctx) => {
        const mcp = await ctx.mcpClient();
        const r = await mcp.callTool({ name: 'get_weather', arguments: { city: '苏州' } });
        const text = r && r.content && r.content[0] && r.content[0].text;
        ctx.expect(r && r.isError === true && String(text).includes('苏州'), `查苏州返回：${JSON.stringify(r)}。应该带 isError: true，text 里写明查不到苏州。`);
      }},
    ],
    mistakes: [
      { name: '查不到时没返回 isError', replace: ['return { content: [{ type: "text", text: data.error }], isError: true };', 'return { content: [{ type: "text", text: data.error }] };'], fails: '查不到的城市返回 isError' },
      { name: '忘了 serveStdio', replace: ['serveStdio(createServer);', ''], fails: '服务列出了两个工具，参数都带说明' },
    ],
  },

  'plan-and-execute': {
    num: 'E4', chapter: CHE, title: '先列计划再执行',
    goal: '面对多步任务，先让模型生成结构化步骤列表，再按步骤依次执行并汇总结果。',
    body: [
      '一步步即兴发挥有时会走偏。对于步骤清晰的任务，可以先用一次结构化调用列出计划 <code>steps: string[]</code>，再逐条执行。',
      '起点代码跳过规划，直接把复杂目标丢给模型，没有形成分步计划和每步产出。',
      '已提供的 <code>runStep</code> 用文件开头的 <code>streamResponse</code> 请求模型，运行时能看到每一步边生成边打印。打印计划的那行也已经写好，放在解析出 <code>plan</code> 之后。',
    ],
    task: [
      '先请求一次模型（带"拆解步骤/计划"的 <code>instructions</code> 和 <code>json_schema</code>），解析出 <code>plan: string[]</code>。在 <code>instructions</code> 里限定最多 3 步，每步都要能直接用天气工具或前面的结果完成。',
      '依次执行每一步（调用已提供的 <code>runStep</code> 逻辑或带工具的循环），把每步输出收集进 <code>results</code>。交给模型的提示里写上当前步骤、总目标和已有结果。',
      '返回 <code>{ plan, results, summary }</code>，其中 <code>summary</code> 是最后一步的结果。',
    ],
    api: [
      ['streamResponse(request)', '写在文件开头：用 stream: true 请求模型，边生成边打印文字，返回完整回复，用法和 client.responses.create 一样。'],
      ['client.responses.create({ model, instructions, input, text, tools })', '带计划 instructions + json_schema 时返回 { steps: string[] }。format 里加 <code>strict: true</code>，OpenAI 会严格按 schema 生成；开了 strict，数组要写 <code>items</code>，对象要写 <code>additionalProperties: false</code>。'],
      ['tools / runTool(call)', '执行具体步骤时调用天气工具。'],
    ],
    hints: [
      '执行一步时，提示里只有步骤本身的话，模型不知道要查哪座城市。把总目标和之前步骤的 <code>results</code> 一起拼进去，最后一步"汇总对比"也就能看到前面查到的温度。当前步骤放在最前面，让模型先看到这一步要做什么。',
      '每步跑一个小型工具循环（最多 3 步），拿到文本结果后 push 进 <code>results</code>。',
      '有些服务（比如 DeepSeek）不一定严格遵守 schema，会把 schema 原样抄进回答，再接上 <code>steps</code>。所以 <code>instructions</code> 里给了一个输出示例，并说明不要写 schema。<code>JSON.parse</code> 还是报错时，先在轨迹里看规划那一轮模型原样返回了什么。',
    ],
    after: '先规划再执行（Plan-and-Execute）让过程更可控，也方便在执行前把计划展示给人确认或修改。代价是多了一次规划请求的延迟。计划每多一步，执行时还要多一到两次模型请求，所以规划时要限定步数。任务太简单时，就不用规划了。',
    tryNext: '把目标改成"对比上海和广州的天气"，观察生成的 plan 是否自动换成了上海和广州。',
    file: 'plan-and-execute.ts', provides: ['tools', 'runTool'], exports: ['main', 'planAndExecute'],
    realCap: 12,
    starter: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：tools、runTool()

// 流式请求一次模型（E1 讲过）：边生成边打印文字，打完换行，最后返回完整回复
async function streamResponse(request: any) {
  const stream = await client.responses.create({ ...request, stream: true });
  let response: any;
  for await (const event of stream) {
    if (event.type === "response.output_text.delta") {
      process.stdout.write(event.delta);
    }
    if (event.type === "response.completed") response = event.response;
  }
  if (response && response.output_text) process.stdout.write("\\n");
  return response;
}

// 执行一步：每轮都流式请求，边生成边打印
async function runStep(task: string) {
  console.log("▶ " + task.split("\\n")[0]);
  const input: any[] = [{ role: "user", content: task }];
  for (let i = 0; i < 3; i++) {
    const res = await streamResponse({
      model: "gpt-4.1-mini",
      input,
      tools,
    });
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
  const goal = "对比杭州和北京的天气并给出总结";
  const { plan, results } = await planAndExecute(goal);
  console.log(
    "\\n计划 " + plan.length + " 步，执行了 " + results.length + " 步",
  );
}
`,
    practice: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：tools、runTool()

// 流式请求一次模型（E1 讲过）：边生成边打印文字，打完换行，最后返回完整回复
async function streamResponse(request: any) {
  const stream = await client.responses.create({ ...request, stream: true });
  let response: any;
  for await (const event of stream) {
    if (event.type === "response.output_text.delta") {
      process.stdout.write(event.delta);
    }
    if (event.type === "response.completed") response = event.response;
  }
  if (response && response.output_text) process.stdout.write("\\n");
  return response;
}

// 执行一步：每轮都流式请求，边生成边打印
async function runStep(task: string) {
  console.log("▶ " + task.split("\\n")[0]);
  const input: any[] = [{ role: "user", content: task }];
  for (let i = 0; i < 3; i++) {
    const res = await streamResponse({
      model: "gpt-4.1-mini",
      input,
      tools,
    });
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
@@    instructions:
@@      '把目标拆成按顺序执行的计划，最多 3 步，每一步都要能直接用天气工具或前面的结果完成。只输出一个 JSON 对象，形如 {"steps":["第一步","第二步"]}，不要把 schema 写进回答。',
@@    input: goal,
@@    text: {
@@      format: {
@@        type: "json_schema",
@@        name: "plan",
@@        strict: true,
@@        schema: {
@@          type: "object",
@@          properties: {
@@            steps: { type: "array", items: { type: "string" } },
@@          },
@@          required: ["steps"],
@@          additionalProperties: false,
@@        },
@@      },
@@    },
@@  });
@@  const plan: string[] = JSON.parse(planRes.output_text).steps;
  console.log("计划：\\n" + plan.map((s, i) => i + 1 + ". " + s).join("\\n"));
  // 2. 按计划逐步执行，把前序结果传给后续步骤
@@  const results: string[] = [];
@@  for (const step of plan) {
    // 当前步骤放在最前面，再带上总目标和已有结果
@@    const done = results.length ? "\\n已有结果：" + results.join("；") : "";
@@    const prompt = "当前步骤：" + step + "\\n总目标：" + goal + done;
@@    results.push(await runStep(prompt));
@@  }
  return { plan, results, summary: results[results.length - 1] || "" };
}

async function main() {
  const goal = "对比杭州和北京的天气并给出总结";
  const { plan, results } = await planAndExecute(goal);
  console.log(
    "\\n计划 " + plan.length + " 步，执行了 " + results.length + " 步",
  );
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
      { label: '执行每一步时带上了总目标', test: async (ctx) => {
        const goal = '对比杭州和北京的天气并给出总结';
        await ctx.exp.planAndExecute(goal);
        const asks = ctx.trace().filter((s) => s.kind === 'model' && Array.isArray(s.request.input)).map((s) => String(s.request.input[0]?.content ?? ''));
        const missing = asks.find((a: string) => !a.includes(goal));
        ctx.expect(asks.length > 0 && missing === undefined, asks.length ? `这一步的提示里没有总目标：${missing}` : '没有执行任何步骤。');
      }},
    ],
    mistakes: [
      { name: '没有把前序结果传给汇总步骤', replace: ['const done = results.length ? "\\n已有结果：" + results.join("；") : "";', 'const done = "";'], fails: '按计划依次执行并汇总两地温度' },
      { name: '执行步骤时没带总目标', replace: [' + "\\n总目标：" + goal', ''], fails: '执行每一步时带上了总目标' },
    ],
  },

  'sub-agent': {
    num: 'E5', chapter: CHE, title: '把子任务交给另一个 Agent',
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
      ['streamResponse(request)', '写在文件开头：用 stream: true 请求模型，边生成边打印文字，返回完整回复，用法和 client.responses.create 一样。'],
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
    realCap: 12,
    starter: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：tools（天气）、todoTools（待办）、runTool()

const delegateTools = [
  {
    type: "function",
    name: "ask_weather_agent",
    description: "把天气查询任务交给天气子 Agent",
    parameters: {
      type: "object",
      properties: { task: { type: "string" } },
      required: ["task"],
    },
  },
  {
    type: "function",
    name: "ask_todo_agent",
    description: "把待办查询任务交给待办子 Agent",
    parameters: {
      type: "object",
      properties: { task: { type: "string" } },
      required: ["task"],
    },
  },
];

// 流式请求一次模型（E1 讲过）：边生成边打印文字，打完换行，最后返回完整回复
async function streamResponse(request: any) {
  const stream = await client.responses.create({ ...request, stream: true });
  let response: any;
  for await (const event of stream) {
    if (event.type === "response.output_text.delta") {
      process.stdout.write(event.delta);
    }
    if (event.type === "response.completed") response = event.response;
  }
  if (response && response.output_text) process.stdout.write("\\n");
  return response;
}

async function runSubAgent(subTools: any[], task: string) {
  // TODO：用独立的 input 和受限的 subTools 跑完子 Agent 循环
  return "未执行：" + task;
}

async function runOrchestrator(question: string) {
  const input: any[] = [{ role: "user", content: question }];
  for (let step = 0; step < 5; step++) {
    console.log("▶ 主 Agent");
    const res = await streamResponse({
      model: "gpt-4.1-mini",
      input,
      tools: delegateTools,
    });
    const calls = res.output.filter((i: any) => i.type === "function_call");
    if (calls.length === 0) return res.output_text;
    for (const call of calls) {
      const { task } = JSON.parse(call.arguments || "{}");
      console.log("▶ " + call.name + "：" + task);
      const summary =
        call.name === "ask_weather_agent"
          ? await runSubAgent(tools, task)
          : await runSubAgent(todoTools, task);
      input.push(call, {
        type: "function_call_output",
        call_id: call.call_id,
        output: JSON.stringify({ summary }),
      });
    }
  }
  return "已达到步数上限";
}

async function main() {
  await runOrchestrator("看看杭州天气，再查一下待办");
}
`,
    practice: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：tools（天气）、todoTools（待办）、runTool()

const delegateTools = [
  {
    type: "function",
    name: "ask_weather_agent",
    description: "把天气查询任务交给天气子 Agent",
    parameters: {
      type: "object",
      properties: { task: { type: "string" } },
      required: ["task"],
    },
  },
  {
    type: "function",
    name: "ask_todo_agent",
    description: "把待办查询任务交给待办子 Agent",
    parameters: {
      type: "object",
      properties: { task: { type: "string" } },
      required: ["task"],
    },
  },
];

// 流式请求一次模型（E1 讲过）：边生成边打印文字，打完换行，最后返回完整回复
async function streamResponse(request: any) {
  const stream = await client.responses.create({ ...request, stream: true });
  let response: any;
  for await (const event of stream) {
    if (event.type === "response.output_text.delta") {
      process.stdout.write(event.delta);
    }
    if (event.type === "response.completed") response = event.response;
  }
  if (response && response.output_text) process.stdout.write("\\n");
  return response;
}

async function runSubAgent(subTools: any[], task: string) {
  // 每个子 Agent 有自己独立的 input 和受限工具集
@@  const input: any[] = [{ role: "user", content: task }];
@@  for (let step = 0; step < 4; step++) {
@@    const res = await streamResponse({
@@      model: "gpt-4.1-mini",
@@      input,
@@      tools: subTools,
@@    });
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
    console.log("▶ 主 Agent");
    const res = await streamResponse({
      model: "gpt-4.1-mini",
      input,
      tools: delegateTools,
    });
    const calls = res.output.filter((i: any) => i.type === "function_call");
    if (calls.length === 0) return res.output_text;
    for (const call of calls) {
      const { task } = JSON.parse(call.arguments || "{}");
      console.log("▶ " + call.name + "：" + task);
      const summary =
        call.name === "ask_weather_agent"
          ? await runSubAgent(tools, task)
          : await runSubAgent(todoTools, task);
      input.push(call, {
        type: "function_call_output",
        call_id: call.call_id,
        output: JSON.stringify({ summary }),
      });
    }
  }
  return "已达到步数上限";
}

async function main() {
  await runOrchestrator("看看杭州天气，再查一下待办");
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
    num: 'E6', chapter: CHE, title: '检查点：中断后接着跑',
    goal: '每完成一步工具调用就保存任务检查点；中断恢复后从断点接着跑，不重复调用已完成的工具。',
    body: [
      '跑了三步的任务如果中途断电、进程重启或等人工审批暂停，从头再跑既浪费钱又可能重复执行副作用。保存任务检查点（checkpoint）就能从断点接着跑。',
      '文件开头已经写好一个简易的 <code>checkpointStore</code>：<code>save</code> 把检查点转成 JSON 字符串存进 <code>Map</code>，<code>load</code> 读出来再解析。存成字符串跟写进文件或数据库一样，读出来的是一份新副本，之后再往 <code>input</code> 里加内容，已经存下的检查点不会跟着变。',
      '起点代码每次都新建空 <code>input</code>，恢复后会把查天气再跑一遍。',
    ],
    task: [
      '启动时先用 <code>checkpointStore.load(taskId)</code> 恢复 <code>input</code> 和已执行步数；没有就新建。',
      '每执行完一轮工具调用，立刻用 <code>checkpointStore.save(taskId, { input, status: "running" })</code> 存盘。',
      '支持 <code>pauseAfterStep</code> 参数模拟中断：如果已到达暂停点，返回 <code>{ status: "paused", answer: "" }</code>；拿到最终回答后保存 <code>status: "done"</code> 并返回。',
    ],
    api: [
      ['streamResponse(request)', '写在文件开头：用 stream: true 请求模型，边生成边打印文字，返回完整回复，用法和 client.responses.create 一样。'],
      ['checkpointStore', '写在文件开头的检查点存储：save(taskId, data) 保存一份检查点，load(taskId) 读出来，没存过时返回 null。'],
      ['model / tools / runTool', '同主线课程。'],
    ],
    hints: [
      '<code>const saved = checkpointStore.load(taskId);</code>，如果 <code>saved?.status === "done"</code> 直接返回 <code>{ status: "done", answer: saved.answer }</code>。',
      '拿到新工具结果并 push 进 <code>input</code> 后，先 <code>checkpointStore.save(...)</code>，再判断是否到了 <code>pauseAfterStep</code>。',
    ],
    after: '真实环境里，检查点会写进数据库或由 Temporal、LangGraph Checkpointer 这类引擎托管。核心数据结构就是你刚才保存的 input 和 status。',
    tryNext: '任务完成后再用同一个 taskId 再调一次 runWithCheckpoint，确认模型请求次数为 0。',
    file: 'checkpoints.ts', provides: ['tools', 'runTool'], exports: ['main', 'runWithCheckpoint'],
    starter: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：tools、runTool()

// 简易检查点存储：检查点转成 JSON 字符串存进 Map，读的时候再解析出来。
// 换成写文件或数据库，用法不变
const storage = new Map<string, string>();
const checkpointStore = {
  save(taskId: string, data: any) {
    storage.set(taskId, JSON.stringify(data));
  },
  load(taskId: string) {
    const text = storage.get(taskId);
    return text ? JSON.parse(text) : null;
  },
};

// 流式请求一次模型（E1 讲过）：边生成边打印文字，打完换行，最后返回完整回复
async function streamResponse(request: any) {
  const stream = await client.responses.create({ ...request, stream: true });
  let response: any;
  for await (const event of stream) {
    if (event.type === "response.output_text.delta") {
      process.stdout.write(event.delta);
    }
    if (event.type === "response.completed") response = event.response;
  }
  if (response && response.output_text) process.stdout.write("\\n");
  return response;
}

async function runWithCheckpoint(
  taskId: string,
  question: string,
  pauseAfterStep?: number,
) {
  // TODO：没有从 checkpointStore 恢复，也没有保存每一步进度
  const input: any[] = [{ role: "user", content: question }];
  for (let step = 0; step < 5; step++) {
    const res = await streamResponse({
      model: "gpt-4.1-mini",
      input,
      tools,
    });
    const calls = res.output.filter((i: any) => i.type === "function_call");
    if (calls.length === 0) return { status: "done", answer: res.output_text };
    for (const call of calls) input.push(call, runTool(call));
    if (pauseAfterStep != null && step + 1 >= pauseAfterStep)
      return { status: "paused", answer: "" };
  }
  return { status: "limit", answer: "" };
}

async function main() {
  const question = "杭州现在适合跑步吗？";
  console.log("▶ 第一次：第 1 步后中断");
  const first = await runWithCheckpoint("job-1", question, 1);
  console.log("状态：" + first.status);
  console.log("▶ 恢复继续跑");
  const second = await runWithCheckpoint("job-1", question);
  console.log("状态：" + second.status);
}
`,
    practice: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：tools、runTool()

// 简易检查点存储：检查点转成 JSON 字符串存进 Map，读的时候再解析出来。
// 换成写文件或数据库，用法不变
const storage = new Map<string, string>();
const checkpointStore = {
  save(taskId: string, data: any) {
    storage.set(taskId, JSON.stringify(data));
  },
  load(taskId: string) {
    const text = storage.get(taskId);
    return text ? JSON.parse(text) : null;
  },
};

// 流式请求一次模型（E1 讲过）：边生成边打印文字，打完换行，最后返回完整回复
async function streamResponse(request: any) {
  const stream = await client.responses.create({ ...request, stream: true });
  let response: any;
  for await (const event of stream) {
    if (event.type === "response.output_text.delta") {
      process.stdout.write(event.delta);
    }
    if (event.type === "response.completed") response = event.response;
  }
  if (response && response.output_text) process.stdout.write("\\n");
  return response;
}

async function runWithCheckpoint(
  taskId: string,
  question: string,
  pauseAfterStep?: number,
) {
  // 1. 先尝试从检查点恢复；已经完成就直接返回
@@  const saved = checkpointStore.load(taskId);
@@  if (saved && saved.status === "done")
@@    return { status: "done", answer: saved.answer };
@@  const input: any[] = saved
@@    ? saved.input
@@    : [{ role: "user", content: question }];

  for (let step = 0; step < 5; step++) {
    const res = await streamResponse({
      model: "gpt-4.1-mini",
      input,
      tools,
    });
    const calls = res.output.filter((i: any) => i.type === "function_call");
    if (calls.length === 0) {
      // 2. 完成时存盘，避免重复运行
@@      checkpointStore.save(taskId, {
@@        input,
@@        status: "done",
@@        answer: res.output_text,
@@      });
      return { status: "done", answer: res.output_text };
    }
    for (const call of calls) input.push(call, runTool(call));
    // 3. 每轮工具执行完立刻保存检查点
@@    checkpointStore.save(taskId, { input, status: "running" });
    if (pauseAfterStep != null && step + 1 >= pauseAfterStep)
      return { status: "paused", answer: "" };
  }
  return { status: "limit", answer: "" };
}

async function main() {
  const question = "杭州现在适合跑步吗？";
  console.log("▶ 第一次：第 1 步后中断");
  const first = await runWithCheckpoint("job-1", question, 1);
  console.log("状态：" + first.status);
  console.log("▶ 恢复继续跑");
  const second = await runWithCheckpoint("job-1", question);
  console.log("状态：" + second.status);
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
    num: 'E7', chapter: CHE, title: '跨会话记住用户偏好',
    goal: '把用户提到的常驻城市和回答风格存进 memoryStore，新会话自动注入 instructions。',
    body: [
      '第 3 章的上下文只在同一次对话里有效；关掉窗口重开一个新会话，<code>input</code> 又清空了。跨会话记忆的做法是把长期偏好存进外部存储，每次开新会话时读出来拼进 <code>instructions</code>。',
      '文件开头已经写好一个简易的 <code>memoryStore</code>：<code>set</code> 把用户的偏好转成 JSON 字符串存进 <code>Map</code>，<code>get</code> 读出来再解析，没存过时返回空对象 <code>{}</code>。<code>get</code> 拿到的是一份副本，改了 <code>prefs</code> 要再调用 <code>set</code> 写回去才算存下。',
      '起点代码没有读写 <code>memoryStore</code>，所以第二段新会话问"我这边今天多少度？"时，模型完全不知道你在哪。',
    ],
    task: [
      '先用 <code>memoryStore.get(userId)</code> 取出已有偏好。',
      '如果本次问题里出现"我住在XX"就更新 <code>prefs.city</code>，出现"简短"就更新 <code>prefs.brief = true</code>，并写回 <code>memoryStore.set(userId, prefs)</code>。',
      '把记住的偏好拼成 <code>instructions</code>（例如 <code>"用户常驻城市：" + prefs.city</code>，如果 <code>brief</code> 再加"只用一句话简短回答"）发给模型。',
    ],
    api: [
      ['streamResponse(request)', '写在文件开头：用 stream: true 请求模型，边生成边打印文字，返回完整回复，用法和 client.responses.create 一样。'],
      ['memoryStore', '写在文件开头的跨会话记忆存储：get(userId) 读出偏好，没存过时返回 {}；set(userId, prefs) 保存偏好。'],
      ['client.responses.create({ model, instructions, input, tools })', '问"我这边多少度？"时会从 instructions 里找用户常驻城市。'],
    ],
    hints: [
      '用正则提取城市：<code>question.match(/我住在([\\u4e00-\\u9fa5]{2,3})/)</code>。',
      '注意每次 <code>chatSession</code> 都是全新的 <code>input = [{ role: "user", content: question }]</code>，靠 <code>memoryStore</code> 跨会话传递偏好。',
    ],
    after: '短期上下文靠 input，长期偏好靠外部记忆库。记得让用户能查看、修改和清空自己的记忆，避免存进过时或错误的信息。',
    tryNext: '换一个 userId（如 "u2"）问"我这边多少度？"，确认不同用户的记忆互相隔离。',
    file: 'user-memory.ts', provides: ['tools', 'runTool'], exports: ['main', 'chatSession'],
    starter: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：tools、runTool()

// 简易记忆存储：每个用户的偏好转成 JSON 字符串存进 Map，读的时候再解析出来。
// 换成写文件或数据库，用法不变
const storage = new Map<string, string>();
const memoryStore = {
  get(userId: string) {
    const text = storage.get(userId);
    return text ? JSON.parse(text) : {};
  },
  set(userId: string, prefs: any) {
    storage.set(userId, JSON.stringify(prefs));
  },
};

// 流式请求一次模型（E1 讲过）：边生成边打印文字，打完换行，最后返回完整回复
async function streamResponse(request: any) {
  const stream = await client.responses.create({ ...request, stream: true });
  let response: any;
  for await (const event of stream) {
    if (event.type === "response.output_text.delta") {
      process.stdout.write(event.delta);
    }
    if (event.type === "response.completed") response = event.response;
  }
  if (response && response.output_text) process.stdout.write("\\n");
  return response;
}

async function chatSession(userId: string, question: string) {
  // TODO：没有读写 memoryStore，新会话记不住用户偏好
  const input: any[] = [{ role: "user", content: question }];
  for (let step = 0; step < 4; step++) {
    const res = await streamResponse({
      model: "gpt-4.1-mini",
      input,
      tools,
    });
    const calls = res.output.filter((i: any) => i.type === "function_call");
    if (calls.length === 0) return res.output_text;
    for (const call of calls) input.push(call, runTool(call));
  }
  return "已达到步数上限";
}

async function main() {
  console.log("▶ 会话 1：我住在成都，以后请简短回答。");
  await chatSession("u1", "我住在成都，以后请简短回答。");
  console.log("▶ 会话 2：今天我这边多少度？");
  await chatSession("u1", "今天我这边多少度？");
}
`,
    practice: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：tools、runTool()

// 简易记忆存储：每个用户的偏好转成 JSON 字符串存进 Map，读的时候再解析出来。
// 换成写文件或数据库，用法不变
const storage = new Map<string, string>();
const memoryStore = {
  get(userId: string) {
    const text = storage.get(userId);
    return text ? JSON.parse(text) : {};
  },
  set(userId: string, prefs: any) {
    storage.set(userId, JSON.stringify(prefs));
  },
};

// 流式请求一次模型（E1 讲过）：边生成边打印文字，打完换行，最后返回完整回复
async function streamResponse(request: any) {
  const stream = await client.responses.create({ ...request, stream: true });
  let response: any;
  for await (const event of stream) {
    if (event.type === "response.output_text.delta") {
      process.stdout.write(event.delta);
    }
    if (event.type === "response.completed") response = event.response;
  }
  if (response && response.output_text) process.stdout.write("\\n");
  return response;
}

async function chatSession(userId: string, question: string) {
  // 1. 读取该用户的长期偏好，并从当前话里更新偏好
@@  const prefs = memoryStore.get(userId);
@@  const cityMatch = question.match(/我住在([\\u4e00-\\u9fa5]{2,3})/);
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
    const res = await streamResponse({
      model: "gpt-4.1-mini",
      instructions,
      input,
      tools,
    });
    const calls = res.output.filter((i: any) => i.type === "function_call");
    if (calls.length === 0) return res.output_text;
    for (const call of calls) input.push(call, runTool(call));
  }
  return "已达到步数上限";
}

async function main() {
  console.log("▶ 会话 1：我住在成都，以后请简短回答。");
  await chatSession("u1", "我住在成都，以后请简短回答。");
  console.log("▶ 会话 2：今天我这边多少度？");
  await chatSession("u1", "今天我这边多少度？");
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
      { name: '忘了把 instructions 传给 model', replace: ['      instructions,\n      input,', '      input,'], fails: '新会话能记住上一会话说过的城市并查出温度' },
      { name: '改了偏好但没写回 memoryStore', replace: ['  memoryStore.set(userId, prefs);\n', ''], fails: '新会话能记住上一会话说过的城市并查出温度' },
    ],
  },

  'framework-loop': {
    num: 'E8', chapter: CHE, title: '对照框架：LangGraph 与 Agents SDK 里的同一个循环',
    goal: '用极简等价的 StateGraph 和 SdkAgent 跑同一道天气题，看清框架外壳下还是第 2 章的同一个循环。',
    body: [
      '两个框架的写法差别很大：<ul><li>LangGraph 把 Agent 写成状态图，由节点和条件边组成。</li><li>OpenAI Agents SDK 把 Agent 写成配置对象，交给 <code>run()</code> 运行。</li></ul>',
      '底层跑的都是第 2 章那个循环：<ol><li>请求模型。</li><li>有工具调用就执行，把结果交回模型，回到第 1 步。</li><li>没有工具调用就结束。</li></ol>',
      '<strong>模拟说明</strong><ul><li>本课提供的 <code>StateGraph</code> 和 <code>SdkAgent / runSdkAgent</code> 是 30 行左右的简化实现，只保留图的执行和循环。</li><li>真实框架还有持久化、流式、Handoff、可视化追踪等功能，控制流和这里一样。</li></ul>',
    ],
    task: [
      '给 <code>StateGraph</code> 补上 <code>model</code> 节点的条件边：有工具调用去 <code>"tools"</code>，没有就去 <code>END</code>。',
      '补上从 <code>"tools"</code> 回到 <code>"model"</code> 的边，让图能循环起来。',
      '在 <code>compareFrameworks(question)</code> 里同时运行图和 <code>runSdkAgent</code>，返回 <code>{ graphAnswer, sdkAnswer }</code>。',
    ],
    api: [
      ['streamResponse(request)', '写在文件开头：用 stream: true 请求模型，边生成边打印文字，返回完整回复，用法和 client.responses.create 一样。'],
      ['StateGraph / START / END', '极简 LangGraph 等价接口：addNode / addEdge / addConditionalEdges / compile().invoke(state)。'],
      ['SdkAgent / runSdkAgent(agent, question)', '极简 OpenAI Agents SDK 等价接口，返回 { finalOutput }。'],
    ],
    hints: [
      '条件边写法：<code>.addConditionalEdges("model", (s: any) => s.calls.length > 0 ? "tools" : END)</code>。',
      '工具执行完要回到模型：<code>.addEdge("tools", "model")</code>。',
    ],
    after: '看懂了手写的 20 行循环，再看任何 Agent 框架都不再是黑盒：你可以清楚判断什么时候该直接手写循环，什么时候才值得引入框架。',
    tryNext: '把问题换成"北京今天天气怎么样？"，对比轨迹里 StateGraph 的 model -> tools -> model 只走一圈。',
    file: 'framework-loop.ts', provides: ['tools', 'runTool', 'StateGraph', 'START', 'END', 'SdkAgent', 'runSdkAgent'], exports: ['main', 'compareFrameworks'],
    realCap: 12,
    starter: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：tools、runTool()，以及极简等价的 StateGraph/START/END 与 SdkAgent/runSdkAgent（也是边生成边打印）

// 流式请求一次模型（E1 讲过）：边生成边打印文字，打完换行，最后返回完整回复
async function streamResponse(request: any) {
  const stream = await client.responses.create({ ...request, stream: true });
  let response: any;
  for await (const event of stream) {
    if (event.type === "response.output_text.delta") {
      process.stdout.write(event.delta);
    }
    if (event.type === "response.completed") response = event.response;
  }
  if (response && response.output_text) process.stdout.write("\\n");
  return response;
}

function buildGraph() {
  return (
    new StateGraph()
      .addNode("model", async (state: any) => {
        const res = await streamResponse({
          model: "gpt-4.1-mini",
          input: state.input,
          tools,
        });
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
      .compile()
  );
}

async function compareFrameworks(question: string) {
  const graph = buildGraph();
  console.log("▶ StateGraph");
  const state = await graph.invoke({
    input: [{ role: "user", content: question }],
    calls: [],
    answer: "",
  });
  const sdkAgent = new SdkAgent({
    name: "weather",
    instructions: "查天气并回答",
    tools,
  });
  console.log("▶ SdkAgent");
  const sdkRes = await runSdkAgent(sdkAgent, question);
  return { graphAnswer: state.answer, sdkAnswer: sdkRes.finalOutput };
}

async function main() {
  const r = await compareFrameworks("杭州现在适合跑步吗？");
  console.log("两边回答" + (r.graphAnswer === r.sdkAnswer ? "一致" : "不一致"));
}
`,
    practice: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：tools、runTool()，以及极简等价的 StateGraph/START/END 与 SdkAgent/runSdkAgent（也是边生成边打印）

// 流式请求一次模型（E1 讲过）：边生成边打印文字，打完换行，最后返回完整回复
async function streamResponse(request: any) {
  const stream = await client.responses.create({ ...request, stream: true });
  let response: any;
  for await (const event of stream) {
    if (event.type === "response.output_text.delta") {
      process.stdout.write(event.delta);
    }
    if (event.type === "response.completed") response = event.response;
  }
  if (response && response.output_text) process.stdout.write("\\n");
  return response;
}

function buildGraph() {
  return (
    new StateGraph()
      .addNode("model", async (state: any) => {
        const res = await streamResponse({
          model: "gpt-4.1-mini",
          input: state.input,
          tools,
        });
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
@@      .addConditionalEdges("model", (state: any) =>
@@        state.calls.length > 0 ? "tools" : END,
@@      )
      // 工具跑完回到 model，形成和第 2 章相同的循环
@@      .addEdge("tools", "model")
      .compile()
  );
}

async function compareFrameworks(question: string) {
  const graph = buildGraph();
  console.log("▶ StateGraph");
  const state = await graph.invoke({
    input: [{ role: "user", content: question }],
    calls: [],
    answer: "",
  });
  const sdkAgent = new SdkAgent({
    name: "weather",
    instructions: "查天气并回答",
    tools,
  });
  console.log("▶ SdkAgent");
  const sdkRes = await runSdkAgent(sdkAgent, question);
  return { graphAnswer: state.answer, sdkAnswer: sdkRes.finalOutput };
}

async function main() {
  const r = await compareFrameworks("杭州现在适合跑步吗？");
  console.log("两边回答" + (r.graphAnswer === r.sdkAnswer ? "一致" : "不一致"));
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
