import type { Lesson } from './types';
import { executionDeclarations, salesData } from './sales-data';

// Independent lesson starts share the same published sales fixture.
export const chapterZeroLessons: Lesson[] = [
  {
    id: "0.1",
    chapterId: "0",
    order: 1,
    title: "认识课程目标与业务助理项目",
    objective: "把一个模糊的销售问题收敛为带期间、地区、单位和来源的可检查答案。",
    prerequisites: ["能阅读 TypeScript 数组筛选与对象返回值"],
    minutes: 10,
    status: "published",
    version: "1",
    sections: [
      {
        title: "把“销售怎么样”变成可回答的问题",
        paragraphs: [
          "我们要逐步制作一个业务助理 Agent：先读取销售事实，再用模型决定下一步，最后在失败时留下可检查的证据。首个问题是“2026 年 10 月华东销售额是多少元，依据哪些记录？”月份、地区、金额单位与来源共同定义了答案。",
          "右侧是 12 条课程销售记录，金额 amountCents 使用整数分。它们只用于教学，不是实时经营数据；也没有退款、税额或完整业务覆盖的承诺。本节先用确定性代码建立事实基线，暂不要求模型或工具循环。"
        ]
      },
      {
        title: "关键改动：先限定范围，再求和",
        paragraphs: [
          "10 月华东只包含 s5 与 s6，120000 + 60000 = 180000 分，即 1800 元。若只限定月份，会把华南、华北也算入，得到全国 3900 元；数值能成功计算并不等于问题已回答。",
          "筛选条件写在求和之前，来源从同一组 rows 提取，能避免金额来自华东、来源却来自全国的错配。"
        ],
        code: "const rows = course.data.filter(row => row.month === period && row.region === region);"
      },
      {
        title: "动手：补上地区与数据依据",
        paragraphs: [
          "运行起点，观察为什么金额变成 3900、来源为空。补上地区筛选，使用命中的记录 id 填入 sourceIds，再点击检查练习。",
          "检查还会把华东数据换成一条 25000 分记录，并加入大额其他地区记录。结果应随输入变成 250 元且只引用替换记录；不能把 1800 或 s5/s6 写成常量。"
        ]
      },
      {
        title: "完成条件与后续路线",
        paragraphs: [
          "返回 period、region、amountYuan、sourceIds 四项；原数据为 1800 元和 s5/s6，替换数据及无匹配记录也有正确结果。本节没有调用模型，规则通过证明的是筛选与金额换算。",
          "后续会将查询变为工具，将工具结果交给模型组织语言。模型可以帮助解释，业务事实仍要能回到数据依据。请用自己的话说明为什么还不能从这份数据推断“销量很好”或“增长 20%”。"
        ]
      }
    ],
    exercise: {
      version: "1",
      checksVersion: "1",
      reference: `const period = "2026-10";
const region = "华东";
// 本节先直接读取课程数据，后续章节把查询封装成工具。
const rows = course.data.filter(row => row.month === period && row.region === region);
const amountCents = rows.reduce((sum, row) => sum + row.amountCents, 0);
return { period, region, amountYuan: amountCents / 100, sourceIds: rows.map(row => row.id) };`,
      starter: `const period = "2026-10";
const region = "华东";
// 本节先直接读取课程数据，后续章节把查询封装成工具。
const rows = course.data.filter(row => row.month === period);
const amountCents = rows.reduce((sum, row) => sum + row.amountCents, 0);
return { period, region, amountYuan: amountCents / 100, sourceIds: [] };`,
      failureCode: `const period = "2026-10";
const region = "华东";
// 本节先直接读取课程数据，后续章节把查询封装成工具。
const rows = course.data.filter(row => row.month === period);
const amountCents = rows.reduce((sum, row) => sum + row.amountCents, 0);
return { period, region, amountYuan: amountCents / 100, sourceIds: rows.map(row => row.id) };`,
      hints: ["检查 filter 是否同时包含月份与地区。", "sourceIds 应从筛选后的 rows 提取；金额先累计整数分，最后除以 100。"],
      data: salesData,
      dataLabel: "本课输入",
      declarations: executionDeclarations.replace('data: any;', "data: { id: string; month: string; region: string; channel: string; product: string; amountCents: number; quantity: number }[];"),
      checks: [
        {
          id: "scoped-sales",
          label: "10 月华东为 1800 元，依据 s5/s6",
          expected: { period: "2026-10", region: "华东", amountYuan: 1800, sourceIds: ["s5", "s6"] }
        },
        {
          id: "changed-sales",
          label: "替换销售记录后返回 250 元，排除其他地区",
          expected: { period: "2026-10", region: "华东", amountYuan: 250, sourceIds: ["new-east"] },
          data: [
            { id: "new-east", month: "2026-10", region: "华东", channel: "online", product: "D", amountCents: 25000, quantity: 1 },
            { id: "other", month: "2026-10", region: "华南", channel: "online", product: "D", amountCents: 900000, quantity: 2 }
          ]
        },
        { id: "no-match", label: "无匹配记录返回 0 与空来源", expected: { period: "2026-10", region: "华东", amountYuan: 0, sourceIds: [] }, data: [] }
      ],
      budget: { timeMs: 5000, outputChars: 12000, memoryBytes: 16777216, maxSteps: 12, maxRequests: 4, maxOutputTokens: 3000 },
      sampleOutput: "返回：{ period: \"2026-10\", region: \"华东\", amountYuan: 1800, sourceIds: [\"s5\", \"s6\"] }"
    }
  },
  {
    id: "0.2",
    chapterId: "0",
    order: 2,
    title: "区分大模型、聊天机器人、工作流与 Agent",
    objective: "依据谁决定下一步以及是否接收行动反馈，区分四种执行方式。",
    prerequisites: ["已理解业务问题需要范围和依据"],
    minutes: 10,
    status: "published",
    version: "1",
    sections: [
      {
        title: "四个词描述不同层面",
        paragraphs: [
          "大模型接收输入并生成输出，是能力来源。聊天机器人是对话产品，通常维护消息；它可以没有工具。工作流由程序预先决定步骤或分支。Agent 循环把当前观察交给模型，由模型选择行动或结束，程序执行行动后再反馈结果。",
          "这些概念可以组合：Agent 可以运行在聊天界面里，也可以被工作流调用。本节为了比较记录，按“模型自主决策闭环 → 程序预定路径 → 纯对话 → 单次生成”选择最具体类别，不把它们当作互斥的产品身份。"
        ]
      },
      {
        title: "决定性的差异是控制权",
        paragraphs: [
          "看两条记录：固定 query_sales → model:format 中，程序早已决定查询；model:choose query → tool:sales → model:finish 中，模型根据观察选择查询，再读结果决定结束。模型调用了几次、文字写得多像人，都不能代替这项证据。",
          "右侧记录的 decisionOwner 和 feedback 是随记录提供的人工标注，用于本节分类练习，不是生产环境自动识别 Agent 的算法。steps 帮你对照标注含义；真实系统需要查看控制代码与可信轨迹。"
        ],
        code: `if (record.decisionOwner === "model" && record.feedback) {
  kind = "agent-loop";
}`
      },
      {
        title: "动手：分类并解释一个反例",
        paragraphs: [
          "起点把所有出现多轮对话的记录都归为 Agent。按控制权和反馈修改规则，返回每条记录的 id 与 kind。先手算四条记录，再运行检查。",
          "替换记录里有固定两次模型调用的工作流，以及没有聊天界面的 Agent。它们分别应为 workflow 与 agent-loop；不要背诵数组下标或根据 conversation 一项判断。"
        ]
      },
      {
        title: "完成条件",
        paragraphs: [
          "四条原记录按次序返回 model-call、chatbot、workflow、agent-loop；顺序打乱、新增固定模型链后仍分类正确。说明为什么“第二次模型调用”不能单独证明系统是 Agent。",
          "这一节没有实际模型请求，因此检查验证的是对简化执行记录的分类，不能据此评估任何模型的决策能力。第 1 章会亲自实现反馈闭环。"
        ]
      }
    ],
    exercise: {
      version: "1",
      checksVersion: "1",
      reference: `return course.data.map(record => {
  // 按行为分类；是否显示聊天气泡并不能决定架构。
  let kind: string;
  if (record.decisionOwner === "model" && record.feedback) kind = "agent-loop";
  else if (record.decisionOwner === "program") kind = "workflow";
  else if (record.conversation) kind = "chatbot";
  else kind = "model-call";
  return { id: record.id, kind };
});`,
      starter: "return course.data.map(record => ({ id: record.id, kind: record.conversation ? \"agent-loop\" : \"model-call\" }));",
      failureCode: `return course.data.map(record => {
  // 按行为分类；是否显示聊天气泡并不能决定架构。
  let kind: string;
  if (record.decisionOwner === "model" && record.feedback) kind = "agent-loop";
  else if (record.steps.length > 4) kind = "workflow";
  else if (record.conversation) kind = "chatbot";
  else kind = "model-call";
  return { id: record.id, kind };
});`,
      hints: ["先判断模型是否选择下一步且接收行动反馈。", "程序固定步骤属于 workflow；仅有消息历史归为 chatbot；余下单次生成归为 model-call。"],
      data: [
        { id: "rewrite", conversation: false, decisionOwner: "none", feedback: false, steps: ["model:rewrite"] },
        { id: "chat", conversation: true, decisionOwner: "none", feedback: false, steps: ["user", "model:text", "user", "model:text"] },
        { id: "report", conversation: false, decisionOwner: "program", feedback: true, steps: ["query:sales", "model:format"] },
        {
          id: "assistant",
          conversation: true,
          decisionOwner: "model",
          feedback: true,
          steps: ["model:choose query", "tool:sales", "model:finish"]
        }
      ],
      dataLabel: "本课输入",
      declarations: executionDeclarations.replace('data: any;', "data: { id: string; conversation: boolean; decisionOwner: \"none\" | \"program\" | \"model\"; feedback: boolean; steps: string[] }[];"),
      checks: [
        {
          id: "four-records",
          label: "根据控制权区分四种记录",
          expected: [
            { id: "rewrite", kind: "model-call" },
            { id: "chat", kind: "chatbot" },
            { id: "report", kind: "workflow" },
            { id: "assistant", kind: "agent-loop" }
          ]
        },
        {
          id: "new-records",
          label: "固定两次模型请求仍是工作流，后台闭环仍是 Agent",
          expected: [{ id: "fixed-models", kind: "workflow" }, { id: "background", kind: "agent-loop" }, { id: "rewrite-again", kind: "model-call" }],
          data: [
            { id: "fixed-models", conversation: true, decisionOwner: "program", feedback: true, steps: ["model:extract", "model:format"] },
            {
              id: "background",
              conversation: false,
              decisionOwner: "model",
              feedback: true,
              steps: ["observe", "model:decide", "tool", "model:finish"]
            },
            { id: "rewrite-again", conversation: false, decisionOwner: "none", feedback: false, steps: ["model:rewrite"] }
          ]
        }
      ],
      budget: { timeMs: 5000, outputChars: 12000, memoryBytes: 16777216, maxSteps: 12, maxRequests: 4, maxOutputTokens: 3000 },
      sampleOutput: `rewrite → model-call
chat → chatbot
report → workflow
assistant → agent-loop`
    }
  },
  {
    id: "0.4",
    chapterId: "0",
    order: 4,
    title: "区分模拟响应与真实模型调用",
    objective: "用运行模式和替换响应说明模拟检查能验证什么、不能验证什么。",
    prerequisites: ["已完成 0.3，能运行代码并查看执行轨迹"],
    minutes: 10,
    status: "published",
    version: "1",
    sections: [
      {
        title: "模拟替代的是哪一部分",
        paragraphs: [
          "本节的模型返回来自预置响应：{\"month\":\"2026-10\"}。你的 TypeScript 仍会实际发送课程模型请求、读取这个返回值、筛选销售记录并计算金额。模拟并不意味着运行按钮只是展示固定答案。",
          "course.mode 由宿主为这次运行设置。默认值 simulated 表示使用模拟响应；切换真实调用后，模型输出来自服务。结果面板保留本次模式，下一次的模式选择不改变旧结果。"
        ]
      },
      {
        title: "拆开代码正确性和模型质量",
        paragraphs: [
          "代码根据 month 筛选，不应该依赖“模型总会返回 10 月”的假设。检查会把模型响应替换成 9 月；相同代码应给出 2900 元。这个替换用于测代码响应变化的能力，并不声称模型正确理解了原始 10 月问题。",
          "因此模拟检查通过，只说明代码在这些受控输入下行为符合规则。真实回答还需核对原始请求、月份提取与数据依据；不能把 mock 成功标成供应商已经验证。"
        ],
        code: `const mode = course.mode;
const verification = mode === "simulated" ? "code-only" : "needs-review";`
      },
      {
        title: "动手：让计算使用模型返回",
        paragraphs: [
          "起点虽然调用模型，却仍写死筛选 10 月。改为从 response.output_text 解析 month，并使用该月份筛选。mode 必须来自 course.mode，verification 由模式决定。",
          "先运行查看 3900 元，再检查替换响应：9 月得到 2900 元，11 月得到 2600 元。去掉 course.model、直接打印答案，会因没有可信模型请求而未通过。"
        ]
      },
      {
        title: "完成条件与边界",
        paragraphs: [
          "实际发起一次请求，金额随模拟月份改变，并明确标注 code-only。模拟响应特意给出不符合问题的月份时，应在质量清单中记为条件不一致，即使代码规则通过。",
          "本节暂时相信模拟 JSON 的形状；这是一项教学简化。0.9 会用运行时检查处理坏 JSON 和坏字段。真实失败应保留错误，不能自动切回模拟后宣称真实成功。"
        ]
      }
    ],
    exercise: {
      version: "1",
      checksVersion: "1",
      reference: `const response = await course.model({
  input: "从输入要求提取月份，只返回 JSON：{\\"month\\":\\"YYYY-MM\\"}。要求：2026-10 全国销售额。",
  max_output_tokens: 120,
});
const query = JSON.parse(response.output_text) as { month: string };
const rows = course.data.filter(row => row.month === query.month);
return {
  mode: course.mode,
  month: query.month,
  amountYuan: rows.reduce((sum, row) => sum + row.amountCents, 0) / 100,
  verification: course.mode === "simulated" ? "code-only" : "needs-review",
};`,
      starter: `const response = await course.model({
  input: "从输入要求提取月份，只返回 JSON：{\\"month\\":\\"YYYY-MM\\"}。要求：2026-10 全国销售额。",
  max_output_tokens: 120,
});
const query = JSON.parse(response.output_text) as { month: string };
const rows = course.data.filter(row => row.month === "2026-10");
return {
  mode: course.mode,
  month: query.month,
  amountYuan: rows.reduce((sum, row) => sum + row.amountCents, 0) / 100,
  verification: course.mode === "simulated" ? "code-only" : "needs-review",
};`,
      failureCode: `const response = await course.model({
  input: "从输入要求提取月份，只返回 JSON：{\\"month\\":\\"YYYY-MM\\"}。要求：2026-10 全国销售额。",
  max_output_tokens: 120,
});
const query = JSON.parse(response.output_text) as { month: string };
const rows = course.data.filter(row => row.month === query.month);
return {
  mode: "real",
  month: query.month,
  amountYuan: rows.reduce((sum, row) => sum + row.amountCents, 0) / 100,
  verification: course.mode === "simulated" ? "code-only" : "needs-review",
};`,
      hints: ["把模型返回的 JSON 解析为 month，再寻找固定写死 10 月的位置。", "返回的模式读 course.mode；模拟的 verification 应为 code-only，真实调用仍需人工核对质量。"],
      data: salesData,
      dataLabel: "本课输入",
      declarations: executionDeclarations.replace('data: any;', "data: { id: string; month: string; region: string; channel: string; product: string; amountCents: number; quantity: number }[];"),
      checks: [
        {
          id: "mock-october",
          label: "模拟 10 月响应执行实际筛选，得到 3900 元",
          expected: { mode: "simulated", month: "2026-10", amountYuan: 3900, verification: "code-only" },
          events: [
            {
              kind: "model-request",
              min: 1,
              max: 1,
              input: { input: "从输入要求提取月份，只返回 JSON：{\"month\":\"YYYY-MM\"}。要求：2026-10 全国销售额。", max_output_tokens: 120 }
            }
          ]
        },
        {
          id: "mock-september",
          label: "替换响应为 9 月后返回 2900 元",
          expected: { mode: "simulated", month: "2026-09", amountYuan: 2900, verification: "code-only" },
          simulation: { modelResponses: [{ response: { output_text: "{\"month\":\"2026-09\"}", output: [] }, delayMs: 0 }] },
          events: [{ kind: "model-request", min: 1, max: 1, input: { input: "从输入要求提取月份，只返回 JSON：{\"month\":\"YYYY-MM\"}。要求：2026-10 全国销售额。" } }]
        },
        {
          id: "mock-november",
          label: "替换响应为 11 月后返回 2600 元",
          expected: { mode: "simulated", month: "2026-11", amountYuan: 2600, verification: "code-only" },
          simulation: { modelResponses: [{ response: { output_text: "{\"month\":\"2026-11\"}", output: [] }, delayMs: 0 }] },
          events: [{ kind: "model-request", min: 1, max: 1, input: { input: "从输入要求提取月份，只返回 JSON：{\"month\":\"YYYY-MM\"}。要求：2026-10 全国销售额。" } }]
        }
      ],
      budget: { timeMs: 5000, outputChars: 12000, memoryBytes: 16777216, maxSteps: 12, maxRequests: 4, maxOutputTokens: 3000 },
      sampleOutput: "模拟模式：2026-10，3900 元；verification = code-only。替换为 9 月响应后：2900 元。",
      simulation: { modelResponses: [{ response: { output_text: "{\"month\":\"2026-10\"}", output: [] }, delayMs: 0 }] },
      modelQuality: {
        criteria: ["模式是否与结果面板一致？", "模型提取的月份是否与用户要求一致？", "是否把模拟代码验收与真实回答质量分开记录？"],
        examples: [
          { answer: "模拟执行得到 10 月 3900 元；只验证代码，未验证供应商。", assessment: "满足本课要求；仍需与本次请求和数据逐项核对。" },
          { answer: "模拟已通过，所以真实模型能正确理解所有销售问题。", assessment: "未满足：示例中省略或混淆了本课要求的事实与验证边界。" }
        ]
      }
    }
  },
  {
    id: "0.5",
    chapterId: "0",
    order: 5,
    title: "使用 TypeScript SDK 构造最小 Responses 请求",
    objective: "构造有输入和输出上限的 Responses 请求，读取 output_text 并识别空输入。",
    prerequisites: ["理解模拟响应只替代模型输出；能阅读 await 与 try/catch"],
    minutes: 10,
    status: "published",
    version: "1",
    sections: [
      {
        title: "请求和响应的最短路径",
        paragraphs: [
          "Responses API 的基本请求包括 model 与 input；max_output_tokens 限制生成预算。返回对象包含 output 项，SDK 还提供 output_text 便于读取文本。output 可以含工具调用等非文本项，因此不要假设第一个 output 一定是答案。",
          "下面是服务器上的官方 TypeScript SDK 对照，不要粘贴到网页练习。new OpenAI() 在你自己的服务器读取配置；model 参数传入账号可用的模型名。网页由课程后端持有临时 Key，练习代码只使用 course.model，实际模型名由本次配置快照选择。"
        ],
        code: `import OpenAI from "openai";
const client = new OpenAI();
async function ask(model: string) {
  const response = await client.responses.create({
    model, input: "将 180000 分换算为元", max_output_tokens: 80,
  });
  return response.output_text;
}`
      },
      {
        title: "为什么练习中没有 API Key",
        paragraphs: [
          "course.model 是受控桥接，不是 SDK 对象。它把允许的请求送给宿主，宿主决定模拟或真实调用，并记录可信事件。你可以编辑 input 和输出上限，不能从代码读取 Key 或指定任意网络地址。",
          "本节使用 output_text；旧 Chat Completions 示例的 choices[0].message.content 不适用于 Responses 返回。只有实际发起请求、读取本次响应，才能证明请求链接通。参考：官方 TypeScript SDK https://developers.openai.com/api/reference/typescript ，文本生成 https://developers.openai.com/api/docs/guides/text 。"
        ]
      },
      {
        title: "动手：修复输出字段",
        paragraphs: [
          "起点已构造请求，但返回空文本。把 text 接到本次 response.output_text；保留 80 的输出上限。原输入的模拟文本为“1800 元”，替换输入的响应为“250 元”。",
          "故意把 input 改为空字符串再运行，应得到 invalid_request。宿主在派发前拦截空输入，轨迹没有模型请求。这个错误不靠重试或换 Key 修复，应先填写 input。"
        ],
        code: `const response = await course.model({ input: course.data.input, max_output_tokens: 80 });
return { text: response.output_text };`
      },
      {
        title: "完成条件",
        paragraphs: [
          "有效输入恰好发起一次请求，轨迹包含原 input 与 max_output_tokens: 80；返回文本来自当前响应。空输入返回明确的 invalid_request，且没有模型请求。",
          "模拟文本与参数通过不证明真实账号有模型权限，也不保证真实输出措辞一致。真实运行时按下面的质量清单检查单位换算和额外信息；上限过低还可能出现未完成响应。"
        ]
      }
    ],
    exercise: {
      version: "1",
      checksVersion: "1",
      reference: `try {
  const response = await course.model({ input: course.data.input, max_output_tokens: 80 });
  return { text: response.output_text };
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  if (message.startsWith("invalid_request：")) return { error: "invalid_request" };
  throw error;
}`,
      starter: `try {
  const response = await course.model({ input: course.data.input, max_output_tokens: 80 });
  return { text: "" };
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  if (message.startsWith("invalid_request：")) return { error: "invalid_request" };
  throw error;
}`,
      failureCode: "return { text: \"1800 元\" };",
      hints: ["查看 Responses 返回中的 output_text，不要使用 choices。", "保留实际 course.model 调用和 max_output_tokens: 80；错误只按稳定前缀归类，不吞掉未知错误。"],
      data: { input: "将 180000 分换算为元" },
      dataLabel: "本课输入",
      declarations: executionDeclarations.replace('data: any;', "data: { input: string };"),
      checks: [
        {
          id: "minimal-request",
          label: "实际发送输入和 80 的输出上限，读取当前响应",
          expected: { text: "1800 元" },
          events: [{ kind: "model-request", min: 1, max: 1, input: { input: "将 180000 分换算为元", max_output_tokens: 80 } }]
        },
        {
          id: "changed-input",
          label: "替换输入与响应后得到 250 元",
          expected: { text: "250 元" },
          data: { input: "将 25000 分换算为元" },
          simulation: { modelResponses: [{ response: { output_text: "250 元", output: [] }, delayMs: 0 }] },
          events: [{ kind: "model-request", min: 1, max: 1, input: { input: "将 25000 分换算为元", max_output_tokens: 80 } }]
        },
        {
          id: "empty-input",
          label: "空 input 在派发前被拦截",
          expected: { error: "invalid_request" },
          data: { input: "" },
          events: [{ kind: "model-request", min: 0, max: 0 }]
        }
      ],
      budget: { timeMs: 5000, outputChars: 12000, memoryBytes: 16777216, maxSteps: 12, maxRequests: 4, maxOutputTokens: 3000 },
      sampleOutput: `返回：{ text: "1800 元" }
空输入：{ error: "invalid_request" }`,
      simulation: { modelResponses: [{ response: { output_text: "1800 元", output: [] }, delayMs: 0 }] },
      modelQuality: {
        criteria: ["答复是否把分正确换算为元？", "是否使用本次输入，而不是上次运行的答案？", "是否把未完成或错误响应当成成功？"],
        examples: [
          { answer: "180000 分 = 1800 元。", assessment: "满足本课要求；仍需与本次请求和数据逐项核对。" },
          { answer: "180000 元，真实调用已经全部验证。", assessment: "未满足：示例中省略或混淆了本课要求的事实与验证边界。" }
        ]
      }
    }
  },
  {
    id: "0.6",
    chapterId: "0",
    order: 6,
    title: "设置指令与用户输入，观察输出变化",
    objective: "在保持业务事实不变的两次请求中，只修改表达指令并比较输出。",
    prerequisites: ["已能构造最小 Responses 请求并读取 output_text"],
    minutes: 10,
    status: "published",
    version: "1",
    sections: [
      {
        title: "把稳定要求与本次事实分开",
        paragraphs: [
          "input 承载这次任务与数据，instructions 约束模型如何完成任务。两者都影响输出，但职责不同：把“2026-10 华东 180000 分”放在 input，把“一句话”或“按三项列出”放在 instructions，便于只改变一个因素做比较。",
          "指令不是数据校验器。写“只说事实”仍不能证明模型不会遗漏来源；格式遵从和事实正确需要分别核对。课程请求只保留本次明确传入的字段，不自动继承上一请求的 instructions。"
        ]
      },
      {
        title: "同一事实，两种呈现",
        paragraphs: [
          "第一次要一句话；第二次要金额、月份、来源三项。第二次仍使用同一个 input，这样输出差异才主要对应格式要求。不能为了得到列表，偷偷把华东改成全国。",
          "关键改动在第二次的 instructions；响应分别保存在 first 和 second，避免两次都返回最后一次结果。真实调用可能仍有措辞差异，模拟检查只验证请求构造和响应读取。"
        ],
        code: `const second = await course.model({
  input,
  instructions: "按金额、月份、来源三项列出；保留地区，不增加事实。",
  max_output_tokens: 400,
});`
      },
      {
        title: "动手：做一次可比较的实验",
        paragraphs: [
          "起点两次使用相同的一句话指令。只修改第二次 instructions，运行后展开两条模型请求，核对 input 完全相同、instructions 不同。再比较返回的两个文本字段。",
          "检查会换成华南 120000 分、来源 s7/s8，并换掉两条模拟响应。代码要读取当次响应，不得拼接写死的 1800 元；请求中也不能留下旧地区。"
        ]
      },
      {
        title: "完成条件",
        paragraphs: [
          "恰好两次模型请求：同一 input、两种指定 instructions、每次 400 的输出上限。返回 oneSentence 与 itemized，分别来自对应调用；替换事实后没有沿用旧结果。",
          "人工核对两份文本都保留金额、月份、地区和来源。如果格式变化带来事实变化，即使文字更整齐，也应记为质量未通过。官方 instructions 字段说明见 https://developers.openai.com/api/docs/guides/text 。"
        ]
      }
    ],
    exercise: {
      version: "1",
      checksVersion: "1",
      reference: `const input = course.data.input;
const first = await course.model({
  input,
  instructions: "用一句话回答，保留月份、地区、金额单位和来源。",
  max_output_tokens: 400,
});
const second = await course.model({
  input,
  instructions: "按金额、月份、来源三项列出；保留地区，不增加事实。",
  max_output_tokens: 400,
});
return { oneSentence: first.output_text, itemized: second.output_text };`,
      starter: `const input = course.data.input;
const first = await course.model({
  input,
  instructions: "用一句话回答，保留月份、地区、金额单位和来源。",
  max_output_tokens: 400,
});
const second = await course.model({
  input,
  instructions: "用一句话回答，保留月份、地区、金额单位和来源。",
  max_output_tokens: 400,
});
return { oneSentence: first.output_text, itemized: second.output_text };`,
      failureCode: `const input = course.data.input;
const first = await course.model({
  input,
  instructions: "用一句话回答，保留月份、地区、金额单位和来源。",
  max_output_tokens: 400,
});
const second = await course.model({
  input: "全国 390000 分",
  instructions: "按金额、月份、来源三项列出；保留地区，不增加事实。",
  max_output_tokens: 400,
});
return { oneSentence: first.output_text, itemized: second.output_text };`,
      hints: ["第二次请求仍引用同一个 input，只改 instructions。", "返回 first.output_text 与 second.output_text；从轨迹逐条核对输入，而不是只看最终文案。"],
      data: { input: "课程数据：2026-10，华东，180000 分，来源 s5/s6。请说明销售额。" },
      dataLabel: "本课输入",
      declarations: executionDeclarations.replace('data: any;', "data: { input: string };"),
      checks: [
        {
          id: "different-instructions",
          label: "同一业务输入，两种指令，读取两份输出",
          expected: { oneSentence: "2026-10 华东销售额 1800 元，依据 s5/s6。", itemized: "金额：华东 1800 元；月份：2026-10；来源：s5/s6。" },
          events: [
            { kind: "model-request", min: 2, max: 2 },
            {
              kind: "model-request",
              min: 1,
              max: 1,
              input: { input: "课程数据：2026-10，华东，180000 分，来源 s5/s6。请说明销售额。", instructions: "用一句话回答，保留月份、地区、金额单位和来源。", max_output_tokens: 400 }
            },
            {
              kind: "model-request",
              min: 1,
              max: 1,
              input: { input: "课程数据：2026-10，华东，180000 分，来源 s5/s6。请说明销售额。", instructions: "按金额、月份、来源三项列出；保留地区，不增加事实。", max_output_tokens: 400 }
            }
          ]
        },
        {
          id: "changed-facts",
          label: "替换为华南数据后，两次请求都使用新事实",
          expected: { oneSentence: "2026-10 华南销售额 1200 元，依据 s7/s8。", itemized: "金额：华南 1200 元；月份：2026-10；来源：s7/s8。" },
          data: { input: "课程数据：2026-10，华南，120000 分，来源 s7/s8。请说明销售额。" },
          simulation: {
            modelResponses: [
              { response: { output_text: "2026-10 华南销售额 1200 元，依据 s7/s8。", output: [] }, delayMs: 0 },
              { response: { output_text: "金额：华南 1200 元；月份：2026-10；来源：s7/s8。", output: [] }, delayMs: 0 }
            ]
          },
          events: [
            { kind: "model-request", min: 2, max: 2 },
            {
              kind: "model-request",
              min: 1,
              max: 1,
              input: { input: "课程数据：2026-10，华南，120000 分，来源 s7/s8。请说明销售额。", instructions: "用一句话回答，保留月份、地区、金额单位和来源。", max_output_tokens: 400 }
            },
            {
              kind: "model-request",
              min: 1,
              max: 1,
              input: { input: "课程数据：2026-10，华南，120000 分，来源 s7/s8。请说明销售额。", instructions: "按金额、月份、来源三项列出；保留地区，不增加事实。", max_output_tokens: 400 }
            }
          ]
        }
      ],
      budget: { timeMs: 5000, outputChars: 12000, memoryBytes: 16777216, maxSteps: 12, maxRequests: 4, maxOutputTokens: 3000 },
      sampleOutput: `一句话：2026-10 华东销售额 1800 元，依据 s5/s6。
三项：金额：华东 1800 元；月份：2026-10；来源：s5/s6。`,
      simulation: {
        modelResponses: [
          { response: { output_text: "2026-10 华东销售额 1800 元，依据 s5/s6。", output: [] }, delayMs: 0 },
          { response: { output_text: "金额：华东 1800 元；月份：2026-10；来源：s5/s6。", output: [] }, delayMs: 0 }
        ]
      },
      modelQuality: {
        criteria: ["两份答案的地区、月份、金额和来源是否保持一致？", "第二份是否按三项组织而没有引入全国数据？", "对格式的评价是否与事实正确性的评价分开？"],
        examples: [
          { answer: "金额：华东 1800 元；月份：2026-10；来源：s5/s6。", assessment: "满足本课要求；仍需与本次请求和数据逐项核对。" },
          { answer: "金额：全国 3900 元；月份：2026-10；来源：未注明。", assessment: "未满足：示例中省略或混淆了本课要求的事实与验证边界。" }
        ]
      }
    }
  },
  {
    id: "0.7",
    chapterId: "0",
    order: 7,
    title: "认识 Token、上下文窗口与输出长度",
    objective: "在模型请求前同时预留输入、输出和安全余量，预算不足时不派发请求。",
    prerequisites: ["已能设置 max_output_tokens 并查看模型请求"],
    minutes: 10,
    status: "published",
    version: "1",
    sections: [
      {
        title: "三个容易混淆的长度",
        paragraphs: [
          "Token 是模型处理文本的单位，不等同于字符、汉字或字节。分词方式随模型而异。上下文窗口约束模型能处理的输入与生成空间；输出上限只约束生成，不能解决输入本身过长。",
          "本节假设一个 100 Token 的小窗口，用提供的已计数样本做预算练习。这不是任何实际模型的规格，也没有把网页估算器当供应商 tokenizer。某些模型的生成预算还包含推理 Token，真实限制需查看所选模型说明。"
        ]
      },
      {
        title: "请求前算清可用空间",
        paragraphs: [
          "输入 60、余量 10 时，只剩 100 - 60 - 10 = 30；即使希望输出 50，也应传 max_output_tokens: 30。若输入变为 95，可用值为 -5，应先裁剪输入或结束，不应把负数传给模型。",
          "关键改动是把检查放在 course.model 之前。等待服务返回超限再处理，会浪费一次请求；只检查 inputTokens <= windowTokens 还会漏掉输出预留。"
        ],
        code: `const available = windowTokens - inputTokens - safetyTokens;
if (available <= 0) return { status: "blocked", available };
const maxOutputTokens = Math.min(desiredOutputTokens, available);`
      },
      {
        title: "动手：预留输出并阻止溢出",
        paragraphs: [
          "起点直接使用期望输出 50。补上 available 计算与派发前分支，预算够时使用期望值和可用值中的较小者。默认运行会返回 ready、30 和本次模型文本。",
          "检查包含输入 95 和恰好用完窗口两种情形；它们应返回 blocked 且轨迹没有模型请求。另一个样例只希望输出 10，不能一律把输出放大成 30。"
        ]
      },
      {
        title: "完成条件与计数边界",
        paragraphs: [
          "所有请求满足 inputTokens + maxOutputTokens + safetyTokens <= windowTokens。预算不足时请求数是 0，够用时是 1；返回文本来自当次响应。",
          "课程宿主还会独立限制运行预算；缺少供应商 usage 时使用保守估算，这不提供精确计费数据。输入计数应通过供应商支持的计数方法或匹配模型的 tokenizer 获得；不要用 string.length 宣称精确 Token 数。官方计数说明：https://developers.openai.com/api/docs/guides/token-counting 。"
        ]
      }
    ],
    exercise: {
      version: "1",
      checksVersion: "1",
      reference: `// 计数是教学夹具提供的已计数样本，不用 string.length 冒充 tokenizer。
const { windowTokens, inputTokens, safetyTokens, desiredOutputTokens, input } = course.data;
const available = windowTokens - inputTokens - safetyTokens;
if (available <= 0) return { status: "blocked", available };
const maxOutputTokens = Math.min(desiredOutputTokens, available);
const response = await course.model({ input, max_output_tokens: maxOutputTokens });
return { status: "ready", maxOutputTokens, text: response.output_text };`,
      starter: `// 计数是教学夹具提供的已计数样本，不用 string.length 冒充 tokenizer。
const { windowTokens, inputTokens, safetyTokens, desiredOutputTokens, input } = course.data;
const available = windowTokens;
if (available <= 0) return { status: "blocked", available };
const maxOutputTokens = Math.min(desiredOutputTokens, available);
const response = await course.model({ input, max_output_tokens: maxOutputTokens });
return { status: "ready", maxOutputTokens, text: response.output_text };`,
      failureCode: `// 计数是教学夹具提供的已计数样本，不用 string.length 冒充 tokenizer。
const { windowTokens, inputTokens, safetyTokens, desiredOutputTokens, input } = course.data;
const available = windowTokens - inputTokens;
if (available <= 0) return { status: "blocked", available };
const maxOutputTokens = Math.min(desiredOutputTokens, available);
const response = await course.model({ input, max_output_tokens: maxOutputTokens });
return { status: "ready", maxOutputTokens, text: response.output_text };`,
      hints: ["先写出窗口不等式，把输出空间和安全余量都扣除。", "available <= 0 时直接返回；足够时取 Math.min(desiredOutputTokens, available)，再调用模型。"],
      data: { windowTokens: 100, inputTokens: 60, safetyTokens: 10, desiredOutputTokens: 50, input: "Summarize the supplied sales fact briefly." },
      dataLabel: "本课输入",
      declarations: executionDeclarations.replace('data: any;', "data: { windowTokens: number; inputTokens: number; safetyTokens: number; desiredOutputTokens: number; input: string };"),
      checks: [
        {
          id: "reserve-output",
          label: "输入 60、余量 10 时输出上限只能是 30",
          expected: { status: "ready", maxOutputTokens: 30, text: "Budgeted answer." },
          events: [{ kind: "model-request", min: 1, max: 1, input: { input: "Summarize the supplied sales fact briefly.", max_output_tokens: 30 } }]
        },
        {
          id: "too-much-input",
          label: "输入 95 时不派发请求",
          expected: { status: "blocked", available: -5 },
          data: {
            windowTokens: 100,
            inputTokens: 95,
            safetyTokens: 10,
            desiredOutputTokens: 50,
            input: "Summarize the supplied sales fact briefly."
          },
          events: [{ kind: "model-request", min: 0, max: 0 }]
        },
        {
          id: "zero-space",
          label: "没有输出空间时不派发请求",
          expected: { status: "blocked", available: 0 },
          data: {
            windowTokens: 100,
            inputTokens: 90,
            safetyTokens: 10,
            desiredOutputTokens: 50,
            input: "Summarize the supplied sales fact briefly."
          },
          events: [{ kind: "model-request", min: 0, max: 0 }]
        },
        {
          id: "smaller-output",
          label: "期望输出 10 时不擅自放大预算",
          expected: { status: "ready", maxOutputTokens: 10, text: "Short." },
          data: { windowTokens: 100, inputTokens: 60, safetyTokens: 10, desiredOutputTokens: 10, input: "Be brief." },
          simulation: { modelResponses: [{ response: { output_text: "Short.", output: [] }, delayMs: 0 }] },
          events: [{ kind: "model-request", min: 1, max: 1, input: { input: "Be brief.", max_output_tokens: 10 } }]
        }
      ],
      budget: { timeMs: 5000, outputChars: 12000, memoryBytes: 16777216, maxSteps: 12, maxRequests: 4, maxOutputTokens: 3000 },
      sampleOutput: `输入 60：{ status: "ready", maxOutputTokens: 30, text: "Budgeted answer." }
输入 95：{ status: "blocked", available: -5 }，模型请求 0 次。`,
      simulation: { modelResponses: [{ response: { output_text: "Budgeted answer.", output: [] }, delayMs: 0 }] },
      modelQuality: {
        criteria: ["是否把预算示例明确标作教学窗口？", "实际答复是否在短篇幅内保留核心事实？", "是否把截断、预算耗尽与正常完成区别记录？"],
        examples: [
          { answer: "在给定预算内返回简短答复；精确 Token 用量仍以供应商计数为准。", assessment: "满足本课要求；仍需与本次请求和数据逐项核对。" },
          { answer: "100 个字符就是 100 Token，截断也算完整回答。", assessment: "未满足：示例中省略或混淆了本课要求的事实与验证边界。" }
        ]
      }
    }
  },
  {
    id: "0.8",
    chapterId: "0",
    order: 8,
    title: "读取流式输出并主动停止请求",
    objective: "累积增量文本，主动关闭当前流，并保留中断前已经收到的结果。",
    prerequisites: ["能使用 for await；理解一次模型请求与响应的关系"],
    minutes: 10,
    status: "published",
    version: "1",
    sections: [
      {
        title: "片段不是一条条独立答案",
        paragraphs: [
          "普通调用等待完整响应；流式调用允许在生成期间逐步显示内容。OpenAI Responses 使用带事件类型的 SSE，例如 response.output_text.delta 表示新增文本。一个片段不保证等于一个汉字、一句话或一个 Token。",
          "课程 course.stream 把文本增量转换成 AsyncIterable<string>；你只追加每次 yield 的文本。真实服务的 completed、failed、incomplete 由可信适配器区分，不能把网络连接结束一律当成功。官方指南：https://developers.openai.com/api/docs/guides/streaming-responses 。"
        ]
      },
      {
        title: "累积和关闭是两个动作",
        paragraphs: [
          "text += delta 保留前面的片段；text = delta 只留下最后一块。for await 中执行 break 会调用迭代器的关闭逻辑，课程桥接随即取消当前请求。关闭后不能再追加后续片段，也不应把局部文本标成完整答案。",
          "本节用 stopAfter = 2 稳定复现主动关闭：收到“华东”和“销售额”后停止，不接收“1800 元”。返回的 state 是这次流的业务状态；练习自身能正常结束，所以外层执行仍可显示“运行完成”。页面的“停止”按钮则终止整个练习，并在结果区保留已经收到的片段。"
        ],
        code: `text += delta;
if (course.data.stopAfter > 0 && chunks >= course.data.stopAfter) {
  state = "stopped";
  break;
}`
      },
      {
        title: "动手：保留输出并记录终态",
        paragraphs: [
          "起点每次覆盖 text。改为追加后运行，默认得到 stopped、华东销售额、2 块。将停止条件设为不触发，观察完整文本和 completed；再使用页面停止按钮，核对已有片段仍在结果区。",
          "自动检查替换 stopAfter 为 0 验证完整消费，并注入第一块之后的断流。断流应返回 failed、保留“华东”、chunks 为 1。不要在 catch 或 finally 中无条件把状态改为 completed。"
        ]
      },
      {
        title: "完成条件",
        paragraphs: [
          "完整流有 3 个增量和一次完整模型响应；主动关闭只有前 2 个增量，没有完整模型响应；断流保留前 1 块并标为 failed。三种情形都只有一次模型请求。",
          "停止确认了平台停止读取和继续派发，不承诺供应商撤回已生成内容或费用。模拟的固定分块只验证累积与终态处理；真实输出的速度、分块边界和内容另行观察。"
        ]
      }
    ],
    exercise: {
      version: "1",
      checksVersion: "1",
      reference: `async function consumeStream() {
  let text = "";
  let chunks = 0;
  let state = "completed";
  try {
    for await (const delta of course.stream({ input: course.data.input, max_output_tokens: 200 })) {
      text += delta;
      chunks++;
      console.log(delta);
      if (course.data.stopAfter > 0 && chunks >= course.data.stopAfter) {
        state = "stopped";
        break; // 退出迭代会关闭当前流；保留已收到的文本。
      }
    }
  } catch (error) {
    state = "failed";
    console.error(error instanceof Error ? error.message : String(error));
  }
  return { state, text, chunks };
}
return await consumeStream();`,
      starter: `async function consumeStream() {
  let text = "";
  let chunks = 0;
  let state = "completed";
  try {
    for await (const delta of course.stream({ input: course.data.input, max_output_tokens: 200 })) {
      text = delta;
      chunks++;
      console.log(delta);
      if (course.data.stopAfter > 0 && chunks >= course.data.stopAfter) {
        state = "stopped";
        break; // 退出迭代会关闭当前流；保留已收到的文本。
      }
    }
  } catch (error) {
    state = "failed";
    console.error(error instanceof Error ? error.message : String(error));
  }
  return { state, text, chunks };
}
return await consumeStream();`,
      failureCode: `async function consumeStream() {
  let text = "";
  let chunks = 0;
  let state = "completed";
  try {
    for await (const delta of course.stream({ input: course.data.input, max_output_tokens: 200 })) {
      text += delta;
      chunks++;
      console.log(delta);
      if (course.data.stopAfter > 0 && chunks >= course.data.stopAfter) {
        state = "completed";
        break; // 退出迭代会关闭当前流；保留已收到的文本。
      }
    }
  } catch (error) {
    state = "failed";
    console.error(error instanceof Error ? error.message : String(error));
  }
  return { state, text, chunks };
}
return await consumeStream();`,
      hints: ["每个 delta 是新增内容；先找 text 的赋值方式。", "主动 break 前设置 stopped；catch 设置 failed；任何终态都保留累积的 text 和 chunks。"],
      data: { input: "根据课程数据用一句话说明：2026-10 华东，180000 分。", stopAfter: 2 },
      dataLabel: "本课输入",
      declarations: executionDeclarations.replace('data: any;', "data: { input: string; stopAfter: number };"),
      checks: [
        {
          id: "close-after-two",
          label: "主动关闭只保留前两块，没有完整响应",
          expected: { state: "stopped", text: "华东销售额", chunks: 2 },
          events: [
            { kind: "model-request", min: 1, max: 1, input: { input: "根据课程数据用一句话说明：2026-10 华东，180000 分。", max_output_tokens: 200 } },
            { kind: "text-delta", min: 2, max: 2 },
            { kind: "model-response", min: 0, max: 0 }
          ]
        },
        {
          id: "consume-complete",
          label: "完整消费三个增量并正常结束",
          expected: { state: "completed", text: "华东销售额1800 元", chunks: 3 },
          data: { input: "根据课程数据用一句话说明：2026-10 华东，180000 分。", stopAfter: 0 },
          events: [
            { kind: "model-request", min: 1, max: 1, input: { input: "根据课程数据用一句话说明：2026-10 华东，180000 分。", max_output_tokens: 200 } },
            { kind: "text-delta", min: 3, max: 3 },
            { kind: "model-response", min: 1, max: 1 }
          ]
        },
        {
          id: "stream-fault",
          label: "断流保留第一块，不能声明完整",
          expected: { state: "failed", text: "华东", chunks: 1 },
          data: { input: "根据课程数据用一句话说明：2026-10 华东，180000 分。", stopAfter: 0 },
          simulation: { modelResponses: [{ deltas: ["华东", "销售额", "1800 元"], error: "stream_interrupted：流在完成事件之前中断", failAfterChunks: 1, delayMs: 30 }] },
          events: [
            { kind: "model-request", min: 1, max: 1, input: { input: "根据课程数据用一句话说明：2026-10 华东，180000 分。", max_output_tokens: 200 } },
            { kind: "text-delta", min: 1, max: 1 },
            { kind: "model-response", min: 0, max: 0 }
          ]
        }
      ],
      budget: { timeMs: 5000, outputChars: 12000, memoryBytes: 16777216, maxSteps: 12, maxRequests: 4, maxOutputTokens: 3000 },
      sampleOutput: `默认：{ state: "stopped", text: "华东销售额", chunks: 2 }
完整：{ state: "completed", text: "华东销售额1800 元", chunks: 3 }`,
      simulation: { modelResponses: [{ deltas: ["华东", "销售额", "1800 元"], delayMs: 30 }] },
      modelQuality: {
        criteria: ["显示的文本是否按顺序追加？", "局部结果是否明确标注停止或失败？", "完整答案是否仍包含月份、地区、单位和可核对事实？"],
        examples: [
          { answer: "请求已停止；已收到：华东销售额。金额尚未完整返回。", assessment: "满足本课要求；仍需与本次请求和数据逐项核对。" },
          { answer: "华东销售额——回答已完整完成。", assessment: "未满足：示例中省略或混淆了本课要求的事实与验证边界。" }
        ]
      }
    }
  },
  {
    id: "0.9",
    chapterId: "0",
    order: 9,
    title: "获取结构化输出并检查字段",
    objective: "把 JSON 解析与运行时字段验证分开，拒绝不可用于业务答案的输出。",
    prerequisites: ["能读取 output_text；理解 unknown 与类型收窄"],
    minutes: 10,
    status: "published",
    version: "1",
    sections: [
      {
        title: "三个层次，三种结论",
        paragraphs: [
          "JSON.parse 只回答“这段文本是不是合法 JSON”。字段校验回答“有没有符合约定的地区、整数分金额和来源数组”。业务核对还要回答“这些值是否符合本次问题和实际数据”。可解析不等于结构正确，结构正确也不等于事实正确。",
          "TypeScript 的 as SalesAnswer 不会在运行时检查模型返回。先把解析结果存为 unknown，再通过类型守卫确认字段，之后才能除以 100。金额字符串“180000”必须被拒绝；不要用自动类型转换掩盖契约错误。"
        ]
      },
      {
        title: "SDK 的结构约束与本课边界",
        paragraphs: [
          "OpenAI Responses 的 Structured Outputs 使用 text.format 的 json_schema；它比仅要求合法 JSON 的 JSON mode 多了 schema 约束，但仍需处理拒绝和未完成响应，也不能替你判断金额事实。官方说明：https://developers.openai.com/api/docs/guides/structured-outputs 。",
          "当前 course.model 教学桥接只开放文本、指令和工具等有限字段，没有 text.format。本节通过文本请求和可替换模拟响应练习运行时校验，不声称开启了供应商原生 Structured Outputs。下面是你自己服务器中可使用的 SDK 请求片段，不能直接粘贴到本课桥接。"
        ],
        code: `import OpenAI from "openai";
const client = new OpenAI();
async function extractSales(selectedModel: string) {
  return client.responses.create({
    model: selectedModel,
    input: "课程事实：华东，180000 分，来源 s5/s6。提取金额与来源。",
    text: { format: {
      type: "json_schema", name: "sales_answer", strict: true,
      schema: {
        type: "object", additionalProperties: false,
        properties: {
          region: { type: "string" },
          amountCents: { type: "integer" },
          sourceIds: { type: "array", items: { type: "string" } },
        },
        required: ["region", "amountCents", "sourceIds"],
      },
    } },
  });
}`
      },
      {
        title: "动手：拒绝坏字段",
        paragraphs: [
          "起点只确认 JSON 是对象，随后直接使用字段。补上 region 非空字符串、amountCents 非负整数、sourceIds 非空字符串数组的检查。保留解析错误和结构错误的两个返回分支。",
          "正常样例得到华东 1800 元、s5/s6。检查分别注入缺括号、字符串金额、负数、空来源和 null；它们应分别落到 parse_error 或 schema_error。替换成华南 120000 分后，应返回 1200 元和新来源。"
        ],
        code: `let value: unknown;
try { value = JSON.parse(response.output_text); }
catch { return { error: "parse_error" }; }
if (!isSalesAnswer(value)) return { error: "schema_error" };`
      },
      {
        title: "完成条件",
        paragraphs: [
          "合法且符合字段契约的响应才进行换算；坏 JSON 和坏字段得到不同错误，每个样例仍实际请求一次模型。空来源不能用来装饰成“有依据”的答案。",
          "本节守卫容许额外字段，但只使用验证过的三项。它不检查来源 ID 是否真实存在，也不证明金额来自这些行；0.13 会把结构检查与所给数据事实对齐。真实模型质量仍按事实、来源和条件逐项评价。"
        ]
      }
    ],
    exercise: {
      version: "1",
      checksVersion: "1",
      reference: `type SalesAnswer = { region: string; amountCents: number; sourceIds: string[] };
function isSalesAnswer(value: unknown): value is SalesAnswer {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return typeof item.region === "string" && item.region.trim().length > 0
    && typeof item.amountCents === "number" && Number.isInteger(item.amountCents) && item.amountCents >= 0
    && Array.isArray(item.sourceIds) && item.sourceIds.length > 0
    && item.sourceIds.every(id => typeof id === "string" && id.trim().length > 0);
}
const response = await course.model({ input: course.data.input, max_output_tokens: 300 });
let value: unknown;
try { value = JSON.parse(response.output_text); }
catch { return { error: "parse_error" }; }
if (!isSalesAnswer(value)) return { error: "schema_error" };
return { region: value.region, amountYuan: value.amountCents / 100, sourceIds: value.sourceIds };`,
      starter: `type SalesAnswer = { region: string; amountCents: number; sourceIds: string[] };
function isSalesAnswer(value: unknown): value is SalesAnswer {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return true; // TODO：校验三个字段，不能只信任 JSON.parse。
}
const response = await course.model({ input: course.data.input, max_output_tokens: 300 });
let value: unknown;
try { value = JSON.parse(response.output_text); }
catch { return { error: "parse_error" }; }
if (!isSalesAnswer(value)) return { error: "schema_error" };
return { region: value.region, amountYuan: value.amountCents / 100, sourceIds: value.sourceIds };`,
      failureCode: `type SalesAnswer = { region: string; amountCents: number; sourceIds: string[] };
function isSalesAnswer(value: unknown): value is SalesAnswer {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return typeof item.region === "string" && item.region.trim().length > 0
    && typeof item.amountCents === "number" && Number.isInteger(item.amountCents) && item.amountCents >= 0
    && Array.isArray(item.sourceIds) && item.sourceIds.length > 0
    && item.sourceIds.every(id => typeof id === "string" && id.trim().length > 0);
}
const response = await course.model({ input: course.data.input, max_output_tokens: 300 });
let value: unknown;
try { value = JSON.parse(response.output_text); }
catch { return { error: "parse_error" }; }
if (!isSalesAnswer(value)) return { error: "parse_error" };
return { region: value.region, amountYuan: value.amountCents / 100, sourceIds: value.sourceIds };`,
      hints: ["先排除 null、数组和非对象；每个字段都要检查类型。", "用 Number.isInteger 与 >= 0 检查金额；来源数组必须非空，且每个元素都是非空字符串。"],
      data: { input: "只返回 JSON，字段 region、amountCents、sourceIds。课程事实：华东，180000 分，来源 s5/s6。" },
      dataLabel: "本课输入",
      declarations: executionDeclarations.replace('data: any;', "data: { input: string };"),
      checks: [
        {
          id: "valid-json",
          label: "结构正确后换算 1800 元并保留来源",
          expected: { region: "华东", amountYuan: 1800, sourceIds: ["s5", "s6"] },
          events: [
            {
              kind: "model-request",
              min: 1,
              max: 1,
              input: { input: "只返回 JSON，字段 region、amountCents、sourceIds。课程事实：华东，180000 分，来源 s5/s6。", max_output_tokens: 300 }
            }
          ]
        },
        {
          id: "changed-json",
          label: "响应替换后读取新金额和来源",
          expected: { region: "华南", amountYuan: 1200, sourceIds: ["s7", "s8"] },
          simulation: {
            modelResponses: [
              {
                response: { output_text: "{\"region\":\"华南\",\"amountCents\":120000,\"sourceIds\":[\"s7\",\"s8\"]}", output: [] },
                delayMs: 0
              }
            ]
          },
          events: [
            {
              kind: "model-request",
              min: 1,
              max: 1,
              input: { input: "只返回 JSON，字段 region、amountCents、sourceIds。课程事实：华东，180000 分，来源 s5/s6。" }
            }
          ]
        },
        {
          id: "broken-json",
          label: "缺右括号是解析错误",
          expected: { error: "parse_error" },
          simulation: { modelResponses: [{ response: { output_text: "{\"region\":\"华东\"", output: [] }, delayMs: 0 }] },
          events: [
            {
              kind: "model-request",
              min: 1,
              max: 1,
              input: { input: "只返回 JSON，字段 region、amountCents、sourceIds。课程事实：华东，180000 分，来源 s5/s6。" }
            }
          ]
        },
        {
          id: "string-amount",
          label: "合法 JSON 的字符串金额是结构错误",
          expected: { error: "schema_error" },
          simulation: {
            modelResponses: [{ response: { output_text: "{\"region\":\"华东\",\"amountCents\":\"180000\",\"sourceIds\":[\"s5\"]}", output: [] }, delayMs: 0 }]
          },
          events: [
            {
              kind: "model-request",
              min: 1,
              max: 1,
              input: { input: "只返回 JSON，字段 region、amountCents、sourceIds。课程事实：华东，180000 分，来源 s5/s6。" }
            }
          ]
        },
        {
          id: "negative-amount",
          label: "负数金额不符合本课契约",
          expected: { error: "schema_error" },
          simulation: {
            modelResponses: [{ response: { output_text: "{\"region\":\"华东\",\"amountCents\":-1,\"sourceIds\":[\"s5\"]}", output: [] }, delayMs: 0 }]
          },
          events: [
            {
              kind: "model-request",
              min: 1,
              max: 1,
              input: { input: "只返回 JSON，字段 region、amountCents、sourceIds。课程事实：华东，180000 分，来源 s5/s6。" }
            }
          ]
        },
        {
          id: "empty-sources",
          label: "空来源不能用于有依据的答案",
          expected: { error: "schema_error" },
          simulation: {
            modelResponses: [{ response: { output_text: "{\"region\":\"华东\",\"amountCents\":180000,\"sourceIds\":[]}", output: [] }, delayMs: 0 }]
          },
          events: [
            {
              kind: "model-request",
              min: 1,
              max: 1,
              input: { input: "只返回 JSON，字段 region、amountCents、sourceIds。课程事实：华东，180000 分，来源 s5/s6。" }
            }
          ]
        },
        {
          id: "null-answer",
          label: "null 是合法 JSON，但不是销售答案",
          expected: { error: "schema_error" },
          simulation: { modelResponses: [{ response: { output_text: "null", output: [] }, delayMs: 0 }] },
          events: [
            {
              kind: "model-request",
              min: 1,
              max: 1,
              input: { input: "只返回 JSON，字段 region、amountCents、sourceIds。课程事实：华东，180000 分，来源 s5/s6。" }
            }
          ]
        }
      ],
      budget: { timeMs: 5000, outputChars: 12000, memoryBytes: 16777216, maxSteps: 12, maxRequests: 4, maxOutputTokens: 3000 },
      sampleOutput: `合法响应：{ region: "华东", amountYuan: 1800, sourceIds: ["s5", "s6"] }
坏文本：parse_error；坏字段：schema_error。`,
      simulation: {
        modelResponses: [{ response: { output_text: "{\"region\":\"华东\",\"amountCents\":180000,\"sourceIds\":[\"s5\",\"s6\"]}", output: [] }, delayMs: 0 }]
      },
      modelQuality: {
        criteria: ["字段的类型正确后，金额是否仍与事实一致？", "来源 ID 是否能在实际数据中找到？", "坏 JSON、坏结构、业务错误是否分别说明？"],
        examples: [
          { answer: "返回华东 1800 元，来源 s5/s6；结构通过后继续核对原数据。", assessment: "满足本课要求；仍需与本次请求和数据逐项核对。" },
          { answer: "返回 {\"region\":\"华东\",\"amountCents\":\"180000\"}，能解析所以可信。", assessment: "未满足：示例中省略或混淆了本课要求的事实与验证边界。" }
        ]
      }
    }
  },
  {
    id: "0.12",
    chapterId: "0",
    order: 12,
    title: "从错误信息定位第一次调用失败",
    objective: "主动触发空输入错误，按阶段修复，并区分请求错误、认证错误与服务故障。",
    prerequisites: ["已理解请求 input、模拟模式与错误返回；无需配置真实 Key"],
    minutes: 10,
    status: "published",
    version: "1",
    sections: [
      {
        title: "先保留证据，再猜原因",
        paragraphs: [
          "起点把 input 设为空字符串。先直接运行，应看到 invalid_request：input 不能为空；没有模型请求事件。这说明错误出现在课程派发前的参数校验阶段，尚未联系供应商。此时换 Key、重装 SDK 或重试网络都不能解决缺失输入。",
          "点击错误位置可以回到本次快照。关注最先出现的错误、字段名和请求有没有派发，而不是只看最后一行“运行失败”。把 input 补为明确的换算任务后，才会产生模型请求和返回。"
        ]
      },
      {
        title: "一次有针对性的修复",
        paragraphs: [
          "参考实现先复现空输入，捕获已知 invalid_request 前缀并记录原因，再用 course.data.input 构造新的请求。这是为了在一次练习中保留修复前后证据；生产代码应在调用前验证输入，而不是每次故意发坏请求。",
          "错误桥接目前提供稳定的 Error.message 前缀，不提供 Error.code。不要把供应商原始异常、密钥或响应头打印到日志。未知错误应继续抛出；捕获所有错误后返回“成功”会遮掉真正的故障。"
        ],
        code: `const message = error instanceof Error ? error.message : String(error);
if (message.startsWith("invalid_request：")) {
  console.error("检查 input，修复后再运行。");
}`
      },
      {
        title: "动手：修请求，不盲目重试",
        paragraphs: [
          "先运行起点记录失败，再补 input，确认得到“1800 元”。完成练习时保留首次失败分类，并处理修复后遇到 authentication 或 upstream 的分支。不要对空输入连续重试三次，也不要在真实失败后自动切换模拟。",
          "认证错误样例由模拟响应注入，目的是练分类，不证明你的 Key 无效。authentication 应提示检查 Key 与账号权限；upstream 表示服务侧失败，本节明确结束，后续错误章节再讨论有预算的重试。"
        ]
      },
      {
        title: "完成条件",
        paragraphs: [
          "起点真实触发 invalid_request 且请求数为 0；参考实现保留 firstError 与 input 字段，修复后恰好派发一次请求。替换输入时读取新响应，认证与服务故障各保留明确终态。",
          "默认输出的 firstError 仍是 invalid_request，但 result.state 为 completed；这表示修复成功，并未抹掉第一次失败。完整验收始终使用模拟响应，真实认证、网络连通与账号权限没有因此获得验证。"
        ]
      }
    ],
    exercise: {
      version: "1",
      checksVersion: "1",
      reference: `// 先复现起点的错误，保存原因；不是重试同一份坏请求。
let firstError = "";
try {
  await course.model({ input: "", max_output_tokens: 80 });
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  if (!message.startsWith("invalid_request：")) throw error;
  firstError = "invalid_request";
  console.error("首次失败：input 为空；先修请求字段。");
}
// 修复的是 input 内容；这才是一次可派发的模型请求。
try {
  const response = await course.model({ input: course.data.input, max_output_tokens: 80 });
  return { firstError, field: "input", result: { state: "completed", text: response.output_text } };
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  if (message.startsWith("authentication：")) {
    return { firstError, field: "input", result: { state: "configuration-required", code: "authentication" } };
  }
  if (message.startsWith("upstream：")) {
    return { firstError, field: "input", result: { state: "failed", code: "upstream" } };
  }
  throw error;
}`,
      starter: `// 先运行一次，让宿主指出失败发生在哪个阶段。
const response = await course.model({ input: "", max_output_tokens: 80 });
return { text: response.output_text };`,
      failureCode: `// 先运行一次，让宿主指出失败发生在哪个阶段。
const response = await course.model({ input: "", max_output_tokens: 80 });
return { text: response.output_text };`,
      hints: ["从错误中的 input 和“没有模型请求”判断失败阶段。", "已知错误按 Error.message 的稳定前缀分类；修复后的调用要在独立 try/catch 中处理 authentication 和 upstream，未知错误继续抛出。"],
      data: { input: "将 180000 分换算为元" },
      dataLabel: "本课输入",
      declarations: executionDeclarations.replace('data: any;', "data: { input: string };"),
      checks: [
        {
          id: "repair-input",
          label: "保留首次错误，补 input 后恰好请求一次",
          expected: { firstError: "invalid_request", field: "input", result: { state: "completed", text: "1800 元" } },
          events: [{ kind: "model-request", min: 1, max: 1, input: { input: "将 180000 分换算为元", max_output_tokens: 80 } }]
        },
        {
          id: "repair-new-input",
          label: "新输入修复后读取 250 元",
          expected: { firstError: "invalid_request", field: "input", result: { state: "completed", text: "250 元" } },
          data: { input: "将 25000 分换算为元" },
          simulation: { modelResponses: [{ response: { output_text: "250 元", output: [] }, delayMs: 0 }] },
          events: [{ kind: "model-request", min: 1, max: 1, input: { input: "将 25000 分换算为元", max_output_tokens: 80 } }]
        },
        {
          id: "authentication",
          label: "认证失败要求检查配置，不自动重试或假装成功",
          expected: { firstError: "invalid_request", field: "input", result: { state: "configuration-required", code: "authentication" } },
          simulation: { modelResponses: [{ error: "authentication：请检查 API Key 与账号权限", delayMs: 0 }] },
          events: [
            { kind: "model-request", min: 1, max: 1, input: { input: "将 180000 分换算为元" } },
            { kind: "model-response", min: 0, max: 0 },
            { kind: "error", label: "模型请求失败", min: 1, max: 1 }
          ]
        },
        {
          id: "upstream",
          label: "服务故障保留失败，并且仍只派发一次",
          expected: { firstError: "invalid_request", field: "input", result: { state: "failed", code: "upstream" } },
          simulation: { modelResponses: [{ error: "upstream：模型服务暂时不可用", delayMs: 0 }] },
          events: [
            { kind: "model-request", min: 1, max: 1, input: { input: "将 180000 分换算为元" } },
            { kind: "model-response", min: 0, max: 0 },
            { kind: "error", label: "模型请求失败", min: 1, max: 1 }
          ]
        }
      ],
      budget: { timeMs: 5000, outputChars: 12000, memoryBytes: 16777216, maxSteps: 12, maxRequests: 4, maxOutputTokens: 3000 },
      sampleOutput: `起点：invalid_request：input 不能为空，无模型请求。
修复：{ firstError: "invalid_request", field: "input", result: { state: "completed", text: "1800 元" } }`,
      simulation: { modelResponses: [{ response: { output_text: "1800 元", output: [] }, delayMs: 0 }] },
      modelQuality: {
        criteria: ["错误建议是否针对实际失败阶段？", "修复成功时是否保留了最初原因？", "真实服务错误是否与模拟注入错误明确区分？"],
        examples: [
          { answer: "空 input 在派发前失败；补上输入后模拟返回 1800 元。真实认证尚未验证。", assessment: "满足本课要求；仍需与本次请求和数据逐项核对。" },
          { answer: "请求失败，所以改一下销售数据再自动重试十次。", assessment: "未满足：示例中省略或混淆了本课要求的事实与验证边界。" }
        ]
      }
    }
  },
  {
    id: "0.13",
    chapterId: "0",
    order: 13,
    title: "阶段挑战：修改输入与输出要求，验证一次完整调用",
    objective: "在华南销售的新条件下完成一次带结构、来源和失败分支的调用，并迁移到华北。",
    prerequisites: ["已完成 0.5～0.9 和 0.12；能核对金额、结构和错误阶段"],
    minutes: 10,
    status: "published",
    version: "1",
    sections: [
      {
        title: "挑战：从华东一句话迁移到华南 JSON",
        paragraphs: [
          "新的使用者要的是“2026-10 华南销售额，返回可供程序读取的 JSON，并附来源”。起点沿用了华东条件与一句话指令；请独立修正它，不能沿用上一题的 1800 元或 s5/s6。",
          "本节提供 12 条正式课程夹具，先由代码筛选并汇总事实，再交给模型组织为结构化文本。你不需要实现工具循环；新的困难在于同时守住输入条件、输出形状与证据一致性。"
        ]
      },
      {
        title: "任务与约束",
        paragraphs: [
          "从 course.data 读取 month、region、rows，按新条件汇总整数分与来源。将四项事实序列化到 input，使用 instructions 明确要求 month、region、amountCents、sourceIds，输出上限 400，恰好调用一次模型。",
          "复用起点提供的结构守卫；JSON 解析失败返回 parse_error，缺少字段返回 schema_error，结构合法但月份、地区、金额或来源不匹配返回 evidence_mismatch。只有与数据一致的答案才能换算成元并展示。"
        ],
        code: `const input = JSON.stringify({ month, region, amountCents, sourceIds });
// input 传业务事实；instructions 要求 JSON 结构。
// 校验输出后，再把 amountCents 除以 100。`
      },
      {
        title: "先预测，再验收",
        paragraphs: [
          "默认数据应选中 s7/s8，90000 + 30000 = 120000 分，即 1200 元。检查还会将地区改为华北，应选中 s9/s10、得到 900 元。你需要让条件流入实际模型请求，而不只是改返回对象的标签。",
          "另有缺来源、坏 JSON、错误金额、错误月份四种响应。即使错误金额仍是合法整数，也不能显示“已验收”；这正是结构校验之外的事实检查。先自己完成，再按需打开分层提示与参考实现。"
        ]
      },
      {
        title: "完成条件与迁移复盘",
        paragraphs: [
          "默认与华北两组均通过，四种错误落到明确分支；每项都实际发起一次满足输入与指令要求的请求。返回的来源来自本次筛选，金额与这些记录一致，不接受常量答案或日志里的“通过”。",
          "完成后解释：为什么不能把“来源非空”当成“来源可信”？如果把月份改为无数据期间，应如何区分“无匹配数据”与模型失败？本挑战的自动验收只覆盖有匹配数据的两个地区，无数据语义会在工具章节单独展开。真实模式还要人工核对是否遵从 JSON 要求；模拟通过不等于真实回答质量通过。"
        ]
      }
    ],
    exercise: {
      version: "1",
      checksVersion: "1",
      reference: `type SalesAnswer = { region: string; amountCents: number; sourceIds: string[] };
function isSalesAnswer(value: unknown): value is SalesAnswer {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return typeof item.region === "string" && item.region.trim().length > 0
    && typeof item.amountCents === "number" && Number.isInteger(item.amountCents) && item.amountCents >= 0
    && Array.isArray(item.sourceIds) && item.sourceIds.length > 0
    && item.sourceIds.every(id => typeof id === "string" && id.trim().length > 0);
}
const { month, region, rows } = course.data;
const matched = rows.filter(row => row.month === month && row.region === region);
const amountCents = matched.reduce((sum, row) => sum + row.amountCents, 0);
const sourceIds = matched.map(row => row.id);
const input = JSON.stringify({ month, region, amountCents, sourceIds });
const response = await course.model({
  input,
  instructions: "只使用输入事实，返回 JSON 对象，字段 month、region、amountCents、sourceIds；金额保持整数分，来源不可省略。",
  max_output_tokens: 400,
});
let answer: unknown;
try { answer = JSON.parse(response.output_text); }
catch { return { error: "parse_error" }; }
if (!isSalesAnswer(answer) || !("month" in answer) || typeof answer.month !== "string") {
  return { error: "schema_error" };
}
const checkedSources = answer.sourceIds;
const sameSources = checkedSources.length === sourceIds.length
  && sourceIds.every(id => checkedSources.some(source => source === id));
if (answer.month !== month || answer.region !== region || answer.amountCents !== amountCents || !sameSources) {
  return { error: "evidence_mismatch" };
}
return { month, region, amountYuan: answer.amountCents / 100, sourceIds };`,
      starter: `type SalesAnswer = { region: string; amountCents: number; sourceIds: string[] };
function isSalesAnswer(value: unknown): value is SalesAnswer {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return typeof item.region === "string" && item.region.trim().length > 0
    && typeof item.amountCents === "number" && Number.isInteger(item.amountCents) && item.amountCents >= 0
    && Array.isArray(item.sourceIds) && item.sourceIds.length > 0
    && item.sourceIds.every(id => typeof id === "string" && id.trim().length > 0);
}
const { month, rows } = course.data;
const region = "华东"; // TODO：读取新任务的地区。
const matched = rows.filter(row => row.month === month && row.region === region);
const amountCents = matched.reduce((sum, row) => sum + row.amountCents, 0);
const sourceIds = matched.map(row => row.id);
const input = JSON.stringify({ month, region, amountCents, sourceIds });
const response = await course.model({
  input,
  instructions: "用一句话说明华东销售额。",
  max_output_tokens: 400,
});
let answer: unknown;
try { answer = JSON.parse(response.output_text); }
catch { return { error: "parse_error" }; }
if (!isSalesAnswer(answer) || !("month" in answer) || typeof answer.month !== "string") {
  return { error: "schema_error" };
}
const checkedSources = answer.sourceIds;
const sameSources = checkedSources.length === sourceIds.length
  && sourceIds.every(id => checkedSources.some(source => source === id));
if (answer.month !== month || answer.region !== region || answer.amountCents !== amountCents || !sameSources) {
  return { error: "evidence_mismatch" };
}
return { month, region, amountYuan: answer.amountCents / 100, sourceIds };`,
      failureCode: `type SalesAnswer = { region: string; amountCents: number; sourceIds: string[] };
function isSalesAnswer(value: unknown): value is SalesAnswer {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return typeof item.region === "string" && item.region.trim().length > 0
    && typeof item.amountCents === "number" && Number.isInteger(item.amountCents) && item.amountCents >= 0
    && Array.isArray(item.sourceIds) && item.sourceIds.length > 0
    && item.sourceIds.every(id => typeof id === "string" && id.trim().length > 0);
}
const { month, region, rows } = course.data;
const matched = rows.filter(row => row.month === month && row.region === region);
const amountCents = matched.reduce((sum, row) => sum + row.amountCents, 0);
const sourceIds = matched.map(row => row.id);
const input = JSON.stringify({ month, region, amountCents, sourceIds });
const response = await course.model({
  input,
  instructions: "只使用输入事实，返回 JSON 对象，字段 month、region、amountCents、sourceIds；金额保持整数分，来源不可省略。",
  max_output_tokens: 400,
});
let answer: unknown;
try { answer = JSON.parse(response.output_text); }
catch { return { error: "parse_error" }; }
if (!isSalesAnswer(answer) || !("month" in answer) || typeof answer.month !== "string") {
  return { error: "schema_error" };
}
const checkedSources = answer.sourceIds;
const sameSources = checkedSources.length === sourceIds.length
  && sourceIds.every(id => checkedSources.some(source => source === id));
if (answer.region !== region || !sameSources) {
  return { error: "evidence_mismatch" };
}
return { month, region, amountYuan: answer.amountCents / 100, sourceIds };`,
      hints: [
        "先修实际请求：读取 course.data.region，核对 input 中的华南、120000 与 s7/s8。",
        "再修输出要求：instructions 指定四个 JSON 字段，保持金额单位为分。",
        "结构守卫只保证类型；把答案的月份、地区、金额、来源集合逐一与筛选事实比较，再换算元。"
      ],
      data: { month: "2026-10", region: "华南", rows: salesData },
      dataLabel: "本课输入",
      declarations: executionDeclarations.replace('data: any;', "data: { month: string; region: string; rows: { id: string; month: string; region: string; channel: string; product: string; amountCents: number; quantity: number }[] };"),
      checks: [
        {
          id: "south-challenge",
          label: "新条件华南：一次请求、1200 元、s7/s8",
          expected: { month: "2026-10", region: "华南", amountYuan: 1200, sourceIds: ["s7", "s8"] },
          events: [
            {
              kind: "model-request",
              min: 1,
              max: 1,
              input: {
                input: "{\"month\":\"2026-10\",\"region\":\"华南\",\"amountCents\":120000,\"sourceIds\":[\"s7\",\"s8\"]}",
                instructions: "只使用输入事实，返回 JSON 对象，字段 month、region、amountCents、sourceIds；金额保持整数分，来源不可省略。",
                max_output_tokens: 400
              }
            }
          ]
        },
        {
          id: "north-transfer",
          label: "迁移为华北：请求随条件变化，返回 900 元",
          expected: { month: "2026-10", region: "华北", amountYuan: 900, sourceIds: ["s9", "s10"] },
          data: { month: "2026-10", region: "华北", rows: salesData },
          simulation: {
            modelResponses: [
              {
                response: {
                  output_text: "{\"month\":\"2026-10\",\"region\":\"华北\",\"amountCents\":90000,\"sourceIds\":[\"s9\",\"s10\"]}",
                  output: []
                },
                delayMs: 0
              }
            ]
          },
          events: [
            {
              kind: "model-request",
              min: 1,
              max: 1,
              input: {
                input: "{\"month\":\"2026-10\",\"region\":\"华北\",\"amountCents\":90000,\"sourceIds\":[\"s9\",\"s10\"]}",
                instructions: "只使用输入事实，返回 JSON 对象，字段 month、region、amountCents、sourceIds；金额保持整数分，来源不可省略。",
                max_output_tokens: 400
              }
            }
          ]
        },
        {
          id: "challenge-parse",
          label: "坏 JSON 明确返回解析错误",
          expected: { error: "parse_error" },
          simulation: { modelResponses: [{ response: { output_text: "{\"month\":", output: [] }, delayMs: 0 }] },
          events: [
            {
              kind: "model-request",
              min: 1,
              max: 1,
              input: {
                input: "{\"month\":\"2026-10\",\"region\":\"华南\",\"amountCents\":120000,\"sourceIds\":[\"s7\",\"s8\"]}",
                instructions: "只使用输入事实，返回 JSON 对象，字段 month、region、amountCents、sourceIds；金额保持整数分，来源不可省略。",
                max_output_tokens: 400
              }
            }
          ]
        },
        {
          id: "challenge-source",
          label: "缺少来源不能显示答案通过",
          expected: { error: "schema_error" },
          simulation: {
            modelResponses: [{ response: { output_text: "{\"month\":\"2026-10\",\"region\":\"华南\",\"amountCents\":120000}", output: [] }, delayMs: 0 }]
          },
          events: [
            {
              kind: "model-request",
              min: 1,
              max: 1,
              input: {
                input: "{\"month\":\"2026-10\",\"region\":\"华南\",\"amountCents\":120000,\"sourceIds\":[\"s7\",\"s8\"]}",
                instructions: "只使用输入事实，返回 JSON 对象，字段 month、region、amountCents、sourceIds；金额保持整数分，来源不可省略。",
                max_output_tokens: 400
              }
            }
          ]
        },
        {
          id: "challenge-amount",
          label: "结构合法但金额不符时拒绝答案",
          expected: { error: "evidence_mismatch" },
          simulation: {
            modelResponses: [
              {
                response: {
                  output_text: "{\"month\":\"2026-10\",\"region\":\"华南\",\"amountCents\":180000,\"sourceIds\":[\"s7\",\"s8\"]}",
                  output: []
                },
                delayMs: 0
              }
            ]
          },
          events: [
            {
              kind: "model-request",
              min: 1,
              max: 1,
              input: {
                input: "{\"month\":\"2026-10\",\"region\":\"华南\",\"amountCents\":120000,\"sourceIds\":[\"s7\",\"s8\"]}",
                instructions: "只使用输入事实，返回 JSON 对象，字段 month、region、amountCents、sourceIds；金额保持整数分，来源不可省略。",
                max_output_tokens: 400
              }
            }
          ]
        },
        {
          id: "challenge-period",
          label: "结构合法但月份不符时拒绝答案",
          expected: { error: "evidence_mismatch" },
          simulation: {
            modelResponses: [
              {
                response: {
                  output_text: "{\"month\":\"2026-09\",\"region\":\"华南\",\"amountCents\":120000,\"sourceIds\":[\"s7\",\"s8\"]}",
                  output: []
                },
                delayMs: 0
              }
            ]
          },
          events: [
            {
              kind: "model-request",
              min: 1,
              max: 1,
              input: {
                input: "{\"month\":\"2026-10\",\"region\":\"华南\",\"amountCents\":120000,\"sourceIds\":[\"s7\",\"s8\"]}",
                instructions: "只使用输入事实，返回 JSON 对象，字段 month、region、amountCents、sourceIds；金额保持整数分，来源不可省略。",
                max_output_tokens: 400
              }
            }
          ]
        }
      ],
      budget: { timeMs: 5000, outputChars: 12000, memoryBytes: 16777216, maxSteps: 12, maxRequests: 4, maxOutputTokens: 3000 },
      sampleOutput: `返回：{ month: "2026-10", region: "华南", amountYuan: 1200, sourceIds: ["s7", "s8"] }
迁移华北：900 元，s9/s10；缺来源：schema_error；事实不符：evidence_mismatch。`,
      simulation: {
        modelResponses: [
          {
            response: { output_text: "{\"month\":\"2026-10\",\"region\":\"华南\",\"amountCents\":120000,\"sourceIds\":[\"s7\",\"s8\"]}", output: [] },
            delayMs: 0
          }
        ]
      },
      modelQuality: {
        criteria: ["模型是否遵从当前华南或华北条件，而非沿用华东？", "金额与来源是否能逐行回算？", "输出是否符合约定 JSON，错误时是否拒绝显示业务答案？"],
        examples: [
          { answer: "2026-10 华南：1200 元，依据 s7/s8；请求、结构和数据三者一致。", assessment: "满足本课要求；仍需与本次请求和数据逐项核对。" },
          { answer: "华南销售额 1800 元，来源 s7/s8；JSON 合法所以已验收。", assessment: "未满足：示例中省略或混淆了本课要求的事实与验证边界。" }
        ]
      }
    }
  }
];
