/* eslint-disable @typescript-eslint/no-explicit-any -- 检查读取的是沙箱返回的松散数据 */
import type { LessonData } from '../types';

// 《从 0 写一个 coding agent》第 6 章。practice 里 @@ 开头是灰色占位行；去掉标记就是参考实现。
// checks 会被序列化后送进沙箱执行，函数体里只能使用 ctx。
const CH6 = '第 6 章 · 会话：存下来、接着聊';

export const codingChapter6: Record<string, LessonData> = {
  'session-jsonl': {
    num: '6.1', chapter: CH6, title: '把会话存成 JSONL',
    goal: '对话里每多一条消息，就往会话文件末尾追加一行，用 id 和 parentId 串起来。',
    body: [
      '关掉程序，对话就没了。pi 把每次会话存成一个 JSONL 文件：第一行是文件头，之后每条消息一行。每条记录有自己的 <code>id</code>，<code>parentId</code> 指向上一条。',
      '已提供的 <code>agentLoop</code> 每往对话里加一条消息，就调用一次 <code>onMessage</code>。起点代码在这里用 <code>writeFileSync</code> 写文件，每次都把整个文件覆盖掉。运行一次看看：文件里只剩最后一条回答。',
      '「会话文件」页签跟着程序的每次读写刷新：左边是文件的每一行，右边是按这份文件渲染出的对话。上面一排是文件的每个版本，点一个能回看那一刻的样子。',
    ],
    task: ['<code>appendMessage</code> 给消息编一个 id（m1、m2……），包成 <code>{ type: "message", id, parentId, message }</code>，用 <code>appendFileSync</code> 追加一行。', '记住这一条的 id，下一条的 parentId 就是它。第一条的 parentId 是 <code>null</code>。'],
    api: [
      ['fs.appendFileSync(file, text)', '追加到文件末尾。'],
      ['JSON.stringify(value)', '转成一行 JSON。'],
      ['agentLoop({ ..., onMessage })', '已提供，每加一条消息调用一次 onMessage(message)。'],
    ],
    hints: ['每行末尾加 <code>"\\n"</code>。', '<code>count</code> 和 <code>lastId</code> 已经声明好了。'],
    after: '只追加、不改写，有两个好处：写到一半断电，最多坏掉最后一行；文件再长，每次也只写一行。parentId 现在看着多余，因为每条都指向前一条。到 6.3 课，它会让一个文件装下好几条分支。',
    tryNext: '再运行一次，看看文件头和每行的 id。',
    sessionFile: '/home/me/.mini-pi/sessions/new.jsonl',
    file: 'session-jsonl.ts', provides: ['fs', 'path', 'readTool', 'editTool', 'agentLoop'], exports: ['main', 'startSession', 'appendMessage'],
    realCap: 8,
    starter: `import fs from "node:fs";
import path from "node:path";

// 已提供：readTool、editTool、agentLoop()

const SESSION_FILE = "/home/me/.mini-pi/sessions/new.jsonl";
let count = 0;
let lastId: string | null = null;

function startSession() {
  fs.mkdirSync(path.dirname(SESSION_FILE), { recursive: true });
  fs.writeFileSync(
    SESSION_FILE,
    JSON.stringify({ type: "session", version: 1, cwd: process.cwd() }) + "\\n",
  );
}

function appendMessage(message: any) {
  // TODO：每次都把整个文件覆盖掉
  fs.writeFileSync(SESSION_FILE, JSON.stringify(message) + "\\n");
}

async function main() {
  startSession();
  const question = {
    role: "user",
    content: "src/price.js 里的 formatPrice 少了两位小数，修一下",
  };
  appendMessage(question);
  await agentLoop({
    tools: [readTool, editTool],
    input: [question],
    onMessage: appendMessage,
  });
  console.log(fs.readFileSync(SESSION_FILE, "utf8"));
}
`,
    practice: `import fs from "node:fs";
import path from "node:path";

// 已提供：readTool、editTool、agentLoop()

const SESSION_FILE = "/home/me/.mini-pi/sessions/new.jsonl";
let count = 0;
let lastId: string | null = null;

function startSession() {
  fs.mkdirSync(path.dirname(SESSION_FILE), { recursive: true });
  fs.writeFileSync(
    SESSION_FILE,
    JSON.stringify({ type: "session", version: 1, cwd: process.cwd() }) + "\\n",
  );
}

function appendMessage(message: any) {
  // 编号，指向上一条，追加一行
@@  count += 1;
@@  const id = "m" + count;
@@  const entry = { type: "message", id, parentId: lastId, message };
@@  fs.appendFileSync(SESSION_FILE, JSON.stringify(entry) + "\\n");
@@  lastId = id;
}

async function main() {
  startSession();
  const question = {
    role: "user",
    content: "src/price.js 里的 formatPrice 少了两位小数，修一下",
  };
  appendMessage(question);
  await agentLoop({
    tools: [readTool, editTool],
    input: [question],
    onMessage: appendMessage,
  });
  console.log(fs.readFileSync(SESSION_FILE, "utf8"));
}
`,
    checks: [
      { label: '每条消息追加一行', test: async (ctx) => {
        ctx.exp.startSession();
        ctx.exp.appendMessage({ role: 'user', content: '你好' });
        ctx.exp.appendMessage({ role: 'user', content: '在吗' });
        const lines = String(ctx.course.read('/home/me/.mini-pi/sessions/new.jsonl')).split('\n').filter(Boolean);
        ctx.expect(lines.length === 3, `文件里应该有 3 行（文件头和两条消息），现在有 ${lines.length} 行：\n${lines.join('\n')}`);
        ctx.expect(JSON.parse(lines[0]).type === 'session', '第一行的文件头被覆盖了。');
      }},
      { label: '用 id 和 parentId 串起来', test: async (ctx) => {
        ctx.exp.startSession();
        ctx.exp.appendMessage({ role: 'user', content: '你好' });
        ctx.exp.appendMessage({ role: 'user', content: '在吗' });
        const lines = String(ctx.course.read('/home/me/.mini-pi/sessions/new.jsonl')).split('\n').filter(Boolean).map((l: string) => JSON.parse(l));
        const [, a, b] = lines;
        ctx.expect(!!a && a.type === 'message' && typeof a.id === 'string' && a.message && a.message.content === '你好', `第二行应该是 { type: "message", id, parentId, message }，现在是：${JSON.stringify(a)}`);
        ctx.expect(a.parentId === null, `第一条消息的 parentId 应该是 null，现在是 ${JSON.stringify(a.parentId)}。`);
        ctx.expect(!!b && b.parentId === a.id && b.id !== a.id, `第二条消息的 parentId 应该是 ${a.id}，现在是 ${JSON.stringify(b && b.parentId)}。`);
      }},
      { label: '记下了整个对话', test: async (ctx) => {
        await ctx.exp.main();
        const lines = String(ctx.course.read('/home/me/.mini-pi/sessions/new.jsonl')).split('\n').filter(Boolean).map((l: string) => JSON.parse(l));
        const kinds = lines.slice(1).map((e: any) => e.message.type || e.message.role);
        ctx.expect(kinds[0] === 'user' && kinds.indexOf('function_call') > 0 && kinds[kinds.length - 1] === 'message', `会话里的消息依次是：${kinds.join('、')}`);
      }},
    ],
    mistakes: [{ name: '忘了记住上一条的 id', replace: ['  lastId = id;\n', ''], fails: '用 id 和 parentId 串起来' }],
  },

  'session-resume': {
    num: '6.2', chapter: CH6, title: '读回会话接着聊',
    goal: '读回上次的会话文件，跳过写坏的行，把消息接回对话里。',
    body: [
      '<code>/home/me/.mini-pi/sessions/last.jsonl</code> 是上一次的会话：修过 formatPrice。最后一行只写了一半，程序就被关掉了。',
      '起点代码把每一行都交给 <code>JSON.parse</code>，碰到写坏的那一行直接抛错，整个会话都读不回来。',
    ],
    task: ['按行拆开，跳过空行；每行 <code>JSON.parse</code> 放进 try / catch，解析失败就跳过。', '只要 <code>type</code> 是 <code>"message"</code> 的记录，返回它们的 <code>message</code>。'],
    api: [['fs.readFileSync(file, "utf8")', '读文件。'], ['agentLoop({ tools, input })', '已提供。']],
    hints: ['<code>for (const line of text.split("\\n"))</code>，先 <code>if (!line.trim()) continue;</code>。'],
    after: '文件只追加，坏掉的只有最后半行，前面 6 条消息都完好。打开轨迹，第 1 轮上面的「之前的对话」就是读回来的这 6 条。读回来的消息里，工具调用和它的结果成对出现，可以原样交给模型。',
    tryNext: '把 last.jsonl 中间某一行改坏，看看对话还接不接得上。',
    sessionFile: '/home/me/.mini-pi/sessions/last.jsonl',
    file: 'session-resume.ts', provides: ['fs', 'agentLoop'], exports: ['main', 'loadSession'],
    starter: `import fs from "node:fs";

// 已提供：agentLoop()

function loadSession(file: string) {
  const text = fs.readFileSync(file, "utf8");
  // TODO：有一行写坏了，整个会话就读不回来
  return text
    .trim()
    .split("\\n")
    .map((line) => JSON.parse(line))
    .filter((entry) => entry.type === "message")
    .map((entry) => entry.message);
}

async function main() {
  const input = loadSession("/home/me/.mini-pi/sessions/last.jsonl");
  console.log("读回了 " + input.length + " 条消息");
  input.push({ role: "user", content: "我们刚才改了什么？" });
  await agentLoop({ tools: [], input });
}
`,
    practice: `import fs from "node:fs";

// 已提供：agentLoop()

function loadSession(file: string) {
  const text = fs.readFileSync(file, "utf8");
@@  const messages: any[] = [];
@@  for (const line of text.split("\\n")) {
@@    if (!line.trim()) continue;
    // 写坏的行跳过
@@    let entry;
@@    try {
@@      entry = JSON.parse(line);
@@    } catch {
@@      continue;
@@    }
@@    if (entry.type === "message") messages.push(entry.message);
@@  }
@@  return messages;
}

async function main() {
  const input = loadSession("/home/me/.mini-pi/sessions/last.jsonl");
  console.log("读回了 " + input.length + " 条消息");
  input.push({ role: "user", content: "我们刚才改了什么？" });
  await agentLoop({ tools: [], input });
}
`,
    checks: [
      { label: '跳过写坏的行', test: async (ctx) => {
        let error = '';
        let messages: any[] = [];
        try { messages = ctx.exp.loadSession('/home/me/.mini-pi/sessions/last.jsonl'); } catch (e: any) { error = e.message; }
        ctx.expect(!error, `读会话时出错：${error}`);
        ctx.expect(messages.length === 6, `应该读回 6 条消息，实际是 ${messages.length} 条。`);
      }},
      { label: '只要消息，不要文件头', test: async (ctx) => {
        const messages = ctx.exp.loadSession('/home/me/.mini-pi/sessions/last.jsonl');
        ctx.expect(messages[0] && messages[0].role === 'user' && messages[0].content === 'src/price.js 里的 formatPrice 少了两位小数，修一下', `第一条应该是用户的问题，现在是：${JSON.stringify(messages[0])}`);
        ctx.expect(!messages.some((m: any) => m.type === 'session' || m.id), '返回的应该是 message 本身，不是整条记录。');
      }},
      { label: '空行也跳过', test: async (ctx) => {
        ctx.course.write('/home/me/s.jsonl', '{"type":"session","version":1}\n\n{"type":"message","id":"m1","parentId":null,"message":{"role":"user","content":"你好"}}\n\n');
        const messages = ctx.exp.loadSession('/home/me/s.jsonl');
        ctx.expect(messages.length === 1, `应该读回 1 条消息，实际是 ${messages.length} 条。`);
      }},
      { label: 'Agent 接上了上次的对话', test: async (ctx) => {
        await ctx.exp.main();
        const said = ctx.logs().map((l: any) => l.t + (l.w ? '' : '\n')).join('');
        ctx.expect(said.includes('src/price.js'), `Agent 的回答是：${said}`);
      }},
    ],
  },

  'session-tree': {
    num: '6.3', chapter: CH6, title: '会话树：只走当前分支',
    goal: '从当前这条消息沿 parentId 往回走到开头，只取这一条分支上的消息。',
    body: [
      '在 pi 里可以回到之前的某条消息，从那里换个方向重新问。新消息的 parentId 指向那条旧消息，文件仍然只追加，于是一个文件里长出了一棵树。',
      '<code>tree.jsonl</code> 就是这样：m2 之后先修了 formatPrice（m3～m6）；后来用户回到 m2，改问 slugify（m7～m10）。起点代码按文件顺序读出所有消息，模型把两条分支混在一起，以为两个文件都改了。',
    ],
    task: ['用 Map 按 id 索引所有记录。', '从 <code>leafId</code> 开始，沿 parentId 往回走，每条都加到数组最前面，走到 parentId 为 null 为止。'],
    api: [
      ['new Map(entries.map((e) => [e.id, e]))', '按 id 建索引，map.get(id) 取记录，找不到返回 undefined。'],
      ['array.unshift(x)', '加到数组最前面。'],
      ['loadEntries(file)', '已写好：读出所有消息记录，跳过写坏的行。'],
    ],
    hints: ['<code>let entry = byId.get(leafId); while (entry) { ...; entry = byId.get(entry.parentId); }</code>'],
    after: '当前分支的叶子是文件里最后一条记录。另一条分支还在文件里，换个叶子就能回去。pi 的 /tree 命令就在这棵树上切换分支，切走时还可以给离开的那条分支生成一段摘要，带到新分支里。',
    tryNext: '把 leafId 换成 m6，问同一个问题。也可以先在「会话文件」页签里点 m6，看看从那里走回开头，渲染出来的是哪段对话。',
    sessionFile: '/home/me/.mini-pi/sessions/tree.jsonl',
    file: 'session-tree.ts', provides: ['fs', 'agentLoop'], exports: ['main', 'branchMessages'],
    starter: `import fs from "node:fs";

// 已提供：agentLoop()

// 已写好：读出所有消息记录，跳过写坏的行
function loadEntries(file: string) {
  const entries: any[] = [];
  for (const line of fs.readFileSync(file, "utf8").split("\\n")) {
    if (!line.trim()) continue;
    try {
      const entry = JSON.parse(line);
      if (entry.type === "message") entries.push(entry);
    } catch {}
  }
  return entries;
}

function branchMessages(entries: any[], leafId: string) {
  // TODO：两条分支的消息全混在一起
  return entries.map((entry) => entry.message);
}

async function main() {
  const entries = loadEntries("/home/me/.mini-pi/sessions/tree.jsonl");
  const leafId = entries[entries.length - 1].id;
  const input = branchMessages(entries, leafId);
  input.push({ role: "user", content: "我们刚才改了什么？" });
  await agentLoop({ tools: [], input });
}
`,
    practice: `import fs from "node:fs";

// 已提供：agentLoop()

// 已写好：读出所有消息记录，跳过写坏的行
function loadEntries(file: string) {
  const entries: any[] = [];
  for (const line of fs.readFileSync(file, "utf8").split("\\n")) {
    if (!line.trim()) continue;
    try {
      const entry = JSON.parse(line);
      if (entry.type === "message") entries.push(entry);
    } catch {}
  }
  return entries;
}

function branchMessages(entries: any[], leafId: string) {
  // 从叶子沿 parentId 走回开头
@@  const byId = new Map(entries.map((e) => [e.id, e]));
@@  const branch: any[] = [];
@@  let entry = byId.get(leafId);
@@  while (entry) {
@@    branch.unshift(entry.message);
@@    entry = byId.get(entry.parentId);
@@  }
@@  return branch;
}

async function main() {
  const entries = loadEntries("/home/me/.mini-pi/sessions/tree.jsonl");
  const leafId = entries[entries.length - 1].id;
  const input = branchMessages(entries, leafId);
  input.push({ role: "user", content: "我们刚才改了什么？" });
  await agentLoop({ tools: [], input });
}
`,
    checks: [
      { label: '从叶子走回开头', test: async (ctx) => {
        const entries = String(ctx.course.read('/home/me/.mini-pi/sessions/tree.jsonl')).split('\n').filter(Boolean).map((l: string) => JSON.parse(l)).filter((e: any) => e.type === 'message');
        const branch = ctx.exp.branchMessages(entries, 'm10');
        ctx.expect(branch.length === 6, `m10 所在的分支有 6 条消息，返回了 ${branch.length} 条。`);
        ctx.expect(branch[0].content === '看看 shop 项目', `第一条应该是最开头的用户消息，现在是：${JSON.stringify(branch[0])}`);
        ctx.expect(!JSON.stringify(branch).includes('formatPrice'), '另一条分支（修 formatPrice）的消息混进来了。');
      }},
      { label: '换个叶子就是另一条分支', test: async (ctx) => {
        const entries = String(ctx.course.read('/home/me/.mini-pi/sessions/tree.jsonl')).split('\n').filter(Boolean).map((l: string) => JSON.parse(l)).filter((e: any) => e.type === 'message');
        const branch = ctx.exp.branchMessages(entries, 'm6');
        const text = JSON.stringify(branch);
        ctx.expect(branch.length === 6 && text.includes('formatPrice') && !text.includes('slugify'), `从 m6 往回走，拿到的是：${text.slice(0, 200)}`);
      }},
      { label: 'Agent 只记得当前分支', test: async (ctx) => {
        await ctx.exp.main();
        const said = ctx.logs().map((l: any) => l.t + (l.w ? '' : '\n')).join('');
        ctx.expect(said.includes('src/slug.js') && !said.includes('src/price.js'), `Agent 的回答是：${said}`);
      }},
    ],
    mistakes: [{ name: '用 push 拼出了倒序', replace: ['branch.unshift(entry.message);', 'branch.push(entry.message);'], fails: '从叶子走回开头' }],
  },
};
