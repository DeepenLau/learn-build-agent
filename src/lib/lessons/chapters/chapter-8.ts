/* eslint-disable @typescript-eslint/no-explicit-any -- 检查读取的是沙箱返回的松散数据 */
import type { LessonData } from '../types';

// 第 8 章结业课：把前面各章的能力接到同一个最小 Agent 上
const CH8 = '第 8 章 · 结业';

export const chapter8: Record<string, LessonData> = {
  graduation: {
    num: '8.1', chapter: CH8, title: '给最小 Agent 接一个你自己设计的工具',
    goal: '实现一个带自定义穿衣建议工具、轨迹记录、异常兜底和删除确认的最小 Agent。',
    body: [
      '你要给最小 Agent 新接一个自己实现的工具 <code>recommend_outfit</code>：根据气温和天气给出穿衣与带伞建议。编辑器里有灰色代码可以照着敲；想独立完成，先点「隐藏灰色提示」。',
      '通过这一课后，你可以把整套最小 Agent 下载到本地，用 Bun 或 Node 24 运行。代码包里的 README 写了怎么接 OpenAI 或 DeepSeek。',
    ],
    task: [
      '实现 <code>recommendOutfit({ temp, condition })</code>，返回 <code>{ outfit, bringUmbrella }</code>：<ul><li><code>temp &lt; 10</code> 建议穿羽绒服或厚外套，<code>10～20</code> 穿薄外套，<code>&gt; 20</code> 穿短袖。</li><li>天气含"雨"或"雪"时 <code>bringUmbrella: true</code>，否则 <code>false</code>。</li></ul>',
      '把 <code>recommend_outfit</code> 的工具说明加到 <code>allTools</code> 里（必填数字 <code>temp</code> 和字符串 <code>condition</code>）。',
      '实现 <code>runAgent(question, options?)</code>：支持 <code>maxSteps</code>（默认 6）和 <code>onConfirm</code>（删除待办前先确认）；捕获工具异常并交回模型；返回 <code>{ answer, steps }</code>。',
    ],
    api: [
      ['client.responses.create({ model, input, tools })', '问"杭州现在适合穿什么？"时，会先调 get_weather，再调你定义的 recommend_outfit。'],
      ['allTools / runTool(call)', '已有的天气、空气与待办工具；recommend_outfit 由你自己分发处理。'],
    ],
    hints: [
      '<code>const tools = [...allTools, { type: "function", name: "recommend_outfit", description: "...", parameters: { type: "object", properties: { temp: { type: "number" }, condition: { type: "string" } }, required: ["temp", "condition"] } }]</code>。',
      '在循环里处理每个 call：<code>recommend_outfit</code> 调用你自己的 <code>recommendOutfit(args)</code>；<code>delete_todo</code> 先问 <code>options.onConfirm</code>；其余交给 <code>runTool(call)</code>，整体用 <code>try/catch</code> 包住。',
      '别忘了按 2.3 的格式把 <code>{ type: "model", calls }</code> 和 <code>{ type: "tool", name, output }</code> 记进 <code>steps</code>。',
    ],
    after: '恭喜结业！你已经亲手写出了从模型调用、工具扩展、循环保护到安全确认的完整最小 Agent。现在可以点击下方按钮下载代码包到本地运行，或者继续选修 E1～E8。',
    tryNext: '点击「下载我的最小 Agent」，在本地终端执行 bun mini-agent.ts 和 bun checks.ts。',
    file: 'mini-agent.ts', provides: ['allTools', 'runTool'], exports: ['main', 'recommendOutfit', 'runAgent'],
    starter: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：allTools、runTool()

function recommendOutfit(args: { temp: number; condition: string }) {
  // TODO：按温度和天气返回 { outfit, bringUmbrella }
  return { outfit: "", bringUmbrella: false };
}

async function runAgent(
  question: string,
  options: {
    maxSteps?: number;
    onConfirm?: (msg: string) => boolean | Promise<boolean>;
  } = {},
) {
  // TODO：注册 recommend_outfit 工具，跑完带步数上限、错误兜底、删除确认和轨迹记录的循环
  return { answer: "还没写", steps: [] as any[] };
}

async function main() {
  const r = await runAgent("杭州现在适合穿什么？");
  console.log(r.answer);
  console.log("共 " + r.steps.length + " 步");
}
`,
    practice: `import OpenAI from "openai";

const client = new OpenAI();

// 已提供：allTools、runTool()

function recommendOutfit(args: { temp: number; condition: string }) {
  // 按温度选衣物，遇雨雪标记 bringUmbrella: true
@@  const outfit =
@@    args.temp < 10 ? "羽绒服或厚外套" : args.temp <= 20 ? "薄外套" : "短袖";
@@  const bringUmbrella = /雨|雪/.test(args.condition);
@@  return { outfit, bringUmbrella };
}

// 把自定义工具 recommend_outfit 拼进工具列表
@@const agentTools = [
@@  ...allTools,
@@  {
@@    type: "function",
@@    name: "recommend_outfit",
@@    description: "根据气温和天气状况给出穿衣与带伞建议",
@@    parameters: {
@@      type: "object",
@@      properties: {
@@        temp: { type: "number", description: "当前摄氏温度" },
@@        condition: { type: "string", description: "天气状况，例如 晴、小雨" },
@@      },
@@      required: ["temp", "condition"],
@@    },
@@  },
@@];

async function runAgent(
  question: string,
  options: {
    maxSteps?: number;
    onConfirm?: (msg: string) => boolean | Promise<boolean>;
  } = {},
) {
  // 准备参数、对话输入和轨迹记录
@@  const maxSteps = options.maxSteps ?? 6;
@@  const input: any[] = [{ role: "user", content: question }];
@@  const steps: any[] = [];
  // 循环请求模型并分发工具调用
@@  for (let step = 0; step < maxSteps; step++) {
@@    const res = await client.responses.create({
@@      model: "gpt-4.1-mini",
@@      input,
@@      tools: agentTools,
@@    });
@@    const calls = res.output.filter((i: any) => i.type === "function_call");
@@    steps.push({ type: "model", calls: calls.length });
@@    if (calls.length === 0) return { answer: res.output_text, steps };
@@    for (const call of calls) {
@@      let output: any;
@@      try {
@@        const args = JSON.parse(call.arguments || "{}");
@@        if (call.name === "recommend_outfit") {
@@          output = {
@@            type: "function_call_output",
@@            call_id: call.call_id,
@@            output: JSON.stringify(recommendOutfit(args)),
@@          };
@@        } else if (call.name === "delete_todo") {
@@          const ok = options.onConfirm
@@            ? await options.onConfirm("确认删除待办 #" + args.id + " 吗？")
@@            : false;
@@          output = ok
@@            ? runTool(call)
@@            : {
@@                type: "function_call_output",
@@                call_id: call.call_id,
@@                output: JSON.stringify({ error: "用户取消了删除操作" }),
@@              };
@@        } else {
@@          output = runTool(call);
@@        }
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
@@  return { answer: "已达到步数上限（" + maxSteps + " 步）", steps };
}

async function main() {
  const r = await runAgent("杭州现在适合穿什么？");
  console.log(r.answer);
  console.log("共 " + r.steps.length + " 步");
}
`,
    checks: [
      { label: 'recommendOutfit 按气温和雨雪返回正确建议', test: async (ctx) => {
        const cold = ctx.exp.recommendOutfit({ temp: 6, condition: '晴' });
        const rain = ctx.exp.recommendOutfit({ temp: 18, condition: '小雨' });
        const hot = ctx.exp.recommendOutfit({ temp: 26, condition: '多云' });
        ctx.expect(cold && /羽绒|厚/.test(cold.outfit) && cold.bringUmbrella === false, `6°C 晴返回：${JSON.stringify(cold)}`);
        ctx.expect(rain && /薄外套|外套/.test(rain.outfit) && rain.bringUmbrella === true, `18°C 小雨返回：${JSON.stringify(rain)}`);
        ctx.expect(hot && /短袖/.test(hot.outfit) && hot.bringUmbrella === false, `26°C 多云返回：${JSON.stringify(hot)}`);
      }},
      { label: '问杭州穿什么：串联 get_weather 和 recommend_outfit 回答', test: async (ctx) => {
        const r = await ctx.exp.runAgent('杭州现在适合穿什么？');
        const toolNames = (r && r.steps || []).filter((s: any) => s.type === 'tool').map((s: any) => s.name);
        ctx.expect(toolNames.includes('get_weather') && toolNames.includes('recommend_outfit'), `工具轨迹：${toolNames.join(' -> ') || '无'}`);
        ctx.expect(typeof r.answer === 'string' && r.answer.includes('18°C') && r.answer.includes('带伞'), `回答：${r.answer}`);
      }},
      { label: '换北京也能答对（不能写死杭州）', test: async (ctx) => {
        const r = await ctx.exp.runAgent('北京现在适合穿什么？');
        ctx.expect(typeof r.answer === 'string' && r.answer.includes('6°C') && /羽绒|厚/.test(r.answer) && r.answer.includes('不用带伞'), `问北京时回答：${r.answer}`);
      }},
      { label: '工具抛异常时不崩，删除待办前先确认', test: async (ctx) => {
        const r1 = await ctx.exp.runAgent('西安现在适合跑步吗？');
        ctx.expect(typeof r1.answer === 'string' && r1.answer.includes('查不到'), `工具出错时回答：${r1.answer}`);
        const r2 = await ctx.exp.runAgent('帮我删掉第 1 条待办', { onConfirm: () => false });
        const deleted = ctx.trace().filter((s) => s.kind === 'tool' && s.name === 'deleteTodo');
        ctx.expect(deleted.length === 0 && r2.answer.includes('取消'), `拒绝删除后回答：${r2.answer}`);
      }},
      { label: '停不下来的问题在 maxSteps 次后停下', test: async (ctx) => {
        const r = await ctx.exp.runAgent('把所有省会城市的天气都查一遍', { maxSteps: 3 });
        ctx.expect(ctx.calls() === 3 && r.answer.includes('步数上限'), `请求了 ${ctx.calls()} 次，回答：${r.answer}`);
      }},
    ],
    mistakes: [
      { name: '忘了把 recommend_outfit 加入工具列表', replace: ['const agentTools = [\n  ...allTools,\n  {\n    type: "function",\n    name: "recommend_outfit",\n    description: "根据气温和天气状况给出穿衣与带伞建议",\n    parameters: {\n      type: "object",\n      properties: {\n        temp: { type: "number", description: "当前摄氏温度" },\n        condition: { type: "string", description: "天气状况，例如 晴、小雨" },\n      },\n      required: ["temp", "condition"],\n    },\n  },\n];', 'const agentTools = [...allTools];'], fails: '问杭州穿什么：串联 get_weather 和 recommend_outfit 回答' },
    ],
  },
};
