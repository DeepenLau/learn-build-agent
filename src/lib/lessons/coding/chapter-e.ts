/* eslint-disable @typescript-eslint/no-explicit-any -- 检查读取的是沙箱返回的松散数据 */
import type { LessonData } from '../types';

// 《从零写一个 coding agent》选修（E1～E3，互不依赖）：把 Agent 接到界面上。
// practice 里 @@ 开头是灰色占位行；去掉标记就是参考实现。checks 会被序列化后送进沙箱执行，函数体里只能使用 ctx。
const CHE = '选修 · 接上界面';

export const codingChapterE: Record<string, LessonData> = {
  'loop-events': {
    num: 'E1', chapter: CHE, title: '循环发出进度事件',
    goal: '循环在工具开始、工具结束和最后回答时各发一个事件，界面靠这些事件一步步显示进度。',
    body: [
      '前面几章的输出面板里只有模型流式打出来的回答。Agent 修测试要请求七八次模型，中间读了哪些文件、改了哪里、测试过没过，用户都看不到。课时页的「执行轨迹」能看到，但那是课程给你的调试面板，你写的 Agent 自己没有。',
      'pi 把循环和界面分开：循环每走一步就发出一个事件，终端界面订阅这些事件来画进度。同一个循环换成别的界面，或者被别的程序调用，都不用改。',
      '这一课的循环就是 1.4 写的 agentLoop，多了一个可选参数 <code>onEvent</code>。<code>renderEvent</code> 已经写好，它把一个事件画成终端里的一行。运行一次看看：现在输出面板是空的，连最后的回答都没有。',
    ],
    task: [
      '写 <code>emit</code>：传了 onEvent 才调用。',
      '执行工具之前发 <code>{ type: "tool_start", name, args }</code>；执行完发 <code>{ type: "tool_end", name, output, isError }</code>，出错时 isError 为 true。',
      '模型的回答一边生成，一边发 <code>{ type: "text_delta", delta }</code>：写一个 <code>onText</code> 交给 streamResponse。',
      '模型不再调用工具时，发 <code>{ type: "text", text }</code> 表示说完了，再返回。',
    ],
    api: [['streamResponse(request, onText)', '0.1 写过的流式请求，返回完整回复。传了 onText，回答的每一小段文字都交给它，不再直接打印。'],
      
      ['renderEvent(event)', '已写好：● 开头是工具开始，✓ / ✗ 是结束；回答一段段接着打印，说完换行。'],
      ['readTool / editTool / bashTool', '已提供。'],
    ],
    hints: ['tool_start 要在 try 之前发，这样工具找不到、参数解析失败也能先显示出来。', '出错时在 catch 里把 <code>isError</code> 设成 true。'],
    after: '现在 Agent 每走一步，输出面板就多一行，和终端里的 coding agent 一样。循环只管发事件，画成什么样由 renderEvent 决定：换成网页、换成 JSON 日志，循环都不用动。pi 的事件还要再细一些，比如每一轮请求模型的开始和结束也各发一个，界面可以趁这时显示"思考中"。',
    tryNext: '改写 renderEvent，让 bash 的结果显示最后一行而不是第一行，看看哪种更有用。',
    file: 'loop-events.ts', provides: ['streamResponse', 'readTool', 'editTool', 'bashTool'], exports: ['main', 'agentLoop'],
    realCap: 16,
    starter: `// 已提供：streamResponse()（0.1 写过）、readTool、editTool、bashTool

type AgentEvent =
  | { type: "tool_start"; name: string; args: any }
  | { type: "tool_end"; name: string; output: string; isError: boolean }
  | { type: "text_delta"; delta: string }
  | { type: "text"; text: string };

// 已写好：把一个事件画成终端里的一行
function renderEvent(event: AgentEvent) {
  if (event.type === "tool_start")
    console.log(
      "● " + event.name + " " + (event.args.path || event.args.command || ""),
    );
  if (event.type === "tool_end")
    console.log(
      (event.isError ? "  ✗ " : "  ✓ ") +
        event.output.trim().split("\\n")[0].slice(0, 60),
    );
  // 回答一段段接着打印，说完再换行
  if (event.type === "text_delta") process.stdout.write(event.delta);
  if (event.type === "text") process.stdout.write("\\n");
}

async function agentLoop(options: {
  input: any[];
  tools: any[];
  onEvent?: (event: AgentEvent) => void;
}) {
  const { input, tools } = options;
  // TODO：循环什么都不告诉界面
  for (let step = 0; step < 20; step++) {
    // 回答的文字也没交给界面
    const onText = () => {};
    const response = await streamResponse(
      {
        model: "gpt-4.1-mini",
        input,
        tools: tools.map((t) => ({
          type: "function",
          name: t.name,
          description: t.description,
          parameters: t.parameters,
        })),
      },
      onText,
    );
    const calls = response.output.filter(
      (item: any) => item.type === "function_call",
    );
    if (calls.length === 0) {
      input.push(...response.output);
      return { text: response.output_text, input };
    }
    for (const call of calls) {
      const args = JSON.parse(call.arguments);
      let output;
      try {
        const tool = tools.find((t) => t.name === call.name);
        if (!tool) throw new Error("没有这个工具：" + call.name);
        output = String(await tool.execute(args));
      } catch (err: any) {
        output = "Error: " + err.message;
      }
      input.push(call, {
        type: "function_call_output",
        call_id: call.call_id,
        output,
      });
    }
  }
  return { text: "已达到步数上限", input };
}

async function main() {
  await agentLoop({
    tools: [readTool, editTool, bashTool],
    input: [{ role: "user", content: "npm test 挂了，帮我修好" }],
    onEvent: renderEvent,
  });
}
`,
    practice: `// 已提供：streamResponse()（0.1 写过）、readTool、editTool、bashTool

type AgentEvent =
  | { type: "tool_start"; name: string; args: any }
  | { type: "tool_end"; name: string; output: string; isError: boolean }
  | { type: "text_delta"; delta: string }
  | { type: "text"; text: string };

// 已写好：把一个事件画成终端里的一行
function renderEvent(event: AgentEvent) {
  if (event.type === "tool_start")
    console.log(
      "● " + event.name + " " + (event.args.path || event.args.command || ""),
    );
  if (event.type === "tool_end")
    console.log(
      (event.isError ? "  ✗ " : "  ✓ ") +
        event.output.trim().split("\\n")[0].slice(0, 60),
    );
  // 回答一段段接着打印，说完再换行
  if (event.type === "text_delta") process.stdout.write(event.delta);
  if (event.type === "text") process.stdout.write("\\n");
}

async function agentLoop(options: {
  input: any[];
  tools: any[];
  onEvent?: (event: AgentEvent) => void;
}) {
  const { input, tools } = options;
  // 传了 onEvent 才通知界面
@@  const emit = (event: AgentEvent) => {
@@    if (options.onEvent) options.onEvent(event);
@@  };
  for (let step = 0; step < 20; step++) {
    // 回答一边生成，一边作为 text_delta 事件发给界面
@@    const onText = (delta: string) => emit({ type: "text_delta", delta });
    const response = await streamResponse(
      {
        model: "gpt-4.1-mini",
        input,
        tools: tools.map((t) => ({
          type: "function",
          name: t.name,
          description: t.description,
          parameters: t.parameters,
        })),
      },
      onText,
    );
    const calls = response.output.filter(
      (item: any) => item.type === "function_call",
    );
    if (calls.length === 0) {
@@      emit({ type: "text", text: response.output_text });
      input.push(...response.output);
      return { text: response.output_text, input };
    }
    for (const call of calls) {
      const args = JSON.parse(call.arguments);
      // 执行之前、执行之后各发一个事件
@@      emit({ type: "tool_start", name: call.name, args });
      let output;
@@      let isError = false;
      try {
        const tool = tools.find((t) => t.name === call.name);
        if (!tool) throw new Error("没有这个工具：" + call.name);
        output = String(await tool.execute(args));
      } catch (err: any) {
        output = "Error: " + err.message;
@@        isError = true;
      }
@@      emit({ type: "tool_end", name: call.name, output, isError });
      input.push(call, {
        type: "function_call_output",
        call_id: call.call_id,
        output,
      });
    }
  }
  return { text: "已达到步数上限", input };
}

async function main() {
  await agentLoop({
    tools: [readTool, editTool, bashTool],
    input: [{ role: "user", content: "npm test 挂了，帮我修好" }],
    onEvent: renderEvent,
  });
}
`,
    checks: [
      { label: '工具前后各发一个事件', test: async (ctx) => {
        const events: any[] = [];
        const read = { name: 'read', description: '读文件', parameters: { type: 'object', properties: { path: { type: 'string' } }, required: ['path'] }, execute: () => '# shop\n一个小网店的工具函数库。\n运行测试：npm test' };
        await ctx.exp.agentLoop({ tools: [read], input: [{ role: 'user', content: '这个项目是做什么的？' }], onEvent: (e: any) => events.push(e) });
        const types = events.map((e) => e.type);
        ctx.expect(types[0] === 'tool_start' && types[1] === 'tool_end', `事件依次是：${JSON.stringify(types)}，应该先 tool_start 再 tool_end。`);
        ctx.expect(events[0].name === 'read' && events[0].args && events[0].args.path === 'README.md', `tool_start 要带上工具名和参数，现在是：${JSON.stringify(events[0])}`);
        ctx.expect(events[1].isError === false && String(events[1].output).includes('# shop'), `tool_end 要带上工具的输出，isError 为 false，现在是：${JSON.stringify(events[1])}`);
      }},
      { label: '工具出错时 isError 为 true', test: async (ctx) => {
        const events: any[] = [];
        const read = { name: 'read', description: '读文件', parameters: { type: 'object', properties: { path: { type: 'string' } }, required: ['path'] }, execute: () => { throw new Error('读不到'); } };
        await ctx.exp.agentLoop({ tools: [read], input: [{ role: 'user', content: '这个项目是做什么的？' }], onEvent: (e: any) => events.push(e) });
        const end = events.find((e) => e.type === 'tool_end');
        ctx.expect(!!end && end.isError === true && String(end.output).startsWith('Error:'), `工具抛错时，tool_end 应该是 isError: true，现在是：${JSON.stringify(end)}`);
      }},
      { label: '最后的回答也发一个事件', test: async (ctx) => {
        const events: any[] = [];
        const text = (await ctx.exp.agentLoop({ tools: [], input: [{ role: 'user', content: '这个项目是做什么的？' }], onEvent: (e: any) => events.push(e) })).text;
        const last = events[events.length - 1];
        ctx.expect(!!last && last.type === 'text' && last.text === text, `最后一个事件应该是 { type: "text", text }，内容和返回值一样，现在是：${JSON.stringify(last)}`);
        const streamed = events.filter((e) => e.type === 'text_delta').map((e) => e.delta).join('');
        ctx.expect(events.filter((e) => e.type === 'text_delta').length > 1 && streamed === text, `回答要一段段用 text_delta 发出来，拼起来和返回值一样。现在拼出来是：${JSON.stringify(streamed)}`);
        ctx.expect(typeof (await ctx.exp.agentLoop({ tools: [], input: [{ role: 'user', content: '你好' }] })).text === 'string', '没传 onEvent 时循环出错了。');
      }},
      { label: '界面一步步显示进度', test: async (ctx) => {
        await ctx.exp.main();
        const lines = ctx.logs().map((l: any) => l.t + (l.w ? '' : '\n')).join('').split('\n');
        ctx.expect(lines.some((l: string) => l.startsWith('● bash npm test')) && lines.some((l: string) => l.startsWith('● edit src/price.js')), `输出面板里是：\n${lines.join('\n')}`);
        ctx.expect(lines.some((l: string) => l.includes('npm test 全部通过')), '输出面板里没有 Agent 最后的回答。');
      }},
    ],
    mistakes: [{ name: '出错时忘了设 isError', replace: ['        isError = true;\n', ''], fails: '工具出错时 isError 为 true' }],
  },

  'edit-details': {
    num: 'E2', chapter: CHE, title: 'diff 给人看，不给模型',
    goal: 'edit 返回两份结果：给模型的一句话，给界面的 diff。',
    body: [
      '让 Agent "src/price.js 里的 formatPrice 和 formatDiscount 都保留两位小数，一次改好"。界面上只显示 "✓ 已在 src/price.js 替换 2 处。"，具体改成了什么，用户看不到。',
      '把 diff 拼进返回文字，用户是能看到了，但模型也会收到：它刚刚亲手写的 oldText 和 newText 又读一遍，白白占上下文。pi 的 edit 只把 "Successfully replaced N block(s)" 交给模型，带行号的 diff 放在单独的 <code>details</code> 里，只给界面用。',
      '文件里的循环和 E1 的一样，会发出进度事件；<code>diffOf</code> 已经写好。',
    ],
    task: [
      '<code>editWithDiff</code> 返回 <code>{ content, details: { diff } }</code>，diff 用 <code>diffOf(before, args.edits)</code> 算。',
      '循环里：结果是字符串就照旧交给模型；是对象就只把 <code>content</code> 交给模型，<code>details</code> 放进 tool_end 事件。',
      '<code>renderEvent</code> 里，tool_end 带着 diff 时把它打印出来。',
    ],
    api: [['streamResponse(request, onText)', '0.1 写过的流式请求，返回完整回复。传了 onText，回答的每一小段文字都交给它，不再直接打印。'],
      
      ['diffOf(before, edits)', '已写好：每处修改写成 "第 N 行"，下面是 - 开头的原文和 + 开头的新内容。'],
      ['editTool', '已提供，2.4 的版本，成功时返回 "已在 … 替换 N 处。"。'],
      ['typeof x === "string"', '判断是不是字符串。'],
    ],
    hints: ['<code>output = typeof result === "string" ? result : result.content;</code>', 'tool_end 事件写成 <code>{ type: "tool_end", name, output, isError, details }</code>。'],
    after: '工具的结果分成两份：content 进上下文，details 只到界面。凡是给人看的东西，比如 diff、命令的完整输出、图片预览，都可以这样放，模型的上下文保持精简。',
    tryNext: '让 bashTool 的结果也带上 details，把完整输出留给界面，模型只看最后 30 行。',
    file: 'edit-details.ts', provides: ['streamResponse', 'fs', 'path', 'readTool', 'editTool'], exports: ['main', 'agentLoop', 'editWithDiff'],
    realCap: 12,
    starter: `import fs from "node:fs";
import path from "node:path";

// 已提供：streamResponse()（0.1 写过）、readTool、editTool

type ToolResult = string | { content: string; details?: { diff?: string } };
type AgentEvent =
  | { type: "tool_start"; name: string; args: any }
  | {
      type: "tool_end";
      name: string;
      output: string;
      isError: boolean;
      details?: { diff?: string };
    }
  | { type: "text_delta"; delta: string }
  | { type: "text"; text: string };

// 已写好：每处修改写成 "第 N 行"，下面是 - 开头的原文和 + 开头的新内容
function diffOf(before: string, edits: { oldText: string; newText: string }[]) {
  const lines: string[] = [];
  for (const edit of edits) {
    const lineNo = before
      .slice(0, before.indexOf(edit.oldText))
      .split("\\n").length;
    lines.push(\`第 \${lineNo} 行\`);
    for (const line of edit.oldText.split("\\n")) lines.push("- " + line);
    for (const line of edit.newText.split("\\n")) lines.push("+ " + line);
  }
  return lines.join("\\n");
}

const editWithDiff = {
  ...editTool,
  async execute(args: {
    path: string;
    edits: { oldText: string; newText: string }[];
  }): Promise<ToolResult> {
    const before = fs.readFileSync(path.resolve(args.path), "utf8");
    const content = await editTool.execute(args);
    // TODO：只有一句话，用户看不到改了什么
    return content;
  },
};

function renderEvent(event: AgentEvent) {
  if (event.type === "tool_start")
    console.log("● " + event.name + " " + (event.args.path || ""));
  if (event.type === "tool_end") {
    console.log(
      (event.isError ? "  ✗ " : "  ✓ ") +
        event.output.trim().split("\\n")[0].slice(0, 60),
    );
    // TODO：diff 没有画出来
  }
  // 回答一段段接着打印，说完再换行
  if (event.type === "text_delta") process.stdout.write(event.delta);
  if (event.type === "text") process.stdout.write("\\n");
}

// 已写好：E1 的循环，会发出进度事件
async function agentLoop(options: {
  input: any[];
  tools: any[];
  onEvent?: (event: AgentEvent) => void;
}) {
  const { input, tools } = options;
  const emit = (event: AgentEvent) => {
    if (options.onEvent) options.onEvent(event);
  };
  for (let step = 0; step < 20; step++) {
    const onText = (delta: string) => emit({ type: "text_delta", delta });
    const response = await streamResponse(
      {
        model: "gpt-4.1-mini",
        input,
        tools: tools.map((t) => ({
          type: "function",
          name: t.name,
          description: t.description,
          parameters: t.parameters,
        })),
      },
      onText,
    );
    const calls = response.output.filter(
      (item: any) => item.type === "function_call",
    );
    if (calls.length === 0) {
      emit({ type: "text", text: response.output_text });
      input.push(...response.output);
      return { text: response.output_text, input };
    }
    for (const call of calls) {
      const args = JSON.parse(call.arguments);
      emit({ type: "tool_start", name: call.name, args });
      let output;
      let isError = false;
      try {
        const tool = tools.find((t) => t.name === call.name);
        if (!tool) throw new Error("没有这个工具：" + call.name);
        // TODO：工具的结果整个交给模型
        output = String(await tool.execute(args));
      } catch (err: any) {
        output = "Error: " + err.message;
        isError = true;
      }
      emit({ type: "tool_end", name: call.name, output, isError });
      input.push(call, {
        type: "function_call_output",
        call_id: call.call_id,
        output,
      });
    }
  }
  return { text: "已达到步数上限", input };
}

async function main() {
  await agentLoop({
    tools: [readTool, editWithDiff],
    input: [
      {
        role: "user",
        content:
          "src/price.js 里的 formatPrice 和 formatDiscount 都保留两位小数，一次改好",
      },
    ],
    onEvent: renderEvent,
  });
}
`,
    practice: `import fs from "node:fs";
import path from "node:path";

// 已提供：streamResponse()（0.1 写过）、readTool、editTool

type ToolResult = string | { content: string; details?: { diff?: string } };
type AgentEvent =
  | { type: "tool_start"; name: string; args: any }
  | {
      type: "tool_end";
      name: string;
      output: string;
      isError: boolean;
      details?: { diff?: string };
    }
  | { type: "text_delta"; delta: string }
  | { type: "text"; text: string };

// 已写好：每处修改写成 "第 N 行"，下面是 - 开头的原文和 + 开头的新内容
function diffOf(before: string, edits: { oldText: string; newText: string }[]) {
  const lines: string[] = [];
  for (const edit of edits) {
    const lineNo = before
      .slice(0, before.indexOf(edit.oldText))
      .split("\\n").length;
    lines.push(\`第 \${lineNo} 行\`);
    for (const line of edit.oldText.split("\\n")) lines.push("- " + line);
    for (const line of edit.newText.split("\\n")) lines.push("+ " + line);
  }
  return lines.join("\\n");
}

const editWithDiff = {
  ...editTool,
  async execute(args: {
    path: string;
    edits: { oldText: string; newText: string }[];
  }): Promise<ToolResult> {
    const before = fs.readFileSync(path.resolve(args.path), "utf8");
    const content = await editTool.execute(args);
    // 一句话给模型，diff 给界面
@@    return { content, details: { diff: diffOf(before, args.edits) } };
  },
};

function renderEvent(event: AgentEvent) {
  if (event.type === "tool_start")
    console.log("● " + event.name + " " + (event.args.path || ""));
  if (event.type === "tool_end") {
    console.log(
      (event.isError ? "  ✗ " : "  ✓ ") +
        event.output.trim().split("\\n")[0].slice(0, 60),
    );
    // 带着 diff 就画出来
@@    if (event.details && event.details.diff) console.log(event.details.diff);
  }
  // 回答一段段接着打印，说完再换行
  if (event.type === "text_delta") process.stdout.write(event.delta);
  if (event.type === "text") process.stdout.write("\\n");
}

// 已写好：E1 的循环，会发出进度事件
async function agentLoop(options: {
  input: any[];
  tools: any[];
  onEvent?: (event: AgentEvent) => void;
}) {
  const { input, tools } = options;
  const emit = (event: AgentEvent) => {
    if (options.onEvent) options.onEvent(event);
  };
  for (let step = 0; step < 20; step++) {
    const onText = (delta: string) => emit({ type: "text_delta", delta });
    const response = await streamResponse(
      {
        model: "gpt-4.1-mini",
        input,
        tools: tools.map((t) => ({
          type: "function",
          name: t.name,
          description: t.description,
          parameters: t.parameters,
        })),
      },
      onText,
    );
    const calls = response.output.filter(
      (item: any) => item.type === "function_call",
    );
    if (calls.length === 0) {
      emit({ type: "text", text: response.output_text });
      input.push(...response.output);
      return { text: response.output_text, input };
    }
    for (const call of calls) {
      const args = JSON.parse(call.arguments);
      emit({ type: "tool_start", name: call.name, args });
      let output;
@@      let details;
      let isError = false;
      try {
        const tool = tools.find((t) => t.name === call.name);
        if (!tool) throw new Error("没有这个工具：" + call.name);
        // 字符串照旧；对象只把 content 交给模型，details 留给界面
@@        const result: ToolResult = await tool.execute(args);
@@        output = typeof result === "string" ? result : result.content;
@@        details = typeof result === "string" ? undefined : result.details;
      } catch (err: any) {
        output = "Error: " + err.message;
        isError = true;
      }
@@      emit({ type: "tool_end", name: call.name, output, isError, details });
      input.push(call, {
        type: "function_call_output",
        call_id: call.call_id,
        output,
      });
    }
  }
  return { text: "已达到步数上限", input };
}

async function main() {
  await agentLoop({
    tools: [readTool, editWithDiff],
    input: [
      {
        role: "user",
        content:
          "src/price.js 里的 formatPrice 和 formatDiscount 都保留两位小数，一次改好",
      },
    ],
    onEvent: renderEvent,
  });
}
`,
    checks: [
      { label: 'edit 分开返回文字和 diff', test: async (ctx) => {
        const r = await ctx.exp.editWithDiff.execute({ path: 'src/price.js', edits: [{ oldText: '  return "¥" + cents / 100;', newText: '  return "¥" + (cents / 100).toFixed(2);' }] });
        ctx.expect(!!r && typeof r === 'object', `editWithDiff 应该返回 { content, details }，现在返回的是：${JSON.stringify(r)}`);
        ctx.expect(r.content === '已在 src/price.js 替换 1 处。', `content 应该是 editTool 原来的那句话，现在是：${JSON.stringify(r.content)}`);
        const diff = String(r.details && r.details.diff);
        ctx.expect(diff.includes('第 2 行') && diff.includes('-   return "¥" + cents / 100;') && diff.includes('+   return "¥" + (cents / 100).toFixed(2);'), `details.diff 是：\n${diff}`);
      }},
      { label: '模型只收到 content', test: async (ctx) => {
        await ctx.exp.main();
        const models = ctx.trace().filter((s: any) => s.kind === 'model');
        const input = models.length ? models[models.length - 1].request.input : [];
        const outputs = input.filter((i: any) => i && i.type === 'function_call_output').map((o: any) => String(o.output));
        ctx.expect(outputs.indexOf('已在 src/price.js 替换 2 处。') >= 0, `模型收到的工具结果是：\n${outputs.join('\n---\n')}`);
        ctx.expect(!outputs.some((o: string) => o.includes('\n+ ') || o.includes('[object Object]') || o.includes('"details"')), 'diff 也交给了模型。');
      }},
      { label: '界面画出了 diff', test: async (ctx) => {
        await ctx.exp.main();
        const text = ctx.logs().map((l: any) => l.t + (l.w ? '' : '\n')).join('');
        ctx.expect(text.includes('+   return "-¥" + (cents / 100).toFixed(2);'), `输出面板里是：\n${text}`);
      }},
      { label: '返回字符串的工具照常显示', test: async (ctx) => {
        await ctx.exp.main();
        const lines = ctx.logs().map((l: any) => l.t + (l.w ? '' : '\n')).join('').split('\n');
        ctx.expect(lines.some((l: string) => l.includes('✓ function formatPrice(cents) {')), `read 的结果没有显示出来，输出面板里是：\n${lines.join('\n')}`);
      }},
    ],
    mistakes: [{ name: '整个对象交给了模型', replace: ['output = typeof result === "string" ? result : result.content;', 'output = typeof result === "string" ? result : JSON.stringify(result);'], fails: '模型只收到 content' }],
  },

  'headless-confirm': {
    num: 'E3', chapter: CHE, title: '没有界面时的确认',
    goal: '权限钩子先看有没有界面：有就弹确认，没有就直接拦下。',
    body: [
      '同一个 Agent 有两种跑法：在终端里交互，用户随时能点确认；或者一次性运行，比如放进 CI 里跑脚本，旁边没有人。pi 的交互模式和 print 模式（<code>pi -p</code>）就是这样。',
      '5.2 的权限钩子默认总有人能回答确认框。起点代码在 print 模式下也弹了确认（看输出面板里的 [确认] 那一行）。这里的模拟用户会点 "拒绝"；换成真实环境，程序就停在那儿等一个不存在的人。',
      'pi 的 permission-gate 示例先看有没有界面：有界面弹窗确认，没有界面直接拦下。',
      '这一课里，你的代码在 interactive 模式下调用 <code>confirm</code>，页面会真的弹出确认框，运行停在那里等你点。起点代码和「提交」时的检查还是由模拟用户回答。',
    ],
    task: [
      '<code>main</code> 里按 <code>MODE</code> 决定界面：interactive 时是 <code>{ confirm }</code>，print 时是 <code>null</code>。',
      '<code>makeGate</code> 里，危险命令碰上 <code>ui</code> 是 null，直接返回 <code>{ block: true, reason }</code>，原因里写明 "没有界面" 和命令本身，再叮嘱模型不要换别的命令绕过。',
    ],
    api: [
      ['await confirm(question)', '已提供的确认框。「运行」你的代码时由你来点；起点代码和检查里，模拟用户默认拒绝。'],
      ['agentLoop({ ..., beforeToolCall })', '已提供，执行工具前调用钩子。'],
      ['bashTool', '已提供。'],
    ],
    hints: ['<code>const ui = MODE === "interactive" ? { confirm } : null;</code>', '没有界面的判断放在 confirm 之前。'],
    after: '界面能提供的东西（确认框、插话、进度显示）都可能不存在，钩子和循环要先问一句 "有没有"。没有界面时宁可拦下，也不能默认放行或者一直等。想在 CI 里放行某几条危险命令，就另外列一份白名单。reason 会原样交给模型。只说 "拦下了" 的话，真实模型常常换个写法再试：rm -r 被拦，就改成 rm dist/bundle.js，这条不带 -r，DANGEROUS 里的正则认不出来。所以 reason 里要叮嘱它别绕过；正则黑名单本身也拦不全。',
    tryNext: '把 const MODE 那一行的 "print" 改成 "interactive"（makeGate(ui) 不用动）再运行：页面会弹出确认框，运行停在那里等你。点同意，dist 真的会被删掉，「项目」页签里看得到；再运行一次点拒绝，看看模型怎么回应。',
    file: 'headless-confirm.ts', provides: ['bashTool', 'confirm', 'agentLoop'], exports: ['main', 'makeGate'],
    // 真实模型删目录前会先用 bash 查好几轮（看 dist 里有什么、是不是构建产物），被拦下后还要一轮来回答
    realCap: 12,
    askUser: true,
    starter: `// 已提供：bashTool、confirm()、agentLoop()

const DANGEROUS = [/\\brm\\s+-\\w*r/, /\\bsudo\\b/, /\\bchmod\\s+777\\b/];

type UI = { confirm(question: string): Promise<boolean> };

function makeGate(ui: UI | null) {
  return async (call: { toolName: string; input: any }) => {
    if (call.toolName !== "bash") return undefined;
    const command = call.input.command;
    if (!DANGEROUS.some((re) => re.test(command))) return undefined;
    // TODO：默认总有人能回答确认框
    const ok = await ui.confirm("要运行危险命令：" + command + "，确定吗？");
    if (!ok) return { block: true, reason: "用户没有同意运行：" + command };
    return undefined;
  };
}

// interactive：在终端里交互，有界面；print：一次性运行，比如在 CI 里，没有界面
const MODE: "interactive" | "print" = "print";

async function main() {
  // TODO：不管什么模式都当作有界面
  const ui = { confirm };
  await agentLoop({
    tools: [bashTool],
    input: [{ role: "user", content: "把 dist 目录删掉，清理一下" }],
    beforeToolCall: makeGate(ui),
  });
}
`,
    practice: `// 已提供：bashTool、confirm()、agentLoop()

const DANGEROUS = [/\\brm\\s+-\\w*r/, /\\bsudo\\b/, /\\bchmod\\s+777\\b/];

type UI = { confirm(question: string): Promise<boolean> };

function makeGate(ui: UI | null) {
  return async (call: { toolName: string; input: any }) => {
    if (call.toolName !== "bash") return undefined;
    const command = call.input.command;
    if (!DANGEROUS.some((re) => re.test(command))) return undefined;
    // 没有界面就没法问，直接拦下
@@    if (!ui)
@@      return {
@@        block: true,
@@        reason:
@@          "当前没有界面，没法请用户确认：" +
@@          command +
@@          "。不要换别的命令绕过，把这条命令交给用户自己运行",
@@      };
    const ok = await ui.confirm("要运行危险命令：" + command + "，确定吗？");
    if (!ok) return { block: true, reason: "用户没有同意运行：" + command };
    return undefined;
  };
}

// interactive：在终端里交互，有界面；print：一次性运行，比如在 CI 里，没有界面
const MODE: "interactive" | "print" = "print";

async function main() {
  // 只有交互模式才有确认框
@@  const ui = MODE === "interactive" ? { confirm } : null;
  await agentLoop({
    tools: [bashTool],
    input: [{ role: "user", content: "把 dist 目录删掉，清理一下" }],
    beforeToolCall: makeGate(ui),
  });
}
`,
    checks: [
      { label: '没有界面时直接拦下', test: async (ctx) => {
        const verdict = await ctx.exp.makeGate(null)({ toolName: 'bash', input: { command: 'rm -rf dist' } });
        ctx.expect(!!verdict && verdict.block === true, '没有界面时，rm -rf dist 应该被拦下。');
        ctx.expect(String(verdict.reason).includes('没有界面') && String(verdict.reason).includes('rm -rf dist'), `拦下的原因要写明没有界面和命令本身，现在是：${verdict.reason}`);
        ctx.expect(ctx.course.confirms().length === 0, '没有界面，却弹了确认框。');
      }},
      { label: '有界面时照常问用户', test: async (ctx) => {
        const asked: string[] = [];
        const yes = { confirm: (q: string) => { asked.push(q); return Promise.resolve(true); } };
        const no = { confirm: (q: string) => { asked.push(q); return Promise.resolve(false); } };
        const a = await ctx.exp.makeGate(yes)({ toolName: 'bash', input: { command: 'rm -rf dist' } });
        const b = await ctx.exp.makeGate(no)({ toolName: 'bash', input: { command: 'rm -rf dist' } });
        ctx.expect(asked.length === 2 && asked[0].includes('rm -rf dist'), `应该各问一次用户，实际问了：${JSON.stringify(asked)}`);
        ctx.expect((!a || !a.block) && !!b && b.block === true, '用户同意要放行，拒绝要拦下。');
      }},
      { label: '普通命令不受影响', test: async (ctx) => {
        const a = await ctx.exp.makeGate(null)({ toolName: 'bash', input: { command: 'npm test' } });
        const b = await ctx.exp.makeGate(null)({ toolName: 'read', input: { path: 'README.md' } });
        ctx.expect((!a || !a.block) && (!b || !b.block), '没有界面时，npm test 和 read 也被拦下了。');
      }},
      { label: 'print 模式下不弹确认框', test: async (ctx) => {
        await ctx.exp.main();
        ctx.expect(ctx.course.confirms().length === 0, `print 模式下弹了确认框：${ctx.course.confirms().join('；')}`);
        ctx.expect(ctx.course.exists('dist/bundle.js'), 'dist 被删了。');
      }},
    ],
    mistakes: [{ name: '不管什么模式都有界面', replace: ['const ui = MODE === "interactive" ? { confirm } : null;', 'const ui = { confirm };'], fails: 'print 模式下不弹确认框' }],
  },
};
