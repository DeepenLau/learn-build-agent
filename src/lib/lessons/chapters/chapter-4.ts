import type { LessonData } from '../types';

// 第 4 章课时。从本章起加入待办清单背景。
const CH4 = '第 4 章 · 结构化输出';

export const chapter4: Record<string, LessonData> = {
  'json-schema-output': {
    num: '4.1', chapter: CH4, title: '要求模型按 JSON Schema 回答',
    goal: '用 text.format 指定 JSON Schema，让模型直接返回可解析的待办对象。',
    body: [
      '从这一章起，示例助手新增了待办清单。要把用户口述的一句话存成待办，程序需要结构化的 <code>{ title, priority }</code>，而不是一段闲聊。',
      '起点代码直接对模型回复做 <code>JSON.parse</code>，结果模型回了自然语言，直接报错。',
    ],
    task: [
      '在请求里加上 <code>text.format</code>，类型为 <code>"json_schema"</code>，指定 <code>name</code> 和 <code>schema</code>（包含必填的字符串字段 <code>title</code> 和 <code>priority</code>）。',
      '用 <code>JSON.parse(response.output_text)</code> 返回解析后的对象。',
    ],
    api: [['client.responses.create({ model, input, text })', 'OpenAI Responses API 用 text.format 约束输出格式，例如 { format: { type: "json_schema", name, schema } }。']],
    hints: [
      '<code>text</code> 字段结构：<code>text: { format: { type: "json_schema", name: "todo_item", schema: { ... } } }</code>。',
      '<code>schema</code> 和第 1 章工具参数的 JSON Schema 写法相同，<code>properties</code> 里写 <code>title</code> 和 <code>priority</code>。',
    ],
    after: '在接口层指定 JSON Schema 后，模型会按给定结构输出 JSON，不再夹杂"好的，我帮你记下了"这类寒暄。',
    tryNext: '把输入改成"帮我记一下：周末买咖啡豆，不急"，看看 priority 变成了什么。',
    file: 'json-schema-output.ts', provides: [], exports: ['main', 'extractTodo'],
    starter: `import OpenAI from "openai";

const client = new OpenAI();

async function extractTodo(note: string) {
  // TODO：没有要求按 JSON Schema 输出，模型回了自然语言
  const response = await client.responses.create({
    model: "gpt-4.1-mini",
    input: note,
  });
  return JSON.parse(response.output_text);
}

async function main() {
  const todo = await extractTodo("帮我记一下：周五前交报销单，挺急的");
  console.log(todo);
}
`,
    practice: `import OpenAI from "openai";

const client = new OpenAI();

async function extractTodo(note: string) {
  // 用 text.format 约束模型按 JSON Schema 输出
@@  const response = await client.responses.create({
@@    model: "gpt-4.1-mini",
@@    input: note,
@@    text: {
@@      format: {
@@        type: "json_schema",
@@        name: "todo_item",
@@        schema: {
@@          type: "object",
@@          properties: {
@@            title: { type: "string" },
@@            priority: { type: "string", enum: ["high", "medium", "low"] },
@@          },
@@          required: ["title", "priority"],
@@        },
@@      },
@@    },
@@  });
  return JSON.parse(response.output_text);
}

async function main() {
  const todo = await extractTodo("帮我记一下：周五前交报销单，挺急的");
  console.log(todo);
}
`,
    checks: [
      { label: '请求里带了 json_schema 格式约束', test: async (ctx) => {
        await ctx.exp.extractTodo('帮我记一下：周五前交报销单，挺急的');
        const req = ctx.trace().filter((s) => s.kind === 'model')[0]?.request || {};
        ctx.expect(req.text && req.text.format && req.text.format.type === 'json_schema', `请求里的 text.format 是 ${JSON.stringify(req.text)}。`);
      }},
      { label: '返回解析好的 title 和 priority', test: async (ctx) => {
        const todo = await ctx.exp.extractTodo('帮我记一下：周五前交报销单，挺急的');
        ctx.expect(todo && todo.title === '周五前交报销单' && todo.priority === 'high', `返回的是 ${JSON.stringify(todo)}。`);
      }},
      { label: '换一条低优先级待办也对', test: async (ctx) => {
        const todo = await ctx.exp.extractTodo('帮我记一下：周末买咖啡豆，不急');
        ctx.expect(todo && todo.title === '周末买咖啡豆' && todo.priority === 'low', `返回的是 ${JSON.stringify(todo)}。`);
      }},
    ],
    mistakes: [
      { name: '只靠提示词没传 text.format', replace: ['type: "json_schema"', 'type: "text"'], fails: '请求里带了 json_schema 格式约束' },
    ],
  },

  'zod-validate': {
    num: '4.2', chapter: CH4, title: '用 Zod 校验模型给的 JSON',
    goal: '用 Zod 校验解析出来的 JSON，拦住空标题或非法优先级。',
    body: [
      '即使要求了 JSON，模型仍可能给出合法 JSON 但不符合业务规则的数据，例如空的 <code>title</code>，或不在枚举里的 <code>priority: "urgent"</code>。',
      '这一课用的是真实的 Zod，代码第 2 行的 <code>import { z } from "zod"</code> 已经写好。起点代码只做了 <code>JSON.parse</code>，把坏数据直接放行了。',
    ],
    task: [
      '用 <code>z.object</code> 定义 <code>TodoSchema</code>：<code>title</code> 是至少 1 个字的字符串，<code>priority</code> 只能是 <code>"high" | "medium" | "low"</code>。',
      '在 <code>parseTodo</code> 里用 <code>TodoSchema.safeParse</code> 校验，成功返回 <code>{ ok: true, data }</code>，失败返回 <code>{ ok: false, error }</code>。',
    ],
    api: [
      ['z', '用 <code>import { z } from "zod"</code> 引入的 Zod，支持 z.object / z.string().min(1) / z.enum([...]) / safeParse()。'],
      ['client.responses.create({ model, input, text })', '请求"解析待办：整理桌面（坏数据）"时，模拟模型会返回不合规的 JSON。'],
    ],
    hints: [
      '<code>z.string().min(1)</code> 可以拦住空字符串，<code>z.enum(["high", "medium", "low"])</code> 限定取值。',
      '<code>safeParse</code> 不会抛异常，返回 <code>{ success: true, data }</code> 或 <code>{ success: false, error }</code>。',
    ],
    after: '永远把模型输出当成不可信的外部输入。JSON Schema 负责约束模型，Zod 负责在程序入口兜底。',
    tryNext: '把 JSON 字符串故意改成 "{坏了"，看看 JSON.parse 失败时你的函数会不会崩。',
    file: 'zod-validate.ts', provides: ['z'], exports: ['main', 'parseTodo'],
    starter: `import OpenAI from "openai";
import { z } from "zod";

const client = new OpenAI();

async function parseTodo(note: string) {
  const res = await client.responses.create({
    model: "gpt-4.1-mini",
    input: note,
    text: { format: { type: "json_schema", name: "todo" } },
  });
  // TODO：没有校验字段内容，坏数据直接通过了
  return { ok: true, data: JSON.parse(res.output_text) };
}

async function main() {
  console.log("正常：", await parseTodo("解析待办：写周报"));
  console.log("坏数据：", await parseTodo("解析待办：整理桌面（坏数据）"));
}
`,
    practice: `import OpenAI from "openai";
import { z } from "zod";

const client = new OpenAI();

// 定义待办的 Zod 校验规则
@@const TodoSchema = z.object({
@@  title: z.string().min(1),
@@  priority: z.enum(["high", "medium", "low"]),
@@});

async function parseTodo(note: string) {
  const res = await client.responses.create({
    model: "gpt-4.1-mini",
    input: note,
    text: { format: { type: "json_schema", name: "todo" } },
  });
  let raw: unknown;
@@  try {
@@    raw = JSON.parse(res.output_text);
@@  } catch {
@@    return { ok: false, error: "返回的不是合法 JSON" };
@@  }
  // 用 safeParse 校验数据结构
@@  const checked = TodoSchema.safeParse(raw);
  // 校验失败时返回 { ok: false, error: ... }，成功返回 { ok: true, data: checked.data }
@@  if (!checked.success)
@@    return {
@@      ok: false,
@@      error: checked.error.issues.map((i: any) => i.message).join("; "),
@@    };
@@  return { ok: true, data: checked.data };
}

async function main() {
  console.log("正常：", await parseTodo("解析待办：写周报"));
  console.log("坏数据：", await parseTodo("解析待办：整理桌面（坏数据）"));
}
`,
    checks: [
      { label: '合规待办校验通过', test: async (ctx) => {
        const r = await ctx.exp.parseTodo('解析待办：写周报');
        ctx.expect(r && r.ok === true && r.data.title === '写周报' && r.data.priority === 'medium', `返回的是 ${JSON.stringify(r)}。`);
      }},
      { label: '坏数据被拦住，返回 ok: false', test: async (ctx) => {
        const r = await ctx.exp.parseTodo('解析待办：整理桌面（坏数据）');
        ctx.expect(r && r.ok === false && typeof r.error === 'string' && r.error.length > 0, `坏数据没有被拦住：${JSON.stringify(r)}。`);
      }},
      { label: '高优先级待办也能通过', test: async (ctx) => {
        const r = await ctx.exp.parseTodo('解析待办：修复线上故障，很急');
        ctx.expect(r && r.ok === true && r.data.priority === 'high', `返回的是 ${JSON.stringify(r)}。`);
      }},
    ],
    mistakes: [
      { name: '没限制 priority 的枚举值', replace: ['priority: z.enum(["high", "medium", "low"]),', 'priority: z.string(),'], fails: '坏数据被拦住，返回 ok: false' },
    ],
  },

  'repair-json': {
    num: '4.3', chapter: CH4, title: '校验失败时让模型改一次',
    goal: 'Zod 校验失败时，把具体报错发回给模型，最多让它修正 1 次。',
    body: [
      '校验失败不一定马上报错给用户。把模型上次的输出和 Zod 给出的具体错误一起发回给模型，它经常能自己改对。',
      '起点代码校验一次失败就直接放弃了。注意：必须限制修正次数，否则一直修不好就会死循环。',
    ],
    task: [
      '用循环最多尝试 2 次（初试 1 次 + 修正 1 次）。',
      '校验失败时，把模型的原文（assistant）和具体校验错误（user）追加到 <code>input</code>，再请求一次。',
      '2 次都失败时返回 <code>{ ok: false, error }</code>，不再继续请求。',
    ],
    api: [
      ['z', 'Zod，用于校验 { title, priority }。'],
      ['client.responses.create({ model, input, text })', '问"解析待办：提交季度报告"时第一次会给 priority: "ASAP"，收到错误后第二次会改对；问"解析待办：无法修复"时每次都错。'],
    ],
    hints: [
      '先准备数组 <code>const input: any[] = [{ role: "user", content: note }]</code>。',
      '失败时往 <code>input</code> 里 push 两条：<code>{ role: "assistant", content: res.output_text }</code> 和带报错信息的 user 消息。',
      '<code>for (let attempt = 0; attempt < 2; attempt++)</code> 可以把总请求数卡死在最多 2 次。',
    ],
    after: '把机器校验的报错喂回给模型，是一种便宜又有效的自修复手段。关键是设好上限，别无限重试。',
    tryNext: '试着把发回模型的错误提示改成空字符串，看看模拟模型还能不能修好。',
    file: 'repair-json.ts', provides: ['z'], exports: ['main', 'extractWithRepair'],
    starter: `import OpenAI from "openai";
import { z } from "zod";

const client = new OpenAI();

const TodoSchema = z.object({
  title: z.string().min(1),
  priority: z.enum(["high", "medium", "low"]),
});

async function extractWithRepair(note: string) {
  const input: any[] = [{ role: "user", content: note }];
  // TODO：只试了一次，校验失败就放弃了
  const res = await client.responses.create({
    model: "gpt-4.1-mini",
    input,
    text: { format: { type: "json_schema", name: "todo" } },
  });
  const checked = TodoSchema.safeParse(JSON.parse(res.output_text));
  if (checked.success) return { ok: true, data: checked.data };
  return { ok: false, error: checked.error.issues[0].message };
}

async function main() {
  console.log(await extractWithRepair("解析待办：提交季度报告"));
}
`,
    practice: `import OpenAI from "openai";
import { z } from "zod";

const client = new OpenAI();

const TodoSchema = z.object({
  title: z.string().min(1),
  priority: z.enum(["high", "medium", "low"]),
});

async function extractWithRepair(note: string) {
  const input: any[] = [{ role: "user", content: note }];
  let lastError = "";
  // 最多试 2 次：初试 1 次 + 修正 1 次
@@  for (let attempt = 0; attempt < 2; attempt++) {
@@    const res = await client.responses.create({
@@      model: "gpt-4.1-mini",
@@      input,
@@      text: { format: { type: "json_schema", name: "todo" } },
@@    });
@@    try {
@@      const checked = TodoSchema.safeParse(JSON.parse(res.output_text));
      // 校验通过直接返回
@@      if (checked.success) return { ok: true, data: checked.data };
@@      lastError = checked.error.issues
@@        .map((i: any) => i.path.join(".") + ": " + i.message)
@@        .join("; ");
@@    } catch {
@@      lastError = "不是合法 JSON";
@@    }
    // 把错误输出和校验报错发回模型，请它按要求修改
@@    input.push({ role: "assistant", content: res.output_text });
@@    input.push({
@@      role: "user",
@@      content: "校验错误：" + lastError + "。请修改后重新输出合法 JSON。",
@@    });
@@  }
  return { ok: false, error: lastError };
}

async function main() {
  console.log(await extractWithRepair("解析待办：提交季度报告"));
}
`,
    checks: [
      { label: '第一次校验失败后，第二次修正成功', test: async (ctx) => {
        const r = await ctx.exp.extractWithRepair('解析待办：提交季度报告');
        ctx.expect(r && r.ok === true && r.data.priority === 'high', `返回的是 ${JSON.stringify(r)}。`);
        ctx.expect(ctx.calls() === 2, `请求了 ${ctx.calls()} 次模型，应该是 2 次。`);
      }},
      { label: '一次就对时不浪费第二次请求', test: async (ctx) => {
        const r = await ctx.exp.extractWithRepair('解析待办：写周报');
        ctx.expect(r && r.ok === true && ctx.calls() === 1, `请求了 ${ctx.calls()} 次，结果：${JSON.stringify(r)}`);
      }},
      { label: '怎么都修不好时，最多请求 2 次就停下', test: async (ctx) => {
        const r = await ctx.exp.extractWithRepair('解析待办：无法修复');
        ctx.expect(r && r.ok === false, `无法修复时应该返回 ok: false，实际：${JSON.stringify(r)}`);
        ctx.expect(ctx.calls() === 2, `请求了 ${ctx.calls()} 次，应该在 2 次后停下。`);
      }},
    ],
    mistakes: [
      { name: '只试了 1 次没重试', replace: ['attempt < 2', 'attempt < 1'], fails: '第一次校验失败后，第二次修正成功' },
    ],
  },

  'program-math': {
    num: '4.4', chapter: CH4, title: '数字由程序算，模型只负责说',
    goal: '用程序算出准确的待办数量和完成率，再交给模型组织播报。',
    body: [
      '模型擅长组织语言，不擅长做精确计数和算术。起点代码把原始待办直接扔给模型，让它自己算完成率。',
      '点「运行起点代码」，看看 3 条待办里完成了 1 条（33.3%），模型算成了多少。',
    ],
    predict: {
      q: '先猜一猜，起点代码运行后：3 条待办完成了 1 条，模型算出的完成率准确吗？',
      options: ['准确算出 33%', '算错了，给了 25%', '报错'],
      answer: 1,
      reveal: '算错了，模型张口说了 25%。涉及精确统计时，数字必须由程序算好再交给模型表述。',
    },
    task: [
      '用 <code>listTodos()</code> 取出待办列表，在 TypeScript 里算出 <code>total</code>、<code>completed</code>、<code>rate</code>（保留一位小数或整数百分比）。',
      '把算好的精确数字写进给模型的提示词里，让模型只负责组织一句自然语言播报。',
      '返回 <code>{ stats: { total, completed, rate }, summary }</code>。',
    ],
    api: [
      ['listTodos()', '返回 { todos: Array<{ id, title, done }> }。'],
      ['client.responses.create({ model, input })', '提示里包含"总共 / 已完成 / 完成率 X%"时，模拟模型会按这些精确数字生成播报。'],
    ],
    hints: [
      '<code>completed = todos.filter((t) => t.done).length</code>。',
      '空列表时注意不要除以 0：<code>total === 0 ? 0 : Math.round((completed / total) * 100)</code>。',
      '把算好的数字拼进 <code>input</code>，例如 <code>"播报待办进度：总共 " + total + "，已完成 " + completed + "，完成率 " + rate + "%"</code>。',
    ],
    after: '这是构建可靠 Agent 的基本分工：程序负责事实和计算，模型负责理解和表达。财务、库存、统计报表都该遵守这条边界。',
    tryNext: '先调用 addTodo 添加一条新待办，再调用 reportTodoProgress，确认完成率从 33% 变成了 25%。',
    file: 'program-math.ts', provides: ['listTodos', 'addTodo'], exports: ['main', 'reportTodoProgress'],
    starter: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：listTodos()、addTodo()

async function reportTodoProgress() {
  const { todos } = listTodos();
  // TODO：把原始列表直接扔给模型去心算
  const res = await client.responses.create({
    model: "gpt-4.1-mini",
    input: "统计待办完成率：" + JSON.stringify(todos),
  });
  return { stats: null, summary: res.output_text };
}

async function main() {
  console.log(await reportTodoProgress());
}
`,
    practice: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：listTodos()、addTodo()

async function reportTodoProgress() {
  const { todos } = listTodos();
  // 1. 精确数字由程序来算
@@  const total = todos.length;
@@  const completed = todos.filter((t: any) => t.done).length;
  // 算出百分比（四舍五入为整数，空列表为 0）
@@  const rate = total === 0 ? 0 : Math.round((completed / total) * 100);
  // 2. 把算好的数字交给模型，只让它组织语言
@@  const prompt =
@@    "播报待办进度：总共 " +
@@    total +
@@    "，已完成 " +
@@    completed +
@@    "，完成率 " +
@@    rate +
@@    "%";
@@  const res = await client.responses.create({
@@    model: "gpt-4.1-mini",
@@    input: prompt,
@@  });
@@  return { stats: { total, completed, rate }, summary: res.output_text };
}

async function main() {
  console.log(await reportTodoProgress());
}
`,
    checks: [
      { label: '程序算出的统计数字准确', test: async (ctx) => {
        const r = await ctx.exp.reportTodoProgress();
        ctx.expect(r && r.stats && r.stats.total === 3 && r.stats.completed === 1 && r.stats.rate === 33, `stats 是 ${JSON.stringify(r && r.stats)}，应该是 total=3, completed=1, rate=33。`);
      }},
      { label: '模型的播报里用的是算好的数字', test: async (ctx) => {
        const r = await ctx.exp.reportTodoProgress();
        ctx.expect(typeof r.summary === 'string' && r.summary.includes('33%'), `summary 是：${r.summary}`);
      }},
      { label: '动态变化时数字跟着变（不能写死）', test: async (ctx) => {
        const r1 = await ctx.exp.reportTodoProgress();
        const req1 = ctx.trace().filter((s) => s.kind === 'model')[0]?.request.input || '';
        ctx.expect(String(req1).includes('33%'), `发给模型的输入里没有算好的 33%：${req1}`);
        ctx.expect(r1.stats.total === 3, '默认待办数为 3');
      }},
    ],
    mistakes: [
      { name: '算错了分子，把未完成当已完成', replace: ['todos.filter((t: any) => t.done).length', 'todos.filter((t: any) => !t.done).length'], fails: '程序算出的统计数字准确' },
    ],
  },
};
